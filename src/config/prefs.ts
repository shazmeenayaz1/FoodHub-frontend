import AsyncStorage from "@react-native-async-storage/async-storage";
import { Banner, CartItem, Category, Product } from "@/store/types";

const PAYMENT_KEY = "foodhub_payment";
const SETTINGS_KEY = "foodhub_settings";
const ADDRESS_KEY = "foodhub_shipping_address";
const CART_KEY = "foodhub_cart";
const FAV_KEY = "foodhub_favourites";
const CACHE_BANNERS_KEY = "foodhub_cache_banners";
const CACHE_CATEGORIES_KEY = "foodhub_cache_categories";
const CACHE_PRODUCTS_KEY = "foodhub_cache_products";

export interface SavedAddress {
  name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface AppSettings {
  notifications: boolean;
  darkMode: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  notifications: true,
  darkMode: false,
};

// --- Payment method ---
export const getPaymentMethod = async (): Promise<string> => {
  try {
    const raw = await AsyncStorage.getItem(PAYMENT_KEY);
    return raw || "Cash on Delivery";
  } catch (e) {
    return "Cash on Delivery";
  }
};

export const setPaymentMethod = async (method: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(PAYMENT_KEY, method);
  } catch (e) {
    // ignore
  }
};

// --- App settings ---
export const getAppSettings = async (): Promise<AppSettings> => {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw
      ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as AppSettings) }
      : DEFAULT_SETTINGS;
  } catch (e) {
    return DEFAULT_SETTINGS;
  }
};

export const setAppSettings = async (settings: AppSettings): Promise<void> => {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    // ignore
  }
};

// --- Shipping address ---
export const getSavedAddress = async (): Promise<SavedAddress | null> => {
  try {
    const raw = await AsyncStorage.getItem(ADDRESS_KEY);
    return raw ? (JSON.parse(raw) as SavedAddress) : null;
  } catch {
    return null;
  }
};

export const setSavedAddress = async (addr: SavedAddress): Promise<void> => {
  try {
    await AsyncStorage.setItem(ADDRESS_KEY, JSON.stringify(addr));
  } catch {
    // ignore
  }
};

// --- Cart & Favourites persistence ---
export const getSavedCart = async (): Promise<CartItem[]> => {
  try {
    const raw = await AsyncStorage.getItem(CART_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
};

export const setSavedCart = async (items: CartItem[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};

export const getSavedFavourites = async (): Promise<Product[]> => {
  try {
    const raw = await AsyncStorage.getItem(FAV_KEY);
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch {
    return [];
  }
};

export const setSavedFavourites = async (items: Product[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(FAV_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};

// --- Catalog cache (banners, categories, products) ---
export const getCachedBanners = async (): Promise<Banner[]> => {
  try {
    const raw = await AsyncStorage.getItem(CACHE_BANNERS_KEY);
    return raw ? (JSON.parse(raw) as Banner[]) : [];
  } catch {
    return [];
  }
};

export const setCachedBanners = async (items: Banner[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(CACHE_BANNERS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};

export const getCachedCategories = async (): Promise<Category[]> => {
  try {
    const raw = await AsyncStorage.getItem(CACHE_CATEGORIES_KEY);
    return raw ? (JSON.parse(raw) as Category[]) : [];
  } catch {
    return [];
  }
};

export const setCachedCategories = async (items: Category[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(CACHE_CATEGORIES_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};

export const getCachedProducts = async (): Promise<Product[]> => {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PRODUCTS_KEY);
    return raw ? (JSON.parse(raw) as Product[]) : [];
  } catch {
    return [];
  }
};

export const setCachedProducts = async (items: Product[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(CACHE_PRODUCTS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
};
