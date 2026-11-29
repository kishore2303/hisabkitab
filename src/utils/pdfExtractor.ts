import { inflate, inflateRaw } from 'pako';
import { Platform } from 'react-native';
import { extractTextFromImage } from './ocrService';

interface ParsedCMap {
  codeHexLength: number; // 2 for 1-byte (<00> <FF>), 4 for 2-byte (<0000> <FFFF>)
  map: Map<number, string>;
}

/**
 * Decodes a multi-char UTF-16BE hex string (e.g. "0054" -> "T", "00660069" -> "fi").
 */
function hexToUnicodeString(hex: string): string {
  if (hex.length <= 4) {
    return String.fromCharCode(parseInt(hex, 16));
  }
  let out = '';
  for (let i = 0; i < hex.length; i += 4) {
    out += String.fromCharCode(parseInt(hex.substr(i, 4), 16));
  }
  return out;
}

/**
 * Parses CMap / ToUnicode stream text into a character code -> Unicode string lookup map.
 * Supports begincodespacerange, beginbfchar, and beginbfrange (scalar and array forms).
 */
function parseCMap(cmapText: string): ParsedCMap {
  const map = new Map<number, string>();
  let codeHexLength = 2;

  // 0. Detect code width from begincodespacerange e.g. <0000> <FFFF> -> 4, <00> <FF> -> 2
  const csMatch = cmapText.match(
    /begincodespacerange[\s\S]*?<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/
  );
  if (csMatch && csMatch[1].length >= 4) {
    codeHexLength = 4;
  }

  // 1. Parse beginbfchar: <fromHex> <toUnicodeHex>
  const bfCharRegex = /beginbfchar[\s\S]*?endbfchar/g;
  let match: RegExpExecArray | null;
  while ((match = bfCharRegex.exec(cmapText)) !== null) {
    const pairRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let m: RegExpExecArray | null;
    while ((m = pairRegex.exec(match[0])) !== null) {
      if (m[1].length >= 4) codeHexLength = 4;
      const src = parseInt(m[1], 16);
      map.set(src, hexToUnicodeString(m[2]));
    }
  }

  // 2. Parse beginbfrange: <startHex> <endHex> <startUnicodeHex> OR <start> <end> [<u1> <u2> ...]
  const bfRangeRegex = /beginbfrange[\s\S]*?endbfrange/g;
  while ((match = bfRangeRegex.exec(cmapText)) !== null) {
    const lines = match[0].split('\n');
    for (const line of lines) {
      const arrayMatch = line.match(
        /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([\s\S]*?)\]/
      );
      if (arrayMatch) {
        if (arrayMatch[1].length >= 4) codeHexLength = 4;
        const start = parseInt(arrayMatch[1], 16);
        const end = parseInt(arrayMatch[2], 16);
        const targets = arrayMatch[3].match(/<([0-9a-fA-F]+)>/g) || [];
        for (let i = 0; i <= end - start && i < targets.length; i++) {
          const hexVal = targets[i].replace(/[<>]/g, '');
          map.set(start + i, hexToUnicodeString(hexVal));
        }
        continue;
      }

      const rangeMatch = line.match(
        /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/
      );
      if (rangeMatch) {
        if (rangeMatch[1].length >= 4) codeHexLength = 4;
        const start = parseInt(rangeMatch[1], 16);
        const end = parseInt(rangeMatch[2], 16);
        let dst = parseInt(rangeMatch[3], 16);
        for (let code = start; code <= end; code++) {
          map.set(code, String.fromCharCode(dst++));
        }
      }
    }
  }

  return { codeHexLength, map };
}

/**
 * Decodes standard PDF escape sequences e.g. \(, \), \\, \n, \r, \t, and octal codes \123
 */
function decodePdfLiteralString(str: string): string {
  return str
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)))
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\b/g, '\b')
    .replace(/\\f/g, '\f')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function decodeHexToken(hex: string, cmap?: ParsedCMap): string {
  let out = '';
  const step = cmap ? cmap.codeHexLength : hex.length % 4 === 0 && hex.length >= 4 ? 4 : 2;
  for (let i = 0; i < hex.length; i += step) {
    const chunk = hex.substr(i, step);
    const code = parseInt(chunk, 16);
    if (cmap && cmap.map.has(code)) {
      out += cmap.map.get(code);
    } else if (code > 0) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function uint8ToString(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    try {
      return new TextDecoder('utf-8').decode(bytes);
    } catch {
      // Fallback for runtimes without utf-8 TextDecoder
    }
  }
  let binary = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, Math.min(i + chunk, bytes.length)))
    );
  }
  try {
    return decodeURIComponent(escape(binary));
  } catch {
    return binary;
  }
}

