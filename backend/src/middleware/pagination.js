// Collection reads use strict scalar inputs and stable database ordering.
module.exports=function pagination(req,res,next){
  const {limit='100',offset='0'}=req.query;
  const valid=value=>typeof value==='string' && /^\d{1,7}$/.test(value);
  if(!valid(limit)||!valid(offset)||Number(limit)<1||Number(limit)>100||Number(offset)>1000000){
    return res.status(400).json({success:false,message:'Use limit 1-100 and offset 0-1000000.'});
  }
  req.pagination={limit:Number(limit),offset:Number(offset)};
  next();
};
