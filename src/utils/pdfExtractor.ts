import pako from 'pako';
import { extractTextFromImage } from './ocrService';

/**
 * Parses CMap / ToUnicode stream text into a character code -> Unicode string lookup map.
 * Supports both beginbfchar and beginbfrange operators.
 */
function parseCMap(cmapText: string): Map<number, string> {
  const map = new Map<number, string>();

  // 1. Parse beginbfchar: <fromHex> <toUnicodeHex>
  const bfCharRegex = /beginbfchar[\s\S]*?endbfchar/g;
  let match: RegExpExecArray | null;
  while ((match = bfCharRegex.exec(cmapText)) !== null) {
    const lines = match[0].split('\n');
    for (const line of lines) {
      const m = line.match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/);
      if (m) {
        const src = parseInt(m[1], 16);
        const dst = parseInt(m[2], 16);
        map.set(src, String.fromCharCode(dst));
      }
    }
  }

  // 2. Parse beginbfrange: <startHex> <endHex> <startUnicodeHex>
  const bfRangeRegex = /beginbfrange[\s\S]*?endbfrange/g;
  while ((match = bfRangeRegex.exec(cmapText)) !== null) {
    const lines = match[0].split('\n');
    for (const line of lines) {
      const rangeMatch = line.match(
        /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/
      );
      if (rangeMatch) {
        const start = parseInt(rangeMatch[1], 16);
        const end = parseInt(rangeMatch[2], 16);
        let dst = parseInt(rangeMatch[3], 16);
        for (let code = start; code <= end; code++) {
          map.set(code, String.fromCharCode(dst++));
        }
      }
    }
  }

  return map;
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

/**
 * Extracts human-readable text from a PDF binary string, fully resolving ToUnicode CMaps
 * for modern subset fonts (e.g. PhonePe, GPay, Banking statements).
 */
