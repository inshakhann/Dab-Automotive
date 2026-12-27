const express = require("express");
const vehicleController = require("./vehicle.controller");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const {
  vehicleIdParamValidation,
  createVehicleValidation,
  updateVehicleValidation,
} = require("./vehicle.validation");

const router = express.Router();

router.use(authenticate);
const roles=require('../../middleware/allow-roles');
router.get("/:vehicleId/history",roles('customer','owner','administrator'),vehicleIdParamValidation,validate,vehicleController.getVehicleHistory);
router.get('/',roles('owner','administrator','customer'),async(req,res,next)=>{
 if(req.user.role==='customer')return next();
 try{res.json({success:true,data:(await require('../../config/db').query('SELECT * FROM vehicles WHERE NOT is_deleted ORDER BY vehicle_id DESC LIMIT $1 OFFSET $2',[req.pagination.limit,req.pagination.offset])).rows});}catch(e){next(e);}
});
router.use(roles('customer'));

router.get("/", vehicleController.getMyVehicles);

router.post("/", createVehicleValidation, validate, vehicleController.addVehicle);
router.put("/:vehicleId",updateVehicleValidation,validate,vehicleController.updateMyVehicle);
router.patch("/:vehicleId", updateVehicleValidation, validate, vehicleController.updateMyVehicle);
router.delete("/:vehicleId", vehicleIdParamValidation, validate, vehicleController.deleteMyVehicle);

module.exports = router;