const dashboardService = require("./dashboard.service");

async function getCustomerDashboard(req, res, next) {
  try {
    const dashboard = await dashboardService.getCustomerDashboard(req.user.id);
    return res.status(200).json({
      success: true,
      dashboard,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getCustomerDashboard };