const initialBookings = [{
        id: "BK-101",
        customerName: "Muhammad Talha",
        customerPhone: process.env.TEST_RECIPIENT_1 || '',
        vehicle: "Toyota Corolla GLi 2021",
        serviceName: "Full Synthetic Oil Change",
        slotTime: "Tomorrow at 11:00 AM",
        status: "Pending_Reminder",
        reminderSent: false,
        lastAttemptAt: null,
        errorReason: null
    },
    {
        id: "BK-102",
        customerName: "Ali Raza",
        customerPhone: process.env.TEST_RECIPIENT_2 || '',
        vehicle: "Honda Civic X 2020",
        serviceName: "Brake Pad Replacement & Tuning",
        slotTime: "Tomorrow at 02:30 PM",
        status: "Pending_Reminder",
        reminderSent: false,
        lastAttemptAt: null,
        errorReason: null
    },
    {
        id: "BK-103",
        customerName: "Usman Tariq",
        customerPhone: process.env.TEST_RECIPIENT_3 || '',
        vehicle: "Suzuki Alto VXR 2023",
        serviceName: "AC Gas Refill & General Inspection",
        slotTime: "Tomorrow at 04:00 PM",
        status: "Pending_Reminder",
        reminderSent: false,
        lastAttemptAt: null,
        errorReason: null
    }
];

let bookings = JSON.parse(JSON.stringify(initialBookings));

function getAllBookings() {
    return bookings;
}

function getBookingById(id) {
    return bookings.find((b) => b.id === id);
}

function getPendingBookings() {
    return bookings.filter((b) => b.reminderSent === false && b.status === "Pending_Reminder");
}

function updateBooking(id, updates) {
    const booking = getBookingById(id);
    if (!booking) return null;
    Object.assign(booking, updates);
    return booking;
}

function resetBookings() {
    bookings = JSON.parse(JSON.stringify(initialBookings));
    return bookings;
}

module.exports = {
    getAllBookings,
    getBookingById,
    getPendingBookings,
    updateBooking,
    resetBookings
};