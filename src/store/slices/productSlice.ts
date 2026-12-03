import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { api } from "@/config/api";
import { getImageUrl, prefetchImages } from "@/config/image";
import { setCachedProducts } from "@/config/prefs";
import { ApiResponse, Product } from "@/store/types";

interface ProductState {
  items: Product[];
  loading: boolean;
  error: string | null;
  lastFetched: number;
  selected: Product | null;
  selectedLoading: boolean;
  selectedError: string | null;
}

const FALLBACK_PRODUCTS: Product[] = [
  { _id: "fallback-1", name: "Classic Cheeseburger", description: "Juicy beef patty with cheddar and house sauce.", price: 350, category: "Burgers", images: ["https://images.unsplash.com/photo-1550547660-d9450f859349?w=400&q=65&fm=jpg&fit=crop"], stock: 50 },
  { _id: "fallback-2", name: "Pepperoni Pizza", description: "Loaded with pepperoni and mozzarella.", price: 900, category: "Pizzas", images: ["https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&q=65&fm=jpg&fit=crop"], stock: 25 },
  { _id: "fallback-3", name: "Grilled Chicken Sandwich", description: "Grilled chicken with fresh vegetables.", price: 420, category: "Sandwiches", images: ["https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=400&q=65&fm=jpg&fit=crop"], stock: 40 },
  { _id: "fallback-4", name: "Golden French Fries", description: "Crispy golden fries with signature seasoning.", price: 200, category: "Fries & Sides", images: ["https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&q=65&fm=jpg&fit=crop"], stock: 100 },
];

const initialState: ProductState = {
  items: [],
  loading: true,
  error: null,
  lastFetched: 0,
  selected: null,
  selectedLoading: false,
  selectedError: null,
};

export const fetchProducts = createAsyncThunk(
  "product/fetchProducts",
  async (_, { rejectWithValue }) => {
    try {
      const response = await fetch(api.products.getAll());

      if (!response.ok) {
        return rejectWithValue(`Failed to fetch products (${response.status})`);
      }

      const json: ApiResponse<Product[]> = await response.json();

      if (!json.success) {
        return rejectWithValue(json.message ?? "Failed to fetch products");
      }

      const list = json.data?.length ? json.data : FALLBACK_PRODUCTS;
      if (json.data?.length) {
        setCachedProducts(json.data);
        prefetchImages(json.data.map((p) => getImageUrl(p.images?.[0], 400)));
      }
      return list;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Network error while fetching products";
      return rejectWithValue(message);
    }
  }
);

export const fetchProductById = createAsyncThunk(
  "product/fetchProductById",
  async (id: string, { rejectWithValue }) => {
    const fallback = FALLBACK_PRODUCTS.find((p) => p._id === id);
    if (fallback) {
      return fallback;
    }

    try {
      const response = await fetch(api.products.getById(id));

      if (!response.ok) {
        return rejectWithValue(`Failed to fetch product (${response.status})`);
      }

      const json: ApiResponse<Product> = await response.json();

      if (!json.success) {
        return rejectWithValue(json.message ?? "Failed to fetch product");
      }

      return json.data;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Network error while fetching product";
      return rejectWithValue(message);
    }
  }
);

const productSlice = createSlice({
  name: "product",
  initialState,
  reducers: {
    setProducts: (state, action: PayloadAction<Product[]>) => {
      if (state.items.length === 0 && action.payload.length > 0) {
        state.items = action.payload;
        state.loading = false;
      }
    },
    clearSelectedProduct: (state) => {
      state.selected = null;
      state.selectedError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.loading = state.items.length === 0;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.error = null;
        state.lastFetched = Date.now();
      })
      .addCase(fetchProducts.rejected, (state) => {
        state.loading = false;
        if (state.items.length === 0) {
          state.items = FALLBACK_PRODUCTS;
        }
        state.error = null;
      })
      .addCase(fetchProductById.pending, (state) => {
        state.selectedLoading = true;
        state.selectedError = null;
      })
      .addCase(fetchProductById.fulfilled, (state, action) => {
        state.selectedLoading = false;
        state.selected = action.payload;
      })
      .addCase(fetchProductById.rejected, (state, action) => {
        state.selectedLoading = false;
        state.selectedError = action.payload as string;
      });
  },
});

export const { setProducts, clearSelectedProduct } = productSlice.actions;

export default productSlice.reducer;
