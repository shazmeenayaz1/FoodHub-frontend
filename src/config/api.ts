import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 9000;

const getDevHost = (): string | null => {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    Constants.manifest2?.extra?.expoClient?.hostUri;

  if (!hostUri) return null;

  return hostUri.split(":")[0];
};

const isDevMode = (): boolean =>
  typeof __DEV__ !== "undefined" ? __DEV__ : process.env.NODE_ENV !== "production";

const getLocalDevUrl = (): string => {
  const devOverride = process.env.EXPO_PUBLIC_DEV_API_URL?.trim();
  if (devOverride) {
    return devOverride.replace(/\/+$/, "");
  }

  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.hostname) {
    return `http://${window.location.hostname}:${API_PORT}`;
  }

  const devHost = getDevHost();
  if (devHost) {
    return `http://${devHost}:${API_PORT}`;
  }

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${API_PORT}`;
  }

  return `http://localhost:${API_PORT}`;
};

const getBaseUrl = (): string => {
  // In local development, connect to the local dev backend unless explicitly overridden
  // via EXPO_PUBLIC_DEV_API_URL so production EXPO_PUBLIC_API_URL in .env does not hijack dev.
  if (isDevMode()) {
    return getLocalDevUrl();
  }

  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, "");
  }

  return getLocalDevUrl();
};

export const API_BASE_URL = getBaseUrl();

export const API_PATHS = {
  banners: {
    list: "/banners/get",
    create: "/banners/create",
    update: (id: string) => `/banners/update/${id}`,
    delete: (id: string) => `/banners/${id}`,
  },
  categories: {
    list: "/categories/get",
    create: "/categories/create",
    update: (id: string) => `/categories/update/${id}`,
    delete: (id: string) => `/categories/${id}`,
  },
  products: {
    list: "/products/get",
    detail: (id: string) => `/products/${id}`,
    create: "/products/create",
    update: (id: string) => `/products/update/${id}`,
    delete: (id: string) => `/products/${id}`,
  },
  auth: {
    register: "/auth/register",
    verify: "/auth/verify",
    resendVerify: "/auth/resend-verify",
    login: "/auth/login",
    forgot: "/auth/forgot",
    reset: "/auth/reset",
    update: "/auth/update",
  },
  orders: {
    create: "/orders/create",
    my: "/orders/my",
    detail: (id: string) => `/orders/${id}`,
    status: (id: string) => `/orders/${id}/status`,
  },
  admin: {
    maintenance: "/admin/maintenance",
    stats: "/admin/stats",
    orders: "/admin/orders",
    updateStatus: (id: string) => `/admin/orders/${id}/status`,
  },
  chat: {
    messages: "/chat/messages",
  },
} as const;

export const buildApiUrl = (path: string) => `${API_BASE_URL}${path}`;

export interface ApiResult<T = any> {
  success: boolean;
  message?: string;
  token?: string;
  data?: T;
}

/** JSON POST helper with optional Bearer token. Throws Error(message) on failure. */
export const apiPost = async <T = any>(
  path: string,
  body: any,
  token?: string
): Promise<ApiResult<T>> => {
  const res = await fetch(buildApiUrl(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: ApiResult<T> = { success: false };
  try {
    json = text ? (JSON.parse(text) as ApiResult<T>) : { success: false };
  } catch {
    throw new Error("Server returned an invalid response. Please try again.");
  }
  if (!res.ok) {
    throw new Error(json?.message || "Something went wrong");
  }
  return json;
};

/** JSON PATCH helper with optional Bearer token. Throws Error(message) on failure. */
export const apiPatch = async <T = any>(
  path: string,
  body: any,
  token?: string,
  signal?: AbortSignal
): Promise<ApiResult<T>> => {
  const res = await fetch(buildApiUrl(path), {
    method: "PATCH",
    signal,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: ApiResult<T> = { success: false };
  try {
    json = text ? (JSON.parse(text) as ApiResult<T>) : { success: false };
  } catch {
    throw new Error("Server returned an invalid response. Please try again.");
  }
  if (!res.ok) {
    throw new Error(json?.message || "Something went wrong");
  }
  return json;
};

/** JSON GET helper with optional Bearer token. Throws Error(message) on failure. */
export const apiGet = async <T = any>(
  path: string,
  token?: string,
  signal?: AbortSignal
): Promise<ApiResult<T>> => {
  const res = await fetch(buildApiUrl(path), {
    method: "GET",
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const text = await res.text();
  let json: ApiResult<T> = { success: false };
  try {
    json = text ? (JSON.parse(text) as ApiResult<T>) : { success: false };
  } catch {
    throw new Error("Server returned an invalid response. Please try again.");
  }
  if (!res.ok) {
    throw new Error(json?.message || "Something went wrong");
  }
  return json;
};

/**
 * Multipart upload helper (for profile images / admin create+edit).
 * Defaults to POST; pass "PUT" for editing. Throws Error(message) on failure.
 */
export const apiUpload = async <T = any>(
  path: string,
  formData: FormData,
  token?: string,
  method: "POST" | "PUT" | "PATCH" = "POST"
): Promise<ApiResult<T>> => {
  const res = await fetch(buildApiUrl(path), {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const text = await res.text();
  let json: ApiResult<T> = { success: false };
  try {
    json = text ? (JSON.parse(text) as ApiResult<T>) : { success: false };
  } catch {
    throw new Error("Server returned an invalid response. Please try again.");
  }
  if (!res.ok) {
    throw new Error(json?.message || "Something went wrong");
  }
  return json;
};

export const api = {
  banners: {
    getAll: () => buildApiUrl(API_PATHS.banners.list),
    create: () => buildApiUrl(API_PATHS.banners.create),
    delete: (id: string) => buildApiUrl(API_PATHS.banners.delete(id)),
  },
  categories: {
    getAll: () => buildApiUrl(API_PATHS.categories.list),
    create: () => buildApiUrl(API_PATHS.categories.create),
    delete: (id: string) => buildApiUrl(API_PATHS.categories.delete(id)),
  },
  products: {
    getAll: () => buildApiUrl(API_PATHS.products.list),
    getById: (id: string) => buildApiUrl(API_PATHS.products.detail(id)),
    create: () => buildApiUrl(API_PATHS.products.create),
    delete: (id: string) => buildApiUrl(API_PATHS.products.delete(id)),
  },
  admin: {
    getStats: () => buildApiUrl(API_PATHS.admin.stats),
    getOrders: () => buildApiUrl(API_PATHS.admin.orders),
  },
};
