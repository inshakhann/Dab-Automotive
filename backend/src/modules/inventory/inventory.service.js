// PostgreSQL implementation of Roman's parts, stock ledger and requisition workflows.
const db = require('../../config/db');
const {transaction,audit}=require('../../common/database');
const {httpError}=require('../../common/errors');
async function ledger(c,part,type,quantity,actor,source,destination,referenceType=null,referenceId=null,notes=null){
 await c.query(`INSERT INTO inventory_transactions(part_id,type,quantity,performed_by,source_stock,destination_stock,reference_type,reference_id,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[part,type,quantity,actor,source,destination,referenceType,referenceId,notes]);
}
async function notifyManagers(c,type,title,message){
 await c.query(`INSERT INTO notifications(user_id,type,title,message) SELECT u.id,$1::varchar,$2::varchar,$3::text FROM users u JOIN roles r ON r.id=u.role_id WHERE u.status='active' AND r.name IN ('store_manager','owner') AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.user_id=u.id AND n.type=$1 AND n.title=$2 AND NOT n.is_read)`,[type,title,message]);
}
async function lowStock(c,partId){
 const p=(await c.query('SELECT p.*,i.workshop_qty,i.web_qty,i.low_stock_threshold FROM parts p JOIN inventory i ON i.part_id=p.id WHERE p.id=$1',[partId])).rows[0];
 if(p&&p.workshop_qty+p.web_qty<=p.low_stock_threshold)await notifyManagers(c,'LOW_STOCK',`Low stock: ${p.sku}`,`${p.name}: ${p.workshop_qty+p.web_qty} units available; threshold ${p.low_stock_threshold}.`);
}
async function list({search='',low_stock=false,limit=100,offset=0}={}){
 return (await db.query(`SELECT p.*,i.workshop_qty,i.web_qty,i.reserved_qty,i.low_stock_threshold FROM parts p JOIN inventory i ON i.part_id=p.id WHERE (p.name ILIKE $1 OR p.sku ILIKE $1) AND (NOT $2::boolean OR i.workshop_qty+i.web_qty<=i.low_stock_threshold) ORDER BY p.id LIMIT $3 OFFSET $4`,[`%${search}%`,low_stock,limit,offset])).rows;
}
async function get(id,c=db){const p=(await c.query('SELECT p.*,i.workshop_qty,i.web_qty,i.reserved_qty,i.low_stock_threshold FROM parts p JOIN inventory i ON i.part_id=p.id WHERE p.id=$1',[id])).rows[0];if(!p)throw httpError(404,'Part not found.');return p;}
async function create(data,actor){return transaction(async c=>{
 const p=(await c.query('INSERT INTO parts(sku,name,description,unit,unit_cost,unit_price) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[data.sku,data.name,data.description||null,data.unit||'pcs',data.unit_cost,data.unit_price])).rows[0];
 await c.query('INSERT INTO inventory(part_id,workshop_qty,web_qty,low_stock_threshold) VALUES($1,$2,$3,$4)',[p.id,data.workshop_qty||0,data.web_qty||0,data.low_stock_threshold??5]);
 for(const stock of ['workshop','web'])if(data[`${stock}_qty`])await ledger(c,p.id,'Purchase',data[`${stock}_qty`],actor,'supplier',stock);
 await audit(c,actor,'inventory.part.create','part',p.id,{sku:p.sku});await lowStock(c,p.id);return get(p.id,c);
});}
async function update(id,data,actor){return transaction(async c=>{
 await c.query('SELECT id FROM parts WHERE id=$1 FOR UPDATE',[id]);await c.query('SELECT part_id FROM inventory WHERE part_id=$1 FOR UPDATE',[id]);await get(id,c);
 await c.query(`UPDATE parts SET name=COALESCE($2,name),description=COALESCE($3,description),unit_cost=COALESCE($4,unit_cost),unit_price=COALESCE($5,unit_price),is_active=COALESCE($6,is_active),updated_at=now() WHERE id=$1`,[id,data.name,data.description,data.unit_cost,data.unit_price,data.is_active]);
 if(data.low_stock_threshold!==undefined)await c.query('UPDATE inventory SET low_stock_threshold=$2 WHERE part_id=$1',[id,data.low_stock_threshold]);
 await lowStock(c,id);await audit(c,actor,'inventory.part.update','part',id,{fields:Object.keys(data)});return get(id,c);
});}
async function adjust(id,data,actor){return transaction(async c=>{
 const stock=(await c.query('SELECT * FROM inventory WHERE part_id=$1 FOR UPDATE',[id])).rows[0];if(!stock)throw httpError(404,'Part not found.');
 const {type,quantity,source_stock,destination_stock}=data;
 let workshop=stock.workshop_qty,web=stock.web_qty;
 if(type==='Purchase')destination_stock==='web'?web+=quantity:workshop+=quantity;
 else if(type==='Allocation'){
  if(source_stock===destination_stock)throw httpError(400,'Allocation requires two different stock locations.');
  if(source_stock==='web'){web-=quantity;workshop+=quantity;}else{workshop-=quantity;web+=quantity;}
 }else{source_stock==='web'?web+=quantity:workshop+=quantity;}
 if(workshop<0||web<0)throw httpError(409,'Insufficient available stock.');
 await c.query('UPDATE inventory SET workshop_qty=$2,web_qty=$3,updated_at=now() WHERE part_id=$1',[id,workshop,web]);
 await ledger(c,id,type,quantity,actor,source_stock||'supplier',destination_stock||source_stock,null,null,data.notes);
 await lowStock(c,id);await audit(c,actor,'inventory.stock.adjust','part',id,{type,quantity});return get(id,c);
});}
async function createRequisition(data,user){return transaction(async c=>{
 const job=(await c.query('SELECT j.*,w.user_id FROM job_cards j LEFT JOIN workers w ON w.id=j.assigned_worker_id WHERE j.id=$1 FOR UPDATE OF j',[data.job_card_id])).rows[0];
 if(!job)throw httpError(404,'Job not found.');
 if(job.user_id!==user.id)throw httpError(403,'Request parts only for your assigned job.');
 if(['Completed','Cancelled'].includes(job.status))throw httpError(409,'Job is closed.');
 if(new Set(data.items.map(i=>Number(i.part_id))).size!==data.items.length)throw httpError(400,'Duplicate part IDs are not allowed.');
 const req=(await c.query('INSERT INTO parts_requisitions(job_card_id,requested_by) VALUES($1,$2) RETURNING *',[data.job_card_id,user.id])).rows[0];
 for(const i of data.items){const p=await get(i.part_id,c);if(!p.is_active)throw httpError(400,'Part is inactive.');await c.query('INSERT INTO requisition_items(requisition_id,part_id,quantity_requested) VALUES($1,$2,$3)',[req.id,i.part_id,i.quantity]);}
 await notifyManagers(c,'REQUISITION_PENDING',`Parts request #${req.id}`,`Parts requested for job #${data.job_card_id}.`);return req;
});}
async function requisitions(user,{limit=100,offset=0}={}){return (await db.query(`SELECT r.*,COALESCE((SELECT json_agg(i) FROM requisition_items i WHERE i.requisition_id=r.id),'[]'::json) AS items FROM parts_requisitions r WHERE $1::boolean OR requested_by=$2 ORDER BY id DESC LIMIT $3 OFFSET $4`,[user.role!=='mechanic',user.id,limit,offset])).rows;}
async function decide(id,data,user){return transaction(async c=>{
 const r=(await c.query('SELECT * FROM parts_requisitions WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!r)throw httpError(404,'Requisition not found.');if(r.status!=='Pending')throw httpError(409,'Requisition has already been decided.');
 const job=(await c.query('SELECT status FROM job_cards WHERE id=$1 FOR UPDATE',[r.job_card_id])).rows[0];
 if(data.decision==='approve'){
  if(['Completed','Cancelled'].includes(job.status))throw httpError(409,'Cannot issue parts to a closed job.');
  const items=(await c.query('SELECT * FROM requisition_items WHERE requisition_id=$1 ORDER BY part_id',[id])).rows;
  for(const i of items){
   const stock=(await c.query('SELECT i.*,p.unit_price FROM inventory i JOIN parts p ON p.id=i.part_id WHERE part_id=$1 FOR UPDATE OF i',[i.part_id])).rows[0];
   if(stock.workshop_qty<i.quantity_requested)throw httpError(409,'Insufficient workshop stock.');
   await c.query('UPDATE inventory SET workshop_qty=workshop_qty-$2,updated_at=now() WHERE part_id=$1',[i.part_id,i.quantity_requested]);
   await c.query('UPDATE requisition_items SET quantity_issued=quantity_requested,unit_price=$2 WHERE id=$1',[i.id,stock.unit_price]);
   await ledger(c,i.part_id,'Issue',i.quantity_requested,user.id,'workshop','job_card','Requisition',id);await lowStock(c,i.part_id);
  }
 }
 const status=data.decision==='approve'?'Issued':'Rejected';
 const updated=(await c.query('UPDATE parts_requisitions SET status=$2,rejection_reason=$3,updated_at=now() WHERE id=$1 RETURNING *',[id,status,data.reason||null])).rows[0];
 await c.query("INSERT INTO notifications(user_id,type,title,message) VALUES($1,'REQUISITION_DECISION',$2,$3)",[r.requested_by,`Parts request #${id}: ${status}`,data.reason||'Parts have been issued.']);await audit(c,user.id,'inventory.requisition.decision','requisition',id,{status});return updated;
});}
async function dashboard(){
 const result=(await db.query(`SELECT (SELECT count(*)::int FROM parts WHERE is_active) AS total_parts,COALESCE(sum(workshop_qty),0)::int AS workshop_stock,COALESCE(sum(web_qty),0)::int AS web_stock,COALESCE(sum(reserved_qty),0)::int AS reserved_stock,count(*) FILTER(WHERE workshop_qty+web_qty<=low_stock_threshold)::int AS low_stock_count FROM inventory`)).rows[0];
 return {...result,low_stock:await list({low_stock:true}),recent_transactions:(await db.query('SELECT * FROM inventory_transactions ORDER BY id DESC LIMIT 20')).rows,pending_requisitions:(await db.query("SELECT count(*)::int AS n FROM parts_requisitions WHERE status='Pending'")).rows[0].n,pending_orders:(await db.query("SELECT count(*)::int AS n FROM orders WHERE status IN ('Placed','Packed')")).rows[0].n};
}
module.exports={list,get,create,update,adjust,createRequisition,requisitions,decide,dashboard,ledger,lowStock};
