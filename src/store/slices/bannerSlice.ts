import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { api } from "@/config/api";
import { getImageUrl, prefetchImages } from "@/config/image";
import { setCachedBanners } from "@/config/prefs";
import { ApiResponse, Banner } from "@/store/types";

interface BannerState {
  items: Banner[];
  loading: boolean;
  error: string | null;
  lastFetched: number;
}

const initialState: BannerState = {
  items: [],
  loading: false,
  error: null,
  lastFetched: 0,
};

export const fetchBanners = createAsyncThunk(
  "banner/fetchBanners",
  async (_, { rejectWithValue }) => {
    try {
      const url = api.banners.getAll();
      const response = await fetch(url);

      if (!response.ok) {
        return rejectWithValue(`Failed to fetch banners (${response.status})`);
      }

      const json: ApiResponse<Banner[]> = await response.json();

      if (!json.success) {
        return rejectWithValue(json.message ?? "Failed to fetch banners");
      }

      const list = json.data ?? [];
      setCachedBanners(list);
      prefetchImages(list.map((b) => getImageUrl(b.image, 720)));
      return list;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Network error while fetching banners";
      return rejectWithValue(message);
    }
  }
);

const bannerSlice = createSlice({
  name: "banner",
  initialState,
  reducers: {
    setBanners: (state, action: PayloadAction<Banner[]>) => {
      if (state.items.length === 0 && action.payload.length > 0) {
        state.items = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBanners.pending, (state) => {
        state.loading = state.items.length === 0;
        state.error = null;
      })
      .addCase(fetchBanners.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        state.lastFetched = Date.now();
      })
      .addCase(fetchBanners.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setBanners } = bannerSlice.actions;

export default bannerSlice.reducer;
