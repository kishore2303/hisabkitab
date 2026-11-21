import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ReminderFrequency } from '../types/expense';

const CHANNEL_ID = 'hisabkitab_reminders';

// Ensure foreground notifications present a banner and sound
if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignore in unsupported environments
  }
}

/**
 * Configure Android notification channels and base handler
 */
export async function initNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Daily Expense Reminders',
        description: 'Gentle reminder pings to log daily petty spends and maintain your streak',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#6366F1',
        sound: 'default',
        enableVibrate: true,
        showBadge: false,
      });
    }
  } catch (err) {
    console.warn('Failed to init notification channels', err);
  }
}

/**
 * Request notification permissions from OS (Android 13+ POST_NOTIFICATIONS & iOS)
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch (err) {
    console.warn('Error requesting notification permissions', err);
    return false;
  }
}

/**
 * Schedule recurring daily reminders based on user preference
 */
export async function configureReminders(
  frequency: ReminderFrequency
): Promise<{ success: boolean; scheduledCount: number; permissionDenied?: boolean }> {
  if (Platform.OS === 'web') {
    return { success: true, scheduledCount: 0 };
  }

  try {
    await initNotifications();

    // If turned off, cancel all and return
    if (frequency === 'off') {
      await Notifications.cancelAllScheduledNotificationsAsync();
      return { success: true, scheduledCount: 0 };
    }

    // Verify / request permissions
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      // Clear pending since user denied or hasn't granted
      await Notifications.cancelAllScheduledNotificationsAsync();
      return { success: false, scheduledCount: 0, permissionDenied: true };
    }

    // Clear previously scheduled notifications to prevent duplicates
    await Notifications.cancelAllScheduledNotificationsAsync();

    let scheduledCount = 0;

    if (frequency === '3x_daily') {
      // 1. Morning Coffee / Chai at 11:00 AM
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Morning Tea & Snacks Hisab ☕',
          body: 'Grabbed coffee, tea, or a morning snack? 1 tap to keep your daily runway on point.',
          sound: true,
          data: { screen: 'home' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 11,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount++;

      // 2. Afternoon Lunch & Commute at 3:00 PM (15:00)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Midday Spends & Commute 🍛',
          body: 'Did you pay for lunch, metro, or auto? Tap to record before you forget.',
          sound: true,
          data: { screen: 'home' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 15,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount++;

      // 3. Evening 30-sec Wrap-up at 9:00 PM (21:00)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Daily Hisab Wrap-Up 🌙',
          body: 'Take 15 seconds to wrap up today’s spends and protect your streak!',
          sound: true,
          data: { screen: 'evening_sweep' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 21,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount++;
    } else if (frequency === 'evening_only') {
      // 1x Evening 30-sec Wrap-up at 9:00 PM (21:00)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Daily Hisab Wrap-Up 🌙',
          body: 'Take 15 seconds to wrap up today’s spends and protect your streak!',
          sound: true,
          data: { screen: 'evening_sweep' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 21,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
      scheduledCount++;
    }

    return { success: true, scheduledCount };
  } catch (err) {
    console.error('Failed to configure reminders', err);
    return { success: false, scheduledCount: 0 };
  }
}

/**
 * Fires an instant test notification to verify delivery on the user's phone
 */
export async function sendTestNotificationNow(): Promise<{
  success: boolean;
  permissionDenied?: boolean;
}> {
  if (Platform.OS === 'web') {
    return { success: false };
  }

  try {
    await initNotifications();

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) {
      return { success: false, permissionDenied: true };
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⚡ HisabKitab Test Reminder',
        body: 'Notifications are working! You will receive gentle reminders at 11am, 3pm & 9pm.',
        sound: true,
        data: { screen: 'evening_sweep' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        channelId: CHANNEL_ID,
      },
    });

    return { success: true };
  } catch (err) {
    console.error('Failed to send test notification', err);
    return { success: false };
  }
}
