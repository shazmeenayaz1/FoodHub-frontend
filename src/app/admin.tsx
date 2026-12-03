import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import Ionicons from "@react-native-vector-icons/ionicons";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { logout } from "@/store/slices/authSlice";
import { fetchBanners } from "@/store/slices/bannerSlice";
import { fetchCategories } from "@/store/slices/categorySlice";
import { fetchProducts } from "@/store/slices/productSlice";
import { clearSession } from "@/config/session";
import { apiGet, apiPatch, buildApiUrl, API_PATHS } from "@/config/api";
import { resolveImage } from "@/config/image";
import { showAlert, showConfirm } from "@/config/dialog";
import { showToast } from "@/config/toast";
import { getAdminOrdersList } from "@/config/orders";

const GAP = 12;
const ORDER_STATUSES = [
  "Placed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80";
const DEFAULT_FOOD_IMG =
  "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80";

type TabType = "dashboard" | "products" | "categories" | "banners" | "orders";

const TABS: { key: TabType; label: string; icon: string }[] = [
  { key: "dashboard", label: "Dashboard", icon: "speedometer-outline" },
  { key: "products", label: "Products", icon: "fast-food-outline" },
  { key: "categories", label: "Categories", icon: "grid-outline" },
  { key: "banners", label: "Banners", icon: "image-outline" },
  { key: "orders", label: "Orders", icon: "receipt-outline" },
];

const nf = new Intl.NumberFormat("en-US");

const fmtNum = (v: any) => {
  const n = Number(v || 0);
  return Number.isFinite(n) ? nf.format(Math.round(n)) : "0";
};

export default function AdminDashboard() {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const effectiveWidth = Math.min(width, 900);
  const columns = width >= 720 ? 3 : 2;
  const cardWidth = Math.floor((effectiveWidth - 16 * 2 - GAP * (columns - 1)) / columns);
  const { user, token } = useAppSelector((state) => state.auth);

  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [stats, setStats] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);

  // Load everything from the backend & local cache in parallel
  const loadAll = useCallback(async () => {
    const [s, p, c, b, allOrdersList] = await Promise.all([
      apiGet<any>(API_PATHS.admin.stats, token || undefined).catch(() => null),
      apiGet<any>(API_PATHS.products.list).catch(() => null),
      apiGet<any>(API_PATHS.categories.list).catch(() => null),
      apiGet<any>(API_PATHS.banners.list).catch(() => null),
      getAdminOrdersList(token || undefined).catch(() => []),
    ]);

    if (p?.data) setProducts(p.data);
    if (c?.data) setCategories(c.data);
    if (b?.data) setBanners(b.data);
    setOrders(allOrdersList);

    const totalRev = allOrdersList.reduce((sum, ord) => sum + (Number(ord.grandTotal) || 0), 0);
    const totalSalesQty = allOrdersList.reduce((sum, ord) => {
      return sum + (ord.items ? ord.items.reduce((iSum, item) => iSum + (Number(item.quantity) || 1), 0) : 0);
    }, 0);
    const averageSale =
      allOrdersList.length > 0 ? Math.round(totalRev / allOrdersList.length) : 0;

    if (s?.data) {
      setStats({
        ...s.data,
        totalProducts: p?.data?.length ?? s.data.totalProducts ?? 0,
        totalOrders: Math.max(s.data.totalOrders || 0, allOrdersList.length),
        totalRevenue: totalRev > 0 ? totalRev : (s.data.totalRevenue || 0),
        totalSales: totalSalesQty > 0 ? totalSalesQty : (s.data.totalSales || 0),
        averageSales: averageSale > 0 ? averageSale : (s.data.averageSales || 0),
      });
    } else {
      setStats({
        totalProducts: p?.data?.length || 0,
        totalOrders: allOrdersList.length,
        totalClients: 1,
        totalRevenue: totalRev,
        totalSales: totalSalesQty,
        averageSales: averageSale,
      });
    }
  }, [token]);

  // Reload on mount AND whenever the screen regains focus (e.g. after adding
  // a product/category/banner and coming back) so the lists stay in sync.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        await loadAll();
        setLoading(false);
      })();
    }, [loadAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    dispatch(logout());
    await clearSession();
    router.replace("/login");
  };

  const deleteItem = async (url: string, name: string, reload: () => void) => {
    showConfirm("Delete Item", `Delete "${name}"? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const res = await fetch(buildApiUrl(url), {
              method: "DELETE",
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            const json = await res.json();
            if (res.ok) {
              showAlert("Deleted", json?.message || `${name} deleted successfully.`);
              dispatch(fetchProducts());
              dispatch(fetchCategories());
              dispatch(fetchBanners());
              reload();
            } else {
              showAlert("Error", json?.message || "Could not delete item.");
            }
          } catch (e: any) {
            showAlert("Error", e?.message || "Could not delete item.");
          }
        },
      },
    ]);
  };

  const handleOrderStatusChange = async (order: any, nextStatus: string) => {
    if (!order._id) {
      showAlert("Local Order", "This order is only saved locally and cannot be synced to the server yet.");
      return;
    }
    try {
      await apiPatch(
        API_PATHS.admin.updateStatus(order._id),
        { status: nextStatus },
        token || undefined
      );
      setOrders((prev) =>
        prev.map((o) => (o._id === order._id ? { ...o, status: nextStatus } : o))
      );
      showToast(`Order updated to ${nextStatus}`);
    } catch (e: any) {
      showAlert("Error", e?.message || "Could not update order status");
    }
  };

  // ---------- Derived metric cards (dynamic) ----------
  const metrics = [
    { label: "Total Products", value: fmtNum(stats?.totalProducts), icon: "fast-food-outline", color: "#ff6600", bg: "#fff1e6" },
    { label: "Total Orders", value: fmtNum(stats?.totalOrders), icon: "receipt-outline", color: "#3b82f6", bg: "#eaf2fe" },
    { label: "Total Users", value: fmtNum(stats?.totalClients), icon: "people-outline", color: "#22c55e", bg: "#e8f9ef" },
    { label: "Total Revenue", value: `Rs. ${fmtNum(stats?.totalRevenue)}`, icon: "cash-outline", color: "#8b5cf6", bg: "#f1ebfe" },
    { label: "Total Sales", value: fmtNum(stats?.totalSales), icon: "cart-outline", color: "#ec4899", bg: "#fdeaf4" },
    { label: "Average Sale", value: `Rs. ${fmtNum(stats?.averageSales)}`, icon: "trending-up-outline", color: "#14b8a6", bg: "#e5faf6" },
    { label: "Categories", value: fmtNum(categories.length), icon: "grid-outline", color: "#6366f1", bg: "#eef0fe" },
    { label: "Banners", value: fmtNum(banners.length), icon: "image-outline", color: "#f59e0b", bg: "#fef3e0" },
  ];

  // Financial breakdown (revenue)
  const revenue = Number(stats?.totalRevenue || 0);
  const salesQty = Number(stats?.totalSales || 0);
  const revPct = Math.max(20, Math.min(100, Math.round((revenue / Math.max(revenue, 1)) * 100)));

  const initials = (name?: string) =>
    (name || "A")
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  const statusColor = (st?: string) => {
    switch ((st || "").toLowerCase()) {
      case "delivered": return "#16a34a";
      case "cancelled": return "#dc2626";
      case "preparing": return "#f59e0b";
      case "out for delivery": return "#3b82f6";
      default: return "#ff6600";
    }
  };

  return (
    <View style={styles.container}>
      {/* ===================== Header ===================== */}
      <View style={[styles.header, { paddingTop: Math.max(14, insets.top + 8) }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.adminBackBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            hitSlop={8}
          >
            <Ionicons name="arrow-back" size={22} color="#111827" />
          </TouchableOpacity>
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.headerTitle}>Admin Panel</Text>
            <Text style={styles.headerSubtitle}>Welcome, {user?.name || "Admin"} 👋</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.avatarWrap} onPress={() => router.push("/profile")}>
            <Image source={{ uri: resolveImage(user?.image, DEFAULT_AVATAR) }} style={styles.avatar} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ===================== Tabs ===================== */}
      <View style={styles.tabBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBarContent}
        >
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tabPill, active && styles.tabPillActive]}
                onPress={() => setActiveTab(t.key)}
              >
                <Ionicons name={t.icon as any} size={15} color={active ? "#ffffff" : "#6b7280"} />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ===================== Content ===================== */}
      <ScrollView
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#ff6600"]} />
        }
      >
        {loading && !refreshing ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#ff6600" />
            <Text style={styles.loaderText}>Loading dashboard…</Text>
          </View>
        ) : (
          <>
            {/* ============ DASHBOARD ============ */}
            {activeTab === "dashboard" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Overview</Text>
                  <Text style={styles.sectionCount}>{metrics.length} metrics</Text>
                </View>

                {/* Metric cards grid */}
                <View style={styles.metricsGrid}>
                  {metrics.map((m, i) => (
                    <View key={i} style={[styles.metricCard, { width: cardWidth }]}>
                      <View style={[styles.metricIcon, { backgroundColor: m.bg }]}>
                        <Ionicons name={m.icon as any} size={20} color={m.color} />
                      </View>
                      <Text style={styles.metricValue}>{m.value}</Text>
                      <Text style={styles.metricLabel}>{m.label}</Text>
                    </View>
                  ))}
                </View>

                {/* Financial breakdown */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Financial Breakdown</Text>
                  <Text style={styles.sectionCount}>Revenue</Text>
                </View>
                <View style={styles.card}>
                  <View style={styles.financeTopRow}>
                    <View style={styles.financeBlock}>
                      <Text style={styles.financeLabel}>Total Revenue</Text>
                      <Text style={styles.financeValue}>Rs. {fmtNum(revenue)}</Text>
                    </View>
                    <View style={styles.financeBlockRight}>
                      <View style={styles.financePill}>
                        <Ionicons name="cart-outline" size={14} color="#ec4899" />
                        <Text style={styles.financePillText}>{fmtNum(salesQty)} Sales</Text>
                      </View>
                      <View style={styles.financePill}>
                        <Ionicons name="trending-up-outline" size={14} color="#14b8a6" />
                        <Text style={styles.financePillText}>Avg Rs. {fmtNum(stats?.averageSales)}</Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.revBarTrack}>
                    <View style={[styles.revBarFill, { width: `${revPct}%` }]} />
                  </View>
                  <View style={styles.revBarLabels}>
                    <Text style={styles.revBarLabel}>0</Text>
                    <Text style={styles.revBarLabel}>Rs. {fmtNum(revenue)}</Text>
                  </View>
                </View>

                {/* Trending items */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Trending Items</Text>
                  <Text style={styles.sectionCount}>{stats?.trendingItems?.length || 0}</Text>
                </View>
                <View style={styles.card}>
                  {(stats?.trendingItems || []).length === 0 ? (
                    <EmptyState icon="flame-outline" text="No trending items yet" />
                  ) : (
                    stats?.trendingItems.map((item: any) => (
                      <View key={item._id} style={styles.listRow}>
                        <Image source={{ uri: resolveImage(item.image, DEFAULT_FOOD_IMG) }} style={styles.listImg} />
                        <View style={styles.listInfo}>
                          <Text style={styles.listTitle} numberOfLines={1}>{item.name}</Text>
                          <Text style={styles.listSubtitle}>{item.brand}</Text>
                        </View>
                        <View style={styles.listRight}>
                          <Text style={styles.listValue}>{item.sales}</Text>
                          <Text style={[styles.growthBadge, item.isPositive ? styles.growthPos : styles.growthNeg]}>
                            {item.growth}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>

                {/* Recent orders */}
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Recent Orders</Text>
                  <TouchableOpacity onPress={() => setActiveTab("orders")}>
                    <Text style={styles.sectionCount}>{orders.length} View All →</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.card}>
                  {orders.length === 0 ? (
                    <EmptyState icon="receipt-outline" text="No orders yet" />
                  ) : (
                    orders.slice(0, 6).map((o: any, idx: number) => (
                      <View key={o._id || o.orderId || `recent-${idx}`} style={styles.listRow}>
                        <View style={styles.initialsAvatar}>
                          <Text style={styles.initialsText}>{initials(o.shipping?.name || o.name || o.userName || o.user?.name)}</Text>
                        </View>
                        <View style={styles.listInfo}>
                          <Text style={styles.listTitle} numberOfLines={1}>{o.shipping?.name || o.name || o.userName || o.user?.name || "Customer"}</Text>
                          <Text style={styles.listSubtitle}>
                            {new Date(o.createdAt || o.date || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · #{o.orderId || String(o._id || "").slice(-6)}
                          </Text>
                        </View>
                        <View style={styles.listRight}>
                          <Text style={styles.listValue}>Rs. {fmtNum(o.grandTotal)}</Text>
                          <Text style={[styles.statusBadge, { color: statusColor(o.status), backgroundColor: statusColor(o.status) + "1a" }]}>
                            {o.status || "Placed"}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}

            {/* ============ PRODUCTS ============ */}
            {activeTab === "products" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Products</Text>
                  <View style={styles.sectionHeaderRight}>
                    <Text style={styles.sectionCount}>{products.length}</Text>
                    <AddButton
                      label="Add"
                      onPress={() => router.push("/adminadd?type=product")}
                    />
                  </View>
                </View>
                {products.length === 0 ? (
                  <EmptyState icon="fast-food-outline" text="No products yet" />
                ) : (
                  <View style={styles.metricsGrid}>
                    {products.map((p) => (
                      <View key={p._id} style={[styles.productCard, { width: cardWidth }]}>
                        <Image source={{ uri: resolveImage(p.images?.[0], DEFAULT_FOOD_IMG) }} style={styles.productImg} />
                        <TouchableOpacity
                          style={styles.editBtn}
                          onPress={() =>
                            router.push(`/adminadd?type=product&id=${p._id}`)
                          }
                        >
                          <Ionicons name="create-outline" size={15} color="#111827" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.deleteBtn}
                          onPress={() => deleteItem(API_PATHS.products.delete(p._id), p.name, onRefresh)}
                        >
                          <Ionicons name="trash-outline" size={15} color="#dc2626" />
                        </TouchableOpacity>
                        {Number(p.stock) === 0 && (
                          <View style={styles.outOfStock}>
                            <Text style={styles.outOfStockText}>Out of stock</Text>
                          </View>
                        )}
                        <View style={styles.productBody}>
                          <Text style={styles.productName} numberOfLines={1}>{p.name}</Text>
                          <Text style={styles.productCategory}>{p.category?.name || "General"}</Text>
                          <View style={styles.productBottom}>
                            <Text style={styles.productPrice}>Rs. {fmtNum(p.price)}</Text>
                            <Text style={styles.stockText}>Stock: {fmtNum(p.stock)}</Text>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* ============ CATEGORIES ============ */}
            {activeTab === "categories" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Categories</Text>
                  <View style={styles.sectionHeaderRight}>
                    <Text style={styles.sectionCount}>{categories.length}</Text>
                    <AddButton
                      label="Add"
                      onPress={() => router.push("/adminadd?type=category")}
                    />
                  </View>
                </View>
                {categories.length === 0 ? (
                  <EmptyState icon="grid-outline" text="No categories yet" />
                ) : (
                  <View style={styles.metricsGrid}>
                    {categories.map((c) => {
                      const count = products.filter(
                        (p) => String(p.category?._id || p.category) === String(c._id)
                      ).length;
                      return (
                        <View key={c._id} style={[styles.productCard, { width: cardWidth }]}>
                          <Image source={{ uri: resolveImage(c.image, DEFAULT_FOOD_IMG) }} style={styles.productImg} />
                          <TouchableOpacity
                            style={styles.editBtn}
                            onPress={() =>
                              router.push(`/adminadd?type=category&id=${c._id}`)
                            }
                          >
                            <Ionicons name="create-outline" size={15} color="#111827" />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => deleteItem(API_PATHS.categories.delete(c._id), c.name, onRefresh)}
                          >
                            <Ionicons name="trash-outline" size={15} color="#dc2626" />
                          </TouchableOpacity>
                          <View style={styles.productBody}>
                            <Text style={styles.productName} numberOfLines={1}>{c.name}</Text>
                            <Text style={styles.productCategory} numberOfLines={2}>{c.description || "No description"}</Text>
                            <View style={styles.productBottom}>
                              <Text style={styles.stockText}>{count} products</Text>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            {/* ============ BANNERS ============ */}
            {activeTab === "banners" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Banners</Text>
                  <View style={styles.sectionHeaderRight}>
                    <Text style={styles.sectionCount}>{banners.length}</Text>
                    <AddButton
                      label="Add"
                      onPress={() => router.push("/adminadd?type=banner")}
                    />
                  </View>
                </View>
                {banners.length === 0 ? (
                  <EmptyState icon="image-outline" text="No banners yet" />
                ) : (
                  banners.map((b) => (
                    <View key={b._id} style={styles.bannerCard}>
                      <Image source={{ uri: resolveImage(b.image, DEFAULT_FOOD_IMG) }} style={styles.bannerImg} />
                      <TouchableOpacity
                        style={styles.editBtn}
                        onPress={() =>
                          router.push(`/adminadd?type=banner&id=${b._id}`)
                        }
                      >
                        <Ionicons name="create-outline" size={16} color="#111827" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => deleteItem(API_PATHS.banners.delete(b._id), b.title, onRefresh)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#dc2626" />
                      </TouchableOpacity>
                      <View style={styles.bannerBody}>
                        <Text style={styles.bannerTitle} numberOfLines={2}>{b.title}</Text>
                        {b.link ? (
                          <View style={styles.bannerLink}>
                            <Ionicons name="link-outline" size={13} color="#6b7280" />
                            <Text style={styles.bannerLinkText} numberOfLines={1}>{b.link}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {/* ============ ORDERS ============ */}
            {activeTab === "orders" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>All Orders</Text>
                  <Text style={styles.sectionCount}>{orders.length}</Text>
                </View>
                {orders.length === 0 ? (
                  <EmptyState icon="receipt-outline" text="No orders yet" />
                ) : (
                  orders.map((o, idx) => (
                    <View key={o._id || o.orderId || `ord-${idx}`} style={styles.orderCard}>
                      <View style={styles.orderTop}>
                        <View style={styles.initialsAvatar}>
                          <Text style={styles.initialsText}>{initials(o.shipping?.name || o.name || o.userName || o.user?.name)}</Text>
                        </View>
                        <View style={styles.orderInfo}>
                          <Text style={styles.orderName} numberOfLines={1}>{o.shipping?.name || o.name || o.userName || o.user?.name || "Customer"}</Text>
                          <Text style={styles.orderMeta}>
                            #{o.orderId || (o._id ? String(o._id).slice(-6) : "N/A")} · {new Date(o.createdAt || o.date || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </Text>
                          {(o.userEmail || o.phone) ? (
                            <Text style={styles.orderMeta} numberOfLines={1}>
                              {[o.phone, o.userEmail].filter(Boolean).join(" · ")}
                            </Text>
                          ) : null}
                          {o.street ? (
                            <Text style={styles.orderMeta} numberOfLines={1}>
                              📍 {[o.street, o.city].filter(Boolean).join(", ")}
                            </Text>
                          ) : null}
                        </View>
                        <Text style={[styles.statusBadge, { color: statusColor(o.status), backgroundColor: statusColor(o.status) + "1a" }]}>
                          {o.status || "Placed"}
                        </Text>
                      </View>
                      {o.items && o.items.length > 0 ? (
                        <View style={styles.orderItemsBox}>
                          {o.items.map((it: any, iIdx: number) => (
                            <Text key={iIdx} style={styles.orderItemLine} numberOfLines={1}>
                              • {it.name} × {it.quantity || 1} — Rs. {fmtNum((it.price || 0) * (it.quantity || 1))}
                            </Text>
                          ))}
                        </View>
                      ) : null}
                      <View style={styles.orderBottom}>
                        <Text style={styles.orderItems}>
                          {o.items?.length || 0} item(s) · {o.payment || "COD"}
                        </Text>
                        <Text style={styles.orderTotal}>Rs. {fmtNum(o.grandTotal)}</Text>
                      </View>
                      {o._id ? (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.statusActionsRow}
                        >
                          {ORDER_STATUSES.map((st) => {
                            const isCurrent = (o.status || "Placed") === st;
                            return (
                              <TouchableOpacity
                                key={st}
                                style={[
                                  styles.statusActionPill,
                                  isCurrent && {
                                    backgroundColor: statusColor(st),
                                    borderColor: statusColor(st),
                                  },
                                ]}
                                onPress={() => {
                                  if (!isCurrent) handleOrderStatusChange(o, st);
                                }}
                              >
                                <Text
                                  style={[
                                    styles.statusActionText,
                                    isCurrent && { color: "#ffffff" },
                                  ]}
                                >
                                  {st}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function EmptyState({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.emptyWrap}>
      <Ionicons name={icon as any} size={40} color="#d1d5db" />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.addBtn} onPress={onPress} activeOpacity={0.85}>
      <Ionicons name="add" size={15} color="#ffffff" />
      <Text style={styles.addBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eef0f2",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  adminBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#111827",
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 2,
    fontWeight: "600",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  avatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#ff6600",
    marginRight: 10,
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#ff6600",
    alignItems: "center",
    justifyContent: "center",
  },

  // Tabs
  tabBar: {
    backgroundColor: "#ffffff",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eef0f2",
  },
  tabBarContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: "#ff6600",
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6b7280",
  },
  tabLabelActive: {
    color: "#ffffff",
  },

  // Scroll content
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: 16,
    paddingBottom: 40,
    maxWidth: 900,
    width: "100%",
    alignSelf: "center",
  },
  loader: {
    alignItems: "center",
    paddingVertical: 80,
  },
  loaderText: {
    marginTop: 12,
    color: "#6b7280",
    fontWeight: "600",
  },

  // Section headers
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ff6600",
    backgroundColor: "#fff1e6",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    overflow: "hidden",
  },
  sectionHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ff6600",
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 3,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  addBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },

  // Metric grid
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  metricCard: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: GAP,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  metricIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: "900",
    color: "#111827",
    letterSpacing: -0.5,
  },
  metricLabel: {
    fontSize: 13,
    color: "#6b7280",
    marginTop: 3,
    fontWeight: "600",
  },

  // Generic card
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },

  // Financial breakdown
  financeTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  financeBlock: {},
  financeBlockRight: {
    alignItems: "flex-end",
  },
  financeLabel: {
    fontSize: 13,
    color: "#6b7280",
    fontWeight: "600",
  },
  financeValue: {
    fontSize: 26,
    fontWeight: "900",
    color: "#111827",
    marginTop: 2,
  },
  financePill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    borderRadius: 12,
    paddingVertical: 5,
    paddingHorizontal: 10,
    marginTop: 6,
    gap: 5,
  },
  financePillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#374151",
  },
  revBarTrack: {
    height: 12,
    backgroundColor: "#f3f4f6",
    borderRadius: 6,
    marginTop: 18,
    overflow: "hidden",
  },
  revBarFill: {
    height: "100%",
    borderRadius: 6,
    backgroundColor: "#ff6600",
  },
  revBarLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  revBarLabel: {
    fontSize: 11,
    color: "#9ca3af",
    fontWeight: "600",
  },

  // List rows
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  listImg: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: "#f3f4f6",
  },
  listInfo: {
    flex: 1,
    marginLeft: 12,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111827",
  },
  listSubtitle: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
  },
  listRight: {
    alignItems: "flex-end",
  },
  listValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#111827",
  },
  growthBadge: {
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 8,
    overflow: "hidden",
  },
  growthPos: {
    color: "#16a34a",
    backgroundColor: "#e8f9ef",
  },
  growthNeg: {
    color: "#dc2626",
    backgroundColor: "#fdeaea",
  },
  initialsAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#ff6600",
    alignItems: "center",
    justifyContent: "center",
  },
  initialsText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#ffffff",
  },
  statusBadge: {
    fontSize: 11,
    fontWeight: "700",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginTop: 4,
    overflow: "hidden",
  },

  // Product / category cards
  productCard: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: GAP,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  productImg: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#f3f4f6",
  },
  productBody: {
    padding: 12,
  },
  productName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },
  productCategory: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 3,
  },
  productBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  productPrice: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ff6600",
  },
  stockText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
  },
  outOfStock: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(220,38,38,0.9)",
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  outOfStockText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "700",
  },
  deleteBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  editBtn: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },

  // Banner cards
  bannerCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: GAP,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  bannerImg: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#f3f4f6",
  },
  bannerBody: {
    padding: 12,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
  },
  bannerLink: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 4,
  },
  bannerLinkText: {
    fontSize: 12,
    color: "#6b7280",
    flex: 1,
  },

  // Order cards
  orderCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: GAP,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  orderTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  orderInfo: {
    flex: 1,
    marginLeft: 12,
  },
  orderName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#111827",
  },
  orderMeta: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
  },
  orderBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  orderItems: {
    fontSize: 13,
    color: "#6b7280",
    fontWeight: "600",
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: "900",
    color: "#ff6600",
  },
  orderItemsBox: {
    marginTop: 10,
    padding: 10,
    backgroundColor: "#f9fafb",
    borderRadius: 10,
    gap: 3,
  },
  orderItemLine: {
    fontSize: 12,
    color: "#374151",
    fontWeight: "600",
  },
  statusActionsRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  statusActionPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f9fafb",
  },
  statusActionText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4b5563",
  },

  // Empty state
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    marginTop: 10,
    color: "#9ca3af",
    fontWeight: "600",
  },
});
