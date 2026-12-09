import React, { useCallback, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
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
import { fetchProducts, updateCatalogDiscount, withProductDiscount } from "@/store/slices/productSlice";
import { clearSession } from "@/config/session";
import { apiGet, apiPatch, buildApiUrl, API_PATHS } from "@/config/api";
import { resolveImage } from "@/config/image";
import { showAlert, showConfirm } from "@/config/dialog";
import { showToast } from "@/config/toast";
import { getAdminOrdersList, orderStatusLabel } from "@/config/orders";
import MaintenanceSetting from "@/components/maintenance-setting";

const GAP = 12;
const ORDER_STATUSES = [
  "Placed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
];

const DEFAULT_FOOD_IMG =
  "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80";

type TabType = "dashboard" | "products" | "categories" | "banners" | "orders" | "settings";

const TABS: { key: TabType; label: string; icon: string }[] = [
  { key: "dashboard", label: "Overview", icon: "grid-outline" },
  { key: "orders", label: "Orders", icon: "receipt-outline" },
  { key: "products", label: "Products", icon: "fast-food-outline" },
  { key: "categories", label: "Categories", icon: "grid-outline" },
  { key: "banners", label: "Banners", icon: "image-outline" },
  { key: "settings", label: "Settings", icon: "settings-outline" },
];

const nf = new Intl.NumberFormat("en-US");

const fmtNum = (v: any) => {
  const n = Number(v || 0);
  return Number.isFinite(n) ? nf.format(Math.round(n)) : "0";
};

export default function AdminDashboard() {
  const { user, token } = useAppSelector((state) => state.auth);
  if (user?.role === "admin" && token) return <AdminDashboardContent />;
  return (
    <View style={styles.loader}>
      <Text style={styles.loaderText}>Admin sign-in required.</Text>
      <AddButton label="Sign in" onPress={() => router.replace("/login")} />
    </View>
  );
}

function AdminDashboardContent() {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const effectiveWidth = Math.min(width, 900);
  const columns = width >= 720 ? 3 : 2;
  const cardWidth = Math.floor((effectiveWidth - 16 * 2 - GAP * (columns - 1)) / columns);
  const { user, token } = useAppSelector((state) => state.auth);

  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState("");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [updatingOrder, setUpdatingOrder] = useState<string | null>(null);
  const orderUpdatePending = useRef(false);
  const [productSearch, setProductSearch] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [discountScope, setDiscountScope] = useState<"all" | "selected">("all");
  const [discountInput, setDiscountInput] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [discountStatus, setDiscountStatus] = useState("");
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const discountPending = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const contentScroll = useRef<ScrollView>(null);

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
      getAdminOrdersList(token || undefined).catch(() => null),
    ]);

    setLoadFailed(!s?.success || !p?.success || !c?.success || !b?.success || allOrdersList === null);
    if (p?.data) setProducts(p.data);
    if (c?.data) setCategories(c.data);
    if (b?.data) setBanners(b.data);
    if (allOrdersList) setOrders(allOrdersList);

    const currentOrders = allOrdersList ?? [];
    const totalRev = currentOrders.reduce((sum, ord) => sum + (Number(ord.grandTotal) || 0), 0);
    const totalSalesQty = currentOrders.reduce((sum, ord) => {
      return sum + (ord.items ? ord.items.reduce((iSum, item) => iSum + (Number(item.quantity) || 1), 0) : 0);
    }, 0);
    const averageSale =
      currentOrders.length > 0 ? Math.round(totalRev / currentOrders.length) : 0;

    if (s?.data) {
      setStats({
        ...s.data,
        totalProducts: p?.data?.length ?? s.data.totalProducts ?? 0,
        totalOrders: Math.max(s.data.totalOrders || 0, currentOrders.length),
        totalRevenue: totalRev > 0 ? totalRev : (s.data.totalRevenue || 0),
        totalSales: totalSalesQty > 0 ? totalSalesQty : (s.data.totalSales || 0),
        averageSales: averageSale > 0 ? averageSale : (s.data.averageSales || 0),
      });
    } else {
      setStats((previous: any) => ({
        ...previous,
        totalProducts: p?.data?.length ?? previous?.totalProducts,
        ...(allOrdersList && {
          totalOrders: currentOrders.length,
          totalRevenue: totalRev,
          totalSales: totalSalesQty,
          averageSales: averageSale,
        }),
      }));
    }
  }, [token]);

  // Reload on mount AND whenever the screen regains focus (e.g. after adding
  // a product/category/banner and coming back) so the lists stay in sync.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          await loadAll();
        } catch {
          setLoadFailed(true);
        } finally {
          setLoading(false);
        }
      })();
    }, [loadAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadAll();
    } catch {
      setLoadFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  const openTab = (tab: TabType) => {
    setActiveTab(tab);
    contentScroll.current?.scrollTo({ y: 0, animated: false });
  };

  const applyDiscount = () => {
    if (discountPending.current) return;
    const entered = discountInput.trim();
    const percent = Number(entered);
    if (!/^\d{1,3}$/.test(entered) || percent > 100) {
      showAlert("Invalid Discount", "Enter a whole percentage from 0 to 100.");
      return;
    }
    if (!token || (discountScope === "selected" && selectedProducts.length === 0)) {
      showAlert("Discount Not Applied", token ? "Select at least one product." : "Please log in as admin.");
      return;
    }
    const target = discountScope === "all" ? "all current products" : `${selectedProducts.length} selected products`;
    showConfirm("Apply Discount", percent === 0 ? `Remove discounts from ${target}?` : `Set a ${percent}% discount for ${target}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Apply",
        onPress: async () => {
          if (discountPending.current) return;
          discountPending.current = true;
          setSavingDiscount(true);
          setDiscountStatus("");
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 12000);
          try {
            const productIds = discountScope === "selected" ? selectedProducts : null;
            const result = await apiPatch<{ matched: number }>("/admin/discounts", {
              scope: discountScope,
              productIds,
              percent,
            }, token, controller.signal);
            if (!result.success || !result.data?.matched) {
              throw new Error("No matching products were updated.");
            }
            const ids = productIds ? new Set(productIds) : null;
            setProducts((current) => current.map((product) =>
              !ids || ids.has(product._id) ? withProductDiscount(product, percent) : product
            ));
            dispatch(updateCatalogDiscount({ percent, productIds }));
            setSelectedProducts([]);
            setDiscountInput("");
            setDiscountStatus(percent === 0
              ? `Discount removed from ${result.data.matched} products.`
              : `${percent}% off saved for ${result.data.matched} products.`);
          } catch (error) {
            const message = controller.signal.aborted
              ? "Could not confirm the save. Refresh the products before trying again."
              : error instanceof Error ? error.message : "Please try again.";
            showAlert("Could Not Confirm Discount", message);
          } finally {
            clearTimeout(timer);
            discountPending.current = false;
            setSavingDiscount(false);
          }
        },
      },
    ]);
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
    if (orderUpdatePending.current) return;
    orderUpdatePending.current = true;
    setUpdatingOrder(order._id);
    try {
      const result = await apiPatch<{ status: string; emailSent?: boolean }>(
        API_PATHS.admin.updateStatus(order._id),
        { status: nextStatus },
        token || undefined
      );
      if (!result.success || !result.data) throw new Error(result.message || "Could not update order status");
      const { status, emailSent } = result.data;
      setOrders((prev) =>
        prev.map((o) => (o._id === order._id ? { ...o, status } : o))
      );
      if (emailSent === false) {
        showAlert("Order Status Saved", `Marked ${orderStatusLabel(status)}. The customer email could not be sent. The status is visible in Orders.`);
      } else {
        showToast(emailSent ? `Marked ${orderStatusLabel(status)}. Customer emailed.` : "Order status is up to date.");
      }
    } catch (e: any) {
      showAlert("Error", e?.message || "Could not update order status");
    } finally {
      orderUpdatePending.current = false;
      setUpdatingOrder(null);
    }
  };

  const activeDiscounts = products.filter((product) => Number(product.discountPercent) > 0).length;
  const metrics = [
    { label: "Total Users", value: stats?.totalClients, icon: "people-outline", tab: null },
    { label: "Total Orders", value: stats?.totalOrders, icon: "receipt-outline", tab: "orders" },
    { label: "Open Orders", value: orders.filter((order) => !["Delivered", "Cancelled"].includes(order.status)).length, icon: "time-outline", tab: "orders" },
    { label: "Products", value: products.length, icon: "fast-food-outline", tab: "products" },
    { label: "Products on Sale", value: activeDiscounts, icon: "pricetag-outline", tab: "products" },
    { label: "Categories", value: categories.length, icon: "grid-outline", tab: "categories" },
  ] as const;

  const revenue = Number(stats?.totalRevenue || 0);
  const salesQty = Number(stats?.totalSales || 0);
  const searchTerm = productSearch.trim().toLowerCase();
  const visibleProducts = products.filter((product) =>
    (!discountedOnly || Number(product.discountPercent) > 0) &&
    (!productCategory || String(product.category?._id ?? product.category) === productCategory) &&
    (!searchTerm || String(product.name).toLowerCase().includes(searchTerm))
  );
  const orderTerm = orderSearch.trim().toLowerCase().replace(/^#/, "");
  const visibleOrders = orders.filter((order) =>
    (!orderFilter || (order.status || "Placed") === orderFilter) &&
    (!orderTerm || [order.orderId, order.name, order.userName, order.phone, order.userEmail]
      .some((value) => typeof value === "string" && value.toLowerCase().includes(orderTerm)))
  );

  const initials = (name?: string) =>
    (name || "A")
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

  const statusColor = (st?: string) => {
    switch ((st || "").toLowerCase()) {
      case "delivered": return "#7f7f7f";
      case "cancelled": return "#4d4d4d";
      case "preparing": return "#a6a6a6";
      case "out for delivery": return "#7b7b7b";
      default: return "#111111";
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
            accessibilityLabel="Back to store"
          >
            <Ionicons name="arrow-back" size={22} color="#ffffff" />
          </TouchableOpacity>
          <View style={styles.headerIdentity}>
            <Text style={styles.headerTitle}>FoodHub Admin</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>{user?.name || "Admin"}</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity accessibilityLabel="Log out" style={styles.logoutBtn} onPress={handleLogout}>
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
                onPress={() => openTab(t.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Ionicons name={t.icon as any} size={15} color={active ? "#ffffff" : "#727272"} />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ===================== Content ===================== */}
      <ScrollView
        ref={contentScroll}
        style={styles.scrollContent}
        contentContainerStyle={styles.scrollInner}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#111111"]} />
        }
      >
        {activeTab === "settings" && token ? (
          <MaintenanceSetting token={token} />
        ) : loading && !refreshing ? (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#111111" />
            <Text style={styles.loaderText}>Loading dashboard…</Text>
          </View>
        ) : (
          <>
            {loadFailed && (
              <View style={styles.loadNotice}>
                <Ionicons name="alert-circle-outline" size={20} color="#474747" />
                <Text style={styles.loadNoticeText} accessibilityLiveRegion="polite">
                  Some dashboard data could not be loaded.
                </Text>
                <TouchableOpacity disabled={refreshing} onPress={onRefresh} accessibilityRole="button">
                  <Text style={styles.loadNoticeAction}>{refreshing ? "Retrying…" : "Retry"}</Text>
                </TouchableOpacity>
              </View>
            )}
            {/* ============ DASHBOARD ============ */}
            {activeTab === "dashboard" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Overview</Text>
                  <AddButton label="Add product" onPress={() => router.push("/adminadd?type=product")} />
                </View>

                <View style={styles.revenueCard}>
                  <View style={styles.revenueHeading}>
                    <Ionicons name="cash-outline" size={21} color="#dddddd" />
                    <Text style={styles.revenueLabel}>Total revenue</Text>
                  </View>
                  <Text style={styles.revenueValue}>Rs. {fmtNum(revenue)}</Text>
                  <View style={styles.revenueStats}>
                    <View style={styles.revenueStat}>
                      <Text style={styles.revenueStatValue}>{fmtNum(salesQty)}</Text>
                      <Text style={styles.revenueLabel}>Items sold</Text>
                    </View>
                    <View style={styles.revenueStat}>
                      <Text style={styles.revenueStatValue}>Rs. {fmtNum(stats?.averageSales)}</Text>
                      <Text style={styles.revenueLabel}>Average order</Text>
                    </View>
                  </View>
                </View>

                {/* Metric cards grid */}
                <View style={styles.metricsGrid}>
                  {metrics.map(({ label, value, icon, tab }) => {
                    const content = (
                      <>
                        <View style={styles.metricTop}>
                          <View style={styles.metricIcon}>
                            <Ionicons name={icon} size={19} color="#111111" />
                          </View>
                          {tab && <Ionicons name="arrow-forward-outline" size={16} color="#595959" />}
                        </View>
                        <Text style={styles.metricValue}>{value == null ? "—" : fmtNum(value)}</Text>
                        <Text style={styles.metricLabel}>{label}</Text>
                      </>
                    );
                    const cardStyle = [styles.metricCard, { width: cardWidth }];
                    return tab ? (
                      <TouchableOpacity key={label} accessibilityRole="button" style={cardStyle}
                        onPress={() => {
                          if (tab === "products") {
                            setProductSearch("");
                            setProductCategory("");
                            setDiscountedOnly(label === "Products on Sale");
                          }
                          openTab(tab);
                        }}
                      >
                        {content}
                      </TouchableOpacity>
                    ) : (
                      <View key={label} style={cardStyle}>{content}</View>
                    );
                  })}
                </View>

              </View>
            )}

            {/* ============ PRODUCTS ============ */}
            {activeTab === "products" && (
              <View>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionTitle}>Products</Text>
                  <View style={styles.sectionHeaderRight}>
                    <Text style={styles.sectionCount}>{visibleProducts.length} of {products.length}</Text>
                    <AddButton
                      label="Add"
                      onPress={() => router.push("/adminadd?type=product")}
                    />
                  </View>
                </View>
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Product Discounts</Text>
                  <Text style={styles.discountHint}>{activeDiscounts} products on sale</Text>
                  <View style={styles.discountControls}>
                    {(["all", "selected"] as const).map((scope) => (
                      <TouchableOpacity
                        key={scope}
                        style={[styles.filterChip, discountScope === scope && styles.filterChipActive]}
                        accessibilityState={{ selected: discountScope === scope }}
                        disabled={savingDiscount}
                        onPress={() => setDiscountScope(scope)}
                      >
                        <Text style={styles.tabLabel}>{scope === "all" ? "All products" : "Selected products"}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {discountScope === "selected" && (
                    <Text style={styles.discountHint}>{selectedProducts.length} selected. Choose products below.</Text>
                  )}
                  <View style={styles.discountControls}>
                    <View style={[styles.searchField, styles.percentField]}>
                      <TextInput
                        value={discountInput}
                        onChangeText={setDiscountInput}
                        editable={!savingDiscount}
                        keyboardType="number-pad"
                        maxLength={3}
                        accessibilityLabel="Discount percentage"
                        placeholder="0–100"
                        placeholderTextColor="#666666"
                        style={styles.searchInput}
                      />
                      <Text style={styles.tabLabel}>%</Text>
                    </View>
                    <TouchableOpacity
                      accessibilityRole="button"
                      disabled={savingDiscount || (discountScope === "selected" && selectedProducts.length === 0)}
                      onPress={applyDiscount}
                      style={[styles.addBtn, styles.discountApply, (savingDiscount || (discountScope === "selected" && !selectedProducts.length)) && styles.disabledButton]}
                    >
                      <Text style={styles.addBtnText}>{savingDiscount ? "Applying…" : "Apply discount"}</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.discountHint}>Enter 0% to remove discounts.</Text>
                  {!!discountStatus && (
                    <View style={styles.discountSaved}>
                      <Ionicons name="checkmark-circle" size={20} color="#111111" />
                      <Text style={styles.discountSavedText} accessibilityLiveRegion="polite">{discountStatus}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.searchField}>
                  <Ionicons name="search-outline" size={20} color="#727272" />
                  <TextInput
                    accessibilityLabel="Search products"
                    style={styles.searchInput}
                    placeholder="Search products"
                    placeholderTextColor="#727272"
                    value={productSearch}
                    onChangeText={setProductSearch}
                  />
                  {productSearch !== "" && (
                    <TouchableOpacity accessibilityLabel="Clear search" onPress={() => setProductSearch("")}>
                      <Ionicons name="close-circle-outline" size={20} color="#727272" />
                    </TouchableOpacity>
                  )}
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryFilters}>
                  <TouchableOpacity
                    accessibilityState={{ selected: discountedOnly }}
                    style={[styles.filterChip, discountedOnly && styles.filterChipActive]}
                    onPress={() => setDiscountedOnly(!discountedOnly)}
                  >
                    <Text style={styles.tabLabel}>On sale</Text>
                  </TouchableOpacity>
                  {[{ _id: "", name: "All categories" }, ...categories].map((category) => {
                    const selected = productCategory === category._id;
                    return (
                      <TouchableOpacity
                        key={category._id}
                        accessibilityState={{ selected }}
                        style={[styles.filterChip, selected && styles.filterChipActive]}
                        onPress={() => setProductCategory(category._id)}
                      >
                        <Text style={[styles.tabLabel, selected && styles.filterTextActive]}>{category.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {visibleProducts.length === 0 ? (
                  <EmptyState icon="fast-food-outline" text={products.length ? "No matching products" : "No products yet"} />
                ) : (
                  <View style={styles.metricsGrid}>
                    {visibleProducts.map((p) => (
                      <View key={p._id} style={[styles.productCard, { width: cardWidth }]}>
                        <Image source={{ uri: resolveImage(p.images?.[0], DEFAULT_FOOD_IMG) }} style={styles.productImg} />
                        <TouchableOpacity
                          style={styles.editBtn}
                          accessibilityLabel={`Edit ${p.name}`}
                          onPress={() =>
                            router.push(`/adminadd?type=product&id=${p._id}`)
                          }
                        >
                          <Ionicons name="create-outline" size={15} color="#181818" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.deleteBtn}
                          accessibilityLabel={`Delete ${p.name}`}
                          onPress={() => deleteItem(API_PATHS.products.delete(p._id), p.name, onRefresh)}
                        >
                          <Ionicons name="trash-outline" size={15} color="#4d4d4d" />
                        </TouchableOpacity>
                        {Number(p.stock) === 0 && (
                          <View style={styles.outOfStock}>
                            <Text style={styles.outOfStockText}>Out of stock</Text>
                          </View>
                        )}
                        <View style={styles.productBody}>
                          <Text style={styles.productName} numberOfLines={2}>{p.name}</Text>
                          <Text style={styles.productCategory}>{p.category?.name || "General"}</Text>
                          <View style={styles.productBottom}>
                            <Text style={styles.productPrice}>Rs. {p.salePrice ?? p.price}</Text>
                            <Text style={styles.stockText}>Stock: {fmtNum(p.stock)}</Text>
                          </View>
                          {!!p.discountPercent && (
                            <View style={styles.productSavings}>
                              <Text style={styles.originalProductPrice}>Rs. {p.price}</Text>
                              <Text style={styles.productDiscountBadge}>{p.discountPercent}% OFF</Text>
                            </View>
                          )}
                          {discountScope === "selected" && (
                            <TouchableOpacity
                              style={styles.discountSelect}
                              accessibilityRole="checkbox"
                              accessibilityLabel={`Select ${p.name} for discount`}
                              accessibilityState={{ checked: selectedProducts.includes(p._id) }}
                              disabled={savingDiscount}
                              onPress={() => setSelectedProducts((current) =>
                                current.includes(p._id) ? current.filter((id) => id !== p._id) : [...current, p._id]
                              )}
                            >
                              <Ionicons size={19} color="#111111" name={selectedProducts.includes(p._id) ? "checkbox" : "square-outline"} />
                              <Text style={styles.tabLabel}>{selectedProducts.includes(p._id) ? "Selected" : "Select"}</Text>
                            </TouchableOpacity>
                          )}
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
                            <Ionicons name="create-outline" size={15} color="#181818" />
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => deleteItem(API_PATHS.categories.delete(c._id), c.name, onRefresh)}
                          >
                            <Ionicons name="trash-outline" size={15} color="#4d4d4d" />
                          </TouchableOpacity>
                          <View style={styles.productBody}>
                            <Text style={styles.productName} numberOfLines={1}>{c.name}</Text>
                            <Text style={styles.productCategory} numberOfLines={2}>{c.description || "No description"}</Text>
                            <TouchableOpacity
                              style={styles.categoryLink}
                              accessibilityLabel={`View products in ${c.name}`}
                              onPress={() => {
                                setProductSearch("");
                                setDiscountedOnly(false);
                                setProductCategory(String(c._id));
                                openTab("products");
                              }}
                            >
                              <Text style={styles.filterTextActive}>{count} products</Text>
                              <Ionicons name="chevron-forward" size={14} color="#222222" />
                            </TouchableOpacity>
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
                        <Ionicons name="create-outline" size={16} color="#181818" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => deleteItem(API_PATHS.banners.delete(b._id), b.title, onRefresh)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#4d4d4d" />
                      </TouchableOpacity>
                      <View style={styles.bannerBody}>
                        <Text style={styles.bannerTitle} numberOfLines={2}>{b.title}</Text>
                        {b.link ? (
                          <View style={styles.bannerLink}>
                            <Ionicons name="link-outline" size={13} color="#727272" />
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
                  <Text style={styles.sectionTitle}>Orders</Text>
                  <Text style={styles.sectionCount}>{visibleOrders.length} of {orders.length}</Text>
                </View>
                <View style={styles.searchField}>
                  <Ionicons name="search-outline" size={19} color="#595959" />
                  <TextInput
                    accessibilityLabel="Search orders"
                    placeholder="Search order ID or customer"
                    placeholderTextColor="#666666"
                    style={styles.searchInput}
                    value={orderSearch}
                    onChangeText={setOrderSearch}
                  />
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryFilters}>
                  {["", ...ORDER_STATUSES].map((status) => (
                    <TouchableOpacity
                      key={status}
                      accessibilityState={{ selected: orderFilter === status }}
                      style={[styles.filterChip, orderFilter === status && styles.filterChipActive]}
                      onPress={() => setOrderFilter(status)}
                    >
                      <Text style={styles.tabLabel}>{status ? orderStatusLabel(status) : "All orders"}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                {visibleOrders.length === 0 ? (
                  <EmptyState icon="receipt-outline" text={orders.length ? "No matching orders" : "No orders yet"} />
                ) : (
                  visibleOrders.map((o, idx) => {
                    const key = o._id || o.orderId || `ord-${idx}`;
                    const isOpen = expandedOrder === key;
                    const address = [o.street, o.society, o.area, o.city, o.state, o.zipCode, o.country]
                      .filter(Boolean).join(", ");
                    const busy = updatingOrder === o._id && Boolean(o._id);
                    return (
                    <View key={key} style={styles.orderCard}>
                      <View style={styles.orderTop}>
                        <View style={styles.initialsAvatar}>
                          <Text style={styles.initialsText}>{initials(o.shipping?.name || o.name || o.userName || o.user?.name)}</Text>
                        </View>
                        <View style={styles.orderInfo}>
                          <Text style={styles.orderName} numberOfLines={1}>{o.shipping?.name || o.name || o.userName || o.user?.name || "Customer"}</Text>
                          <Text style={styles.orderMeta}>
                            #{o.orderId || (o._id ? String(o._id).slice(-6) : "N/A")} · {new Date(o.createdAt || o.date || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </Text>
                          {isOpen && (o.userEmail || o.phone) ? (
                            <Text style={styles.orderMeta} numberOfLines={1}>
                              {[o.phone, o.userEmail].filter(Boolean).join(" · ")}
                            </Text>
                          ) : null}
                          {isOpen && address ? (
                            <Text style={styles.orderMeta}>
                              {address}
                            </Text>
                          ) : null}
                          {isOpen && o.location ? (
                            <Text
                              accessibilityRole="link"
                              style={[styles.orderMeta, { textDecorationLine: "underline" }]}
                              onPress={() => {
                                const { latitude, longitude } = o.location;
                                const query = encodeURIComponent(`${latitude},${longitude}`);
                                void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`)
                                  .catch(() => showAlert("Map Unavailable", "Unable to open the delivery pin."));
                              }}
                            >
                              Open delivery pin
                            </Text>
                          ) : null}
                        </View>
                        <Text style={[styles.statusBadge, { color: statusColor(o.status), backgroundColor: statusColor(o.status) + "1a" }]}>
                          {orderStatusLabel(o.status)}
                        </Text>
                      </View>
                      {isOpen && o.items?.length > 0 ? (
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
                          {o.items?.reduce((sum: number, item: { quantity?: number }) => sum + (item.quantity ?? 1), 0) || 0} items · {o.payment || "COD"}
                        </Text>
                        <Text style={styles.orderTotal}>Rs. {fmtNum(o.grandTotal)}</Text>
                      </View>
                      <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityState={{ expanded: isOpen }}
                        onPress={() => setExpandedOrder(isOpen ? null : key)}
                        style={styles.orderDetailsButton}
                      >
                        <Text style={styles.orderDetailsLabel}>{isOpen ? "Hide details" : "View details & update status"}</Text>
                        <Ionicons name={isOpen ? "chevron-up-outline" : "chevron-down-outline"} size={17} color="#111111" />
                      </TouchableOpacity>
                      {isOpen && o._id ? (
                        <View style={styles.statusPanel}>
                          <Text style={styles.orderDetailsLabel}>{busy ? "Updating order…" : "Update status"}</Text>
                          <View style={styles.statusActionsRow}>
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
                                disabled={isCurrent || updatingOrder !== null}
                                accessibilityState={{ selected: isCurrent, disabled: isCurrent || updatingOrder !== null }}
                                onPress={() => {
                                  if (st === "Cancelled") {
                                    showConfirm("Cancel Order", "Cancel this order and notify the customer?", [
                                      { text: "Keep order", style: "cancel" },
                                      { text: "Cancel order", style: "destructive", onPress: () => handleOrderStatusChange(o, st) },
                                    ]);
                                  } else {
                                    void handleOrderStatusChange(o, st);
                                  }
                                }}
                              >
                                <Text
                                  style={[
                                    styles.statusActionText,
                                    isCurrent && { color: "#ffffff" },
                                  ]}
                                >
                                  {orderStatusLabel(st)}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                          </View>
                        </View>
                      ) : isOpen ? (
                        <Text style={styles.orderMeta}>This local order has not synced yet.</Text>
                      ) : null}
                    </View>
                    );
                  })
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
      <Ionicons name={icon as any} size={40} color="#d5d5d5" />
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
    backgroundColor: "#f5f5f5",
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#000000",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#303030",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  headerIdentity: {
    marginLeft: 10,
    flex: 1,
  },
  adminBackBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#222222",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#424242",
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "900",
    color: "#ffffff",
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#c1c1c1",
    marginTop: 2,
    fontWeight: "600",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#111111",
    alignItems: "center",
    justifyContent: "center",
  },

  // Tabs
  tabBar: {
    backgroundColor: "#ffffff",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  tabBarContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f4f4f4",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: "#000000",
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#727272",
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
    color: "#727272",
    fontWeight: "600",
  },
  loadNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    backgroundColor: "#f3f3f3",
    padding: 12,
    marginBottom: 12,
  },
  loadNoticeText: {
    flex: 1,
    color: "#3c3c3c",
    fontSize: 13,
  },
  loadNoticeAction: {
    paddingVertical: 4,
    color: "#474747",
    fontWeight: "800",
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
    color: "#181818",
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: "700",
    color: "#111111",
    backgroundColor: "#f3f3f3",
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
    backgroundColor: "#111111",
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
    columnGap: GAP,
  },
  metricCard: {
    minWidth: 0,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 12,
    marginBottom: GAP,
    borderWidth: 1,
    borderColor: "#e7e7e7",
    shadowColor: "#000000",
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
    backgroundColor: "#f3f3f3",
  },
  metricTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: "900",
    color: "#181818",
    letterSpacing: -0.5,
  },
  metricLabel: {
    fontSize: 13,
    color: "#727272",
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

  revenueCard: {
    backgroundColor: "#111111",
    borderRadius: 20,
    padding: 20,
    marginBottom: GAP,
  },
  revenueHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  revenueLabel: {
    fontSize: 13,
    color: "#d1d1d1",
    fontWeight: "600",
  },
  revenueValue: {
    fontSize: 32,
    fontWeight: "900",
    color: "#ffffff",
    marginTop: 7,
  },
  revenueStats: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#505050",
    paddingTop: 12,
    marginTop: 15,
    gap: 12,
  },
  revenueStat: {
    flex: 1,
    gap: 3,
  },
  revenueStatValue: {
    fontSize: 17,
    fontWeight: "800",
    color: "#ffffff",
  },
  searchField: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e7e7e7",
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    color: "#000000",
  },
  categoryFilters: {
    gap: 8,
    paddingVertical: 12,
  },
  filterChip: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e7e7e7",
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  filterChipActive: {
    backgroundColor: "#f3f3f3",
    borderColor: "#777777",
  },
  filterTextActive: {
    color: "#222222",
  },
  discountControls: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  discountHint: {
    color: "#595959",
    fontSize: 12,
    marginTop: 5,
  },
  discountSaved: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    backgroundColor: "#f3f3f3",
    padding: 10,
    borderRadius: 9,
  },
  discountSavedText: {
    flex: 1,
    color: "#111111",
    fontWeight: "700",
    fontSize: 13,
  },
  productSavings: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 5,
  },
  originalProductPrice: {
    fontSize: 12,
    color: "#595959",
    textDecorationLine: "line-through",
  },
  productDiscountBadge: {
    fontSize: 10,
    fontWeight: "800",
    color: "#ffffff",
    backgroundColor: "#111111",
    borderRadius: 5,
    overflow: "hidden",
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  percentField: {
    width: 114,
  },
  discountApply: {
    minHeight: 44,
    justifyContent: "center",
  },
  disabledButton: {
    opacity: 0.45,
  },
  discountSelect: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    marginTop: 6,
  },
  categoryLink: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 10,
    minHeight: 34,
  },

  // List rows
  initialsAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#111111",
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
    backgroundColor: "#f4f4f4",
  },
  productBody: {
    padding: 12,
  },
  productName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#181818",
  },
  productCategory: {
    fontSize: 12,
    color: "#727272",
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
    color: "#111111",
  },
  stockText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#727272",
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
    backgroundColor: "#f4f4f4",
  },
  bannerBody: {
    padding: 12,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#181818",
  },
  bannerLink: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 4,
  },
  bannerLinkText: {
    fontSize: 12,
    color: "#727272",
    flex: 1,
  },

  // Order cards
  orderCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: GAP,
    borderWidth: 1,
    borderColor: "#e5e5e5",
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
    color: "#181818",
  },
  orderMeta: {
    fontSize: 12,
    color: "#727272",
    marginTop: 2,
  },
  orderBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f4f4f4",
  },
  orderItems: {
    fontSize: 13,
    color: "#727272",
    fontWeight: "600",
  },
  orderTotal: {
    fontSize: 16,
    fontWeight: "900",
    color: "#111111",
  },
  orderItemsBox: {
    marginTop: 10,
    padding: 10,
    backgroundColor: "#fafafa",
    borderRadius: 10,
    gap: 3,
  },
  orderItemLine: {
    fontSize: 12,
    color: "#404040",
    fontWeight: "600",
  },
  statusActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
  },
  orderDetailsButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 42,
    marginTop: 10,
  },
  orderDetailsLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: "#111111",
  },
  statusPanel: {
    backgroundColor: "#f4f4f4",
    borderRadius: 10,
    padding: 10,
  },
  statusActionPill: {
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e7e7e7",
    backgroundColor: "#fafafa",
  },
  statusActionText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#545454",
  },

  // Empty state
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    marginTop: 10,
    color: "#a2a2a2",
    fontWeight: "600",
  },
});
