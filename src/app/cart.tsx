import React, { useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@react-native-vector-icons/ionicons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BackBar from "@/components/backbar";
import { showConfirm } from "@/config/dialog";
import { getImageUrl } from "@/config/image";
import { useThemeColors } from "@/config/theme";
import {
  decreaseQuantity,
  increaseQuantity,
  removeFromCart,
} from "@/store/slices/cartSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchProducts } from "@/store/slices/productSlice";

export default function Cart() {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const theme = useThemeColors();
  const cartItems = useAppSelector((state) => state.cart.items);
  const user = useAppSelector((state) => state.auth.user);
  useFocusEffect(useCallback(() => {
    void dispatch(fetchProducts());
  }, [dispatch]));

  const total = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handleCheckout = () => {
    if (!user) {
      showConfirm(
        "Login Required",
        "Please login to your account before placing an order.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Login",
            onPress: () =>
              router.push({
                pathname: "/login",
                params: { redirect: "/cart" },
              }),
          },
        ]
      );
      return;
    }
    router.push("/shippingaddress");
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar title="My Cart" />

      {cartItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cart-outline" size={80} color={theme.subText} />
          <Text style={[styles.emptyText, { color: theme.subText }]}>
            Your Cart is Empty
          </Text>
          <TouchableOpacity
            style={styles.shopBtn}
            onPress={() => router.replace("/")}
          >
            <Text style={styles.shopBtnText}>Browse Menu</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            data={cartItems}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
                <Image
                  source={{ uri: getImageUrl(item.image, 400) }}
                  style={styles.image}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={0}
                />

                <View style={styles.info}>
                  <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.price}>Rs. {item.price}</Text>
                  {item.originalPrice !== undefined && item.originalPrice > item.price && (
                    <Text style={{ color: theme.subText, textDecorationLine: "line-through" }}>
                      Rs. {item.originalPrice}
                    </Text>
                  )}

                  <View style={styles.qtyContainer}>
                    <TouchableOpacity
                      style={styles.qtyButton}
                      onPress={() =>
                        item.quantity <= 1
                          ? dispatch(removeFromCart(item._id))
                          : dispatch(decreaseQuantity(item._id))
                      }
                    >
                      <Text style={styles.qtyText}>-</Text>
                    </TouchableOpacity>

                    <Text style={[styles.quantity, { color: theme.text }]}>
                      {item.quantity}
                    </Text>

                    <TouchableOpacity
                      style={styles.qtyButton}
                      onPress={() => dispatch(increaseQuantity(item._id))}
                    >
                      <Text style={styles.qtyText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => dispatch(removeFromCart(item._id))}
                >
                  <Ionicons name="trash-outline" size={24} color="red" />
                </TouchableOpacity>
              </View>
            )}
          />

          <View
            style={[
              styles.footer,
              {
                backgroundColor: theme.cardBg,
                borderColor: theme.border,
                paddingBottom: Math.max(15, insets.bottom + 10),
              },
            ]}
          >
            <Text style={[styles.total, { color: theme.text }]}>
              Total: Rs. {total}
            </Text>

            <TouchableOpacity
              style={styles.checkoutButton}
              onPress={handleCheckout}
            >
              <Text style={styles.checkoutText}>Proceed to Checkout</Text>
            </TouchableOpacity>
          </View>
        </>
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
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 20,
  },
  card: {
    flexDirection: "row",
    backgroundColor: "#f5f5f5",
    borderRadius: 12,
    padding: 12,
    marginBottom: 15,
    alignItems: "center",
  },
  image: {
    width: 90,
    height: 90,
    marginRight: 15,
    backgroundColor: "#fff",
    borderRadius: 10,
  },
  info: {
    flex: 1,
    marginRight: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: "bold",
  },
  price: {
    color: "#ff6600",
    fontSize: 17,
    marginVertical: 5,
    fontWeight: "600",
  },
  qtyContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  qtyButton: {
    width: 30,
    height: 30,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 5,
  },
  qtyText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
  },
  quantity: {
    marginHorizontal: 15,
    fontSize: 18,
    fontWeight: "bold",
  },
  footer: {
    borderTopWidth: 1,
    borderColor: "#ddd",
    padding: 15,
  },
  total: {
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 15,
  },
  checkoutButton: {
    backgroundColor: "#ff6600",
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  checkoutText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  emptyText: {
    marginTop: 15,
    fontSize: 20,
    color: "gray",
  },
  shopBtn: {
    marginTop: 20,
    backgroundColor: "#ff6600",
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: 10,
  },
  shopBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});
