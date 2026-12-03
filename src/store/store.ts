import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/store/slices/authSlice";
import bannerReducer from "@/store/slices/bannerSlice";
import cartReducer from "@/store/slices/cartSlice";
import categoryReducer from "@/store/slices/categorySlice";
import favouriteReducer from "@/store/slices/favouriteSlice";
import productReducer from "@/store/slices/productSlice";
import themeReducer from "@/store/slices/themeSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    banner: bannerReducer,
    cart: cartReducer,
    category: categoryReducer,
    favourite: favouriteReducer,
    product: productReducer,
    theme: themeReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
