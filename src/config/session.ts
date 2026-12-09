import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const KEY = "foodhub_session";

export const saveSession = async (data: {
  token: string;
  user: unknown;
}): Promise<void> => {
  try {
    const raw = JSON.stringify(data);
    if (Platform.OS === "web") {
      window.sessionStorage.setItem(KEY, raw);
      return;
    }
    await AsyncStorage.setItem(KEY, raw);
  } catch (e) {
    // ignore
  }
};

export const loadSession = async (): Promise<{
  token: string;
  user: any;
} | null> => {
  try {
    if (Platform.OS === "web") {
      // Remove the login saved by earlier versions without restoring it.
      void AsyncStorage.removeItem(KEY).catch(() => {});
      const raw = window.sessionStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    }
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
};

export const clearSession = async (): Promise<void> => {
  try {
    if (Platform.OS === "web") {
      window.sessionStorage.removeItem(KEY);
      return;
    }
    await AsyncStorage.removeItem(KEY);
  } catch (e) {
    // ignore
  }
};
