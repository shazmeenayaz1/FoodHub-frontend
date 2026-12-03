import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  image?: string;
  verified?: boolean;
  role?: "user" | "admin";
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
}

const initialState: AuthState = {
  user: null,
  token: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuth: (
      state,
      action: PayloadAction<{ user: AuthUser; token: string }>
    ) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
    },
    updateUser: (state, action: PayloadAction<AuthUser>) => {
      state.user = action.payload;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
    },
  },
});

export const { setAuth, updateUser, logout } = authSlice.actions;

export default authSlice.reducer;
