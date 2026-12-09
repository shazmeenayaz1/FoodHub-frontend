import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import BackBar from "@/components/backbar";
import {
  clearSelectedProduct,
  fetchProductById,
} from "@/store/slices/productSlice";
import { addToCart } from "@/store/slices/cartSlice";
import { toggleFavourite } from "@/store/slices/favouriteSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { getDirectImageUrl, getImageUrl } from "@/config/image";
import { showAlert } from "@/config/dialog";
import { useThemeColors } from "@/config/theme";

export default function ProductDes() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const productId = Array.isArray(id) ? id[0] : id;
  const dispatch = useAppDispatch();
  const theme = useThemeColors();
  const [useDirect, setUseDirect] = useState(false);
  const { selected, selectedLoading, selectedError, items } = useAppSelector(
    (state) => state.product
  );
  const favouriteItems = useAppSelector((state) => state.favourite.items);

  useEffect(() => {
    setUseDirect(false);
    if (productId) {
      dispatch(fetchProductById(productId));
    }

    return () => {
      dispatch(clearSelectedProduct());
    };
  }, [dispatch, productId]);

  const product =
    selected ?? items.find((p) => p._id === productId) ?? null;

  if (selectedLoading && !product) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  if ((selectedError && !product) || !product) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <BackBar title="Product Details" floating />
        <Text style={styles.errorText}>
          {selectedError ?? "Product not found"}
        </Text>
      </View>
    );
  }

  const rawUri =
    product.images?.[0] ??
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=720&q=72&fm=jpg&fit=crop";
  const isFallbackItem = product._id.startsWith("fallback-");
  const placeholderUri = isFallbackItem
    ? getDirectImageUrl(rawUri, 400)
    : getImageUrl(rawUri, 400);
  const image =
    useDirect || isFallbackItem
      ? getDirectImageUrl(rawUri, 720)
      : getImageUrl(rawUri, 720);
  const discount = product.discountPercent ? `${product.discountPercent}% OFF` : null;
  const categoryName =
    typeof product.category === "object" && product.category
      ? product.category.name
      : typeof product.category === "string"
        ? product.category
        : null;
  const isFav = favouriteItems.some((fav) => fav._id === product._id);

  const handleAddToCart = () => {
    if (product.stock <= 0) {
      showAlert("Out of Stock", "This product is currently unavailable.");
      return;
    }

    dispatch(addToCart(product));
    router.push("/cart");
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar title="Product Details" />
      <View style={styles.imageBox}>
        <Image
          source={{ uri: image }}
          placeholder={{ uri: placeholderUri }}
          placeholderContentFit="cover"
          style={styles.image}
          contentFit="cover"
          contentPosition="center"
          cachePolicy="memory-disk"
          recyclingKey={image}
          transition={0}
          priority="high"
          onError={() => {
            if (!useDirect) setUseDirect(true);
          }}
        />

        {/* Wishlist Heart */}
        <TouchableOpacity
          style={styles.heartBtn}
          onPress={() => dispatch(toggleFavourite(product))}
        >
          <Ionicons
            name={isFav ? "heart" : "heart-outline"}
            size={24}
            color={isFav ? "#ef4444" : "#374151"}
          />
        </TouchableOpacity>

        {Boolean(discount) && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{discount}</Text>
          </View>
        )}
      </View>

      <View style={[styles.content, { backgroundColor: theme.cardBg }]}>
        <Text style={[styles.title, { color: theme.text }]}>
          {product.name}
        </Text>

        {Boolean(categoryName) && (
          <View style={styles.row}>
            <Ionicons name="pricetag-outline" size={16} color={theme.subText} />
            <Text style={[styles.category, { color: theme.subText }]}>
              {categoryName}
            </Text>
          </View>
        )}

        <View style={styles.row}>
          {!!product.discountPercent && (
            <Text style={{ color: theme.subText }}>
              <Text style={{ textDecorationLine: "line-through" }}>Rs. {product.price}</Text>
            </Text>
          )}
          <Text style={styles.price}>Rs. {product.salePrice ?? product.price}</Text>
          {product.stock > 0 ? (
            <Text style={styles.stock}>{product.stock} in stock</Text>
          ) : (
            <Text style={[styles.stock, { color: "#dc2626" }]}>Out of stock</Text>
          )}
        </View>

        <Text style={[styles.heading, { color: theme.text }]}>Description</Text>
        <Text style={[styles.desc, { color: theme.subText }]}>
          {product.description}
        </Text>

        <TouchableOpacity
          style={[
            styles.button,
            product.stock <= 0 && { backgroundColor: "#9ca3af" },
          ]}
          onPress={handleAddToCart}
        >
          <Ionicons name="cart" size={18} color="#fff" />
          <Text style={styles.buttonText}>
            {product.stock > 0 ? "Add to Cart" : "Out of Stock"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#eaeded",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#eaeded",
  },
  errorText: {
    color: "#dc2626",
    fontSize: 14,
    textAlign: "center",
  },
  imageBox: {
    position: "relative",
    backgroundColor: "#f3f4f6",
  },
  image: {
    width: "100%",
    height: 320,
  },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "#ef4444",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  heartBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "#ffffff",
    padding: 8,
    borderRadius: 20,
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  badgeText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 12,
  },
  content: {
    padding: 16,
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    marginTop: -15,
    minHeight: 400,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#1f2937",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  category: {
    marginLeft: 6,
    color: "#6b7280",
    fontWeight: "600",
  },
  price: {
    fontSize: 20,
    fontWeight: "800",
    color: "#059669",
  },
  stock: {
    marginLeft: 10,
    color: "#16a34a",
    fontSize: 14,
    fontWeight: "600",
  },
  heading: {
    marginTop: 18,
    fontSize: 16,
    fontWeight: "700",
    color: "#1f2937",
  },
  desc: {
    marginTop: 6,
    color: "#4b5563",
    lineHeight: 22,
    fontSize: 14,
  },
  button: {
    marginTop: 25,
    backgroundColor: "#111827",
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  buttonText: {
    color: "#fff",
    marginLeft: 8,
    fontWeight: "bold",
    fontSize: 15,
  },
});
