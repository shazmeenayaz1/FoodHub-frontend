import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Dimensions,
  useWindowDimensions,
  Image as RNImage,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as ImageManipulator from "expo-image-manipulator";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchBanners } from "@/store/slices/bannerSlice";
import { fetchCategories } from "@/store/slices/categorySlice";
import { fetchProducts } from "@/store/slices/productSlice";
import { apiGet, apiUpload, API_PATHS } from "@/config/api";
import { pickImage, appendImageToFormData } from "@/config/upload";
import { showToast } from "@/config/toast";

type AddType = "product" | "category" | "banner";

const ADD_PATHS: Record<AddType, string> = {
  product: API_PATHS.products.create,
  category: API_PATHS.categories.create,
  banner: API_PATHS.banners.create,
};

/**
 * Crop an image to the visible frame for the given aspect/zoom/offset.
 * Returns a new cropped file URI (or the original URI on failure).
 * Used by the Adjust editor (Apply) and the quick "Center" action.
 */
const cropImage = (
  uri: string,
  aspect: [number, number],
  zoom: number,
  offset: { x: number; y: number },
  frameSize?: { w: number; h: number }
): Promise<string> => {
  return new Promise((resolve) => {
    RNImage.getSize(
      uri,
      async (w, h) => {
        const { width: screenW } = Dimensions.get("window");
        const frameW = frameSize?.w ?? Math.min(screenW - 48, 340);
        const frameH =
          frameSize?.h ?? Math.round((frameW * aspect[1]) / aspect[0]);
        const cover = Math.max(frameW / w, frameH / h);
        const scale = cover * zoom;
        const dispW = w * scale;
        const dispH = h * scale;
        const maxFx = Math.max(0, dispW - frameW);
        const maxFy = Math.max(0, dispH - frameH);
        // IMPORTANT: the offset is SUBTRACTED here (not added). Dragging the
        // image right/down in the editor shows content shifted left/up, so the
        // visible frame maps to sourceX = center - offset. Using "+ offset"
        // crops the OPPOSITE side — the picture then looks unchanged/wrong.
        const fx = Math.max(
          0,
          Math.min((dispW - frameW) / 2 - offset.x, maxFx)
        );
        const fy = Math.max(
          0,
          Math.min((dispH - frameH) / 2 - offset.y, maxFy)
        );
        const sx = Math.max(0, Math.floor(fx / scale));
        const sy = Math.max(0, Math.floor(fy / scale));
        const sw = Math.max(1, Math.floor(Math.min(w - sx, frameW / scale)));
        const sh = Math.max(1, Math.floor(Math.min(h - sy, frameH / scale)));
        try {
          const res = await ImageManipulator.manipulateAsync(
            uri,
            [{ crop: { originX: sx, originY: sy, width: sw, height: sh } }],
            { compress: 0.9, format: ImageManipulator.SaveFormat.JPEG }
          );
          resolve(res.uri);
        } catch (e) {
          resolve(uri);
        }
      },
      () => resolve(uri)
    );
  });
};

