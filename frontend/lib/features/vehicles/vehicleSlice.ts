import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest, type ApiRow } from "../../api";

export const fetchVehicles = createAsyncThunk(
  "vehicles/fetch",
  async () => {
    const response = await apiRequest("vehicles?limit=100");
    const data = response.data as ApiRow | ApiRow[] | undefined;
    if (Array.isArray(data)) return data;
    const records = data?.records;
    return Array.isArray(records) ? records as ApiRow[] : [];
  },
);

export const saveVehicle = createAsyncThunk(
  "vehicles/save",
  async (payload: ApiRow) => apiRequest("vehicles", "POST", payload),
);

const vehicleSlice = createSlice({
  name: "vehicles",
  initialState: { items: [] as ApiRow[], loading: false, error: undefined as string | undefined },
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(fetchVehicles.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(fetchVehicles.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchVehicles.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(saveVehicle.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(saveVehicle.fulfilled, (state, action) => {
        state.loading = false;
        state.items = [action.payload.data as ApiRow, ...state.items];
      })
      .addCase(saveVehicle.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export default vehicleSlice.reducer;
