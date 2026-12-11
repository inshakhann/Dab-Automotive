const {transaction}=require('../common/database');
async function processDueReminders(){
 const hours=await require('../modules/settings/settings.service').getSetting('agents.reminder.advance_hours');
 return transaction(async client=>{
  const {rows}=await client.query("SELECT * FROM service_reminders WHERE status='PENDING' AND due_date<=CURRENT_DATE + ($1::int * INTERVAL '1 hour') FOR UPDATE SKIP LOCKED",[hours]);
  for(const r of rows){
   await client.query(`INSERT INTO notifications(user_id,type,title,message) VALUES($1,'SERVICE_REMINDER',$2,$3)`,[r.user_id,`Maintenance due: ${r.service_type}`,`Your ${r.vehicle_info||'vehicle'} is due for ${r.service_type}.`]);
   await client.query("UPDATE service_reminders SET status='SENT' WHERE id=$1",[r.id]);
  }
  return rows.length;
 });
}
module.exports={processDueReminders};
