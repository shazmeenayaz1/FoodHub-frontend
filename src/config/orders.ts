import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiGet, apiPost } from "@/config/api";

const KEY = "foodhub_orders";

export interface OrderItem {
  _id: string;
  name: string;
  image?: string;
  price: number;
  quantity: number;
}

export interface Order {
  _id?: string;
  orderId: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  grandTotal: number;
  payment: string;
  name: string;
  street: string;
  phone: string;
  city: string;
  state?: string;
  zipCode?: string;
  country?: string;
  status: string;
  date: string; // ISO
}

export const normalizeServerOrder = (o: any): Order => ({
  _id: o._id,
  orderId: o.orderId || (o._id ? `#${String(o._id).slice(-6)}` : `SK${Math.floor(10000 + Math.random() * 90000)}`),
  userId: o.user?._id || o.user || o.userId,
  userName: o.user?.name || o.userName || "",
  userEmail: o.user?.email || o.userEmail || "",
  items: (o.items || []).map((i: any) => ({
    _id: i.productId || i._id || String(Math.random()),
    name: i.name || "Item",
    image: i.image || "",
    price: i.price || 0,
    quantity: i.quantity || 1,
  })),
  subtotal: o.subtotal ?? 0,
  deliveryFee: o.deliveryFee ?? 0,
  discount: o.discount ?? 0,
  grandTotal: o.grandTotal ?? 0,
  payment: o.payment || "Cash on Delivery",
  name: o.shipping?.name || o.name || o.user?.name || "",
  street: o.shipping?.street || o.street || "",
  phone: o.shipping?.phone || o.phone || o.user?.phone || "",
  city: o.shipping?.city || o.city || "",
  state: o.shipping?.state || o.state || "",
  zipCode: o.shipping?.zipCode || o.zipCode || "",
  country: o.shipping?.country || o.country || "",
  status: o.status || "Placed",
  date: o.createdAt || o.date || new Date().toISOString(),
});

export const getLocalOrders = async (): Promise<Order[]> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Order[]) : [];
  } catch (e) {
    return [];
  }
};

export const setLocalOrders = async (orders: Order[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(orders));
  } catch (e) {
    // ignore
  }
};

/** Sync any unsynced local orders belonging to the current user to backend server if logged in. */
export const syncLocalOrdersToServer = async (
  token?: string,
  userIdentifier?: string
): Promise<void> => {
  if (!token) return;
  try {
    const localAll = await getLocalOrders();
    const local = userIdentifier
      ? localAll.filter(
          (o) =>
            (!o.userEmail && !o.userId) ||
            o.userEmail === userIdentifier ||
            o.userId === userIdentifier
        )
      : localAll;
    if (local.length === 0) return;

    const res = await apiGet<any>("/orders/my", token).catch(() => null);
    const serverOrders = res?.data && Array.isArray(res.data) ? res.data : [];
    const serverOrderIds = new Set(serverOrders.map((o: any) => o.orderId || o._id));

    for (const order of local) {
      if (order.orderId && !serverOrderIds.has(order.orderId)) {
        await apiPost("/orders/create", order, token).catch(() => {});
      }
    }
  } catch (e) {
    // ignore sync errors
  }
};

/**
 * Place an order. Always keeps a local copy (offline fallback) AND tries to
 * persist it on the backend so it survives an app/server restart.
 */
export const saveOrder = async (order: Order, token?: string): Promise<void> => {
  // Local copy first (fast + offline-safe)
  const existing = await getLocalOrders();
  const byId = new Map<string, Order>();
  byId.set(order.orderId, order);
  existing.forEach((o) => {
    if (o.orderId && !byId.has(o.orderId)) byId.set(o.orderId, o);
  });
  const updated = Array.from(byId.values());
  await setLocalOrders(updated);

  // Then push to the server. Backend requires a logged-in user.
  if (token) {
    try {
      await apiPost("/orders/create", order, token);
    } catch (e) {
      // Backend unreachable — order is still saved locally.
    }
  }
};

/** Read user orders — strictly filtered so users ONLY see their own orders. */
export const getOrders = async (token?: string, userIdentifier?: string): Promise<Order[]> => {
  if (token) {
    await syncLocalOrdersToServer(token, userIdentifier).catch(() => {});
  }
  const localAll = await getLocalOrders();
  
  // Filter local orders by userIdentifier if provided
  const local = userIdentifier
    ? localAll.filter((o) => {
        if (!o.userEmail && !o.userId) return false;
        return o.userEmail === userIdentifier || o.userId === userIdentifier;
      })
    : [];

  if (token) {
    try {
      const res = await apiGet<any>("/orders/my", token);
      if (res.data && Array.isArray(res.data)) {
        const serverOrders = res.data.map(normalizeServerOrder);
        const byId = new Map<string, Order>();
        serverOrders.forEach((o) => {
          if (o.orderId) byId.set(o.orderId, o);
          else if (o._id) byId.set(o._id, o);
        });
        local.forEach((o) => {
          const key = o.orderId || o._id;
          if (key && !byId.has(key)) byId.set(key, o);
        });
        const merged = Array.from(byId.values());
        return merged.sort(
          (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
        );
      }
    } catch (e) {
      // Server unavailable — keep the user's local copy.
    }
  }

  return local.sort(
    (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
  );
};

/** Read admin orders — merge server orders with local storage so admin sees ALL orders. */
export const getAdminOrdersList = async (token?: string): Promise<Order[]> => {
  const local = await getLocalOrders();
  let merged = local;

  if (token) {
    try {
      const res = await apiGet<any>("/admin/orders", token);
      if (res.data && Array.isArray(res.data)) {
        const serverOrders = res.data.map(normalizeServerOrder);
        const byId = new Map<string, Order>();
        serverOrders.forEach((o) => {
          if (o.orderId) byId.set(o.orderId, o);
          else if (o._id) byId.set(o._id, o);
        });
        local.forEach((o) => {
          const key = o.orderId || o._id;
          if (key && !byId.has(key)) byId.set(key, o);
        });
        merged = Array.from(byId.values());
      }
    } catch (e) {
      // Server unavailable — keep the local copy.
    }
  }

  return merged.sort(
    (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
  );
};

export const clearOrders = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch (e) {
    // ignore
  }
};
