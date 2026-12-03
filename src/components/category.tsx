import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { fetchCategories } from "@/store/slices/categorySlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { Category as CategoryType } from "@/store/types";
import { getDirectImageUrl, getImageUrl } from "@/config/image";
import { useThemeColors } from "@/config/theme";

const STALE_MS = 30_000;

const FOOD_FALLBACKS: Record<string, string> = {
  default:
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=65&fm=jpg&fit=crop",
  burger:
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=65&fm=jpg&fit=crop",
  pizza:
    "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=65&fm=jpg&fit=crop",
  sandw:
    "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&q=65&fm=jpg&fit=crop",
  taco:
    "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=400&q=65&fm=jpg&fit=crop",
  fry:
    "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=65&fm=jpg&fit=crop",
  chicken:
    "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=400&q=65&fm=jpg&fit=crop",
  pasta:
    "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400&q=65&fm=jpg&fit=crop",
  shake:
    "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=400&q=65&fm=jpg&fit=crop",
  dessert:
    "https://images.unsplash.com/photo-1551024506-0bccd828d307?w=400&q=65&fm=jpg&fit=crop",
  bbq:
    "https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=65&fm=jpg&fit=crop",
  salad:
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=65&fm=jpg&fit=crop",
};

function getFallbackImage(name: string): string {
  const lower = name?.toLowerCase() ?? "";
  for (const key of Object.keys(FOOD_FALLBACKS)) {
    if (key !== "default" && lower.includes(key)) return FOOD_FALLBACKS[key];
  }
  return FOOD_FALLBACKS.default;
}

function CategoryItem({
  item,
  selected,
  onPress,
}: {
  item: CategoryType;
  selected: boolean;
  onPress?: () => void;
}) {
  const theme = useThemeColors();
  const [useDirect, setUseDirect] = useState(false);
  const fallback = getFallbackImage(item.name ?? "");
  const rawUri = item.image && item.image.startsWith("http") ? item.image : fallback;
  const isFallbackItem = item._id.startsWith("fallback-");
  const imageUri =
    useDirect || isFallbackItem
      ? getDirectImageUrl(rawUri, 400)
      : getImageUrl(rawUri, 400);

  return (
    <TouchableOpacity
      style={styles.item}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View
        style={[
          styles.imageWrapper,
          selected && { borderColor: "#ff6600", borderWidth: 3 },
        ]}
      >
        <Image
          source={{ uri: imageUri }}
          style={styles.image}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={imageUri}
          transition={0}
          priority="high"
          onError={() => {
            if (!useDirect) setUseDirect(true);
          }}
        />
      </View>
      <Text
        style={[
          styles.text,
          { color: selected ? "#ff6600" : theme.text },
        ]}
        numberOfLines={2}
      >
        {item.name}
      </Text>
    </TouchableOpacity>
  );
}

export default function Category({
  selectedCategoryId,
  onSelectCategory,
}: {
  selectedCategoryId?: string | null;
  onSelectCategory?: (category: CategoryType) => void;
}) {
  const dispatch = useAppDispatch();
  const { items, loading, error, lastFetched } = useAppSelector(
    (state) => state.category
  );

  useFocusEffect(
    useCallback(() => {
      if (items.length === 0 || Date.now() - lastFetched > STALE_MS) {
        dispatch(fetchCategories());
      }
    }, [dispatch, items.length, lastFetched])
  );

  if (loading && items.length === 0)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="small" color="#ff6600" />
      </View>
    );

  if (error)
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  if (items.length === 0) return null;

  return (
    <FlatList
      data={items}
      horizontal
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={5}
      keyExtractor={(item) => item._id}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 6 }}
      renderItem={({ item }) => (
        <CategoryItem
          item={item}
          selected={selectedCategoryId === item._id}
          onPress={() => onSelectCategory?.(item)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    height: 100,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: { color: "red", fontSize: 14 },
  item: {
    width: 80,
    alignItems: "center",
    marginHorizontal: 5,
  },
  imageWrapper: {
    width: 68,
    height: 68,
    borderRadius: 34,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#9ca3af",
    backgroundColor: "#e5e7eb",
    elevation: 2,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  text: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: "700",
    color: "#1f2937",
    textAlign: "center",
    lineHeight: 14,
  },
});
