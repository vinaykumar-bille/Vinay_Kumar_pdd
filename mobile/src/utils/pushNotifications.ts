import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import mobileApi from '../services/api';

// Configure foreground notification presentation safely
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let cachedPushToken: string | null = null;

/**
 * Registers the current physical device for native Expo Push Notifications
 * and sends the token to the MediFlow AI backend (`POST /api/notifications/device-token`).
 * Safely no-ops on simulators, inside Expo Go (Android SDK 53+ remote push restriction),
 * or while `app.json` still holds the placeholder `projectId`.
 */
export async function registerForPushNotificationsAsync(): Promise<{
  status: 'REGISTERED' | 'SKIPPED_SIMULATOR' | 'SKIPPED_EXPO_GO' | 'SKIPPED_PROJECT_ID' | 'DENIED' | 'UNAVAILABLE';
  token?: string;
}> {
  try {
    if (!Device.isDevice) {
      return { status: 'SKIPPED_SIMULATOR' };
    }

    // Expo Go on Android SDK 53+ does not support remote push token acquisition
    if (Constants.appOwnership === 'expo' && Platform.OS === 'android') {
      return { status: 'SKIPPED_EXPO_GO' };
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('appointments', {
        name: 'Appointment Reminders',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#087F8C',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      return { status: 'DENIED' };
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId;

    if (!projectId || projectId === 'mediflow-ai-prod') {
      return { status: 'SKIPPED_PROJECT_ID' };
    }

    const tokenRes = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenRes.data;
    if (!token) {
      return { status: 'UNAVAILABLE' };
    }

    await mobileApi.notifications.registerDeviceToken(token, Platform.OS);
    cachedPushToken = token;
    return { status: 'REGISTERED', token };
  } catch {
    return { status: 'UNAVAILABLE' };
  }
}

export async function unregisterPushNotificationsAsync(): Promise<void> {
  if (!cachedPushToken) return;
  const tokenToRemove = cachedPushToken;
  cachedPushToken = null;
  try {
    await mobileApi.notifications.unregisterDeviceToken(tokenToRemove);
  } catch {
    // Non-fatal during logout
  }
}
