const express = require('express');
const router = express.Router();
const {
  getAllBookings,
  getBookingById,
  resetBookings
} = require('../data/mockBookings');
const {
  checkDeviceConnection,
  makeReminderCall,
  getCallBusyStatus
} = require('../services/adbCallService');

// GET /api/calls/device-status
router.get('/device-status', async (req, res) => {
  const status = await checkDeviceConnection();
  res.json({
    success: true,
    busy: getCallBusyStatus(),
    ...status
  });
});

// GET /api/calls/bookings
router.get('/bookings', (req, res) => {
  res.json({
    success: true,
    count: getAllBookings().length,
    busy: getCallBusyStatus(),
    data: getAllBookings()
  });
});

// POST /api/calls/trigger/:id
router.post('/trigger/:id', async (req, res) => {
  const { id } = req.params;
  const booking = getBookingById(id);

  if (!booking) {
    return res.status(404).json({
      success: false,
      message: `Booking with ID '${id}' not found.`
    });
  }

  if (getCallBusyStatus()) {
    return res.status(409).json({
      success: false,
      message: 'Another call is currently active on the ADB device. Try again shortly.'
    });
  }

  try {
    const result = await makeReminderCall(booking);
    return res.json({
      success: true,
      message: `Call workflow finished for ${id} with status: ${result.status}`,
      data: result
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message,
      data: getBookingById(id)
    });
  }
});

// POST /api/calls/reset
router.post('/reset', (req, res) => {
  if (getCallBusyStatus()) {
    return res.status(409).json({
      success: false,
      message: 'Cannot reset mock bookings while a call is in progress.'
    });
  }

  const data = resetBookings();
  res.json({
    success: true,
    message: 'Mock bookings have been reset to initial state.',
    data
  });
});

module.exports = router;
