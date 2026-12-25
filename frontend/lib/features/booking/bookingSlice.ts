import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { apiRequest } from "../../api";

export const fetchBookings = createAsyncThunk(
  "bookings/fetch",
  async () => {
    const response = await apiRequest("bookings?limit=100");
    const data = response.data as Record<string, unknown> | unknown[] | undefined;
    if (Array.isArray(data)) return data as Record<string, unknown>[];
    const records = (data as Record<string, unknown> | undefined)?.records;
    return Array.isArray(records) ? records as Record<string, unknown>[] : [];
  },
);

export const createBooking = createAsyncThunk(
  "bookings/create",
  async (payload: Record<string, unknown>) =>
    apiRequest("bookings", "POST", payload),
);

export const rescheduleBooking = createAsyncThunk(
  "bookings/reschedule",
  async ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
    apiRequest(`bookings/${id}`, "PUT", payload),
);

const bookingSlice = createSlice({
  name: "bookings",
  initialState: { items: [] as Record<string, unknown>[], loading: false, error: undefined as string | undefined },
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(fetchBookings.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(fetchBookings.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchBookings.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(createBooking.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(createBooking.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(createBooking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      })
      .addCase(rescheduleBooking.pending, (state) => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(rescheduleBooking.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(rescheduleBooking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message;
      });
  },
});

export default bookingSlice.reducer;
