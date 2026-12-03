import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import { showAlert } from "@/config/dialog";

const MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  bmp: "image/bmp",
};

const getExtension = (uri: string): string => {
  const clean = uri.split("?")[0];
  const name = clean.split("/").pop() || "";
  const dot = name.lastIndexOf(".");
  if (dot >= 0) {
    const ext = name.slice(dot + 1).toLowerCase();
    if (ext) return ext;
  }
  return "jpg";
};

const getFilename = (uri: string): string => {
  const clean = uri.split("?")[0];
  const name = clean.split("/").pop() || "";
  if (name && /\.\w+$/.test(name)) return name;
  return `profile_${Date.now()}.${getExtension(uri)}`;
};

/**
 * Some pickers (especially the Android photo picker with cropping) return a
 * `content://` URI, which React Native's fetch CANNOT upload — the file part
 * silently ends up empty and the backend never receives an image. Copy any
 * non-`file://` URI into the app's cache directory as a real file path so the
 * multipart upload always works. (On web there is no file system, so the
 * original blob/data URI is kept and handled by appendImageToFormData.)
 */
export const normalizeForUpload = async (uri: string): Promise<string> => {
  if (Platform.OS === "web") return uri;
  if (uri.startsWith("file://")) return uri;
  try {
    if (!FileSystem.cacheDirectory) return uri;
    const ext = getExtension(uri);
    const dest = `${FileSystem.cacheDirectory}profile_${Date.now()}.${ext}`;
    await FileSystem.copyAsync({ from: uri, to: dest });
    return dest;
  } catch (e) {
    return uri; // fall back to the original URI
  }
};

/**
 * Ask permission and let the user pick an image with optional crop aspect.
 * Returns an upload-ready local URI (or null if cancelled).
 */
export const pickImage = async (
  options: {
    aspect?: [number, number];
    quality?: number;
    allowsEditing?: boolean;
  } = {}
): Promise<string | null> => {
  const permission =
    await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    showAlert(
      "Permission Needed",
      "Please allow photo access to choose an image."
    );
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: options.allowsEditing ?? true,
    aspect: options.aspect ?? [1, 1],
    quality: options.quality ?? 0.8,
    exif: false,
  });
  if (result.canceled || !result.assets?.[0]) {
    return null;
  }
  return normalizeForUpload(result.assets[0].uri);
};

/**
 * Ask permission and let the user pick a square profile image.
 * Returns an upload-ready local URI (or null if cancelled).
 */
export const pickProfileImage = async (): Promise<string | null> => {
  return pickImage({ aspect: [1, 1] });
};

const dataUriToBlob = (dataUri: string, fallbackType: string): Blob => {
  const [header, data] = dataUri.split(",");
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch?.[1] || fallbackType;
  const isBase64 = header?.includes(";base64");
  const byteString = isBase64 ? atob(data) : decodeURIComponent(data || "");
  const ab = new ArrayBuffer(byteString.length);
  const ia = new Uint8Array(ab);
  for (let i = 0; i < byteString.length; i++) {
    ia[i] = byteString.charCodeAt(i);
  }
  return new Blob([ab], { type: mime });
};

/**
 * Build the correct file part and append it to a FormData so it uploads to
 * the backend on BOTH native and web:
 * - Native: `{ uri, name, type }` (React Native FormData convention)
 * - Web:    a real `File`/`Blob` (browser FormData rejects { uri, name, type })
 */
export const appendImageToFormData = async (
  formData: FormData,
  uri: string,
  fieldName = "image"
): Promise<void> => {
  const cleanUri = uri.split("?")[0];
  const filename = getFilename(uri);
  const ext = getExtension(uri);
  const type = MIME_TYPES[ext] ?? "image/jpeg";

  if (Platform.OS === "web") {
    // Web: fetch the blob/data URI and append as a File.
    try {
      const blob = await (await fetch(uri)).blob();
      formData.append(fieldName, new File([blob], filename, { type }) as any);
    } catch {
      if (uri.startsWith("data:")) {
        const blob = dataUriToBlob(uri, type);
        formData.append(fieldName, new File([blob], filename, { type }) as any);
      } else {
        throw new Error("Could not read selected image for upload");
      }
    }
    return;
  }

  formData.append(fieldName, {
    uri: cleanUri,
    name: filename,
    type,
  } as any);
};
