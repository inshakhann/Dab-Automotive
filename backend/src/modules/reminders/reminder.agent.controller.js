const customerService = require("../customers/customer.service");
const reminderRepo = require("./reminder.agent.repository");

const getMyReminders = async (req, res, next) => {
  try {
    const customer = await customerService.getCustomerByUserId(req.user.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer profile not found" });
    }

    const reminders = await reminderRepo.findByCustomer(customer.customer_id);
    res.status(200).json({ success: true, data: reminders });
  } catch (error) {
    next(error);
  }
};

const cancelReminder = async (req, res, next) => {
  try {
    const customer = await customerService.getCustomerByUserId(req.user.id);
    const reminderId = Number(req.params.id);

    if (!customer) {
      return res.status(404).json({ success: false, message: "Customer profile not found" });
    }

    if (!Number.isSafeInteger(reminderId) || reminderId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid reminder ID" });
    }

    const reminder = await reminderRepo.cancelByCustomer(reminderId, customer.customer_id);
    if (!reminder) {
      return res.status(404).json({ success: false, message: "Pending reminder not found" });
    }

    res.status(200).json({ success: true, message: "Reminder cancelled successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = { getMyReminders, cancelReminder };
