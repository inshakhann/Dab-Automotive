const {randomUUID}=require('node:crypto');
const {httpError}=require('../../common/errors');
const {generateLlamaResponse}=require('../../integrations/llama.service');
const {getSetting}=require('../settings/settings.service');
const progress=require('../workforce/jobs/progress');

async function booking(client,userId,message,state){
  if(state.booking_id)return {state,completed:true,reply:'Already booked. Reference ID '+state.booking_id};
  const vehicles=(await client.query('SELECT vehicle_id,model,plate_no FROM vehicles JOIN customers USING(customer_id) WHERE user_id=$1 AND NOT is_deleted',[userId])).rows;
  const packages=(await client.query('SELECT package_id,name,price,estimated_duration FROM service_packages WHERE is_active')).rows;
  const text=message.toLowerCase();
  const draft={...state.draft};
  const matches=(s)=>text.includes(s.toLowerCase());
  const plates=vehicles.filter(v=>matches(v.plate_no));
  const cars=plates.length?plates:vehicles.filter(v=>matches(v.model));
  const services=packages.filter(p=>matches(p.name));
  if(cars.length)draft.vehicle_id=cars.length===1?cars[0].vehicle_id:null;
  if(services.length)draft.package_id=services.length===1?services[0].package_id:null;
  const date=message.match(/\b(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)(:\d\d(?:\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)?\b/i);
  const relative=text.match(/\b(today|tomorrow)(?: at)? (\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if(relative){
    const [,day,h,min='00',period]=relative;
    const hour=period?Number(h)%12+(period==='pm'?12:0):Number(h);
    const local=new Date(Date.now()+5*3600000+(day==='tomorrow'?86400000:0)).toISOString().slice(0,10);
    const when=new Date(local+'T'+String(hour).padStart(2,'0')+':'+min+':00+05:00');
    draft.start_time=when>Date.now() && (!period||(+h>0&&+h<=12))&&hour<24?when.toISOString():null;
  }
  if(date){
    const when=new Date(date[1]+'T'+date[2]+(date[3]||'')+(date[4]||'+05:00'));
    draft.start_time=when>Date.now() && new Date(date[1]+'T00:00Z').toISOString().startsWith(date[1])?when.toISOString():null;
  }
  if(/\b(workshop|drop off|drop-off)\b/.test(text))draft.location='workshop';
  if(/\bpick ?up\b/.test(text)){
    const address=message.match(/\bpick ?up (?:from|at) (.{5,250})$/i)?.[1];
    draft.location=address?'Pickup from '+address+' (submit a separate map request)':'pickup';
  }
  const vehicle=vehicles.find(v=>v.vehicle_id===draft.vehicle_id);
  const pkg=packages.find(p=>p.package_id===draft.package_id);
  const next={draft};
  let reply;
  if(!vehicle)reply=(await getSetting('agents.booking.vehicle_reply',client)).trim() || 'Which saved vehicle? Give its plate number or unique model.';
  else if(!pkg)reply='Which service package? Use the exact name from the catalogue.';
  else if(!draft.start_time)reply='Give a future date and time as YYYY-MM-DD HH:mm in Pakistan time.';
  else if(!require('../../config/workshop').fits(new Date(draft.start_time),new Date(Date.parse(draft.start_time)+pkg.estimated_duration*60000))){
    delete draft.start_time;
    reply='Choose a time that fits the full service within '+require('../../config/workshop').hours+'.';
  }
  else if(draft.location==='pickup')reply='Give the location as pickup from followed by your address. A separate map request is required.';
  else if(!draft.location)reply='Workshop drop-off or pickup? Pickup needs a separate map request after booking.';
  else {
    next.confirmation_id=randomUUID();
    draft.price=pkg.price;
    draft.name=pkg.name;
    draft.plate=vehicle.plate_no;
    reply=[vehicle.model,vehicle.plate_no,pkg.name,'PKR '+pkg.price,draft.start_time,draft.location].join(' | ')+'. Review and explicitly confirm to request this slot. Nothing reserved yet.';
  }
  return {state:next,reply,completed:false};
}

async function general(client,userId,message){
  const answer=(reply,state={})=>({reply,state,completed:false});
  const text=message.toLowerCase();
  if(/\b(status|progress|my booking|my repair|track)\b/.test(text)){
    if(!userId)throw httpError(401,'Sign in for private status.');
    const id=text.match(/\b\d{1,9}\b/)?.[0];
    if(!id)return answer('Give the booking ID for your booking or repair status.');
    const customer=(await client.query('SELECT customer_id FROM customers WHERE user_id=$1',[userId])).rows[0];
    const b=customer && await require('../bookings/booking.service').getBookingById(id,customer.customer_id,client);
    if(!b)throw httpError(404,'Booking not found.');
    const job=await require('../workforce/jobs/jobs.service').repairForBooking(client,id,customer.customer_id);
    return answer('Booking '+id+' is '+b.status+(job?'. Repair stage is '+progress(job.status):''));
  }
  if(/\b(book|booking|appointment|slot|availability)\b/.test(text))
    return answer('Sign in and open the Booking Agent to check and confirm a slot.',{handoff:'BOOKING'});
  if(/hours|timings|opening|closing/.test(text))return answer(require('../../config/workshop').hours);
  if(/store|products|parts/.test(text)){
    const rows=(await client.query('SELECT p.name,p.price,i.web_qty FROM products p JOIN parts t ON t.id=p.part_id JOIN inventory i ON i.part_id=t.id WHERE p.is_active AND t.is_active ORDER BY p.id LIMIT 10')).rows;
    return answer(rows.map(p=>p.name+' - PKR '+p.price+' ('+p.web_qty+' available)').join('\n')||'No active products are listed.');
  }
  if(/\b(price|prices|services?|packages?|cost|duration)\b/.test(text)){
    const rows=(await client.query('SELECT name,price,estimated_duration FROM service_packages WHERE is_active ORDER BY package_id LIMIT 10')).rows;
    return answer(rows.map(p=>p.name+' - PKR '+p.price+', '+p.estimated_duration+' min').join('\n')||'No active packages are listed.');
  }
  if(/\b(symptoms?|noise|smoke|vibration|overheating|squeak|rattle|leak|brakes?|engine|warning)\b/.test(text)){
    const warning='Preliminary guidance only. This is not a certified diagnosis. Consult a qualified mechanic. ';
    if(userId && process.env.GENERAL_AI_QUALITY_APPROVED==='true'){
      try{
        const result=await generateLlamaResponse({agentType:'GENERAL',message,currentState:{}});
        return answer(warning+result.reply);
      }catch{/* Keep the safety notice even on provider failure. */}
    }
    return answer(warning+'Automated symptom guidance is unavailable.');
  }
  return answer((await getSetting('agents.general.help_reply',client)).trim() || 'I can list service packages, check your booking or repair status, or direct you to the Booking Agent.');
}
module.exports={booking,general};
