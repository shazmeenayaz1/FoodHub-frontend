import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import BackBar from "@/components/backbar";
import { getOrders, Order, orderStatusLabel } from "@/config/orders";
import { useAppSelector } from "@/store/hooks";
import { useThemeColors } from "@/config/theme";

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString("en-PK", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch (e) {
    return "";
  }
};

const STATUS_FLOW = ["Placed", "Preparing", "Out for Delivery", "Delivered"];

const STATUS_COLORS: Record<string, string> = {
  Placed: "#FF6600",
  Preparing: "#F59E0B",
  "Out for Delivery": "#3B82F6",
  Delivered: "#059669",
  Cancelled: "#EF4444",
};

const statusColor = (status: string) => STATUS_COLORS[status] || "#FF6600";

export default function Orders() {
  const theme = useThemeColors();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const user = useAppSelector((state) => state.auth.user);
  const token = useAppSelector((state) => state.auth.token);

  const load = useCallback(async () => {
    const userIdentifier = user?.email || user?._id;
    const data = await getOrders(token ?? undefined, userIdentifier);
    setOrders(data);
    setLoading(false);
  }, [token, user]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const itemCount = (order: Order) =>
    order.items.reduce((sum, i) => sum + i.quantity, 0);

  const renderOrder = ({ item }: { item: Order }) => {
    const isOpen = expanded === item.orderId;
    const count = itemCount(item);

    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: theme.cardBg }]}
        activeOpacity={0.85}
        onPress={() => setExpanded(isOpen ? null : item.orderId)}
      >
        <View style={styles.cardHeader}>
          <View>
            <Text style={[styles.orderId, { color: theme.text }]}>
              Order #{item.orderId}
            </Text>
            <Text style={[styles.date, { color: theme.subText }]}>
              {formatDate(item.date)}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusColor(item.status) },
            ]}
          >
            <Text style={styles.statusText} accessibilityLiveRegion="polite">{orderStatusLabel(item.status)}</Text>
          </View>
        </View>

        <View style={styles.cardRow}>
          <Text style={[styles.itemsText, { color: theme.subText }]}>
            {count} item{count !== 1 ? "s" : ""}
          </Text>
          <Text style={styles.total}>Rs. {item.grandTotal}</Text>
        </View>

        {isOpen && (
          <View style={[styles.itemsBox, { backgroundColor: theme.itemBoxBg }]}>
            {item.items.map((i) => (
              <View key={`${item.orderId}-${i._id}`} style={styles.itemRow}>
                <Text
                  style={[styles.itemName, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {i.name} × {i.quantity}
                </Text>
                <Text style={[styles.itemPrice, { color: theme.text }]}>
                  Rs. {i.price * i.quantity}
                </Text>
              </View>
            ))}
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            <View style={styles.itemRow}>
              <Text style={[styles.itemName, { color: theme.text }]}>Payment</Text>
              <Text style={[styles.itemValue, { color: theme.subText }]}>
                {item.payment}
              </Text>
            </View>
            <View style={styles.itemRow}>
              <Text style={[styles.itemName, { color: theme.text }]}>
                Deliver to
              </Text>
              <Text
                style={[styles.itemValue, { color: theme.subText }]}
                numberOfLines={1}
              >
                {item.street || "No Address"}
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: theme.divider }]} />
            {item.status === "Cancelled" ? (
              <Text style={styles.cancelledText}>This order was cancelled.</Text>
            ) : (
              <>
                <Text style={[styles.trackTitle, { color: theme.text }]}>
                  Order Status
                </Text>
                <View style={styles.trackRow}>
                  {STATUS_FLOW.map((s) => {
                    const done =
                      STATUS_FLOW.indexOf(item.status) >=
                      STATUS_FLOW.indexOf(s);
                    return (
                      <View key={s} style={styles.trackStep}>
                        <View
                          style={[
                            styles.trackDot,
                            done && styles.trackDotActive,
                          ]}
                        />
                        <Text
                          style={[
                            styles.trackLabel,
                            done && styles.trackLabelActive,
                          ]}
                          numberOfLines={2}
                        >
                          {orderStatusLabel(s)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        )}

        <View style={styles.cardFooter}>
          <Text style={styles.tapHint}>
            {isOpen ? "Tap to collapse" : "Tap to view details"}
          </Text>
          <Ionicons
            name={isOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color="#999"
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <BackBar title="My Orders" />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF6600" />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="bag-outline" size={80} color="#bbb" />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            No Orders Yet
          </Text>
          <Text style={[styles.emptySub, { color: theme.subText }]}>
            Your placed orders will appear here.
          </Text>
          <TouchableOpacity
            style={styles.shopBtn}
            onPress={() => router.replace("/")}
          >
            <Text style={styles.shopBtnText}>Start Shopping</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.orderId}
          renderItem={renderOrder}
          contentContainerStyle={[styles.listContent, { paddingBottom: 90 }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#FF6600"]}
            />
          }
        />
      )}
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

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },

  emptyTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#222",
    marginTop: 15,
  },

  emptySub: {
    fontSize: 15,
    color: "#777",
    textAlign: "center",
    marginTop: 8,
    marginBottom: 20,
  },

  shopBtn: {
    backgroundColor: "#FF6600",
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 12,
  },

  shopBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },

  listContent: {
    padding: 15,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 16,
    marginBottom: 15,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  orderId: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#111",
  },

  date: {
    fontSize: 13,
    color: "#999",
    marginTop: 3,
  },

  statusBadge: {
    backgroundColor: "#FF6600",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },

  statusText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },

  cardRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },

  itemsText: {
    fontSize: 14,
    color: "#666",
  },

  total: {
    fontSize: 18,
    fontWeight: "800",
    color: "#059669",
  },

  itemsBox: {
    backgroundColor: "#F9F9F9",
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },

  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 3,
  },

  itemName: {
    flex: 1,
    fontSize: 14,
    color: "#333",
    marginRight: 10,
  },

  itemPrice: {
    fontSize: 14,
    fontWeight: "600",
    color: "#111",
  },

  itemValue: {
    fontSize: 13,
    color: "#666",
    maxWidth: "60%",
  },

  divider: {
    height: 1,
    backgroundColor: "#e5e5e5",
    marginVertical: 8,
  },

  trackTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#333",
    marginBottom: 10,
  },

  trackRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },

  trackStep: {
    flex: 1,
    alignItems: "center",
  },

  trackDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#ddd",
    marginBottom: 6,
  },

  trackDotActive: {
    backgroundColor: "#059669",
  },

  trackLabel: {
    fontSize: 10,
    color: "#aaa",
    textAlign: "center",
  },

  trackLabelActive: {
    color: "#059669",
    fontWeight: "700",
  },

  cancelledText: {
    fontSize: 13,
    color: "#EF4444",
    fontWeight: "700",
    textAlign: "center",
    marginTop: 4,
  },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
  },

  tapHint: {
    fontSize: 12,
    color: "#aaa",
    marginRight: 5,
  },
});
