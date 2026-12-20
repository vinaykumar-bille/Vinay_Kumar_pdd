import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'mediflow_jwt_token';
const USER_KEY = 'mediflow_active_user';

const canUseSecureStore = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return false;
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
};

export const saveSession = async (token: string, userJson: string): Promise<void> => {
  try {
    if (await canUseSecureStore()) {
      await SecureStore.setItemAsync(TOKEN_KEY, token, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      await SecureStore.setItemAsync(USER_KEY, userJson, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    }
  } catch (err) {
    console.warn('SecureStore saveSession failed:', err);
  }
};

export const loadSession = async (): Promise<{ token: string | null; userJson: string | null }> => {
  try {
    if (await canUseSecureStore()) {
      const [token, userJson] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        SecureStore.getItemAsync(USER_KEY),
      ]);
      return { token, userJson };
    }
  } catch (err) {
    console.warn('SecureStore loadSession failed:', err);
  }
  return { token: null, userJson: null };
};

export const clearSession = async (): Promise<void> => {
  try {
    if (await canUseSecureStore()) {
      await Promise.all([
        SecureStore.deleteItemAsync(TOKEN_KEY),
        SecureStore.deleteItemAsync(USER_KEY),
      ]);
    }
  } catch (err) {
    console.warn('SecureStore clearSession failed:', err);
  }
};
