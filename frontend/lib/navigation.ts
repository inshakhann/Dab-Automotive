export const roles = {
  guest: "Guest",
  customer: "Customer",
  owner: "Owner",
  administrator: "Administrator",
  mechanic: "Mechanic",
  store_manager: "Store Manager",
} as const;
export type Role = keyof typeof roles;
export type Staff = Exclude<Role, "guest" | "customer">;
export function staff(role: Role): role is Staff {
  return role !== "guest" && role !== "customer";
}
export function validRole(role: unknown): role is Role {
  return typeof role === "string" && Object.hasOwn(roles, role);
}

// Relative resources correspond to backend/docs/openapi.json. Links are presentation only.
const entries = {
  logout: ["Sign out", "logout"],
  reminders: ["Reminders", "agents/reminders"],
  assistant: ["Assistant", "agents/general/message"],
  pickups: ["Pickups", "pickups"],
  transactions: ["Stock movements", "inventory/transactions"],
  home: ["Home", ""],
  services: ["Services", "packages"],
  store: ["Parts store", "store/products"],
  login: ["Sign in", "auth/login"],
  profile: ["Profile", "users/me"],
  notifications: ["Notifications", "notifications"],
  garage: ["My garage", "dashboard/user"],
  book: ["Book service", "bookings/slots"],
  myBookings: ["My bookings", "bookings"],
  cart: ["Cart", "store/cart"],
  myOrders: ["My orders", "store/orders"],
  vehicles: ["Vehicles", "vehicles"],
  dashboard: ["Dashboard", "dashboard/admin"],
  jobs: ["Job cards", "jobs"],
  bookings: ["Bookings", "bookings/admin"],
  workforce: ["Workforce", "workers"],
  inventory: ["Inventory", "inventory/parts"],
  orders: ["Orders", "store/orders"],
  invoices: ["Invoices", "invoices/{invoiceId}"],
  reports: ["Reports", "reports/profit-loss"],
  settings: ["Settings", "settings"],
  audit: ["Audit log", "audit-logs"],
  accounts: ["Accounts", "users"],
  shift: ["Dashboard", "dashboard/mechanic"],
  assigned: ["My jobs", "jobs/assigned"],
  schedule: ["Assigned bookings", "bookings/assigned"],
  attendance: ["Attendance", "attendance/check-in"],
  requests: ["Requisitions", "inventory/requisitions"],
  stock: ["Dashboard", "dashboard/inventory"],
  reviews: ["Reviews", "reviews/insights"],
  expenses: ["Expenses", "expenses"],
} as const;
export type Destination = keyof typeof entries;
export type Item = { key: Destination; name: string; resource: string };
export const item = (key: Destination): Item => ({
  key,
  name: entries[key][0],
  resource: entries[key][1],
});
const staffGroups: Record<Staff, Record<string, Destination[]>> = {
  owner: {
    Workshop: ["dashboard", "bookings", "jobs", "workforce", "vehicles"],
    Business: [
      "inventory",
      "orders",
      "invoices",
      "reports",
      "expenses",
      "reviews",
    ],
    Team: ["accounts", "requests"],
  },
  administrator: {
    Workshop: ["dashboard", "bookings", "jobs", "workforce", "vehicles"],
    Business: [
      "inventory",
      "orders",
      "invoices",
      "reports",
      "expenses",
      "reviews",
    ],
    Administration: ["accounts", "settings", "audit"],
  },
  mechanic: {
    Workshop: ["shift", "assigned", "schedule", "attendance"],
    Parts: ["inventory", "requests"],
  },
  store_manager: {
    Store: ["stock", "inventory", "requests", "store", "orders", "reviews"],
  },
};
export function groups(role: Staff) {
  return Object.entries(staffGroups[role]).map(([label, keys]) => ({
    label,
    items: keys.map(item),
  }));
}
export function publicItems(role: Role) {
  const keys: Destination[] = ["home", "services"];
  if (role !== "mechanic") keys.push("store");
  if (role === "customer") keys.push("garage", "cart");
  return keys.map(item);
}
export function accountItems(role: Role) {
  const keys: Destination[] =
    role === "guest" ? ["login"] : ["profile", "notifications"];
  if (role === "customer")
    keys.push(
      "vehicles",
      "book",
      "myBookings",
      "pickups",
      "jobs",
      "invoices",
      "myOrders",
      "reviews",
      "reminders",
    );
  if (!staff(role)) keys.push("assistant");
  if (role !== "guest") keys.push("logout");
  return keys.map(item);
}
