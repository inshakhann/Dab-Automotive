import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./features/auth/authSlice";
import bookingsReducer from "./features/booking/bookingSlice";
import vehiclesReducer from "./features/vehicles/vehicleSlice";
import servicesReducer from "./features/services/serviceSlice";
import customerReducer from "./features/customer/customerSlice";

export const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      bookings: bookingsReducer,
      vehicles: vehiclesReducer,
      services: servicesReducer,
      customer: customerReducer,
    },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
