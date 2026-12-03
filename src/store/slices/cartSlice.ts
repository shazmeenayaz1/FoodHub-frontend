import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { CartItem, Product } from "@/store/types";

interface CartState {
  items: CartItem[];
}

const initialState: CartState = {
  items: [],
};

const toCartItem = (product: Product): CartItem => ({
  _id: product._id,
  name: product.name,
  price: product.price,
  image: product.images?.[0] ?? "https://via.placeholder.com/300",
  quantity: 1,
  stock: product.stock,
});

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    setCart: (state, action: PayloadAction<CartItem[]>) => {
      state.items = action.payload;
    },
    addToCart: (state, action: PayloadAction<Product>) => {
      if (action.payload.stock <= 0) return;
      const existing = state.items.find((item) => item._id === action.payload._id);

      if (existing) {
        if (existing.quantity < existing.stock) {
          existing.quantity += 1;
        }
        return;
      }

      state.items.push(toCartItem(action.payload));
    },
    removeFromCart: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item._id !== action.payload);
    },
    increaseQuantity: (state, action: PayloadAction<string>) => {
      const item = state.items.find((cartItem) => cartItem._id === action.payload);
      if (item && item.quantity < item.stock) {
        item.quantity += 1;
      }
    },
    decreaseQuantity: (state, action: PayloadAction<string>) => {
      const item = state.items.find((cartItem) => cartItem._id === action.payload);
      if (item && item.quantity > 1) {
        item.quantity -= 1;
      }
    },
    clearCart: (state) => {
      state.items = [];
    },
  },
});

export const {
  setCart,
  addToCart,
  removeFromCart,
  increaseQuantity,
  decreaseQuantity,
  clearCart,
} = cartSlice.actions;

export default cartSlice.reducer;
