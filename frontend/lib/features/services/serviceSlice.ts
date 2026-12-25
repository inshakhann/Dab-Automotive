import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest, type ApiRow } from "../../api";

export const fetchPackages = createAsyncThunk(
  "services/fetchPackages",
  async () => {
    const response = await apiRequest("packages?limit=100");
    return Array.isArray(response.data) ? response.data as ApiRow[] : [];
  },
);

const serviceSlice = createSlice({
  name: "services",
  initialState: { packages: [] as ApiRow[], loading: false, error: undefined as string | undefined },
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(fetchPackages.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(fetchPackages.fulfilled, (state, action) => {
        state.loading = false;
        state.packages = action.payload;
      })
      .addCase(fetchPackages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export default serviceSlice.reducer;
