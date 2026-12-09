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

const initialState: ProductState = {
  items: [],
  loading: true,
  error: null,
  lastFetched: 0,
  selected: null,
  selectedLoading: false,
  selectedError: null,
};

export const withProductDiscount = <T extends Pick<Product, "_id" | "price">>(
  product: T,
  percent: number,
) => ({
  ...product,
  discountPercent: percent,
  salePrice: Math.round(product.price * (100 - percent)) / 100,
});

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

      const list = json.data ?? [];
      if (list.length > 0) {
        setCachedProducts(list);
        prefetchImages(list.map((p) => getImageUrl(p.images?.[0], 400)));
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
    updateCatalogDiscount: (
      state,
      action: PayloadAction<{ percent: number; productIds: string[] | null }>
    ) => {
      const { percent, productIds } = action.payload;
      const ids = productIds ? new Set(productIds) : null;
      state.items = state.items.map((product) =>
        !ids || ids.has(product._id) ? withProductDiscount(product, percent) : product
      );
      if (state.selected && (!ids || ids.has(state.selected._id))) {
        state.selected = withProductDiscount(state.selected, percent);
      }
    },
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
      .addCase(fetchProducts.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) ?? "Failed to fetch products";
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

export const { setProducts, clearSelectedProduct, updateCatalogDiscount } = productSlice.actions;

export default productSlice.reducer;