function decompressStreamBytes(
  rawStream: string,
  onError?: (err: string) => void
): string {
  const streamBytes = new Uint8Array(rawStream.length);
  for (let j = 0; j < rawStream.length; j++) {
    streamBytes[j] = rawStream.charCodeAt(j);
  }
  try {
    return uint8ToString(inflate(streamBytes));
  } catch (e1: any) {
    try {
      return uint8ToString(inflateRaw(streamBytes));
    } catch (e2: any) {
      if (onError) onError(e1?.message || e2?.message || 'inflate failed');
      return rawStream;
    }
  }
}

export interface PdfExtractionResult {
  text: string;
  stats: {
    objs: number;
    streams: number;
    pages: number;
    fonts: number;
    btBlocks: number;
    inflateErr?: string;
  };
}

/**
 * Extracts human-readable text from a PDF binary string, resolving per-object boundaries,
 * ToUnicode CMaps (1-byte & 2-byte Identity-H), and both Tj and TJ hex/literal arrays.
 */
export function extractTextFromPdfBinaryStringDetailed(str: string): PdfExtractionResult {
  if (/\/Encrypt\b/.test(str)) {
    throw new Error(
      'This PDF is password-protected. Please unlock it (e.g. Print -> Save as PDF) or copy and paste the statement text directly.'
    );
  }

  let firstInflateErr: string | undefined;

  // 1. Parse every PDF object cleanly (stopping at endobj so streams never bleed across objects)
  const objBodyMap = new Map<string, string>();
  const objStreamMap = new Map<string, string>();
  const singleObjRegex = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;

  while ((m = singleObjRegex.exec(str)) !== null) {
    const objNum = m[1];
    const body = m[2];
    objBodyMap.set(objNum, body);

    const streamMatch = body.match(/stream\r?\n([\s\S]*?)\r?\nendstream/);
    if (streamMatch) {
      objStreamMap.set(
        objNum,
        decompressStreamBytes(streamMatch[1], (err) => {
          if (!firstInflateErr) firstInflateErr = err;
        })
      );
    }
  }

  // 2. Map font objects to their /ToUnicode stream object numbers
  const fontObjToCMapObj = new Map<string, string>();
  for (const [objNum, body] of objBodyMap.entries()) {
    if (/\/Type\s*\/Font\b/.test(body)) {
      const toUnicodeMatch = body.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
      if (toUnicodeMatch) {
        fontObjToCMapObj.set(objNum, toUnicodeMatch[1]);
      }
    }
  }

  // 3. Map font resource names (e.g. /F4, /F5, /F10) to their parsed CMaps
  const fontCMapLookup = new Map<string, ParsedCMap>();
  const resRegex = /\/Font\s*<<([^>]+)>>/g;
  while ((m = resRegex.exec(str)) !== null) {
    const inner = m[1];
    const entryRegex = /\/([A-Za-z0-9]+)\s+(\d+)\s+\d+\s+R/g;
    let em: RegExpExecArray | null;
    while ((em = entryRegex.exec(inner)) !== null) {
      const fontName = '/' + em[1];
      const fontObjNum = em[2];
      const cmapObjNum = fontObjToCMapObj.get(fontObjNum);
      if (cmapObjNum && objStreamMap.has(cmapObjNum)) {
        fontCMapLookup.set(fontName, parseCMap(objStreamMap.get(cmapObjNum)!));
      }
    }
  }

  // 4. Identify all Page content streams (handles both /Contents 4 0 R and /Contents [4 0 R 5 0 R])
  const pageContentsObjs: string[] = [];
  for (const [, body] of objBodyMap.entries()) {
    if (/\/Type\s*\/Page\b/.test(body) && !/\/Type\s*\/Pages\b/.test(body)) {
      const singleRef = body.match(/\/Contents\s+(\d+)\s+\d+\s+R/);
      if (singleRef) {
        pageContentsObjs.push(singleRef[1]);
      } else {
        const arrayRef = body.match(/\/Contents\s*\[([\s\S]*?)\]/);
        if (arrayRef) {
          const refs = arrayRef[1].match(/(\d+)\s+\d+\s+R/g) || [];
          for (const r of refs) {
            const id = r.match(/^(\d+)/);
            if (id) pageContentsObjs.push(id[1]);
          }
        }
      }
    }
  }

  const contentStreams: string[] = [];
  if (pageContentsObjs.length > 0) {
    for (const cObj of pageContentsObjs) {
      if (objStreamMap.has(cObj)) {
        contentStreams.push(objStreamMap.get(cObj)!);
      }
    }
  } else {
    for (const [, streamContent] of objStreamMap.entries()) {
      if (streamContent.includes('BT') && streamContent.includes('ET')) {
        contentStreams.push(streamContent);
      }
    }
  }

  // 5. Decode text from content streams using active font CMaps
  const decodedPages: string[] = [];
  let btBlocks = 0;

  for (const streamContent of contentStreams) {
    let currentFont = fontCMapLookup.size > 0 ? Array.from(fontCMapLookup.keys())[0] : '';
    const btRegex = /BT[\s\S]*?ET/g;
    let btMatch: RegExpExecArray | null;
    const pageLines: string[] = [];

    while ((btMatch = btRegex.exec(streamContent)) !== null) {
      btBlocks++;
      const block = btMatch[0];
      let lineText = '';

      const tokenRegex =
        /(\/[A-Za-z0-9]+)\s+[\d\.]+\s+Tf|<([0-9a-fA-F]+)>\s*Tj|\(([\s\S]*?)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
      let tm: RegExpExecArray | null;

      while ((tm = tokenRegex.exec(block)) !== null) {
        if (tm[1]) {
          currentFont = tm[1];
        } else if (tm[2]) {
          lineText += decodeHexToken(tm[2], fontCMapLookup.get(currentFont));
        } else if (tm[3] !== undefined) {
          lineText += decodePdfLiteralString(tm[3]);
        } else if (tm[4] !== undefined) {
          // Array string: handles BOTH <hex> and (literal) tokens inside [...] TJ
          const inner = tm[4];
          const itemRegex = /<([0-9a-fA-F]+)>|\(([\s\S]*?)\)/g;
          let pm: RegExpExecArray | null;
          while ((pm = itemRegex.exec(inner)) !== null) {
            if (pm[1]) {
              lineText += decodeHexToken(pm[1], fontCMapLookup.get(currentFont));
            } else if (pm[2] !== undefined) {
              lineText += decodePdfLiteralString(pm[2]);
            }
          }
        }
      }

      if (lineText.trim()) {
        pageLines.push(lineText.trim());
      }
    }

    if (pageLines.length > 0) {
      decodedPages.push(pageLines.join('\n'));
    }
  }

  return {
    text: decodedPages.join('\n\n'),
    stats: {
      objs: objBodyMap.size,
      streams: objStreamMap.size,
      pages: pageContentsObjs.length,
      fonts: fontCMapLookup.size,
      btBlocks,
      inflateErr: firstInflateErr,
    },
  };
}

export function extractTextFromPdfBinaryString(str: string): string {
  return extractTextFromPdfBinaryStringDetailed(str).text;
}

function arrayBufferToBinaryString(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer);
  let binaryString = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binaryString += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
    );
  }
  return binaryString;
}

