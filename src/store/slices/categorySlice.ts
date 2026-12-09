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

      const list = json.data ?? [];
      if (list.length > 0) {
        setCachedCategories(list);
        prefetchImages(list.map((c) => getImageUrl(c.image, 400)));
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
      .addCase(fetchCategories.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? "Failed to fetch categories";
      });
  },
});

export const { setCategories } = categorySlice.actions;

export default categorySlice.reducer;