/* ------------------------------------------------------------------ */
/* Pan/Zoom image editor — drag the image up/down/left/right + zoom,   */
/* then crop it to exactly the visible frame and return the new file.  */
/* ------------------------------------------------------------------ */
function ImageEditorModal({
  visible,
  uri,
  aspect,
  onClose,
  onApply,
}: {
  visible: boolean;
  uri: string | null;
  aspect: [number, number];
  onClose: () => void;
  onApply: (croppedUri: string) => void;
}) {
  const { width: screenW } = useWindowDimensions();
  const frameW = Math.min(screenW - 48, 340);
  const frameH = Math.round((frameW * aspect[1]) / aspect[0]);

  const naturalRef = useRef({ w: 0, h: 0 });
  const zoomRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [applying, setApplying] = useState(false);

  const clampOffset = (z: number, off: { x: number; y: number }) => {
    const n = naturalRef.current;
    if (!n.w || !n.h) return off;
    const cover = Math.max(frameW / n.w, frameH / n.h);
    const dispW = n.w * cover * z;
    const dispH = n.h * cover * z;
    const minX = (frameW - dispW) / 2;
    const maxX = (dispW - frameW) / 2;
    const minY = (frameH - dispH) / 2;
    const maxY = (dispH - frameH) / 2;
    return {
      x: Math.max(minX, Math.min(off.x, maxX)),
      y: Math.max(minY, Math.min(off.y, maxY)),
    };
  };

  const changeZoom = (delta: number) => {
    const nz = Math.max(
      1,
      Math.min(5, Math.round((zoomRef.current + delta) * 10) / 10)
    );
    zoomRef.current = nz;
    setZoom(nz);
    const clamped = clampOffset(nz, offsetRef.current);
    offsetRef.current = clamped;
    setOffset(clamped);
  };

  const reset = () => {
    zoomRef.current = 1;
    setZoom(1);
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  };

  // Re-center the image inside the frame while keeping the current zoom.
  const center = () => {
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  };

  // Manual drag handlers (web = mouse, native = touch).
  const beginDrag = (x: number, y: number) => {
    dragRef.current = {
      startX: x,
      startY: y,
      origX: offsetRef.current.x,
      origY: offsetRef.current.y,
    };
  };
  const moveDrag = (x: number, y: number) => {
    const d = dragRef.current;
    if (!d) return;
    const clamped = clampOffset(zoomRef.current, {
      x: d.origX + (x - d.startX),
      y: d.origY + (y - d.startY),
    });
    offsetRef.current = clamped;
    setOffset(clamped);
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  // Reset + measure the real image size whenever a new image is opened.
  // (expo-image's onLoad doesn't report dimensions on web, so use
  // RNImage.getSize which works on both native and web.)
  useEffect(() => {
    naturalRef.current = { w: 0, h: 0 };
    setNatural({ w: 0, h: 0 });
    zoomRef.current = 1;
    setZoom(1);
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
    if (!uri) return;
    RNImage.getSize(
      uri,
      (w, h) => {
        naturalRef.current = { w, h };
        setNatural({ w, h });
      },
      () => {
        // Ignore — the expo-image onLoad below is a secondary fallback.
      }
    );
  }, [uri]);

  const apply = async () => {
    if (!uri) return;
    setApplying(true);
    try {
      const cropped = await cropImage(uri, aspect, zoomRef.current, offset);
      onApply(cropped);
    } catch (e) {
      onApply(uri); // fall back to the original on failure
    } finally {
      setApplying(false);
    }
  };

  const cover =
    natural.w && natural.h
      ? Math.max(frameW / natural.w, frameH / natural.h)
      : 1;
  const dispW = natural.w ? natural.w * cover * zoom : frameW;
  const dispH = natural.h ? natural.h * cover * zoom : frameH;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.editorOverlay}>
        <View style={styles.editorCard}>
          <Text style={styles.editorTitle}>Adjust Image</Text>
          <Text style={styles.editorHint}>Drag to move · zoom to fit</Text>

          <View
            style={[styles.editorFrame, { width: frameW, height: frameH }]}
            {...(Platform.OS === "web"
              ? {
                  onMouseDown: (e: any) => {
                    e.preventDefault?.();
                    beginDrag(e.nativeEvent.pageX, e.nativeEvent.pageY);
                  },
                  onMouseMove: (e: any) =>
                    moveDrag(e.nativeEvent.pageX, e.nativeEvent.pageY),
                  onMouseUp: endDrag,
                  onMouseLeave: endDrag,
                }
              : {
                  onTouchStart: (e: any) => {
                    const t = e.nativeEvent.touches?.[0];
                    beginDrag(
                      t ? t.pageX : e.nativeEvent.pageX,
                      t ? t.pageY : e.nativeEvent.pageY
                    );
                  },
                  onTouchMove: (e: any) => {
                    const t = e.nativeEvent.touches?.[0];
                    moveDrag(
                      t ? t.pageX : e.nativeEvent.pageX,
                      t ? t.pageY : e.nativeEvent.pageY
                    );
                  },
                  onTouchEnd: endDrag,
                  onTouchCancel: endDrag,
                })}
          >
            {uri && natural.w ? (
              <Image
                source={{ uri }}
                style={{
                  position: "absolute",
                  left: frameW / 2,
                  top: frameH / 2,
                  width: dispW,
                  height: dispH,
                  transform: [
                    { translateX: -dispW / 2 + offset.x },
                    { translateY: -dispH / 2 + offset.y },
                  ],
                }}
                contentFit="cover"
                transition={0}
                onLoad={(e) => {
                  const w = e.source?.width;
                  const h = e.source?.height;
                  if (w && h) {
                    naturalRef.current = { w, h };
                    setNatural({ w, h });
                  }
                }}
              />
            ) : (
              <ActivityIndicator color="#fff" />
            )}
          </View>

          {/* Zoom */}
          <View style={styles.editorZoomRow}>
            <TouchableOpacity
              style={styles.editorIconBtn}
              onPress={() => changeZoom(-0.2)}
              hitSlop={6}
            >
              <Ionicons name="remove" size={22} color="#fff" />
            </TouchableOpacity>
            <Text style={styles.editorZoomText}>
              {Math.round(zoom * 100)}%
            </Text>
            <TouchableOpacity
              style={styles.editorIconBtn}
              onPress={() => changeZoom(0.2)}
              hitSlop={6}
            >
              <Ionicons name="add" size={22} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Center / Reset */}
          <View style={styles.editorQuickRow}>
            <TouchableOpacity style={styles.editorQuickBtn} onPress={center}>
              <Ionicons name="locate-outline" size={15} color="#111111" />
              <Text style={styles.editorQuickText}>Center</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.editorQuickBtn} onPress={reset}>
              <Ionicons name="refresh-outline" size={15} color="#111111" />
              <Text style={styles.editorQuickText}>Reset</Text>
            </TouchableOpacity>
          </View>

          {/* Actions */}
          <View style={styles.editorFooter}>
            <TouchableOpacity
              style={[styles.editorBtn, styles.editorBtnCancel]}
              onPress={onClose}
            >
              <Text style={[styles.editorBtnText, styles.editorBtnTextDark]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.editorBtn, styles.editorBtnApply]}
              onPress={apply}
              disabled={applying}
            >
              {applying ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.editorBtnText}>Apply</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export default function AdminAdd() {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);
  const params = useLocalSearchParams<{ type?: string; id?: string }>();
  const type: AddType =
    params.type === "category" || params.type === "banner"
      ? params.type
      : "product";
  const id = params.id;
  const isEdit = !!id;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const originalStock = useRef<number | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [categoryStatus, setCategoryStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  // Inline image editor state (drag + zoom on the preview tile).
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [tile, setTile] = useState({ w: 0, h: 0 });
  const naturalRef = useRef({ w: 0, h: 0 });
  const zoomRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const initRef = useRef(false);

  const aspect: [number, number] = type === "banner" ? [16, 9] : [1, 1];

  const title = `${isEdit ? "Edit" : "Add"} ${
    type === "product"
      ? "Product"
      : type === "category"
      ? "Category"
      : "Banner"
  }`;

  const loadCategories = useCallback(async () => {
    setCategoryStatus("loading");
    try {
      const response = await apiGet<any[]>(API_PATHS.categories.list);
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("Categories could not be loaded");
      }
      setCategories(response.data);
      setCategoryStatus("ready");
    } catch {
      setCategoryStatus("error");
    }
  }, []);

  useEffect(() => {
    if (type === "product") {
      void loadCategories();
    }
  }, [type, loadCategories]);

  // Edit mode — load the existing item and prefill the form.
  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        let item: any = null;
        if (type === "product") {
          const res = await apiGet<any>(API_PATHS.products.detail(id));
          item = res.data;
        } else {
          const listPath =
            type === "category"
              ? API_PATHS.categories.list
              : API_PATHS.banners.list;
          const res = await apiGet<any>(listPath);
          item = (res.data ?? []).find((x: any) => x._id === id) ?? null;
        }
        if (!item) {
          showToast("Item not found", "error");
          router.back();
          return;
        }
        setName(item.name ?? item.title ?? "");
        setDescription(item.description ?? "");
        setPrice(item.price != null ? String(item.price) : "");
        originalStock.current = Number(item.stock ?? 0);
        setStock(String(originalStock.current));
        setCategoryId(
          typeof item.category === "object" && item.category
            ? item.category._id
            : item.category
            ? String(item.category)
            : null
        );
        setLink(item.link ?? "");
        setExistingImage(item.image ?? item.images?.[0] ?? null);
      } catch (e: any) {
        showToast(e?.message || "Could not load item", "error");
        if (router.canGoBack()) router.back();
        else router.replace("/admin");
      } finally {
        setLoading(false);
      }
    })();
  }, [id, type]);

  const chooseImage = async () => {
    // Pick the FULL original (no native crop) so the user can pan/zoom freely.
    const uri = await pickImage({ aspect, allowsEditing: false });
    if (uri) {
      initRef.current = false;
      setImage(uri);
      resetEditor();
      measureNatural(uri);
    }
  };

  const resetEditor = () => {
    zoomRef.current = 1;
    setZoom(1);
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  };

  const centerEditor = () => {
    offsetRef.current = { x: 0, y: 0 };
    setOffset({ x: 0, y: 0 });
  };

  // Measure the real pixel size of the picked image (works on web + native).
  const measureNatural = (uri: string) => {
    naturalRef.current = { w: 0, h: 0 };
    setNatural({ w: 0, h: 0 });
    RNImage.getSize(
      uri,
      (w, h) => {
        naturalRef.current = { w, h };
        setNatural({ w, h });
      },
      () => {}
    );
  };

  const clampOffset = (z: number, off: { x: number; y: number }) => {
    const n = naturalRef.current;
    const fw = tile.w;
    const fh = tile.h;
    if (!n.w || !n.h || !fw || !fh) return off;
    const cover = Math.max(fw / n.w, fh / n.h);
    const dispW = n.w * cover * z;
    const dispH = n.h * cover * z;
    const minX = (fw - dispW) / 2;
    const maxX = (dispW - fw) / 2;
    const minY = (fh - dispH) / 2;
    const maxY = (dispH - fh) / 2;
    return {
      x: Math.max(minX, Math.min(off.x, maxX)),
      y: Math.max(minY, Math.min(off.y, maxY)),
    };
  };

  const changeZoom = (delta: number) => {
    const nz = Math.max(
      1,
      Math.min(5, Math.round((zoomRef.current + delta) * 10) / 10)
    );
    zoomRef.current = nz;
    setZoom(nz);
    const clamped = clampOffset(nz, offsetRef.current);
    offsetRef.current = clamped;
    setOffset(clamped);
  };

  // Manual drag handlers (web = mouse, native = touch).
  const beginDrag = (x: number, y: number) => {
    dragRef.current = {
      startX: x,
      startY: y,
      origX: offsetRef.current.x,
      origY: offsetRef.current.y,
    };
  };
  const moveDrag = (x: number, y: number) => {
    const d = dragRef.current;
    if (!d) return;
    const clamped = clampOffset(zoomRef.current, {
      x: d.origX + (x - d.startX),
      y: d.origY + (y - d.startY),
    });
    offsetRef.current = clamped;
    setOffset(clamped);
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const dragHandlers =
    Platform.OS === "web"
      ? {
          onMouseDown: (e: any) => {
            // Prevent the browser's native image drag so moves keep firing.
            // (No setPointerCapture — it throws "no active pointer" and blocks
            // beginDrag, which silently breaks dragging.)
            e.preventDefault?.();
            e.nativeEvent?.preventDefault?.();
            const t = e.nativeEvent;
            beginDrag(t.pageX, t.pageY);
          },
          onMouseMove: (e: any) =>
            moveDrag(e.nativeEvent.pageX, e.nativeEvent.pageY),
          onMouseUp: endDrag,
          onMouseLeave: endDrag,
          onDragStart: (e: any) => e.preventDefault?.(),
        }
      : {
          onTouchStart: (e: any) => {
            const t = e.nativeEvent.touches?.[0];
            beginDrag(
              t ? t.pageX : e.nativeEvent.pageX,
              t ? t.pageY : e.nativeEvent.pageY
            );
          },
          onTouchMove: (e: any) => {
            const t = e.nativeEvent.touches?.[0];
            moveDrag(
              t ? t.pageX : e.nativeEvent.pageX,
              t ? t.pageY : e.nativeEvent.pageY
            );
          },
          onTouchEnd: endDrag,
          onTouchCancel: endDrag,
        };

  const hasFrame =
    tile.w > 0 && tile.h > 0 && natural.w > 0 && natural.h > 0;
  const cover = hasFrame
    ? Math.max(tile.w / natural.w, tile.h / natural.h)
    : 1;
  const dispW = hasFrame ? natural.w * cover * zoom : 0;
  const dispH = hasFrame ? natural.h * cover * zoom : 0;

  // Auto-zoom once so there is ALWAYS some room to drag (pan) the image.
  // (At 100% cover a square image fills the frame exactly → no pan room.)
  useEffect(() => {
    if (initRef.current) return;
    if (!tile.w || !tile.h || !natural.w || !natural.h) return;
    initRef.current = true;
    const c = Math.max(tile.w / natural.w, tile.h / natural.h);
    const dw = natural.w * c;
    const dh = natural.h * c;
    const zx = dw > tile.w ? 1 : (tile.w / dw) * 1.12;
    const zy = dh > tile.h ? 1 : (tile.h / dh) * 1.12;
    const initial = Math.max(
      1,
      Math.min(5, Math.round(Math.max(zx, zy) * 10) / 10)
    );
    zoomRef.current = initial;
    setZoom(initial);
  }, [tile, natural]);

  const validate = (): string | null => {
    if (type === "product") {
      if (!name.trim()) return "Please enter a product name";
      if (!description.trim()) return "Please enter a description";
      const p = Number(price);
      if (!price || !Number.isFinite(p) || p <= 0)
        return "Please enter a valid price";
      const s = Number(stock);
      if (!Number.isSafeInteger(s) || s < 0)
        return "Please enter a valid stock quantity";
      if (!categoryId) return "Please select a category";
    } else if (type === "category") {
      if (!name.trim()) return "Please enter a category name";
    } else {
      if (!name.trim()) return "Please enter a banner title";
      // Banner images are required by the backend model.
      if (!image && !existingImage) return "Please add a banner image";
    }
    return null;
  };

  const handleSave = async () => {
    if (savingRef.current) return;
    const error = validate();
    if (error) {
      showToast(error, "error");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      // Crop the image to EXACTLY what the user framed (drag + zoom).
      let finalImage = image;
      if (image) {
        finalImage = await cropImage(
          image,
          aspect,
          zoomRef.current,
          offsetRef.current,
          tile.w && tile.h ? { w: tile.w, h: tile.h } : undefined
        );
        setImage(finalImage);
      }

      const formData = new FormData();

      if (type === "product") {
        formData.append("name", name.trim());
        formData.append("description", description.trim());
        formData.append("price", String(Number(price)));
        if (originalStock.current !== Number(stock)) {
          formData.append("stock", String(Number(stock)));
          if (originalStock.current !== null) {
            formData.append("expectedStock", String(originalStock.current));
          }
        }
        formData.append("category", categoryId!);
        if (finalImage)
          await appendImageToFormData(formData, finalImage, "images");
      } else if (type === "category") {
        formData.append("name", name.trim());
        if (description.trim())
          formData.append("description", description.trim());
        if (finalImage)
          await appendImageToFormData(formData, finalImage, "image");
      } else {
        formData.append("title", name.trim());
        if (link.trim()) formData.append("link", link.trim());
        if (finalImage)
          await appendImageToFormData(formData, finalImage, "image");
      }

      if (isEdit) {
        await apiUpload(
          type === "product"
            ? API_PATHS.products.update(id!)
            : type === "category"
            ? API_PATHS.categories.update(id!)
            : API_PATHS.banners.update(id!),
          formData,
          token || undefined,
          "PUT"
        );
      } else {
        await apiUpload(ADD_PATHS[type], formData, token || undefined);
      }
      const itemLabel = type.charAt(0).toUpperCase() + type.slice(1);
      showToast(`${itemLabel} ${isEdit ? "updated" : "added"} successfully.`);
      if (type === "product") dispatch(fetchProducts());
      else if (type === "category") dispatch(fetchCategories());
      else dispatch(fetchBanners());
      if (router.canGoBack()) router.back();
      else router.replace("/admin");
    } catch (e: any) {
      showToast(
        e?.message || `Could not ${isEdit ? "update" : "add"} item`,
        "error"
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const label = type === "banner" ? "Title" : "Name";

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(16, insets.top + 10) }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/admin")
          }
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color="#111111" />
          <Text style={styles.loaderText}>Loading…</Text>
        </View>
      ) : (
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Inline image editor — drag the image to move it, buttons to zoom */}
        <View
          style={[styles.imageEditor, { aspectRatio: aspect[0] / aspect[1] }]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setTile({ w: width, h: height });
          }}
          {...(image ? dragHandlers : {})}
        >
          {image || existingImage ? (
            <Image
              source={{ uri: image ?? existingImage ?? undefined }}
              style={
                hasFrame
                  ? {
                      position: "absolute",
                      left: tile.w / 2,
                      top: tile.h / 2,
                      width: dispW,
                      height: dispH,
                      transform: [
                        { translateX: -dispW / 2 + offset.x },
                        { translateY: -dispH / 2 + offset.y },
                      ],
                    }
                  : { width: "100%", height: "100%" }
              }
              contentFit="cover"
              transition={0}
            />
          ) : (
            <TouchableOpacity
              style={styles.imagePickerEmpty}
              onPress={chooseImage}
              activeOpacity={0.85}
            >
              <Ionicons name="image-outline" size={38} color="#a2a2a2" />
              <Text style={styles.imagePickerText}>
                {type === "banner" ? "Add Banner Image" : "Add Image"}
              </Text>
              <Text style={styles.imagePickerHint}>
                Tap to choose from gallery
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Editing controls (only for a freshly picked image) */}
        {image ? (
          <>
            <Text style={styles.editorHintInline}>
              Drag the image to move it up/down · use buttons to zoom
            </Text>
            <View style={styles.previewActions}>
              <TouchableOpacity
                style={styles.editorIconBtnSmall}
                onPress={() => changeZoom(-0.2)}
              >
                <Ionicons name="remove" size={18} color="#fff" />
              </TouchableOpacity>
              <Text style={styles.editorZoomText}>
                {Math.round(zoom * 100)}%
              </Text>
              <TouchableOpacity
                style={styles.editorIconBtnSmall}
                onPress={() => changeZoom(0.2)}
              >
                <Ionicons name="add" size={18} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.previewActionBtn}
                onPress={centerEditor}
              >
                <Ionicons name="locate-outline" size={14} color="#111111" />
                <Text style={styles.previewActionText}>Center</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.previewActionBtn}
                onPress={resetEditor}
              >
                <Ionicons name="refresh-outline" size={14} color="#111111" />
                <Text style={styles.previewActionText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.previewActionBtn}
                onPress={chooseImage}
              >
                <Ionicons name="refresh-outline" size={14} color="#111111" />
                <Text style={styles.previewActionText}>Replace</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}

        {/* Name / Title */}
        <Text style={styles.label}>{label} *</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder={type === "banner" ? "e.g. New Combo Offer" : "Enter name"}
          placeholderTextColor="#a2a2a2"
        />

        {/* Description (product / category) */}
        {type !== "banner" && (
          <>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder={
                type === "product"
                  ? "Enter product description"
                  : "Enter category description (optional)"
              }
              placeholderTextColor="#a2a2a2"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </>
        )}

        {/* Price + Stock (product) */}
        {type === "product" && (
          <View style={styles.row}>
            <View style={styles.rowItem}>
              <Text style={styles.label}>Price (Rs.) *</Text>
              <TextInput
                style={styles.input}
                value={price}
                onChangeText={setPrice}
                placeholder="e.g. 450"
                placeholderTextColor="#a2a2a2"
                keyboardType="numeric"
              />
            </View>
            <View style={styles.rowItem}>
              <Text style={styles.label}>Stock</Text>
              <TextInput
                style={styles.input}
                value={stock}
                onChangeText={setStock}
                placeholder="e.g. 50"
                placeholderTextColor="#a2a2a2"
                keyboardType="numeric"
              />
            </View>
          </View>
        )}

        {/* Category picker (product) */}
        {type === "product" && (
          <>
            <Text style={styles.label}>Category *</Text>
            {categoryStatus === "loading" ? (
              <Text style={styles.hint}>Loading categories…</Text>
            ) : categoryStatus === "error" ? (
              <TouchableOpacity accessibilityRole="button" onPress={loadCategories}>
                <Text style={styles.categoryRetry}>Could not load categories. Tap to retry.</Text>
              </TouchableOpacity>
            ) : categories.length === 0 ? (
              <Text style={styles.hint}>
                No categories yet. Add a category first from the admin panel,
                then come back to add products.
              </Text>
            ) : (
              <View style={styles.chipWrap}>
                {categories.map((c: any) => {
                  const selected = categoryId === c._id;
                  return (
                    <TouchableOpacity
                      key={c._id}
                      style={[styles.chip, selected && styles.chipSelected]}
                      onPress={() => setCategoryId(c._id)}
                      activeOpacity={0.8}
                      accessibilityState={{ selected }}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </>
        )}

        {/* Link (banner) */}
        {type === "banner" && (
          <>
            <Text style={styles.label}>Link (optional)</Text>
            <TextInput
              style={styles.input}
              value={link}
              onChangeText={setLink}
              placeholder="https://example.com/offer"
              placeholderTextColor="#a2a2a2"
              autoCapitalize="none"
              keyboardType="url"
            />
          </>
        )}

        {/* Save button */}
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSave}
          disabled={saving || (type === "product" && categoryStatus !== "ready")}
          accessibilityState={{ busy: saving, disabled: saving || (type === "product" && categoryStatus !== "ready") }}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>{isEdit ? "Update" : "Save"}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    backgroundColor: "#000000",
    paddingTop: 50,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "800",
  },
  content: {
    padding: 20,
    paddingBottom: 50,
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  imageEditor: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 360,
    borderRadius: 16,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e7e7e7",
    userSelect: "none",
  },
  editorHintInline: {
    fontSize: 12,
    color: "#727272",
    textAlign: "center",
    marginBottom: 8,
  },
  editorIconBtnSmall: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },
  imagePickerEmpty: {
    alignItems: "center",
  },
  imagePickerText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#545454",
    marginTop: 8,
  },
  imagePickerHint: {
    fontSize: 12,
    color: "#a2a2a2",
    marginTop: 4,
  },
  cameraBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 15,
    fontWeight: "700",
    color: "#404040",
    marginBottom: 8,
    marginTop: 6,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: "#181818",
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#e7e7e7",
  },
  textArea: {
    minHeight: 90,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  rowItem: {
    flex: 1,
  },
  hint: {
    fontSize: 13,
    color: "#727272",
    backgroundColor: "#f3f3f3",
    borderRadius: 10,
    padding: 12,
    marginBottom: 18,
    lineHeight: 19,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e7e7e7",
  },
  chipSelected: {
    backgroundColor: "#111111",
    borderColor: "#111111",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#404040",
  },
  chipTextSelected: {
    color: "#fff",
  },
  categoryRetry: {
    color: "#474747",
    paddingVertical: 8,
    fontWeight: "700",
  },
  saveBtn: {
    backgroundColor: "#111111",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  saveBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
  },
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loaderText: {
    marginTop: 12,
    color: "#727272",
    fontWeight: "600",
  },
  previewActions: {
    flexDirection: "row",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 0,
    marginBottom: 18,
  },
  previewActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#111111",
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 4,
  },
  previewActionText: {
    color: "#111111",
    fontSize: 12,
    fontWeight: "800",
  },

  // Pan/zoom editor
  editorOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  editorCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
  },
  editorTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#181818",
  },
  editorHint: {
    fontSize: 12,
    color: "#727272",
    marginTop: 4,
    marginBottom: 14,
  },
  editorFrame: {
    backgroundColor: "#000",
    borderRadius: 10,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    userSelect: "none",
  },
  editorZoomRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    gap: 10,
  },
  editorIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },
  editorZoomText: {
    minWidth: 56,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "800",
    color: "#181818",
  },
  editorQuickRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 10,
  },
  editorQuickBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#111111",
    backgroundColor: "#fff",
  },
  editorQuickText: {
    color: "#111111",
    fontSize: 13,
    fontWeight: "800",
  },
  editorFooter: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginTop: 18,
  },
  editorBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  editorBtnCancel: {
    backgroundColor: "#e7e7e7",
  },
  editorBtnApply: {
    backgroundColor: "#111111",
  },
  editorBtnText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
  },
  editorBtnTextDark: {
    color: "#404040",
  },
});
