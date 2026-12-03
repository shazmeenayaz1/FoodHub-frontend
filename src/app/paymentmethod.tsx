import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import BackBar from "@/components/backbar";
import { getPaymentMethod, setPaymentMethod } from "@/config/prefs";
import { useThemeColors } from "@/config/theme";

const METHODS = [
  {
    key: "Cash on Delivery",
    icon: "cash-outline" as const,
    desc: "Pay when you receive your order",
  },
];

export default function PaymentMethod() {
  const theme = useThemeColors();
  const [selected, setSelected] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      getPaymentMethod().then(setSelected);
    }, [])
  );

  const handleSelect = async (key: string) => {
    setSelected(key);
    await setPaymentMethod(key);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar title="Payment Method" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 30 }}
      >

      <Text style={[styles.subHeading, { color: theme.subText }]}>
        Choose your default payment method. You can still change it at checkout.
      </Text>

      {METHODS.map((method) => {
        const isSelected = selected === method.key;
        return (
          <TouchableOpacity
            key={method.key}
            style={[
              styles.card,
              { backgroundColor: theme.cardBg },
              isSelected && styles.cardSelected,
            ]}
            onPress={() => handleSelect(method.key)}
            activeOpacity={0.85}
          >
            <View
              style={[styles.iconBox, isSelected && styles.iconBoxSelected]}
            >
              <Ionicons
                name={method.icon}
                size={26}
                color={isSelected ? "#fff" : "#FF6600"}
              />
            </View>

            <View style={styles.info}>
              <Text style={[styles.methodName, { color: theme.text }]}>
                {method.key}
              </Text>
              <Text style={[styles.methodDesc, { color: theme.subText }]}>
                {method.desc}
              </Text>
            </View>

            {isSelected && (
              <Ionicons name="checkmark-circle" size={24} color="#059669" />
            )}
          </TouchableOpacity>
        );
      })}

      {Boolean(selected) && (
        <View style={styles.savedNote}>
          <Ionicons name="checkmark-done" size={18} color="#059669" />
          <Text style={styles.savedNoteText}>
            {selected} saved as your default payment method
          </Text>
        </View>
      )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },

  header: {
    backgroundColor: "#000",
    paddingTop: 25,
    paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },

  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "bold",
  },

  subHeading: {
    fontSize: 14,
    color: "#777",
    marginHorizontal: 20,
    marginTop: 18,
    marginBottom: 10,
    lineHeight: 20,
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginVertical: 8,
    padding: 18,
    borderRadius: 15,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  cardSelected: {
    borderWidth: 2,
    borderColor: "#FF6600",
  },

  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#FFF1E6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 15,
  },

  iconBoxSelected: {
    backgroundColor: "#FF6600",
  },

  info: {
    flex: 1,
  },

  methodName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111",
  },

  methodDesc: {
    fontSize: 13,
    color: "#777",
    marginTop: 3,
  },

  savedNote: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 15,
  },

  savedNoteText: {
    fontSize: 13,
    color: "#059669",
    fontWeight: "600",
    marginLeft: 6,
  },
});
