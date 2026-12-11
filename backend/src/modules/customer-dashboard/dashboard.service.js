const dashboardRepo = require("./dashboard.repository");

async function getCustomerDashboard(userId) {
  return dashboardRepo.getCustomerDashboardSummary(userId);
}

module.exports = { getCustomerDashboard };
