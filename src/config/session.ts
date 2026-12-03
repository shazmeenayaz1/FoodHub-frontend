import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "foodhub_session";

export const saveSession = async (data: {
  token: string;
  user: unknown;
}): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    // ignore
  }
};

export const loadSession = async (): Promise<{
  token: string;
  user: any;
} | null> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

export const clearSession = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch (e) {
    // ignore
  }
};
