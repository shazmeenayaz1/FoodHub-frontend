import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { Product } from "@/store/types";

interface FavouriteState {
  items: Product[];
}

const initialState: FavouriteState = {
  items: [],
};

const favouriteSlice = createSlice({
  name: "favourite",
  initialState,
  reducers: {
    setFavourites: (state, action: PayloadAction<Product[]>) => {
      state.items = action.payload;
    },
    toggleFavourite: (state, action: PayloadAction<Product>) => {
      const exists = state.items.some(
        (item) => item._id === action.payload._id
      );
      if (exists) {
        state.items = state.items.filter(
          (item) => item._id !== action.payload._id
        );
      } else {
        state.items.push(action.payload);
      }
    },
    removeFavourite: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item._id !== action.payload);
    },
    clearFavourites: (state) => {
      state.items = [];
    },
  },
});

export const {
  setFavourites,
  toggleFavourite,
  removeFavourite,
  clearFavourites,
} = favouriteSlice.actions;

export default favouriteSlice.reducer;
