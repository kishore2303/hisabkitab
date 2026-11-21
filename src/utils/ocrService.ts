import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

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

  // Check if native ML Kit module is compiled into this build
  const nativeModule = requireOptionalNativeModule('RNMLKitTextRecognition');
  if (!nativeModule) {
    throw new Error(
      'On-device ML Kit OCR is available in standalone EAS/APK builds. In standard Expo Go or simulator, use the sample screenshot buttons or paste raw text.'
    );
  }

  try {
    // Dynamic import to prevent bundler errors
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