export function extractTextFromPdfBinaryString(str: string): string {
  // 1. Decompress all stream objects
  const objStreamMap = new Map<string, string>();
  const objRegex = /(\d+)\s+0\s+obj[\s\S]*?stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;

  while ((m = objRegex.exec(str)) !== null) {
    const objNum = m[1];
    const rawStream = m[2];
    try {
      const streamBytes = new Uint8Array(rawStream.length);
      for (let j = 0; j < rawStream.length; j++) {
        streamBytes[j] = rawStream.charCodeAt(j);
      }
      const inflated = pako.inflate(streamBytes);
      objStreamMap.set(objNum, new TextDecoder('utf-8').decode(inflated));
    } catch {
      try {
        const streamBytes = new Uint8Array(rawStream.length);
        for (let j = 0; j < rawStream.length; j++) {
          streamBytes[j] = rawStream.charCodeAt(j);
        }
        const inflatedRaw = pako.inflateRaw(streamBytes);
        objStreamMap.set(objNum, new TextDecoder('utf-8').decode(inflatedRaw));
      } catch {
        objStreamMap.set(objNum, rawStream);
      }
    }
  }

  // 2. Map font objects to their /ToUnicode stream object numbers
  const fontObjToCMapObj = new Map<string, string>();
  const fontObjRegex = /(\d+)\s+0\s+obj[\s\S]*?\/Type\s*\/Font[\s\S]*?endobj/g;
  while ((m = fontObjRegex.exec(str)) !== null) {
    const fontObjNum = m[1];
    const toUnicodeMatch = m[0].match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
    if (toUnicodeMatch) {
      fontObjToCMapObj.set(fontObjNum, toUnicodeMatch[1]);
    }
  }

  // 3. Map font resource names (e.g. /F4, /F5) to their parsed CMaps
  const fontCMapLookup = new Map<string, Map<number, string>>();
  const resRegex = /\/Font\s*<<([^>]+)>>/g;
  while ((m = resRegex.exec(str)) !== null) {
    const inner = m[1];
    const entryRegex = /\/([A-Za-z0-9]+)\s+(\d+)\s+0\s+R/g;
    let em: RegExpExecArray | null;
    while ((em = entryRegex.exec(inner)) !== null) {
      const fontName = '/' + em[1];
      const fontObjNum = em[2];
      const cmapObjNum = fontObjToCMapObj.get(fontObjNum);
      if (cmapObjNum && objStreamMap.has(cmapObjNum)) {
        const cmapContent = objStreamMap.get(cmapObjNum)!;
        fontCMapLookup.set(fontName, parseCMap(cmapContent));
      }
    }
  }

  // 4. Identify all Page content streams
  const pageContentsObjs: string[] = [];
  const pageRegex = /\/Type\s*\/Page\b[\s\S]*?\/Contents\s+(\d+)\s+0\s+R/g;
  while ((m = pageRegex.exec(str)) !== null) {
    pageContentsObjs.push(m[1]);
  }

  // If no explicit Page objects matched, gather all streams that contain text operators (BT...ET)
  const contentStreams: string[] = [];
  if (pageContentsObjs.length > 0) {
    for (const cObj of pageContentsObjs) {
      if (objStreamMap.has(cObj)) {
        contentStreams.push(objStreamMap.get(cObj)!);
      }
    }
  } else {
    for (const [_, streamContent] of objStreamMap.entries()) {
      if (streamContent.includes('BT') && streamContent.includes('ET')) {
        contentStreams.push(streamContent);
      }
    }
  }

  // 5. Decode text from content streams using active font CMaps
  const decodedPages: string[] = [];

  for (const streamContent of contentStreams) {
    let currentFont = fontCMapLookup.size > 0 ? Array.from(fontCMapLookup.keys())[0] : '';
    const btRegex = /BT[\s\S]*?ET/g;
    let btMatch: RegExpExecArray | null;
    const pageLines: string[] = [];

    while ((btMatch = btRegex.exec(streamContent)) !== null) {
      const block = btMatch[0];
      let lineText = '';

      // Match font changes (/Fx num Tf), hex strings (<hex> Tj), or literal strings ((str) Tj)
      const tokenRegex =
        /(\/[A-Za-z0-9]+)\s+[\d\.]+\s+Tf|<([0-9a-fA-F]+)>\s*Tj|\(([\s\S]*?)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
      let tm: RegExpExecArray | null;

      while ((tm = tokenRegex.exec(block)) !== null) {
        if (tm[1]) {
          // Font change: /F4
          currentFont = tm[1];
        } else if (tm[2]) {
          // Hex token: <39> Tj
          const hex = tm[2];
          const cmap = fontCMapLookup.get(currentFont);
          if (cmap) {
            const step = hex.length % 2 === 0 ? 2 : 4;
            for (let i = 0; i < hex.length; i += step) {
              const code = parseInt(hex.substr(i, step), 16);
              lineText += cmap.has(code) ? cmap.get(code) : String.fromCharCode(code);
            }
          } else {
            for (let i = 0; i < hex.length; i += 2) {
              lineText += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
            }
          }
        } else if (tm[3] !== undefined) {
          // Literal string: (Some Text) Tj
          lineText += decodePdfLiteralString(tm[3]);
        } else if (tm[4] !== undefined) {
          // Array string: [ (text1) -10 (text2) ] TJ
          const inner = tm[4];
          const partRegex = /\(([\s\S]*?)\)/g;
          let pm: RegExpExecArray | null;
          while ((pm = partRegex.exec(inner)) !== null) {
            lineText += decodePdfLiteralString(pm[1]);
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

  return decodedPages.join('\n\n');
}

/**
 * Extracts text from an ArrayBuffer of a PDF.
 */
export function extractTextFromPdfArrayBuffer(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer);
  let binaryString = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binaryString += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
    );
  }
  return extractTextFromPdfBinaryString(binaryString);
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
  // 1. Try pure client-side extraction first
  try {
    let arrayBuffer: ArrayBuffer | null = null;

    if (fileUriOrFile && typeof fileUriOrFile === 'object' && typeof fileUriOrFile.arrayBuffer === 'function') {
      // Browser File or Blob
      arrayBuffer = await fileUriOrFile.arrayBuffer();
    } else if (typeof fileUriOrFile === 'string' && fileUriOrFile.length > 0) {
      const res = await fetch(fileUriOrFile);
      arrayBuffer = await res.arrayBuffer();
    } else if (base64Data && typeof base64Data === 'string') {
      const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');
      const binary = atob(cleanBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      arrayBuffer = bytes.buffer as ArrayBuffer;
    }

    if (arrayBuffer) {
      const extracted = extractTextFromPdfArrayBuffer(arrayBuffer);
      if (extracted && extracted.trim().length > 20) {
        return extracted;
      }
    }
  } catch (clientErr) {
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
    'Could not extract text from this PDF statement. If this is a password-protected statement, please remove the password or copy and paste the text directly.'
  );
}
