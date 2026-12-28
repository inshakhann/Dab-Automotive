import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest, type ApiRow } from "../../api";

export const login = createAsyncThunk(
  "auth/login",
  async (credentials: { email: string; password: string }) =>
    apiRequest("auth/login", "POST", credentials),
);

type AuthState = {
  loading: boolean;
  error?: string;
};

const authSlice = createSlice({
  name: "auth",
  initialState: { loading: false } as AuthState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(login.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        // The sign-in screen moves to its code step instead of showing an error.
        state.error =
          action.error.code === "EMAIL_NOT_VERIFIED"
            ? undefined
            : action.error.message || "Sign-in failed.";
      });
  },
});

export default authSlice.reducer;
