import {
  NativeEventEmitter,
  NativeModules,
  Platform,
} from 'react-native';
import { RawUpiNotification } from './upiNotificationParser';

interface UpiNotificationNativeModule {
  isPermissionGranted: () => Promise<boolean>;
  openPermissionSettings: () => Promise<void>;
  consumeQueuedNotifications: () => Promise<RawUpiNotification[]>;
}

const nativeModule: UpiNotificationNativeModule | undefined =
  Platform.OS === 'android' ? NativeModules.UpiNotificationModule : undefined;

export function isUpiAutoCaptureSupported(): boolean {
  return Platform.OS === 'android' && Boolean(nativeModule);
}

export async function isUpiListenerPermissionGranted(): Promise<boolean> {
  if (!nativeModule?.isPermissionGranted) return false;
  try {
    return await nativeModule.isPermissionGranted();
  } catch {
    return false;
  }
}

export async function openUpiListenerSettings(): Promise<boolean> {
  if (!nativeModule?.openPermissionSettings) return false;
  try {
    await nativeModule.openPermissionSettings();
    return true;
  } catch {
    return false;
  }
}

export async function consumeQueuedUpiNotifications(): Promise<RawUpiNotification[]> {
  if (!nativeModule?.consumeQueuedNotifications) return [];
  try {
    const items = await nativeModule.consumeQueuedNotifications();
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export function subscribeToUpiNotifications(
  onNotification: (notif: RawUpiNotification) => void
): () => void {
  if (Platform.OS !== 'android' || !nativeModule) {
    return () => {};
  }

  const emitter = new NativeEventEmitter(NativeModules.UpiNotificationModule);
  const sub = emitter.addListener(
    'onUpiNotificationCaptured',
    (payload: unknown) => onNotification(payload as RawUpiNotification)
  );
  return () => sub.remove();
}

export const SAMPLE_UPI_NOTIFICATIONS: RawUpiNotification[] = [
  {
    packageName: 'com.google.android.apps.nbu.paisa.user',
    title: 'Google Pay',
    text: 'Paid ₹45 to Ramesh Tea Stall',
    timestamp: Date.now(),
  },
  {
    packageName: 'com.phonepe.app',
    title: 'PhonePe',
    text: 'Payment of ₹180 to Swiggy successful',
    timestamp: Date.now(),
  },
];
