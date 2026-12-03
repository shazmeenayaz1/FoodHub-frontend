import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import BackBar from "@/components/backbar";
import {
  getAppSettings,
  setAppSettings,
  AppSettings,
} from "@/config/prefs";
import { clearOrders } from "@/config/orders";
import { showConfirm } from "@/config/dialog";
import { showToast } from "@/config/toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setDarkMode } from "@/store/slices/themeSlice";
import { useThemeColors } from "@/config/theme";

export default function Settings() {
  const dispatch = useAppDispatch();
  const isDarkStore = useAppSelector((state) => state.theme.darkMode);
  const theme = useThemeColors();

  const [notifications, setNotifications] = useState(true);
  const user = useAppSelector((state) => state.auth.user);

  const isAdmin =
    user?.role === "admin" ||
    user?.email?.toLowerCase().trim() === "shazmeenayaz1@gmail.com";

  useFocusEffect(
    useCallback(() => {
      getAppSettings().then((s) => {
        setNotifications(s.notifications);
      });
    }, [])
  );

  const updateSetting = (key: keyof AppSettings, value: boolean) => {
    if (key === "notifications") {
      setNotifications(value);
      setAppSettings({ notifications: value, darkMode: isDarkStore });
    }
    if (key === "darkMode") {
      dispatch(setDarkMode(value));
      setAppSettings({ notifications, darkMode: value });
    }
  };

  const handleClearOrders = () => {
    showConfirm(
      "Clear Order History",
      "This will remove all your saved local orders. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: async () => {
            await clearOrders();
            showToast("Order history has been cleared.");
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar title="Settings" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 95 }}
      >

      <Text style={[styles.sectionTitle, { color: theme.subText }]}>General</Text>

      <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
        <Ionicons name="notifications-outline" size={24} color="#FF6600" />
        <Text style={[styles.cardText, { color: theme.text }]}>Notifications</Text>
        <Switch
          value={notifications}
          onValueChange={(v) => updateSetting("notifications", v)}
          trackColor={{ false: "#ddd", true: "#FF6600" }}
          thumbColor="#fff"
        />
      </View>

      <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
        <Ionicons name="moon-outline" size={24} color="#FF6600" />
        <Text style={[styles.cardText, { color: theme.text }]}>Dark Mode</Text>
        <Switch
          value={isDarkStore}
          onValueChange={(v) => updateSetting("darkMode", v)}
          trackColor={{ false: "#ddd", true: "#FF6600" }}
          thumbColor="#fff"
        />
      </View>

      {isAdmin && (
        <>
          <Text style={[styles.sectionTitle, { color: theme.subText }]}>Admin Controls</Text>
          <TouchableOpacity
            style={[styles.card, { backgroundColor: theme.adminCardBg, borderColor: theme.adminCardBorder, borderWidth: 1.5 }]}
            onPress={() => router.push("/admin")}
          >
            <Ionicons name="speedometer-outline" size={24} color="#FF6600" />
            <Text style={[styles.cardText, { color: "#FF6600", fontWeight: "bold" }]}>
              Admin Panel
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#FF6600" />
          </TouchableOpacity>
        </>
      )}

      <Text style={[styles.sectionTitle, { color: theme.subText }]}>Account</Text>

      <TouchableOpacity style={[styles.card, { backgroundColor: theme.cardBg }]} onPress={handleClearOrders}>
        <Ionicons name="trash-outline" size={24} color="#ef4444" />
        <Text style={[styles.cardText, { color: "#ef4444" }]}>
          Clear Order History
        </Text>
        <Ionicons name="chevron-forward" size={20} color="#ef4444" />
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/shippingaddress")}
      >
        <Ionicons name="location-outline" size={24} color="#FF6600" />
        <Text style={[styles.cardText, { color: theme.text }]}>Manage Shipping Address</Text>
        <Ionicons name="chevron-forward" size={20} color={theme.subText} />
      </TouchableOpacity>

      <Text style={[styles.sectionTitle, { color: theme.subText }]}>About</Text>

      <View style={[styles.card, { backgroundColor: theme.cardBg }]}>
        <Ionicons name="fast-food-outline" size={24} color="#FF6600" />
        <Text style={[styles.cardText, { color: theme.text }]}>FOODHUB</Text>
        <Text style={[styles.version, { color: theme.subText }]}>v1.0.0</Text>
      </View>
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

  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#888",
    textTransform: "uppercase",
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 6,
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

  cardText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#111",
    marginLeft: 15,
  },

  version: {
    fontSize: 13,
    color: "#999",
    fontWeight: "600",
  },

  adminCard: {
    borderWidth: 1.5,
    borderColor: "#FF6600",
    backgroundColor: "#FFF6F0",
  },
});
