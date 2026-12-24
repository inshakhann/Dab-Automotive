const express = require("express");
const packageController = require("./package.controller");
const validate = require("../../middleware/validate");
const {
  packageIdValidation,
  createPackageValidation,
} = require("./package.validation");

const router = express.Router();
const authenticate = require('../../middleware/authenticate');
const staff = require('../../middleware/allow-roles')('owner');

router.get("/", ...['limit','offset'].map(k=>require('express-validator').query(k).optional().isInt(k==='limit'?{min:1,max:100}:{min:0,max:1000000})),validate, packageController.getAllPackages);
router.get("/:id", packageIdValidation, validate, packageController.getPackageById);
router.post("/", authenticate, staff, createPackageValidation, validate, packageController.createPackage);

function modify(remove){
 return async(req,res,next)=>{
  try{
   const {transaction,audit}=require('../../common/database');
   const data=await transaction(async c=>{
    const id=req.params.id;
    const {name,description,price,duration,serviceIds}=req.body||{};
    const result=remove
      ?await c.query('UPDATE service_packages SET is_active=false,updated_at=now() WHERE package_id=$1 RETURNING *',[id])
      :await c.query('UPDATE service_packages SET name=$2,description=$3,price=$4,estimated_duration=$5,updated_at=now() WHERE package_id=$1 RETURNING *',[id,name,description,price,duration]);
    if(!result.rowCount)throw require('../../common/errors').httpError(404,'Package not found.');
    if(!remove){
      await require("./package.repository").checkServices(c,serviceIds);
      await c.query('DELETE FROM package_services WHERE package_id=$1',[id]);
      await c.query('INSERT INTO package_services SELECT $1,unnest($2::int[])',[id,serviceIds]);
    }
    await audit(c,req.user.id,remove?'package.disable':'package.update','package',id,{price:result.rows[0].price});
    return result.rows[0];
   });
   res.json({success:true,data});
  }catch(e){next(e);}
 };
}
router.put('/:id',authenticate,staff,packageIdValidation,createPackageValidation,validate,modify(false));
router.delete('/:id',authenticate,staff,packageIdValidation,validate,modify(true));
module.exports = router;