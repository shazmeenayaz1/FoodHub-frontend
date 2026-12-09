import AsyncStorage from "@react-native-async-storage/async-storage";
import type { DeliveryLocation } from "./deliveryLocation";
import { apiGet, apiPost } from "@/config/api";

const KEY = "foodhub_orders";

export interface OrderItem {
  _id: string;
  name: string;
  image?: string;
  price: number;
  quantity: number;
}

export const orderStatusLabel = (status?: string) =>
  !status || status === "Placed" ? "Pending" : status;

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
  area?: string;
  society?: string;
  phone: string;
  city: string;
  state?: string;
  zipCode?: string;
  country?: string;
  location?: DeliveryLocation;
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
  area: o.shipping?.area || o.area || "",
  society: o.shipping?.society || o.society || "",
  phone: o.shipping?.phone || o.phone || o.user?.phone || "",
  city: o.shipping?.city || o.city || "",
  state: o.shipping?.state || o.state || "",
  zipCode: o.shipping?.zipCode || o.zipCode || "",
  country: o.shipping?.country || o.country || "",
  location: o.shipping?.location ?? o.location,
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

/** Submit checkout for server confirmation, then cache the confirmed order. */
export const saveOrder = async (order: Order, token: string): Promise<void> => {
  const response = await apiPost("/orders/create", { ...order, expectedTotal: order.grandTotal }, token);
  if (!response.success || !response.data) throw new Error("Order confirmation was not received.");
  const confirmed = normalizeServerOrder(response.data);
  confirmed.userEmail = order.userEmail;
  confirmed.userName = order.userName;
  const existing = await getLocalOrders();
  const byId = new Map<string, Order>();
  byId.set(confirmed.orderId, confirmed);
  existing.forEach((o) => {
    if (o.orderId && !byId.has(o.orderId)) byId.set(o.orderId, o);
  });
  const updated = Array.from(byId.values());
  await setLocalOrders(updated).catch(() => {});
};

/** Read user orders — strictly filtered so users ONLY see their own orders. */
export const getOrders = async (token?: string, userIdentifier?: string): Promise<Order[]> => {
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
  if (!token) throw new Error("Admin sign-in required.");
  const res = await apiGet<unknown[]>("/admin/orders", token);
  if (!Array.isArray(res.data)) throw new Error("Order list is unavailable.");
  return res.data.map(normalizeServerOrder);
};

export const clearOrders = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch (e) {
    // ignore
  }
};
