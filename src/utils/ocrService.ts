import { Platform } from 'react-native';

/**
 * Extracts raw text from an image URI using on-device ML Kit text recognition.
 * Works 100% offline; images never leave the device.
 */
export async function extractTextFromImage(imageUri: string): Promise<string> {
  if (Platform.OS === 'web') {
    throw new Error(
      'Image OCR requires native mobile execution. On web, use the sample screenshot buttons or paste text directly.'
    );
  }

  try {
    // Dynamic import to prevent web bundler issues
    const { recognizeText } = await import('@infinitered/react-native-mlkit-text-recognition');
    const result = await recognizeText(imageUri);
    return result?.text || '';
  } catch (error: any) {
    console.warn('OCR Text Recognition error:', error);
    throw new Error(
      error?.message || 'Could not extract text from the selected image. Please ensure the image is clear.'
    );
  }
}
