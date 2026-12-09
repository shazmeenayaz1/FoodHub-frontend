import { getSavedShopping, setSavedShopping, type SavedShopping } from "@/config/prefs";
import { setCart } from "./slices/cartSlice";
import { setFavourites } from "./slices/favouriteSlice";
import { store, type RootState } from "./store";

const guestKey = "guest";
const accountKey = (userId?: string) => userId ? `account:${userId}` : guestKey;
const emptyShopping: SavedShopping = { cart: [], favourites: [] };

const shoppingFromState = (state: RootState): SavedShopping => ({
  cart: state.cart.items,
  favourites: state.favourite.items,
});

function mergeShopping(saved: SavedShopping, incoming: SavedShopping): SavedShopping {
  const cart = new Map(saved.cart.map((item) => [item._id, item]));
  for (const item of incoming.cart) {
    const existing = cart.get(item._id);
    cart.set(item._id, existing
      ? { ...item, quantity: Math.max(existing.quantity, item.quantity) }
      : item);
  }
  const favourites = new Map(saved.favourites.map((item) => [item._id, item]));
  for (const item of incoming.favourites) favourites.set(item._id, item);
  return { cart: [...cart.values()], favourites: [...favourites.values()] };
}

export async function startShoppingPersistence(initialUserId?: string, cancelled = () => false) {
  const saved = await getSavedShopping(accountKey(initialUserId));
  if (cancelled()) return;

  let activeKey = accountKey(store.getState().auth.user?._id);
  let current = mergeShopping(saved[activeKey] ?? emptyShopping, shoppingFromState(store.getState()));
  let switching = false;
  let pendingWrite = Promise.resolve();

  const restore = () => {
    switching = true;
    store.dispatch(setCart(current.cart));
    store.dispatch(setFavourites(current.favourites));
    switching = false;
  };

  const persist = () => {
    saved[activeKey] = current;
    const snapshot = { ...saved };
    pendingWrite = pendingWrite.then(() => setSavedShopping(snapshot));
  };

  restore();
  persist();
  return store.subscribe(() => {
    if (switching) return;
    const state = store.getState();
    const nextKey = accountKey(state.auth.user?._id);
    if (nextKey !== activeKey) {
      const next = saved[nextKey] ?? emptyShopping;
      if (activeKey === guestKey) {
        current = mergeShopping(next, current);
        saved[guestKey] = emptyShopping;
      } else {
        current = next;
      }
      activeKey = nextKey;
      restore();
      persist();
      return;
    }
    if (current.cart === state.cart.items && current.favourites === state.favourite.items) return;
    current = shoppingFromState(state);
    persist();
  });
}
