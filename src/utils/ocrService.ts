import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

/**
 * Extracts raw text from an image URI (and optional base64) using:
 * 1. Native on-device Google ML Kit (when compiled into standalone EAS/APK builds - 100% offline).
 * 2. High-speed OCR fallback (when testing in Expo Go / simulator where custom native modules aren't linked).
 */
export async function extractTextFromImage(
  imageUri: string,
  base64String?: string | null
): Promise<string> {
  // 1. Try Native On-Device ML Kit first (EAS build / prebuild)
  if (Platform.OS !== 'web') {
    try {
      const nativeModule = requireOptionalNativeModule('RNMLKitTextRecognition');
      if (nativeModule) {
        const { recognizeText } = await import('@infinitered/react-native-mlkit-text-recognition');
        const result = await recognizeText(imageUri);
        if (result?.text && result.text.trim().length > 0) {
          return result.text;
        }
      }
    } catch (nativeErr) {
      console.warn('Native ML Kit OCR not available or failed:', nativeErr);
    }
  }

  // 2. High-speed fallback when running in Expo Go or Web
  if (base64String) {
    try {
      const formData = new FormData();
      formData.append('apikey', 'helloworld');
      formData.append('base64Image', `data:image/jpeg;base64,${base64String}`);
      formData.append('language', 'eng');
      formData.append('isOverlayRequired', 'false');
      formData.append('OCREngine', '2'); // Engine 2 is optimized for receipts, bills & number recognition

      const res = await fetch('https://api.ocr.space/parse/image', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (data?.ParsedResults && data.ParsedResults.length > 0) {
        const parsedText = data.ParsedResults[0].ParsedText;
        if (parsedText && parsedText.trim().length > 0) {
          return parsedText;
        }
      }
    } catch (apiErr) {
      console.warn('Fallback OCR error:', apiErr);
    }
  }

  throw new Error(
    'Could not read transactions from this image. Please ensure the screenshot clearly displays vendor names and amounts, or tap any of the sample history buttons below to test!'
  );
}