/**
 * Extracts text from an ArrayBuffer of a PDF.
 */
export function extractTextFromPdfArrayBuffer(arrayBuffer: ArrayBuffer): string {
  return extractTextFromPdfBinaryStringDetailed(arrayBufferToBinaryString(arrayBuffer)).text;
}

function base64ToArrayBuffer(base64Data: string): ArrayBuffer {
  const cleanBase64 = base64Data
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/[\r\n\s]/g, '');
  const binary = atob(cleanBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer as ArrayBuffer;
}

/**
 * Reads a local or remote URI into an ArrayBuffer across Web, iOS, and Android.
 * Never returns an empty (0-byte) buffer — falls through to the next reader layer.
 */
async function readUriAsArrayBuffer(uri: string): Promise<ArrayBuffer> {
  const errors: string[] = [];

  if (Platform.OS !== 'web') {
    // Layer 1: expo-file-system/legacy base64
    try {
      const legacyFS = await import('expo-file-system/legacy');
      const b64 = await legacyFS.readAsStringAsync(uri, { encoding: 'base64' });
      if (b64 && b64.length > 0) {
        const buf = base64ToArrayBuffer(b64);
        if (buf.byteLength > 0) return buf;
        errors.push('LegacyFS: decoded 0 bytes');
      } else {
        errors.push('LegacyFS: empty string');
      }
    } catch (legacyErr: any) {
      errors.push(`LegacyFS: ${legacyErr?.message || legacyErr}`);
    }

    // Layer 2: expo-file-system modern File.bytes() (copy into fresh ArrayBuffer)
    try {
      const { File } = await import('expo-file-system');
      const file = new File(uri);
      const rawBytes = await file.bytes();
      if (rawBytes && rawBytes.length > 0) {
        const copy = new Uint8Array(rawBytes.length);
        copy.set(rawBytes);
        return copy.buffer;
      }
      errors.push(`FileAPI: bytes length=${rawBytes?.length ?? 'null'}`);
    } catch (fsErr: any) {
      errors.push(`FileAPI: ${fsErr?.message || fsErr}`);
    }

    // Layer 3: React Native fetch -> Blob -> FileReader.readAsDataURL (BlobModule ContentResolver)
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('FileReader error'));
        reader.readAsDataURL(blob);
      });
      if (dataUrl && dataUrl.includes(',')) {
        const buf = base64ToArrayBuffer(dataUrl);
        if (buf.byteLength > 0) return buf;
      }
      errors.push(`BlobReader: size=${blob?.size ?? 0}`);
    } catch (blobErr: any) {
      errors.push(`BlobReader: ${blobErr?.message || blobErr}`);
    }
  }

  // Layer 4: XHR arraybuffer (Web & remote URLs)
  try {
    const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', uri, true);
      xhr.responseType = 'arraybuffer';
      xhr.onload = () => {
        if (xhr.response && (xhr.response as ArrayBuffer).byteLength > 0) {
          resolve(xhr.response as ArrayBuffer);
        } else {
          reject(new Error(`Empty response (status ${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('XHR file read error'));
      xhr.send();
    });
    if (buf.byteLength > 0) return buf;
  } catch (xhrErr: any) {
    errors.push(`XHR: ${xhrErr?.message || xhrErr}`);
  }

  throw new Error(`[uri=${uri.slice(0, 32)}...] ${errors.join(' | ')}`);
}

/**
 * High-level extractor: extracts text from a PDF file URI, File object, or base64.
 * 1. Tries offline client-side extraction with CMap support (instant & private).
 * 2. If client extraction yields empty text (e.g. scanned image PDF), falls back to OCR.
 */
export async function extractTextFromPdf(
  fileUriOrFile: any,
  base64Data?: string | null
): Promise<string> {
  let clientErrorDetail = '';

  // 1. Try pure client-side extraction first
  let arrayBuffer: ArrayBuffer | null = null;
  try {
    if (
      fileUriOrFile &&
      typeof fileUriOrFile === 'object' &&
      typeof fileUriOrFile.arrayBuffer === 'function'
    ) {
      arrayBuffer = await fileUriOrFile.arrayBuffer();
    } else if (typeof fileUriOrFile === 'string' && fileUriOrFile.length > 0) {
      arrayBuffer = await readUriAsArrayBuffer(fileUriOrFile);
    } else if (base64Data && typeof base64Data === 'string') {
      arrayBuffer = base64ToArrayBuffer(base64Data);
    }

    if (arrayBuffer) {
      const binStr = arrayBufferToBinaryString(arrayBuffer);
      const { text: extracted, stats } = extractTextFromPdfBinaryStringDetailed(binStr);
      if (extracted && extracted.trim().length > 20) {
        return extracted;
      }
      const bytes = new Uint8Array(arrayBuffer);
      const head = String.fromCharCode.apply(null, Array.from(bytes.subarray(0, 8))).replace(/[^\x20-\x7E]/g, '?');
      clientErrorDetail = `No text extracted (bytes=${bytes.byteLength}, head="${head}", objs=${stats.objs}, streams=${stats.streams}, pages=${stats.pages}, fonts=${stats.fonts}, bt=${stats.btBlocks}, inflateErr=${stats.inflateErr || 'none'}).`;
    } else {
      clientErrorDetail = 'File reader returned empty ArrayBuffer.';
    }
  } catch (clientErr: any) {
    if (clientErr?.message?.includes('password-protected')) {
      throw clientErr;
    }
    clientErrorDetail = clientErr?.message || String(clientErr);
    console.warn('Client-side PDF text extraction notice:', clientErr);
  }

  // 2. If image-only / scanned PDF, fallback to OCR
  if (base64Data && typeof fileUriOrFile === 'string') {
    try {
      const ocrText = await extractTextFromImage(fileUriOrFile, base64Data);
      if (ocrText && ocrText.trim().length > 0) {
        return ocrText;
      }
    } catch (ocrErr) {
      console.warn('OCR fallback notice:', ocrErr);
    }
  }

  throw new Error(
    clientErrorDetail
      ? `Could not read PDF: ${clientErrorDetail}`
      : 'Could not extract text from this PDF statement. Try pasting the statement text directly.'
  );
}
