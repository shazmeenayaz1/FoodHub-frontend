import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import BackBar from "@/components/backbar";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { clearSession } from "@/config/session";
import { getImageUrl } from "@/config/image";
import { showConfirm } from "@/config/dialog";

const getInitials = (name?: string): string => {
  return (name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
};

import { useThemeColors } from "@/config/theme";

export default function Profile() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const theme = useThemeColors();
  const [imageFailed, setImageFailed] = useState(false);
  const cartCount = useAppSelector((state) =>
    state.cart.items.reduce((total, item) => total + item.quantity, 0)
  );
  const favouriteCount = useAppSelector(
    (state) => state.favourite.items.length
  );

  const handleLogout = () => {
    showConfirm("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await clearSession();
          dispatch(logout());
          router.replace("/login");
        },
      },
    ]);
  };

  if (!user) {
    return (
      <View style={[styles.notLoggedIn, { backgroundColor: theme.bg }]}>
        <Ionicons name="person-circle-outline" size={90} color={theme.subText} />
        <Text style={[styles.notLoggedInText, { color: theme.subText }]}>You are not logged in</Text>
        <TouchableOpacity
          style={styles.loginBtn}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.loginBtnText}>Login</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push("/register")}>
          <Text style={styles.registerLink}>
            Don't have an account?{" "}
            <Text style={styles.registerLinkBold}>Register</Text>
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isAdmin =
    user?.role === "admin" ||
    user?.email?.toLowerCase().trim() === "shazmeenayaz1@gmail.com";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      contentContainerStyle={{ paddingBottom: 95 }}
      showsVerticalScrollIndicator={false}
    >
      <BackBar title="My Profile" />
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.headerBg }]}>
        {user.image && !imageFailed ? (
          <Image
            key={user.image}
            source={{ uri: getImageUrl(user.image) }}
            style={styles.image}
            contentFit="cover"
            contentPosition="center"
            cachePolicy="memory-disk"
            transition={0}
            priority="high"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={[styles.image, styles.initialsAvatar]}>
            <Text style={styles.initialsText}>{getInitials(user.name)}</Text>
          </View>
        )}

        <Text style={[styles.name, { color: theme.headerText }]}>{user.name}</Text>
        {user.verified ? (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={14} color="#4ade80" />
            <Text style={styles.verifiedText}>Email Verified</Text>
          </View>
        ) : null}
        <Text style={[styles.email, { color: theme.headerSubtext }]}>{user.email}</Text>
        {user.phone ? <Text style={[styles.email, { color: theme.headerSubtext }]}>{user.phone}</Text> : null}
      </View>

      {/* Live Stats */}
      <View style={styles.statsRow}>
        <TouchableOpacity
          style={[styles.statBox, { backgroundColor: theme.cardBg }]}
          onPress={() => router.push("/cart")}
        >
          <Ionicons name="cart-outline" size={26} color="#ff6600" />
          <Text style={[styles.statNumber, { color: theme.text }]}>{cartCount}</Text>
          <Text style={[styles.statLabel, { color: theme.subText }]}>Cart Items</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.statBox, { backgroundColor: theme.cardBg }]}
          onPress={() => router.push("/favourite")}
        >
          <Ionicons name="heart-outline" size={26} color="#ef4444" />
          <Text style={[styles.statNumber, { color: theme.text }]}>{favouriteCount}</Text>
          <Text style={[styles.statLabel, { color: theme.subText }]}>Wishlist</Text>
        </TouchableOpacity>
      </View>

      {/* Admin Panel (Only for Admin User) */}
      {isAdmin && (
        <TouchableOpacity
          style={[styles.item, { backgroundColor: theme.adminCardBg, borderColor: theme.adminCardBorder, borderWidth: 1.5 }]}
          onPress={() => router.push("/admin")}
        >
          <Ionicons name="speedometer-outline" size={24} color="#ff6600" />
          <Text style={[styles.text, styles.adminText]}>Admin Panel</Text>
          <View style={styles.adminBadge}>
            <Text style={styles.adminBadgeText}>ADMIN</Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color="#ff6600"
            style={styles.arrow}
          />
        </TouchableOpacity>
      )}

      {/* Edit Profile */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/editprofile")}
      >
        <Ionicons name="create-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>Edit Profile</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* My Cart */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/cart")}
      >
        <Ionicons name="cart-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>My Cart</Text>
        {cartCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{cartCount}</Text>
          </View>
        )}
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* Change Password */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() =>
          router.push({
            pathname: "/forgot",
            params: { email: user.email },
          })
        }
      >
        <Ionicons name="lock-closed-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>Change Password</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* My Orders */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/orders")}
      >
        <Ionicons name="bag-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>My Orders</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* Wishlist */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/favourite")}
      >
        <Ionicons name="heart-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>Wishlist</Text>
        {favouriteCount > 0 && (
          <View style={[styles.badge, styles.badgeRed]}>
            <Text style={styles.badgeText}>{favouriteCount}</Text>
          </View>
        )}
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* Shipping Address */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/shippingaddress")}
      >
        <Ionicons name="location-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>Shipping Address</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* Payment */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/paymentmethod")}
      >
        <Ionicons name="card-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>Payment Method</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* Settings */}
      <TouchableOpacity
        style={[styles.item, { backgroundColor: theme.cardBg }]}
        onPress={() => router.push("/settings")}
      >
        <Ionicons name="settings-outline" size={24} color={theme.text} />
        <Text style={[styles.text, { color: theme.text }]}>Settings</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color={theme.subText}
          style={styles.arrow}
        />
      </TouchableOpacity>

      {/* Logout */}
      <TouchableOpacity style={[styles.item, { backgroundColor: theme.cardBg }]} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={24} color="red" />
        <Text style={[styles.text, { color: "red" }]}>Logout</Text>
        <Ionicons
          name="chevron-forward"
          size={20}
          color="red"
          style={styles.arrow}
        />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F5F5",
  },

  header: {
    backgroundColor: "#000",
    alignItems: "center",
    paddingVertical: 35,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    marginBottom: 15,
  },

  image: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 3,
    borderColor: "#fff",
    marginBottom: 10,
    backgroundColor: "#333",
  },

  initialsAvatar: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ff6600",
  },

  initialsText: {
    color: "#fff",
    fontSize: 38,
    fontWeight: "800",
  },

  name: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#fff",
  },

  email: {
    color: "#ddd",
    marginTop: 5,
    fontSize: 15,
  },

  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 6,
  },

  verifiedText: {
    color: "#4ade80",
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 4,
  },

  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginHorizontal: 15,
    marginBottom: 8,
  },

  statBox: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 15,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  statNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: "#111",
    marginTop: 4,
  },

  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
    fontWeight: "600",
  },

  badge: {
    backgroundColor: "#ff6600",
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    marginRight: 8,
  },

  badgeRed: {
    backgroundColor: "#ef4444",
  },

  badgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },

  item: {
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
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowRadius: 4,
  },

  text: {
    flex: 1,
    fontSize: 17,
    marginLeft: 15,
    fontWeight: "600",
    color: "#333",
  },

  arrow: {
    marginLeft: "auto",
  },

  notLoggedIn: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 30,
  },

  notLoggedInText: {
    fontSize: 18,
    color: "#666",
    marginTop: 10,
    marginBottom: 25,
    fontWeight: "600",
  },

  loginBtn: {
    backgroundColor: "#ff6600",
    paddingHorizontal: 50,
    paddingVertical: 14,
    borderRadius: 12,
  },

  loginBtnText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },

  registerLink: {
    marginTop: 20,
    color: "gray",
  },

  registerLinkBold: {
    color: "#ff6600",
    fontWeight: "bold",
  },

  adminItem: {
    borderWidth: 1.5,
    borderColor: "#ff6600",
    backgroundColor: "#fff6f0",
  },

  adminText: {
    color: "#ff6600",
    fontWeight: "bold",
  },

  adminBadge: {
    backgroundColor: "#ff6600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },

  adminBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});