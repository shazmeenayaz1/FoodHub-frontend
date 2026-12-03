import { Image } from "expo-image";
import { API_BASE_URL } from "@/config/api";

export type ImageWidth = 200 | 400 | 720;

/**
 * Returns a size-optimized direct CDN URL (Unsplash / Cloudinary).
 */
export function getDirectImageUrl(
  uri: string | null | undefined,
  width: ImageWidth = 400
): string {
  if (!uri) return "";

  if (uri.includes("images.unsplash.com/photo-")) {
    const idMatch = uri.match(/images\.unsplash\.com\/(photo-[^?]+)/);
    if (idMatch) {
      const q = width >= 720 ? 72 : 65;
      return `https://images.unsplash.com/${idMatch[1]}?w=${width}&q=${q}&fm=jpg&fit=crop`;
    }
  }

  if (uri.includes("res.cloudinary.com/") && uri.includes("/image/upload/")) {
    let url = uri.startsWith("http://")
      ? uri.replace("http://", "https://")
      : uri;

    const marker = "/image/upload/";
    const idx = url.indexOf(marker) + marker.length;
    const rest = url.slice(idx);

    const alreadyTransformed =
      /^f_auto,q_auto[^/]*\//.test(rest) || /^w_\d+/.test(rest);

    if (!alreadyTransformed) {
      const qParam = width >= 720 ? "q_auto:good" : "q_auto:eco";
      url = `${url.slice(0, idx)}f_auto,${qParam},w_${width}/${rest}`;
    }
    return url;
  }

  return uri;
}

const isCacheableRemoteCdn = (uri: string): boolean =>
  uri.includes("images.unsplash.com/") || uri.includes("res.cloudinary.com/");

/**
 * Returns an optimized image URL routed through the local backend disk cache
 * when available for instant (<5ms) delivery, or direct CDN URL for local/fallback URIs.
 */
export function getImageUrl(
  uri: string | null | undefined,
  width: ImageWidth = 400,
  useLocalCache = true
): string {
  if (!uri) return "";

  if (
    uri.startsWith("file://") ||
    uri.startsWith("blob:") ||
    uri.startsWith("data:") ||
    uri.startsWith(API_BASE_URL)
  ) {
    return uri;
  }

  if (useLocalCache && isCacheableRemoteCdn(uri)) {
    return `${API_BASE_URL}/media?url=${encodeURIComponent(uri)}&w=${width}`;
  }

  return getDirectImageUrl(uri, width);
}

/**
 * Same as getImageUrl but always returns a safe fallback when the uri is empty.
 */
export function resolveImage(
  uri: string | null | undefined,
  fallback: string,
  width: ImageWidth = 400
): string {
  const resolved = getImageUrl(uri, width);
  return resolved || getImageUrl(fallback, width);
}

/**
 * Preloads an array of image URLs into expo-image memory+disk cache in the background.
 */
export function prefetchImages(urls: string[]): void {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  if (unique.length === 0) return;
  try {
    Image.prefetch(unique, "memory-disk").catch(() => {});
  } catch {
    // ignore prefetch errors
  }
}
