import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import BackBar from "@/components/backbar";
import { useThemeColors } from "@/config/theme";

export default function OrderSuccess() {
  const params = useLocalSearchParams();
  const theme = useThemeColors();
  const orderId = Array.isArray(params.orderId)
    ? params.orderId[0]
    : params.orderId || "#SK10245";

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar title="Order Confirmed" floating />

      <View style={styles.iconContainer}>
        <Ionicons
          name="checkmark-circle"
          size={120}
          color="#2ECC71"
        />
      </View>

      <Text style={[styles.title, { color: theme.text }]}>
        Order Placed Successfully!
      </Text>

      <Text style={[styles.subtitle, { color: theme.subText }]}>
        Thank you for shopping with us.
      </Text>

      <Text style={styles.orderId}>
        Order ID: {orderId}
      </Text>

      <TouchableOpacity
        style={styles.button}
        onPress={() => router.replace("/")}
      >
        <Text style={styles.buttonText}>
          Continue Shopping
        </Text>
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  iconContainer: {
    marginBottom: 30,
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#222",
    marginBottom: 10,
    textAlign: "center",
  },

  subtitle: {
    fontSize: 17,
    color: "#666",
    textAlign: "center",
    marginBottom: 15,
  },

  orderId: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FF6600",
    marginBottom: 40,
  },

  button: {
    backgroundColor: "#FF6600",
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 12,
  },

  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
});