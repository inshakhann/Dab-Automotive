const express = require("express");
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./modules/auth/auth.routes");
const userRoutes = require("./modules/users/users.routes");
const passwordResetRoutes = require(
  "./modules/auth/password-reset.routes"
);
const reviewRoutes = require("./modules/reviews/reviews.routes");
const agentRoutes = require("./modules/agents/agents.routes");
const notificationRoutes = require("./modules/notifications/notifications.routes");
const dashboardRoutes = require("./modules/dashboard/dashboard.routes");

const app = express();

// Allows the backend to read JSON request bodies.
app.use(express.json());

// Basic welcome route.
app.get("/", (req, res) => {
  res.json({
    message: "Dab Automotive backend is running",
  });
});

// Database connection check & module routes.
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/auth", passwordResetRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/agents", agentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Handle URLs that do not exist.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Shared error handler.
app.use((error, req, res, next) => {
  console.error("Request error:", error.message);

  const status = error.status || 500;

  res.status(status).json({
    success: false,
    message:
      status >= 500 ? "Internal server error" : error.message || "Invalid request",
  });
});

module.exports = app;