import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest, type ApiRow } from "../../api";

export const fetchCustomer = createAsyncThunk(
  "customer/fetch",
  async () => (await apiRequest("customers/me")).data as ApiRow,
);

export const saveCustomer = createAsyncThunk(
  "customer/save",
  async ({ create, payload }: { create: boolean; payload: ApiRow }) =>
    (await apiRequest("customers/me", create ? "POST" : "PATCH", payload)).data as ApiRow,
);

const customerSlice = createSlice({
  name: "customer",
  initialState: { profile: undefined as ApiRow | undefined, loading: false, error: undefined as string | undefined },
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(fetchCustomer.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(fetchCustomer.fulfilled, (state, action) => {
        state.loading = false;
        state.profile = action.payload;
      })
      .addCase(fetchCustomer.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(saveCustomer.fulfilled, (state, action) => {
        state.profile = action.payload;
        state.loading = false;
        state.error = undefined;
      })
      .addCase(saveCustomer.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(saveCustomer.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export default customerSlice.reducer;
