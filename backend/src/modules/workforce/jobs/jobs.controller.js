// FILE: src/modules/workforce/jobs/jobs.controller.js
const jobsService = require('./jobs.service');

const createJob = async (req, res, next) => {
    try {
        const newJob = await jobsService.createJob(req.body);
        res.status(201).json({ success: true, message: "Job card created", data: newJob });
    } catch (error) {
        return next(error);
    }
};

async function refreshProgress(req,jobId,change){
 const broadcast=req.app.get('broadcastJob');
 if(broadcast)await broadcast(Number(jobId),{jobId:Number(jobId),change,updatedAt:new Date()},'progress_updated').catch(()=>{});
}
const assignJob = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const { workerId, bayId } = req.body;
        const updatedJob = await jobsService.assignJob(jobId, workerId, bayId);
        res.status(200).json({ success: true, message: "Job assigned successfully", data: updatedJob });
    } catch (error) {
        return next(error);
    }
};

const getAssignedJobs = async (req, res, next) => {
    try {
        const jobs = await jobsService.getAssignedJobs(req.user, req.params.workerId,req.pagination);
        res.status(200).json({ success: true, data: jobs });
    } catch (error) {
        return next(error);
    }
};

const getJobById = async (req, res, next) => {
    try {
        const job = await jobsService.getSingleJob(req.params.jobId);
        res.status(200).json({ success: true, data: job });
    } catch (error) {
        return next(error);
    }
};

const updateJob = async (req, res, next) => {
    try {
        if ('bay_id' in req.body) return res.status(400).json({success:false,message:'Use the assignment endpoint to change a bay.'});
        const updated = await jobsService.editJob(req.params.jobId, req.body);
        res.status(200).json({ success: true, message: "Job card updated", data: updated });
    } catch (error) {
        return next(error);
    }
};

const saveInspection = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const inspection = await jobsService.saveJobInspection(jobId, req.body);
        await refreshProgress(req,jobId,'inspection');
        res.status(201).json({ success: true, message: "Inspection saved", data: inspection });
    } catch (error) {
        return next(error);
    }
};

const updateStatus = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const { newStatus, labour_cost, parts_cost, pickup_fee } = req.body;
        const changedBy = req.user.id;

        const result = await jobsService.changeJobStatus(jobId, newStatus, changedBy, {
            labour_cost,
            parts_cost,
            pickup_fee
        });

        // Socket.IO Real-Time Update
        const broadcast=req.app.get('broadcastJob');
        if(broadcast)await broadcast(Number(jobId),{jobId:Number(jobId),newStatus,progress_stage:require('./progress')(newStatus),message:`Your vehicle status is now: ${newStatus}`,updatedAt:new Date()});

        res.status(200).json({
            success: true,
            message: newStatus === 'Completed' ? "Job completed and invoice generated" : "Status updated",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const uploadPhoto = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No photo uploaded" });
        }
        const bytes=req.file.buffer || await require('node:fs/promises').readFile(req.file.path);
        const valid = req.file.mimetype==='image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : req.file.mimetype==='image/jpeg' ? bytes[0]===255&&bytes[1]===216&&bytes[2]===255 : bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
        if(!valid)throw require('../../../common/errors').httpError(400,'File contents do not match the image type.');
        if(req.body.caption && (typeof req.body.caption!=='string'||req.body.caption.length>1000))throw require('../../../common/errors').httpError(400,'Caption must be at most 1000 characters.');
        const storage=require('../../../integrations/storage.service');
        const saved=await storage.saveUpload(req.file);
        const photoUrl=saved.photoUrl;
        const uploadedBy = req.user.id;
        const caption = req.body.caption || null;
        let photo;
        try {
            photo = await jobsService.savePhoto(jobId, photoUrl, uploadedBy, caption);
        } catch (error) {
            try {
                await storage.deleteUpload(saved.filename);
            } catch (cleanupError) {
                console.error("Uploaded object cleanup failed:", cleanupError.code || cleanupError.name);
            }
            throw error;
        }
        await refreshProgress(req,jobId,'photo');
        res.status(201).json({ success: true, message: "Photo uploaded", data: photo });
    } catch (error) {
        if(req.file?.path)await require("node:fs/promises").unlink(req.file.path).catch(()=>{});
        return next(error);
    }
};

const getVehicleHistory = async (req, res, next) => {
    try {
        const { vehicleId } = req.params;
        const history = await jobsService.getMaintenanceHistory(vehicleId,req.pagination);
        res.status(200).json({ success: true, data: history });
    } catch (error) {
        return next(error);
    }
};

const getMechanicDashboard = async (req, res, next) => {
    try {
        const dashboard = await jobsService.getDashboardData(req.user, req.params.workerId);
        res.status(200).json({ success: true, data: dashboard });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    createJob,
    assignJob,
    getAssignedJobs,
    getJobById,
    updateJob,
    saveInspection,
    updateStatus,
    uploadPhoto,
    getVehicleHistory,
    getMechanicDashboard
};