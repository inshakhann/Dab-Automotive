const router=require('express').Router();
const {body}=require('express-validator');
const db=require('../config/db');
const {httpError}=require('../common/errors');
const queries={
  service:'SELECT coalesce(nullif(description,\'\'),name) AS source FROM services WHERE service_id=$1 AND is_active',
  product:'SELECT coalesce(nullif(p.description,\'\'),p.name) AS source FROM products p JOIN parts t ON t.id=p.part_id WHERE p.id=$1 AND p.is_active AND t.is_active',
  chat:'SELECT m.content AS source FROM agent_messages m JOIN agent_conversations c ON c.id=m.conversation_id WHERE m.id=$1 AND c.user_id=$2'
};
router.post('/',require('../middleware/authenticate'),
  body('type').isIn(Object.keys(queries)).isString(),body('id').isInt({min:1,max:2147483647}).toInt(),
  body('target').isString().isIn(['en','ur']),require('../middleware/validate'),async(req,res,next)=>{
    try{
      const {type,id,target}=req.body;
      if(type==='chat' && req.user.role!=='customer')throw httpError(403,'Customer chat only.');
      const row=(await db.query(queries[type],type==='chat'?[id,req.user.id]:[id])).rows[0];
      if(!row)throw httpError(404,'Source not found.');
      const result=await require('../integrations/google').translate(row.source,target,type==='chat');
      res.json({success:true,provider:'Google',target,...result});
    }catch(e){next(e);}
  });
module.exports=router;
