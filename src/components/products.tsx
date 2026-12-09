import React, { useCallback, useState } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { fetchProducts } from "@/store/slices/productSlice";
import { fetchBanners } from "@/store/slices/bannerSlice";
import { fetchCategories } from "@/store/slices/categorySlice";
import { toggleFavourite } from "@/store/slices/favouriteSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { getDirectImageUrl, getImageUrl } from "@/config/image";
import { useThemeColors } from "@/config/theme";
import { Category, Product } from "@/store/types";

const STALE_MS = 30_000;
const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=65&fm=jpg&fit=crop";

interface ProductsProps {
  selectedCategory?: Category | null;
  ListHeaderComponent?: React.ReactElement | null;
  listRef?: React.RefObject<FlatList<Product> | null>;
}

function ProductCard({
  item,
  isFav,
  onToggleFav,
}: {
  item: Product;
  isFav: boolean;
  onToggleFav: () => void;
}) {
  const theme = useThemeColors();
  const [useDirect, setUseDirect] = useState(false);

  const rawUri =
    item.images?.[0] && item.images[0].startsWith("http")
      ? item.images[0]
      : FALLBACK_IMG;
  const isFallbackItem = item._id.startsWith("fallback-");
  const image =
    useDirect || isFallbackItem
      ? getDirectImageUrl(rawUri, 400)
      : getImageUrl(rawUri, 400);

  const badge = item.stock <= 0
    ? "OUT OF STOCK"
    : item.discountPercent ? `${item.discountPercent}% OFF` : null;

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: theme.cardBg,
          borderColor: theme.border,
        },
      ]}
      activeOpacity={0.88}
      onPress={() =>
        router.push({
          pathname: "/productdes",
          params: { id: item._id },
        })
      }
    >
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: image }}
          style={styles.image}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={image}
          transition={0}
          priority="high"
          onError={() => {
            if (!useDirect) setUseDirect(true);
          }}
        />
      </View>

      {badge && <View
        style={[
          styles.badge,
          item.stock <= 0 && { backgroundColor: "#6b7280" },
        ]}
      >
        <Text style={styles.badgeText}>{badge}</Text>
      </View>}

      <TouchableOpacity style={styles.heart} onPress={onToggleFav}>
        <Ionicons
          name={isFav ? "heart" : "heart-outline"}
          size={18}
          color={isFav ? "#ef4444" : "#9ca3af"}
        />
      </TouchableOpacity>

      <View style={styles.content}>
        <Text numberOfLines={2} style={[styles.title, { color: theme.text }]}>
          {item.name}
        </Text>
        <View style={styles.priceRow}>
          <Text style={styles.price}>Rs. {item.salePrice ?? item.price}</Text>
          {!!item.discountPercent && <Text style={styles.originalPrice}>Rs. {item.price}</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function Products({
  selectedCategory,
  ListHeaderComponent,
  listRef,
}: ProductsProps) {
  const dispatch = useAppDispatch();
  const theme = useThemeColors();
  const { items, loading, error, lastFetched } = useAppSelector(
    (state) => state.product
  );
  const favouriteItems = useAppSelector((state) => state.favourite.items);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (items.length === 0 || Date.now() - lastFetched > STALE_MS) {
        dispatch(fetchProducts());
      }
    }, [dispatch, items.length, lastFetched])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      dispatch(fetchBanners()),
      dispatch(fetchCategories()),
      dispatch(fetchProducts()),
    ]);
    setRefreshing(false);
  }, [dispatch]);

  const filteredItems = selectedCategory
    ? items.filter((item) => {
        if (typeof item.category === "object" && item.category) {
          return (
            item.category._id === selectedCategory._id ||
            item.category.name.toLowerCase() ===
              selectedCategory.name.toLowerCase()
          );
        }
        return (
          String(item.category).toLowerCase() ===
            selectedCategory.name.toLowerCase() ||
          String(item.category) === selectedCategory._id
        );
      })
    : items;

  return (
    <FlatList
      ref={listRef}
      data={filteredItems}
      numColumns={2}
      initialNumToRender={10}
      maxToRenderPerBatch={10}
      windowSize={7}
      keyExtractor={(item) => item._id}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={ListHeaderComponent}
      columnWrapperStyle={styles.row}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[theme.accent]}
        />
      }
      ListEmptyComponent={
        loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : (
          <Text style={[styles.emptyText, { color: theme.subText }]}>
            {selectedCategory
              ? `No products in ${selectedCategory.name}`
              : "No products available"}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <ProductCard
          item={item}
          isFav={favouriteItems.some((fav) => fav._id === item._id)}
          onToggleFav={() => dispatch(toggleFavourite(item))}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 90,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    minHeight: 200,
  },
  errorText: {
    color: "#dc2626",
    fontSize: 14,
    textAlign: "center",
  },
  emptyText: {
    textAlign: "center",
    color: "#6b7280",
    marginTop: 30,
    fontSize: 15,
  },
  row: {
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  card: {
    width: "48.5%",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    marginBottom: 14,
    overflow: "hidden",
    elevation: 3,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  imageContainer: {
    width: "100%",
    height: 165,
    backgroundColor: "#e5e7eb",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  badge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "#ef4444",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: "#ffffff",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  heart: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: "#ffffff",
    padding: 5,
    borderRadius: 16,
    elevation: 2,
  },
  content: {
    padding: 10,
  },
  title: {
    fontWeight: "700",
    fontSize: 13,
    color: "#1f2937",
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
    marginTop: 6,
  },
  originalPrice: {
    color: "#737373",
    fontSize: 12,
    textDecorationLine: "line-through",
  },
  price: {
    color: "#059669",
    fontWeight: "800",
    fontSize: 14,
  },
});
