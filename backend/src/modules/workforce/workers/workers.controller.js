// FILE: src/modules/workforce/workers/workers.controller.js
const workersService = require('./workers.service');

const createWorker = async (req, res, next) => {
    try {
        const newWorker = await workersService.addWorker(req.body);
        res.status(201).json({ success: true, message: "Worker added successfully", data: newWorker });
    } catch (error) {
        return next(error);
    }
};

const getWorkers = async (req, res, next) => {
    try {
        const workers = await workersService.getWorkers(req.pagination);
        res.status(200).json({ success: true, data: workers });
    } catch (error) {
        return next(error);
    }
};

const updateWorker = async (req, res, next) => {
    try {
        const updated = await workersService.editWorker(req.params.id, req.body);
        res.status(200).json({ success: true, message: "Worker updated successfully", data: updated });
    } catch (error) {
        return next(error);
    }
};

const deleteWorker = async (req, res, next) => {
    try {
        const deactivated = await workersService.removeWorker(req.params.id);
        res.status(200).json({ success: true, message: "Worker deactivated successfully", data: deactivated });
    } catch (error) {
        return next(error);
    }
};

const checkIn = async (req, res, next) => {
    try {
        const attendance = await workersService.checkIn(req.user, req.params.workerId);
        res.status(200).json({ success: true, message: "Checked in successfully", data: attendance });
    } catch (error) {
        return next(error);
    }
};

const checkOut = async (req, res, next) => {
    try {
        const attendance = await workersService.checkOut(req.user, req.params.workerId);
        res.status(200).json({ success: true, message: "Checked out successfully", data: attendance });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    createWorker,
    getWorkers,
    updateWorker,
    deleteWorker,
    checkIn,
    checkOut
};