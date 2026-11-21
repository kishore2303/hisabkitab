import pako from 'pako';
import { Platform } from 'react-native';
import { extractTextFromImage } from './ocrService';

/**
 * Decodes standard PDF escape sequences e.g. \(, \), \\, \n, \r, \t, and octal codes \123
 */
function decodePdfString(str: string): string {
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
 * Extracts human-readable text from uncompressed PDF text operators (BT ... ET, Tj, TJ)
 */
function extractTextFromStream(content: string): string {
  const textBlocks: string[] = [];
  const btEtRegex = /BT[\s\S]*?ET/g;
  let btMatch: RegExpExecArray | null;

  while ((btMatch = btEtRegex.exec(content)) !== null) {
    const block = btMatch[0];
    const lines: string[] = [];

    // 1. Tj operators: (text) Tj
    const tjRegex = /\(([\s\S]*?)\)\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = tjRegex.exec(block)) !== null) {
      lines.push(decodePdfString(m[1]));
    }

    // 2. TJ array operators: [ (text1) -10 (text2) ] TJ
    const tjArrayRegex = /\[([\s\S]*?)\]\s*TJ/g;
    while ((m = tjArrayRegex.exec(block)) !== null) {
      const inner = m[1];
      const partRegex = /\(([\s\S]*?)\)/g;
      let pm: RegExpExecArray | null;
      let combined = '';
      while ((pm = partRegex.exec(inner)) !== null) {
        combined += decodePdfString(pm[1]);
      }
      if (combined) lines.push(combined);
    }

    // 3. Hex string operators: <48656C6C6F> Tj
    const hexRegex = /<([0-9a-fA-F]+)>\s*Tj/g;
    while ((m = hexRegex.exec(block)) !== null) {
      const hex = m[1];
      let decoded = '';
      for (let i = 0; i < hex.length; i += 2) {
        decoded += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
      }
      if (decoded) lines.push(decoded);
    }

    if (lines.length > 0) {
      textBlocks.push(lines.join(' '));
    }
  }

  return textBlocks.join('\n');
}

/**
 * Parses raw ArrayBuffer of a PDF, decompresses FlateDecode streams using pako,
 * and extracts text offline with zero external network requests.
 */
export function extractTextFromPdfArrayBuffer(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer);

  // Convert Uint8Array to binary string
  let binaryString = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binaryString += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
    );
  }

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  const extractedPages: string[] = [];

  while ((match = streamRegex.exec(binaryString)) !== null) {
    const rawStream = match[1];
    const streamBytes = new Uint8Array(rawStream.length);
    for (let j = 0; j < rawStream.length; j++) {
      streamBytes[j] = rawStream.charCodeAt(j);
    }

    let decompressed = '';
    try {
      const inflated = pako.inflate(streamBytes);
      decompressed = new TextDecoder('utf-8').decode(inflated);
    } catch {
      try {
        const inflatedRaw = pako.inflateRaw(streamBytes);
        decompressed = new TextDecoder('utf-8').decode(inflatedRaw);
      } catch {
        // Plain text stream
        if (rawStream.includes('BT') && rawStream.includes('ET')) {
          decompressed = rawStream;
        }
      }
    }

    if (
      decompressed &&
      (decompressed.includes('BT') || decompressed.includes('Tj') || decompressed.includes('TJ'))
    ) {
      const text = extractTextFromStream(decompressed);
      if (text && text.trim().length > 0) {
        extractedPages.push(text.trim());
      }
    }
  }

  return extractedPages.join('\n\n');
}

/**
 * High-level extractor: extracts text from a PDF file URI.
 * 1. Tries offline client-side extraction using pako (instant & private).
 * 2. If client extraction yields empty text (e.g. scanned image PDF), falls back to OCR.
 */
export async function extractTextFromPdf(
  fileUri: string,
  base64Data?: string | null
): Promise<string> {
  // 1. Try pure client-side extraction first
  try {
    const res = await fetch(fileUri);
    const arrayBuffer = await res.arrayBuffer();
    const extracted = extractTextFromPdfArrayBuffer(arrayBuffer);

    if (extracted && extracted.trim().length > 20) {
      return extracted;
    }
  } catch (clientErr) {
    console.warn('Client-side PDF text extraction notice:', clientErr);
  }

  // 2. If image-only / scanned PDF, fallback to OCR
  if (base64Data) {
    try {
      const ocrText = await extractTextFromImage(fileUri, base64Data);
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
