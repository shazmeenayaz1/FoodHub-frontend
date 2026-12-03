import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { api } from "@/config/api";
import { getImageUrl, prefetchImages } from "@/config/image";
import { setCachedCategories } from "@/config/prefs";
import { ApiResponse, Category } from "@/store/types";

interface CategoryState {
  items: Category[];
  loading: boolean;
  error: string | null;
  lastFetched: number;
}

const FALLBACK_CATEGORIES: Category[] = [
  { _id: "fallback-burgers", name: "Burgers", image: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=65&fm=jpg&fit=crop" },
  { _id: "fallback-pizzas", name: "Pizzas", image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=65&fm=jpg&fit=crop" },
  { _id: "fallback-sandwiches", name: "Sandwiches", image: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&q=65&fm=jpg&fit=crop" },
  { _id: "fallback-tacos", name: "Tacos", image: "https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?w=400&q=65&fm=jpg&fit=crop" },
  { _id: "fallback-fries", name: "Fries & Sides", image: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=65&fm=jpg&fit=crop" },
  { _id: "fallback-chicken", name: "Fried Chicken", image: "https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=400&q=65&fm=jpg&fit=crop" },
];

const initialState: CategoryState = {
  items: [],
  loading: true,
  error: null,
  lastFetched: 0,
};

export const fetchCategories = createAsyncThunk(
  "category/fetchCategories",
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetch(api.categories.getAll());

      if (!response.ok) {
        return rejectWithValue(`Failed to fetch categories (${response.status})`);
      }

      const json: ApiResponse<Category[]> = await response.json();

      if (!json.success) {
        return rejectWithValue(json.message ?? "Failed to fetch categories");
      }

      const list = json.data?.length ? json.data : FALLBACK_CATEGORIES;
      if (json.data?.length) {
        setCachedCategories(json.data);
        prefetchImages(json.data.map((c) => getImageUrl(c.image, 400)));
      }
      return list;
    } catch (error) {
      return rejectWithValue(
        error instanceof Error ? error.message : "Network error while fetching categories"
      );
    }
  }
);

const categorySlice = createSlice({
  name: "category",
  initialState,
  reducers: {
    setCategories: (state, action: PayloadAction<Category[]>) => {
      if (state.items.length === 0 && action.payload.length > 0) {
        state.items = action.payload;
        state.loading = false;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategories.pending, (state) => {
        state.loading = state.items.length === 0;
        state.error = null;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchCategories.rejected, (state) => {
        state.loading = false;
        if (state.items.length === 0) {
          state.items = FALLBACK_CATEGORIES;
        }
        state.error = null;
      });
  },
});

export const { setCategories } = categorySlice.actions;

export default categorySlice.reducer;
