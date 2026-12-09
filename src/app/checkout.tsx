import React, { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import BackBar from "@/components/backbar";
import { useAppSelector, useAppDispatch } from "@/store/hooks";
import { clearCart } from "@/store/slices/cartSlice";
import { fetchProducts } from "@/store/slices/productSlice";
import { saveOrder, Order } from "@/config/orders";
import { getImageUrl } from "@/config/image";
import { showAlert, showConfirm } from "@/config/dialog";
import { useThemeColors } from "@/config/theme";
import { parseDeliveryLocation } from "@/config/deliveryLocation";

const paramStr = (val: string | string[] | undefined, fallback = ""): string =>
  Array.isArray(val) ? val[0] ?? fallback : val ?? fallback;

export default function Checkout() {
  const params = useLocalSearchParams();
  const theme = useThemeColors();
  const name = paramStr(params.name, "User");
  const street = paramStr(params.street);
  const area = paramStr(params.area);
  const society = paramStr(params.society);
  const phone = paramStr(params.phone, "N/A");
  const city = paramStr(params.city, "");
  const state = paramStr(params.state, "");
  const location = parseDeliveryLocation(paramStr(params.latitude), paramStr(params.longitude));
  const address = [street, society, area, city, state].filter(Boolean).join(", ");

  const cartItems = useAppSelector((state) => state.cart.items);
  const user = useAppSelector((state) => state.auth.user);
  const token = useAppSelector((state) => state.auth.token);
  const dispatch = useAppDispatch();
  const [placing, setPlacing] = useState(false);
  const placingRef = useRef(false);
  const pendingOrderId = useRef<string | null>(null);
  useFocusEffect(useCallback(() => {
    void dispatch(fetchProducts());
  }, [dispatch]));

  const subtotalCents = cartItems.reduce(
    (sum, item) => sum + Math.round((item.originalPrice ?? item.price) * 100) * item.quantity,
    0
  );
  const saleTotalCents = cartItems.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  const subtotal = subtotalCents / 100;
  const deliveryFee = subtotal > 0 ? 200 : 0;
  const discount = (subtotalCents - saleTotalCents) / 100;
  const grandTotal = (saleTotalCents + deliveryFee * 100) / 100;

  const payment = "Cash on Delivery";

  const handlePlaceOrder = async () => {
    if (placingRef.current) return;
    if (!user || !token) {
      showConfirm(
        "Login Required",
        "Please login to your account before placing an order. Your order will only be confirmed after you login.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Login",
            onPress: () =>
              router.push({
                pathname: "/login",
                params: { redirect: "/checkout" },
              }),
          },
        ]
      );
      return;
    }

    if (cartItems.length === 0) {
      showAlert("Empty Cart", "Your cart is empty.");
      return;
    }

    if (!location && !street.trim()) {
      showAlert("Missing Address", "Please add your shipping address first.");
      router.push("/shippingaddress");
      return;
    }

    const orderId = pendingOrderId.current ?? ("SK" + Date.now() + Math.floor(Math.random() * 1000));
    pendingOrderId.current = orderId;
    const order: Order = {
      orderId,
      userId: user?._id,
      userName: user?.name,
      userEmail: user?.email,
      items: cartItems.map((i) => ({
        _id: i._id,
        name: i.name,
        image: i.image,
        price: i.price,
        quantity: i.quantity,
      })),
      subtotal,
      deliveryFee,
      discount,
      grandTotal,
      payment,
      name,
      street,
      area,
      society,
      phone,
      city,
      state,
      location,
      status: "Placed",
      date: new Date().toISOString(),
    };

    placingRef.current = true;
    setPlacing(true);
    try {
      await saveOrder(order, token);
      dispatch(clearCart());
      void dispatch(fetchProducts());
      router.replace({ pathname: "/ordersucces", params: { orderId } });
    } catch (error) {
      await dispatch(fetchProducts());
      showAlert("Could Not Place Order", error instanceof Error ? error.message : "Please try again.");
    } finally {
      placingRef.current = false;
      setPlacing(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <BackBar title="Checkout" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Shipping Address
        </Text>

        <View style={[styles.addressCard, { backgroundColor: theme.cardBg }]}>
          <View style={styles.addressTop}>
            <Text style={[styles.name, { color: theme.text }]}>{name}</Text>

            <TouchableOpacity onPress={() => router.push("/shippingaddress")}>
              <Ionicons name="create-outline" size={22} color="#FF6600" />
            </TouchableOpacity>
          </View>

          {(address || !location) && (
            <Text style={[styles.address, { color: theme.subText }]}>
              {address || "No Address"}
            </Text>
          )}
          {location && (
            <Text style={[styles.address, { color: theme.subText }]}>Delivery pin attached</Text>
          )}

          <Text style={[styles.phone, { color: theme.subText }]}>{phone}</Text>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>Items</Text>
        <View style={[styles.itemsCard, { backgroundColor: theme.cardBg }]}>
          {cartItems.map((item) => (
            <View
              key={item._id}
              style={[styles.itemRow, { borderBottomColor: theme.divider }]}
            >
              <Image
                source={{ uri: getImageUrl(item.image, 400) }}
                style={styles.itemImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View style={styles.itemInfo}>
                <Text
                  style={[styles.itemName, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                <Text style={[styles.itemQty, { color: theme.subText }]}>
                  Qty: {item.quantity}
                </Text>
              </View>
              <Text style={styles.itemPrice}>
                Rs. {item.price * item.quantity}
              </Text>
            </View>
          ))}
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Delivery Method
        </Text>

        <View style={[styles.deliveryCard, { backgroundColor: theme.cardBg }]}>
          <Ionicons name="car-outline" size={28} color="#FF6600" />

          <View style={{ flex: 1, marginLeft: 15 }}>
            <Text style={[styles.deliveryTitle, { color: theme.text }]}>
              Standard Delivery
            </Text>

            <Text style={[styles.deliverySub, { color: theme.subText }]}>
              Delivery in 2-4 Days
            </Text>
          </View>

          <Text style={styles.price}>Rs.200</Text>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Payment Method
        </Text>

        <View
          style={[
            styles.paymentCard,
            styles.selectedCard,
            { backgroundColor: theme.cardBg },
          ]}
        >
          <Ionicons name="cash-outline" size={24} color="#FF6600" />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={[styles.paymentText, { color: theme.text, marginLeft: 0 }]}>
              Cash on Delivery
            </Text>
            <Text style={{ fontSize: 12, color: theme.subText, marginTop: 2 }}>
              Pay cash when your order arrives
            </Text>
          </View>
          <Ionicons name="checkmark-circle" size={22} color="#059669" />
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Order Summary
        </Text>

        <View style={[styles.summaryCard, { backgroundColor: theme.cardBg }]}>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: theme.subText }]}>
              Subtotal
            </Text>
            <Text style={[styles.summaryText, { color: theme.subText }]}>
              Rs. {subtotal}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: theme.subText }]}>
              Delivery Fee
            </Text>
            <Text style={[styles.summaryText, { color: theme.subText }]}>
              Rs. {deliveryFee}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryText, { color: theme.subText }]}>
              Discount
            </Text>
            <Text style={{ color: "green", fontWeight: "bold" }}>
              -Rs. {discount}
            </Text>
          </View>

          <View style={[styles.line, { backgroundColor: theme.divider }]} />

          <View style={styles.summaryRow}>
            <Text style={[styles.totalText, { color: theme.text }]}>
              Grand Total
            </Text>
            <Text style={styles.totalPrice}>Rs. {grandTotal}</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.orderButton}
          onPress={handlePlaceOrder}
          disabled={placing}
        >
          <Ionicons name="bag-check-outline" size={22} color="#fff" />
          <Text style={styles.orderText}>{placing ? "Placing Order…" : "Place Order"}</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
    </ScrollView>
    </KeyboardAvoidingView >
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginHorizontal: 16,
    marginTop: 22,
    marginBottom: 12,
  },
  addressCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 15,
    padding: 16,
    elevation: 3,
  },
  addressTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  name: {
    fontSize: 17,
    fontWeight: "bold",
  },
  address: {
    fontSize: 14,
    color: "#666",
    marginTop: 4,
  },
  phone: {
    marginTop: 5,
    color: "#666",
    fontSize: 14,
  },
  deliveryCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 15,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
  },
  deliveryTitle: {
    fontSize: 16,
    fontWeight: "bold",
  },
  deliverySub: {
    color: "#777",
    marginTop: 4,
    fontSize: 13,
  },
  price: {
    fontWeight: "bold",
    color: "#FF6600",
  },
  paymentCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 15,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    elevation: 3,
  },
  selectedCard: {
    borderWidth: 2,
    borderColor: "#FF6600",
  },
  paymentText: {
    marginLeft: 14,
    fontSize: 15,
    fontWeight: "600",
  },
  cardBox: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 15,
    padding: 15,
    marginBottom: 15,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 13,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
  },
  smallInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 13,
  },
  summaryCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 15,
    padding: 16,
    elevation: 3,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  summaryText: {
    fontSize: 15,
    color: "#555",
  },
  line: {
    height: 1,
    backgroundColor: "#ddd",
    marginVertical: 10,
  },
  totalText: {
    fontSize: 18,
    fontWeight: "bold",
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FF6600",
  },
  orderButton: {
    backgroundColor: "#FF6600",
    marginHorizontal: 16,
    marginTop: 24,
    borderRadius: 15,
    padding: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  orderText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "bold",
    marginLeft: 10,
  },
  itemsCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    borderRadius: 15,
    padding: 14,
    elevation: 3,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
    paddingBottom: 10,
  },
  itemImage: {
    width: 50,
    height: 50,
    borderRadius: 10,
    marginRight: 10,
    backgroundColor: "#f3f4f6",
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#333",
  },
  itemQty: {
    fontSize: 13,
    color: "#777",
    marginTop: 3,
  },
  itemPrice: {
    fontWeight: "bold",
    color: "#FF6600",
    fontSize: 15,
  },
});
