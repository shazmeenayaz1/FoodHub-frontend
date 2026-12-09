import React, { useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@react-native-vector-icons/ionicons";
import { router, useFocusEffect } from "expo-router";
import { fetchProducts } from "@/store/slices/productSlice";
import BackBar from "@/components/backbar";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { addToCart } from "@/store/slices/cartSlice";
import {
  removeFavourite,
  clearFavourites,
} from "@/store/slices/favouriteSlice";
import { getImageUrl } from "@/config/image";
import { showAlert, showConfirm } from "@/config/dialog";
import { showToast } from "@/config/toast";
import { useThemeColors } from "@/config/theme";
import { Product } from "@/store/types";

export default function Favourite() {
  const dispatch = useAppDispatch();
  const theme = useThemeColors();
  const favourites = useAppSelector((state) => state.favourite.items);
  const catalog = useAppSelector((state) => state.product.items);
  const latest = new Map(catalog.map((product) => [product._id, product]));
  const currentFavourites = favourites.map((product) => latest.get(product._id) ?? product);
  useFocusEffect(useCallback(() => {
    void dispatch(fetchProducts());
  }, [dispatch]));

  const handleRemove = (id: string) => {
    dispatch(removeFavourite(id));
  };

  const handleAddToCart = (product: Product) => {
    if (product.stock <= 0) {
      showAlert("Out of Stock", "This product is currently unavailable.");
      return;
    }
    dispatch(addToCart(product));
    showToast(`${product.name} added to cart`);
  };

  const handleClearAll = () => {
    showConfirm(
      "Clear Favourites",
      "Remove all products from your favourites?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => dispatch(clearFavourites()),
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar
        title="My Favourites"
        right={
          favourites.length > 0 ? (
            <TouchableOpacity onPress={handleClearAll} hitSlop={8}>
              <Text style={styles.clearText}>Clear</Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      {favourites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="heart-dislike-outline" size={80} color={theme.subText} />
          <Text style={[styles.emptyText, { color: theme.subText }]}>
            No Favourite Products Found
          </Text>
          <Text style={styles.emptySub}>
            Tap the ♥ on any product to save it here
          </Text>
        </View>
      ) : (
        <FlatList
          data={currentFavourites}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const image = getImageUrl(item.images?.[0]);
            const categoryName =
              typeof item.category === "object" && item.category
                ? item.category.name
                : null;

            return (
              <TouchableOpacity
                style={[styles.card, { backgroundColor: theme.cardBg }]}
                activeOpacity={0.9}
                onPress={() =>
                  router.push({
                    pathname: "/productdes",
                    params: { id: item._id },
                  })
                }
              >
                <Image
                  source={{ uri: image }}
                  style={styles.image}
                  contentFit="cover"
                  contentPosition="center"
                  cachePolicy="memory-disk"
                  recyclingKey={image}
                  transition={0}
                  priority="high"
                />

                <View style={styles.info}>
                  <Text
                    style={[styles.name, { color: theme.text }]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                  {Boolean(categoryName) && (
                    <Text style={[styles.category, { color: theme.subText }]}>
                      {categoryName}
                    </Text>
                  )}
                  <Text style={styles.price}>Rs. {item.salePrice ?? item.price}</Text>
                  {!!item.discountPercent && (
                    <Text style={{ color: theme.subText }}>
                      <Text style={{ textDecorationLine: "line-through" }}>Rs. {item.price}</Text>
                      {"  "}{item.discountPercent}% off
                    </Text>
                  )}

                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={styles.cartButton}
                      onPress={() => handleAddToCart(item)}
                    >
                      <Ionicons name="cart-outline" size={14} color="#fff" />
                      <Text style={styles.cartText}>Add to Cart</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => handleRemove(item._id)}
                    >
                      <Ionicons name="trash-outline" size={18} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  listContent: {
    padding: 15,
    paddingBottom: 90,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },

  heading: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
  },

  clearText: {
    color: "#ef4444",
    fontWeight: "600",
    fontSize: 14,
  },

  card: {
    flexDirection: "row",
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    padding: 12,
    marginBottom: 15,
    alignItems: "center",
    elevation: 3,
  },

  image: {
    width: 90,
    height: 90,
    borderRadius: 10,
    backgroundColor: "#fff",
    marginRight: 15,
  },

  info: {
    flex: 1,
  },

  name: {
    fontSize: 16,
    fontWeight: "bold",
  },

  category: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
  },

  price: {
    fontSize: 16,
    color: "#059669",
    marginVertical: 6,
    fontWeight: "800",
  },

  actions: {
    flexDirection: "row",
    alignItems: "center",
  },

  cartButton: {
    backgroundColor: "#ff6600",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
  },

  cartText: {
    color: "#fff",
    fontWeight: "bold",
    marginLeft: 5,
  },

  removeButton: {
    marginLeft: 12,
    backgroundColor: "#fff",
    padding: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#fecaca",
  },

  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  emptyText: {
    marginTop: 15,
    fontSize: 18,
    color: "gray",
    fontWeight: "600",
  },

  emptySub: {
    marginTop: 8,
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
  },
});
