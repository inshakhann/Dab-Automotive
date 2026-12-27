// Real PostgreSQL + HTTP integration in a disposable, isolated *_test database schema.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {Pool}=require('pg');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.join(__dirname,'..');
test('Combined team workflows',async t=>{
 const raw=process.env.TEST_DATABASE_URL;assert.ok(raw,'TEST_DATABASE_URL is required.');
 const url=new URL(raw);assert.match(url.pathname,/_test$/,'Use a disposable *_test database.');
 assert.ok(['127.0.0.1','::1','[::1]'].includes(url.hostname)&&url.port&&url.port!=='5432','Use a disposable PostgreSQL container bound to a non-default loopback port.');
 const setup=new Pool({connectionString:raw});const schema='team_'+crypto.randomBytes(6).toString('hex');
 await setup.query(`CREATE SCHEMA ${schema}`);
 Object.assign(process.env,{NODE_ENV:'test',DATABASE_URL:raw,PGHOST:url.hostname,PGPORT:url.port,PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:url.pathname.slice(1),PGOPTIONS:`-c search_path=${schema}`,JWT_SECRET:crypto.randomBytes(32).toString('hex'),OTP_SECRET:crypto.randomBytes(32).toString('hex'),SETTINGS_ENCRYPTION_KEY:crypto.randomBytes(32).toString('hex'),MAIL_MODE:'test',REMINDERS_ENABLED:'false',WORKSHOP_LATITUDE:'33.6844',WORKSHOP_LONGITUDE:'73.0479',PICKUP_FEE_PER_KM:'50'});
 let db,server,io;const clients=[];
 try{
  const migration=spawnSync(process.execPath,['database/migrate.js'],{cwd:root,env:process.env,encoding:'utf8'});assert.equal(migration.status,0,migration.stdout+migration.stderr);
  db=require('../src/config/db');
  const email=require('../src/integrations/email.service');let sent=0;
  email.sendBookingReminder=async()=>{sent++;};email.sendOwnerOperationalAlert=async()=>{sent++;};email.sendStaffDecisionEmail=async()=>{};
  const app=require('../src/app');server=require('http').createServer(app);io=require('../src/integrations/socket.service').attachSocket(server,app);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
  const jwt=require('../src/config/jwt');
  const makeUser=async role=>{const u=(await db.query("INSERT INTO users(full_name,email,phone,password_hash,role_id) SELECT $1,$2,'03000000000','test-only-unused-password',id FROM roles WHERE name=$3 RETURNING id,token_version",[role,`${role}-${crypto.randomBytes(3).toString('hex')}@example.com`,role])).rows[0];return {...u,role,token:jwt.createAccessToken(u)};};
  const owner=await makeUser('owner'),admin=await makeUser('administrator'),manager=await makeUser('store_manager'),mechanic=await makeUser('mechanic'),otherMechanic=await makeUser('mechanic'),customer=await makeUser('customer'),stranger=await makeUser('customer');
  const api=async(method,p,user,body,expected=200)=>{const r=await fetch(base+p,{method,headers:{...(user?{Authorization:`Bearer ${user.token}`} : {}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});const j=await r.json();assert.equal(r.status,expected,`${method} ${p}: ${JSON.stringify(j)}`);return j;};
  let vehicle,vehicle2,service,pkg,bay,booking,job,worker,worker2,part,product,category,order,invoice;
  await t.test('catalogue writes require staff; customer profile, vehicle and pickup integrate',async()=>{
   const data={name:'Oil service',price:'100.00',duration:60};
   await api('POST','/api/services',null,data,401);await api('POST','/api/services',customer,data,403);
   service=(await api('POST','/api/services',owner,data,201)).data;
   pkg=(await api('POST','/api/packages',owner,{name:'Service package',price:'100.00',duration:60,serviceIds:[service.service_id]},201)).data;
   bay=(await api('POST','/api/bays',owner,{name:'Bay A'},201)).data;
   for(const u of [customer,stranger])await api('POST','/api/customers/me',u,{address:'Test street',city:'Islamabad'},201);
   vehicle=(await api('POST','/api/vehicles',customer,{make:'Toyota',model:'Corolla',year:2022,plate_no:'TEST-1'},201)).data;
   vehicle2=(await api('POST','/api/vehicles',stranger,{make:'Honda',model:'City',year:2022,plate_no:'TEST-2'},201)).data;
  });
  await t.test('role boundaries, visitor restrictions and disabled ADB',async()=>{
   process.env.VOICE_CALL_ENABLED='false';
   const voice=require('../dab-adb-voice-agent/server');
   const local=voice.listen(0,'127.0.0.1');
   try{
     await require('node:events').once(local,'listening');
     const root='http://127.0.0.1:'+local.address().port;
     assert.equal((await fetch(root+'/health')).status,200);
     assert.equal((await fetch(root+'/api/calls/bookings')).status,503);
   }finally{local.close();}
   await api('GET','/api/inventory/requisitions',admin,undefined,403);
   await api('POST','/api/packages',admin,{},403);
   await api('GET','/api/dashboard/inventory',owner,undefined,403);
   await api('GET','/api/reviews/insights',manager);
   await api('PUT','/api/reviews/1/flag',customer,{reason:'Test'},403);
   await api('GET','/api/audit-logs',owner,undefined,403);
   assert.equal((await api('GET','/api/workshop/capacity')).data.total,1);
   const spare=(await api('POST','/api/services',owner,{name:'Unused service',price:33,duration:20},201)).data;
   await api('DELETE','/api/services/'+spare.service_id,admin,undefined,403);
   await api('DELETE','/api/services/'+service.service_id,owner,undefined,409);
   await api('DELETE','/api/services/'+spare.service_id,owner);
   await api('GET','/api/services/'+spare.service_id,null,undefined,404);
   await api('POST','/api/packages',owner,{name:'Disabled service',price:100,duration:30,serviceIds:[spare.service_id]},400);
   const temp=(await api('POST','/api/packages',owner,{name:'Extra package',price:123,duration:50,serviceIds:[service.service_id]},201)).data;
   await api('PUT','/api/packages/'+temp.package_id,owner,{name:'Updated',price:222,duration:50,serviceIds:[service.service_id]});
   await api('DELETE','/api/packages/'+temp.package_id,owner);
   assert.ok(!(await api('GET','/api/packages')).data.some(p=>p.package_id===temp.package_id));
   await api('GET','/api/agents/conversations',mechanic,undefined,403);
   await api('GET','/api/vehicles',manager,undefined,403);
   await api('GET','/api/store/cart',null,undefined,401);
  });
  const future=new Date(Date.now()+7*86400000).toISOString().slice(0,10)+'T18:00:00+05:00';
  await t.test('concurrent bookings cannot occupy the same bay; reminders and ownership work',async()=>{
   const cid=(await db.query('SELECT customer_id FROM customers WHERE user_id=$1',[customer.id])).rows[0].customer_id;
   const strangerId=(await db.query('SELECT customer_id FROM customers WHERE user_id=$1',[stranger.id])).rows[0].customer_id;
   const svc=require('../src/modules/bookings/booking.service');
   await assert.rejects(svc.createBooking(cid,vehicle.vehicle_id,pkg.package_id,future.replace('18:00','18:01')),/within/);
   const results=await Promise.allSettled([
    svc.createBooking(cid,vehicle.vehicle_id,pkg.package_id,future),
    svc.createBooking(strangerId,vehicle2.vehicle_id,pkg.package_id,future),
   ]);
   assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
   const winner=results.find(r=>r.status==='fulfilled').value;
   if(winner.customer_id===cid)booking=winner;
   else{
    await svc.cancelBooking(winner.booking_id,strangerId);
    booking=await svc.createBooking(cid,vehicle.vehicle_id,pkg.package_id,future);
   }
   await api('DELETE',`/api/bookings/${booking.booking_id}`,customer);
   booking=(await api('POST','/api/bookings',customer,{vehicleId:vehicle.vehicle_id,packageId:pkg.package_id,startTime:future},201)).data;
   assert.equal((await db.query('SELECT count(*)::int n FROM reminders WHERE booking_id=$1',[booking.booking_id])).rows[0].n,2);
   await api('GET',`/api/bookings/${booking.booking_id}`,stranger,undefined,404);
   const pickup=(await api('POST','/api/pickups',customer,{bookingId:booking.booking_id,address:'Test address Islamabad',latitude:33.6844,longitude:73.0479},201)).data;
   await api('GET','/api/bookings/admin',customer,undefined,403);
   assert.ok((await api('GET','/api/bookings/admin',owner)).data.some(x=>x.booking_id===booking.booking_id));
   await api('PUT',`/api/bookings/${booking.booking_id}/confirm`,owner,{});
   await api('PUT',`/api/pickups/${pickup.pickup_id}/status`,owner,{status:'confirmed'});
   await api('PUT',`/api/pickups/${pickup.pickup_id}/status`,owner,{status:'picked_up'});
  });
  await t.test('workers, attendance, job ownership and booking freeze',async()=>{
   await api('POST','/api/workers',owner,{user_id:customer.id,designation:'Mechanic'},400);
   worker=(await api('POST','/api/workers',owner,{user_id:mechanic.id,designation:'Mechanic'},201)).data;
   worker2=(await api('POST','/api/workers',owner,{user_id:otherMechanic.id,designation:'Mechanic'},201)).data;
   await api('POST','/api/attendance/check-in',mechanic,{},200);
   await api('POST','/api/attendance/check-in',mechanic,{},400);
   await api('POST','/api/attendance/check-out',mechanic,{});
   const attendance='/api/workshop/attendance';
   assert.equal((await api('GET',attendance,mechanic)).data.length,1);
   assert.equal((await api('GET',attendance,otherMechanic)).data.length,0);
   await api('GET',attendance+'?worker_id='+worker.id,mechanic,undefined,403);
   await api('GET',attendance,customer,undefined,403);
   assert.equal((await api('GET',attendance+'?worker_id='+worker.id,owner)).data.length,1);
   job=(await api('POST','/api/jobs/create',owner,{booking_id:booking.booking_id,vehicle_id:vehicle.vehicle_id,complaint_details:'Oil service'},201)).data;
   await api('PUT',`/api/jobs/${job.id}/assign`,owner,{workerId:worker.id,bayId:bay.bay_id});
   const bookingService=require('../src/modules/bookings/booking.service');
   const customerId=(await db.query('SELECT customer_id FROM customers WHERE user_id=$1',[customer.id])).rows[0].customer_id;
   const adjacentStart=new Date(new Date(future).getTime()-60*60*1000).toISOString();
   const adjacentBooking=await bookingService.createBooking(customerId,vehicle.vehicle_id,pkg.package_id,adjacentStart);
   const adjacentJob=(await api('POST','/api/jobs/create',owner,{booking_id:adjacentBooking.booking_id,vehicle_id:vehicle.vehicle_id,complaint_details:'Adjacent scheduled service'},201)).data;
   await api('PUT',`/api/jobs/${adjacentJob.id}/assign`,owner,{workerId:worker.id,bayId:bay.bay_id});
   assert.equal((await db.query('SELECT bay_id FROM job_cards WHERE id=$1',[adjacentJob.id])).rows[0].bay_id,bay.bay_id);
   await api('PUT',`/api/jobs/${adjacentJob.id}`,owner,{bay_id:bay.bay_id+1},400);
   const unchangedBay=(await db.query('SELECT j.bay_id,b.bay_id AS reservation_bay_id FROM job_cards j JOIN service_bookings b USING(booking_id) WHERE j.id=$1',[adjacentJob.id])).rows[0];
   assert.equal(unchangedBay.bay_id,bay.bay_id);
   assert.equal(unchangedBay.reservation_bay_id,bay.bay_id);
   const bayB=(await api('POST','/api/bays',owner,{name:'Bay B'},201)).data;
   const overlapStart=future.replace('18:00:00','14:00:00');
   const overlapBookingA=await bookingService.createBooking(customerId,vehicle.vehicle_id,pkg.package_id,overlapStart);
   const strangerId=(await db.query('SELECT customer_id FROM customers WHERE user_id=$1',[stranger.id])).rows[0].customer_id;
   const overlapCustomer=await makeUser('customer');
   await api('POST','/api/customers/me',overlapCustomer,{address:'Test overlap street',city:'Islamabad'},201);
   const overlapVehicle=(await api('POST','/api/vehicles',overlapCustomer,{make:'Honda',model:'Civic',year:2021,plate_no:'TEST-OVERLAP'},201)).data;
   const overlapCustomerId=(await db.query('SELECT customer_id FROM customers WHERE user_id=$1',[overlapCustomer.id])).rows[0].customer_id;
   const overlapBookingB=await bookingService.createBooking(overlapCustomerId,overlapVehicle.vehicle_id,pkg.package_id,overlapStart);
   assert.deepEqual([overlapBookingA.bay_id,overlapBookingB.bay_id],[bay.bay_id,bayB.bay_id]);
   const overlapJobA=(await api('POST','/api/jobs/create',owner,{booking_id:overlapBookingA.booking_id,vehicle_id:vehicle.vehicle_id,complaint_details:'Overlapping bay test A'},201)).data;
   const overlapJobB=(await api('POST','/api/jobs/create',owner,{booking_id:overlapBookingB.booking_id,vehicle_id:overlapVehicle.vehicle_id,complaint_details:'Overlapping bay test B'},201)).data;
   await assert.rejects(
    db.query('UPDATE service_bookings SET bay_id=$1 WHERE booking_id=$2',[bay.bay_id,overlapBookingB.booking_id]),
    error=>error.code==='23P01',
   );
   const assignOverlap=async(id,workerId)=>{
    const response=await fetch(base+`/api/jobs/${id}/assign`,{method:'PUT',headers:{Authorization:`Bearer ${owner.token}`,'Content-Type':'application/json'},body:JSON.stringify({workerId,bayId:bay.bay_id})});
    return {status:response.status,body:await response.json()};
   };
   const concurrentAssignments=await Promise.all([
    assignOverlap(overlapJobA.id,worker.id),
    assignOverlap(overlapJobB.id,worker2.id),
   ]);
   assert.deepEqual(concurrentAssignments.map(r=>r.status).sort(),[200,409]);
   await api('GET',`/api/jobs/${job.id}`,stranger,undefined,403);await api('GET',`/api/jobs/${job.id}`,otherMechanic,undefined,403);
   await api('GET','/api/jobs/assigned/'+(worker.id+1),mechanic,undefined,403);
   await api('GET','/api/jobs/dashboard/mechanic/'+(worker.id+1),mechanic,undefined,403);
   const current=await api('GET','/api/jobs/'+job.id,customer);
   assert.equal(current.data.progress_stage,'Received');
   const options=(await api('GET','/api/jobs/'+job.id+'/availability',owner)).data;
   assert.ok(options.mechanics.some(w=>w.id===worker.id&&w.available));
   assert.ok(options.bays.some(b=>b.bay_id===bay.bay_id&&b.available));
   await api('PUT','/api/jobs/'+job.id+'/assign',owner,{workerId:worker.id,bayId:bay.bay_id});
   assert.equal((await db.query("SELECT id FROM notifications WHERE type='JOB_ASSIGNED' AND user_id=$1 AND message=$2",[mechanic.id,'You have been assigned job '+job.id])).rowCount,1);
   assert.match(JSON.stringify(await api('GET','/api/jobs/assigned',mechanic)),/TEST-1/);
   assert.equal((await api('GET','/api/dashboard/mechanic',mechanic)).data.activeJobs.length,0);
   assert.match(JSON.stringify(await api('GET','/api/dashboard/user',customer)),/Received/);
   await api('GET','/api/dashboard/user',mechanic,undefined,403);
   await api('POST','/api/jobs/create',admin,{},403);
   await api('GET','/api/bookings/assigned',mechanic);
   await api('PATCH',`/api/bookings/${booking.booking_id}`,customer,{startTime:new Date(Date.now()+8*86400000).toISOString()},400);
   await api('POST',`/api/jobs/${job.id}/inspection`,mechanic,{checklist_data:{oil:'replace'},faults_found:'Oil overdue',mechanic_notes:'Test inspection note'},201);
   await api('POST','/api/invoices/create',owner,{job_card_id:job.id,labour_cost:'0.00'},409);
   const badForm=new FormData();badForm.append('photo',new Blob(['not a real image'],{type:'image/png'}),'fake.png');
   assert.equal((await fetch(base+`/api/jobs/${job.id}/photos`,{method:'POST',headers:{Authorization:`Bearer ${mechanic.token}`},body:badForm})).status,400);
   const goodForm=new FormData();goodForm.append('photo',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLe8AAAAASUVORK5CYII=','base64')],{type:'image/png'}),'photo.png');
   const photoResponse=await fetch(base+`/api/jobs/${job.id}/photos`,{method:'POST',headers:{Authorization:`Bearer ${mechanic.token}`},body:goodForm});assert.equal(photoResponse.status,201);
   const photo=(await photoResponse.json()).data;
   assert.equal((await fetch(base+photo.photo_url,{headers:{Authorization:`Bearer ${stranger.token}`}})).status,403);
   assert.equal((await fetch(base+photo.photo_url,{headers:{Authorization:`Bearer ${customer.token}`}})).status,200);
   await require('node:fs/promises').unlink(path.join(root,photo.photo_url));
   const fs=require('node:fs');
   const storage=require('../src/integrations/storage.service');
   const beforeUploads=new Set(fs.existsSync(storage.uploadDir)?fs.readdirSync(storage.uploadDir):[]);
   const jobsService=require('../src/modules/workforce/jobs/jobs.service');
   const originalSavePhoto=jobsService.savePhoto;
   jobsService.savePhoto=async()=>{throw new Error('synthetic photo metadata failure');};
   try{
    const failedForm=new FormData();failedForm.append('photo',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLe8AAAAASUVORK5CYII=','base64')],{type:'image/png'}),'photo.png');
    const failed=await fetch(base+`/api/jobs/${job.id}/photos`,{method:'POST',headers:{Authorization:`Bearer ${mechanic.token}`},body:failedForm});
    assert.equal(failed.status,500);
   }finally{jobsService.savePhoto=originalSavePhoto;}
   const afterUploads=new Set(fs.existsSync(storage.uploadDir)?fs.readdirSync(storage.uploadDir):[]);
   assert.deepEqual([...afterUploads].filter(name=>!beforeUploads.has(name)),[]);
   await api('DELETE',`/api/workers/${worker.id}`,owner);
   await api('GET',`/api/jobs/${job.id}`,mechanic,undefined,401);
   const inactiveVersion=(await db.query('SELECT token_version FROM users WHERE id=$1',[mechanic.id])).rows[0].token_version;
   const inactiveToken=jwt.createAccessToken({id:mechanic.id,token_version:inactiveVersion});
   await api('GET',`/api/jobs/${job.id}`,{...mechanic,token:inactiveToken},undefined,403);
   const {io:connect}=require('socket.io-client');
   const inactiveSocket=connect(base,{auth:{token:inactiveToken},transports:['websocket']});clients.push(inactiveSocket);
   const inactiveSocketError=await new Promise(resolve=>inactiveSocket.once('connect_error',resolve));
   assert.ok(inactiveSocketError);
   await api('PUT',`/api/workers/${worker.id}`,owner,{status:'Active'});
   await api('GET',`/api/jobs/${job.id}`,{...mechanic,token:inactiveToken},undefined,401);
   const activeVersion=(await db.query('SELECT token_version FROM users WHERE id=$1',[mechanic.id])).rows[0].token_version;
   mechanic.token=jwt.createAccessToken({id:mechanic.id,token_version:activeVersion});
   await api('GET',`/api/jobs/${job.id}`,mechanic,undefined,200);
  });
  await t.test('inventory, allocation, low stock and atomic parts requisition',async()=>{
   part=(await api('POST','/api/inventory/parts',manager,{sku:'FILTER-1',name:'Oil filter',unit_cost:'20.00',unit_price:'30.00',workshop_qty:2,web_qty:1,low_stock_threshold:5},201)).data;
   await api('POST',`/api/inventory/parts/${part.id}/adjustments`,customer,{type:'Purchase',quantity:2,destination_stock:'web'},403);
   await api('POST',`/api/inventory/parts/${part.id}/adjustments`,manager,{type:'Allocation',quantity:20,source_stock:'workshop',destination_stock:'web'},409);
   const impossible=(await api('POST','/api/inventory/requisitions',mechanic,{job_card_id:job.id,items:[{part_id:part.id,quantity:100}]},201)).data;
   await api('PUT',`/api/inventory/requisitions/${impossible.id}/decision`,manager,{decision:'approve'},409);
   assert.equal((await api('GET',`/api/inventory/parts/${part.id}`,manager)).data.workshop_qty,2);
   const withdraw='/api/inventory/requisitions/'+impossible.id+'/cancel';
   await api('PUT',withdraw,otherMechanic,{},404);
   await api('PUT',withdraw,manager,{},403);
   assert.equal((await api('PUT',withdraw,mechanic,{})).data.status,'Cancelled');
   await api('PUT',withdraw,mechanic,{},409);
   await api('PUT','/api/inventory/requisitions/'+impossible.id+'/decision',manager,{decision:'approve'},409);
   const req=(await api('POST','/api/inventory/requisitions',mechanic,{job_card_id:job.id,items:[{part_id:part.id,quantity:1}]},201)).data;
   await api('PUT',`/api/inventory/requisitions/${req.id}/decision`,manager,{decision:'approve'});
   await api('PUT',`/api/inventory/requisitions/${req.id}/decision`,manager,{decision:'approve'},409);
   await api('PUT','/api/inventory/requisitions/'+req.id+'/cancel',mechanic,{},409);
   const stock=(await api('GET',`/api/inventory/parts/${part.id}`,manager)).data;assert.equal(stock.workshop_qty,1);
   assert.ok((await db.query("SELECT id FROM notifications WHERE user_id=$1 AND type='LOW_STOCK'",[manager.id])).rowCount);
  });
  await t.test('authenticated live tracking, state machine, completion, invoice and private PDF',async()=>{
   const {io:connect}=require('socket.io-client');
   const unauth=connect(base,{transports:['websocket']});clients.push(unauth);
   const unauthError=await new Promise(resolve=>unauth.once('connect_error',error=>resolve(error)));
   assert.ok(unauthError);
   const sock=connect(base,{auth:{token:customer.token},transports:['websocket']});clients.push(sock);
   await new Promise((resolve,reject)=>{sock.once('connect',resolve);sock.once('connect_error',reject);});
   assert.equal((await sock.emitWithAck('join_job',job.id)).success,true);
   const refresh=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Missing progress update')),3000);
    sock.once('progress_updated',e=>{clearTimeout(timer);resolve(e);});
   });
   await api('POST','/api/jobs/'+job.id+'/inspection',mechanic,{checklist_data:{oil:'replace'},mechanic_notes:'Test inspection note'},201);
   assert.equal((await refresh).change,'inspection');
   const bad=connect(base,{auth:{token:stranger.token},transports:['websocket']});clients.push(bad);await new Promise((resolve,reject)=>{bad.once('connect',resolve);bad.once('connect_error',reject);});assert.equal((await bad.emitWithAck('join_job',job.id)).success,false);
   await api('PUT',`/api/jobs/${job.id}/status`,mechanic,{newStatus:'Completed'},409);
   const revoked=connect(base,{auth:{token:customer.token},transports:['websocket']});clients.push(revoked);
   await new Promise((resolve,reject)=>{revoked.once('connect',resolve);revoked.once('connect_error',reject);});
   assert.equal((await revoked.emitWithAck('join_job',job.id)).success,true);
   await db.query('UPDATE users SET token_version=token_version+1 WHERE id=$1',[customer.id]);
   assert.equal((await revoked.emitWithAck('join_job',job.id)).success,false);
   customer.token=jwt.createAccessToken({id:customer.id,token_version:1});
   sock.disconnect();
   const fresh=connect(base,{auth:{token:customer.token},transports:['websocket']});clients.push(fresh);
   await new Promise((resolve,reject)=>{fresh.once('connect',resolve);fresh.once('connect_error',reject);});
   assert.equal((await fresh.emitWithAck('join_job',job.id)).success,true);
   const event=new Promise(r=>fresh.once('status_updated',r));
   await api('PUT',`/api/jobs/${job.id}/status`,mechanic,{newStatus:'Inspection'});assert.equal((await event).newStatus,'Inspection');assert.equal((await event).progress_stage,'Inspection');
   for(const state of ['In-Repair','Quality-Check'])await api('PUT',`/api/jobs/${job.id}/status`,mechanic,{newStatus:state});
   await api('PUT',`/api/jobs/${job.id}/status`,mechanic,{newStatus:'Completed',labour_cost:'0.00'},403);
   const complete=await api('PUT',`/api/jobs/${job.id}/status`,mechanic,{newStatus:'Completed'});invoice=complete.data.invoice;assert.equal(invoice.total_amount,'130.00');
   await api('GET',`/api/invoices/${invoice.id}`,stranger,undefined,403);await api('GET',`/api/invoices/${invoice.id}/pdf`,stranger,undefined,403);
   const pdf=await fetch(base+`/api/invoices/${invoice.id}/pdf`,{headers:{Authorization:`Bearer ${customer.token}`}});assert.equal(pdf.status,200);assert.ok(Buffer.from(await pdf.arrayBuffer()).subarray(0,4).equals(Buffer.from('%PDF')));
   for(const u of [manager,admin,customer,mechanic])await api('POST','/api/invoices/'+invoice.id+'/payments',u,{amount_paid:'130.00'},403);
   await api('POST','/api/invoices/'+invoice.id+'/payments',owner,{amount_paid:'0.001'},400);
   await api('POST',`/api/invoices/${invoice.id}/payments`,owner,{amount_paid:'131.00'},400);
   await api('POST',`/api/invoices/${invoice.id}/payments`,owner,{amount_paid:'130.00'},201);
   assert.equal((await api('GET','/api/workshop/archive',mechanic)).data[0].id,job.id);
   assert.equal((await api('GET','/api/workshop/archive',otherMechanic)).data.length,0);
   await api('GET','/api/workshop/archive',manager,undefined,403);
   for(const path of ['/api/jobs','/api/invoices','/api/workshop/archive']){
    assert.ok((await api('GET',path,customer)).data.length);
    assert.equal((await api('GET',path,stranger)).data.length,0);
    await api('GET',path,manager,undefined,403);
    if(path!=='/api/workshop/archive')await api('GET',path,mechanic,undefined,403);
    await api('GET',path,admin);
    await api('GET',path,owner);
   }
   const history=await api('GET',`/api/vehicles/${vehicle.vehicle_id}/history`,customer);assert.ok(JSON.stringify(history).includes('Completed'));
   const corrections='/api/workshop/jobs/'+job.id+'/corrections';
   const note={correction:'Inspection clarification'};
   for(const actor of [admin,customer,manager])await api('POST',corrections,actor,note,403);
   await api('GET',corrections,stranger,undefined,404);
   await api('POST',corrections,otherMechanic,note,404);
   await api('POST',corrections,mechanic,note);
   await api('POST',corrections,mechanic,note,409);
   await api('POST',corrections,owner,{correction:'Additional context'});
   assert.equal((await api('GET',corrections,customer)).data.length,2);
   assert.equal((await db.query("SELECT id FROM audit_logs WHERE action='maintenance.correct'")).rowCount,2);
   const item=history.data.records[0];
   assert.equal(item.mechanic_notes,'Test inspection note');assert.equal(item.mileage,0);assert.equal(item.parts.length,1);
   assert.equal((await api('GET','/api/jobs/'+job.id+'/progress',customer)).data.progress_stage,'Ready');
   await api('GET','/api/vehicles/'+vehicle.vehicle_id+'/history',admin);
  });
  await t.test('product catalogue, compatibility and concurrent checkout prevent overselling',async()=>{
   category=(await api('POST','/api/store/categories',manager,{name:'Filters',slug:'filters'},201)).data;
   product=(await api('POST','/api/store/products',manager,{category_id:category.id,part_id:part.id,sku:'PRODUCT-1',name:'Filter product',slug:'filter-product',price:'50.00',compatibility:[{make:'Toyota',model:'Corolla',year_from:2020,year_to:2024}]},201)).data;
   assert.equal((await api('GET','/api/store/products?make=Toyota&model=Corolla&year=2022')).data.length,1);assert.equal((await api('GET','/api/store/products?make=Honda')).data.length,0);
   const filter='/api/store/products?vehicle_id='+vehicle.vehicle_id;
   assert.equal((await api('GET',filter+'&min_price=50&max_price=50',customer)).data.length,1);
   assert.equal((await api('GET',filter+'&max_price=49',customer)).data.length,0);
   await api('GET',filter,stranger,undefined,404);
   await api('GET',filter,null,undefined,401);
   await api('POST','/api/inventory/parts',owner,{},403);
   await api('PUT','/api/store/cart/items/'+product.id,customer,{quantity:2},409);
   for(const u of [customer,stranger])await api('PUT',`/api/store/cart/items/${product.id}`,u,{quantity:1});
   const checkout=u=>fetch(base+'/api/store/checkout',{method:'POST',headers:{Authorization:`Bearer ${u.token}`,'Content-Type':'application/json'},body:JSON.stringify({delivery_address:'Test street Islamabad',payment_method:'COD',idempotency_key:'concurrency-'+u.id})});
   const results=await Promise.all([checkout(customer),checkout(stranger)]);assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
   const win=results[0].status===201?customer:stranger;const lose=win===customer?stranger:customer;
   order=(await results[win===customer?0:1].json()).data;order.user=win;order.other=lose;
   const retry=(await api('POST','/api/store/checkout',win,{delivery_address:'Test street Islamabad',payment_method:'COD',idempotency_key:'concurrency-'+win.id},201)).data;assert.equal(retry.id,order.id);
   await api('GET','/api/store/orders/'+order.id,lose,undefined,403);
   await api('PUT','/api/store/orders/'+order.id+'/status',lose,{status:'Cancelled'},403);
   for(const u of [customer,admin,mechanic])await api('POST','/api/store/orders/'+order.id+'/payments',u,{kind:'Payment'},403);
   const inv=(await db.query('SELECT * FROM inventory WHERE part_id=$1',[part.id])).rows[0];assert.equal(inv.web_qty,0);assert.equal(inv.reserved_qty,1);
  });
  await t.test('order state transitions, payment and delivery feed reporting',async()=>{
   await api('PUT',`/api/store/orders/${order.id}/status`,order.user,{status:'Packed'},403);
   await api('PUT',`/api/store/orders/${order.id}/status`,manager,{status:'Delivered'},409);
   await api('POST','/api/store/orders/'+order.id+'/payments',owner,{kind:'Payment'},403);
   await db.query('UPDATE inventory SET reserved_qty=0 WHERE part_id=$1',[part.id]);
   await api('PUT','/api/store/orders/'+order.id+'/status',manager,{status:'Packed'},409);
   await db.query('UPDATE inventory SET reserved_qty=1 WHERE part_id=$1',[part.id]);
   for(const status of ['Packed','Dispatched','Delivered'])await api('PUT',`/api/store/orders/${order.id}/status`,manager,{status});
   await api('PUT','/api/store/orders/'+order.id+'/status',order.user,{status:'Cancelled'},403);
   await api('POST','/api/store/orders/'+order.id+'/payments',manager,{kind:'Payment'},201);
   await api('POST',`/api/store/orders/${order.id}/payments`,manager,{kind:'Payment'},409);
   assert.equal((await db.query('SELECT reserved_qty FROM inventory WHERE part_id=$1',[part.id])).rows[0].reserved_qty,0);
   const day=new Date().toISOString().slice(0,10);
   const report=(await api('GET',`/api/reports/profit-loss?start_date=${day}&end_date=${day}`,owner)).report;
   assert.equal(report.complete,true);assert.equal(report.revenue,'180.00');
   const dash=await api('GET',`/api/dashboard/admin?start_date=${day}&end_date=${day}`,admin);assert.equal(dash.dashboard.complete,true);
  });
  await t.test('reviews link real purchases, offline sentiment remains unanalysed, moderation works',async()=>{
   // Deliberately unavailable loopback endpoint exercises durable enqueue.
   await api('PUT','/api/settings',admin,{settings:{'bert.base_url':base+'/offline-test'}});
   const review=(await api('POST','/api/reviews',customer,{target_type:'SERVICE',booking_id:booking.booking_id,rating:5,comment:'Good service'},201)).review;assert.equal(review.sentiment,null);
   await api('PUT','/api/settings',admin,{settings:{'bert.base_url':null}});
   await api('POST','/api/reviews',stranger,{target_type:'SERVICE',booking_id:booking.booking_id,rating:5,comment:'Good service'},403);
   await api('POST','/api/reviews',customer,{target_type:'SERVICE',booking_id:booking.booking_id,rating:5,comment:'Duplicate'},409);
   await api('POST','/api/reviews',order.user,{target_type:'PRODUCT',product_id:product.id,rating:4,comment:'Good filter'},201);
   await api('PATCH',`/api/reviews/${review.id}/flag`,admin,{reason:'Moderation test'},403);
   const {retryOne}=require('../src/modules/reviews/retry');
   assert.equal(await retryOne(),false);
   assert.equal((await db.query("UPDATE review_analysis_queue SET due_at=now() WHERE review_id=$1 AND attempts=0",[review.id])).rowCount,1);
   assert.equal(await retryOne(async()=>null),false);
   assert.equal((await db.query("UPDATE review_analysis_queue SET due_at=now() WHERE attempts=1")).rowCount,1);
   const predict=async()=>({sentiment_label:'NEGATIVE',confidence_score:0.87,model_version:'test'});
   assert.equal((await Promise.all([retryOne(predict),retryOne(predict)])).filter(Boolean).length,1);
   assert.equal(await retryOne(predict),false);
   assert.equal((await db.query("SELECT count(*) AS n FROM review_sentiment WHERE review_id=$1",[review.id])).rows[0].n,'1');
   const path='/api/reviews/'+review.id;
   const flagged=await api('PUT',path+'/flag',manager,{reason:'Moderation test'});
   assert.equal(flagged.review.is_flagged,true);
   assert.equal(flagged.review.is_hidden,false);
   assert.ok((await api('GET','/api/reviews',customer)).reviews.some(r=>r.id===review.id));
   assert.ok(!(await api('GET','/api/reviews',stranger)).reviews.some(r=>r.id===review.id));
   for(const u of [customer,manager,admin,mechanic])for(const hidden of [true,false])
    await api('PUT',path+'/visibility',u,{hidden},403);
   await api('PUT',path+'/visibility',owner,{hidden:true});
   assert.ok((await api('GET','/api/reviews?hidden=true',owner)).reviews.some(r=>r.id===review.id));
   assert.ok(!(await api('GET','/api/reviews',manager)).reviews.some(r=>r.id===review.id));
   assert.equal((await api('PUT',path+'/visibility',owner,{hidden:false})).review.is_hidden,false);
   assert.ok((await api('GET','/api/reviews',customer)).reviews.some(r=>r.id===review.id));
  });
  await t.test('agents honour settings; booking confirmation reserves a real slot; reminders deduplicate',async t=>{
   await api('POST','/api/agents/conversations',customer,{agent_type:'BOOKING'},503);
   await api('PUT','/api/settings',admin,{settings:{'agents.booking.enabled':true,'agents.general.enabled':true}});
   delete process.env.GENERAL_AI_QUALITY_APPROVED;
   await api('POST','/api/agents/conversations',customer,{agent_type:'GENERAL'},201);
   await api('POST','/api/agents/conversations',customer,{},201);
   const conv=await api('POST','/api/agents/conversations',customer,{agent_type:'BOOKING'},201);
   await api('GET',`/api/agents/conversations/${conv.conversation.id}`,stranger,undefined,404);
   const payload={vehicle_id:vehicle.vehicle_id,package_id:pkg.package_id,start_time:new Date(Date.now()+12*86400000).toISOString().slice(0,10)+'T06:00:00.000Z'};
   const path='/api/agents/conversations/'+conv.conversation.id;
   await api('POST',path+'/book',customer,{confirmed:true,confirmation_id:crypto.randomUUID()},409);
   await api('POST',path+'/messages',customer,{content:'My Corolla needs Service package'},201);
   const page=await api('GET',path+'?limit=1&offset=1',customer);
   assert.equal(page.messages.length,1);
   assert.equal(page.messages[0].sender,'USER');
   const summary=await api('POST',path+'/messages',customer,{content:'At workshop '+payload.start_time},201);
   assert.match(summary.agentMessage.content,/TEST-1.*Service package.*workshop/);
   Object.assign(payload,{confirmation_id:summary.conversation.state.confirmation_id,confirmed:true});
   await api('POST',path+'/book',customer,{...payload,vehicle_id:vehicle2.vehicle_id},409);
   const booked=(await api('POST',`/api/agents/conversations/${conv.conversation.id}/book`,customer,payload,201)).booking;
   const again=(await api('POST',`/api/agents/conversations/${conv.conversation.id}/book`,customer,payload,201)).booking;assert.equal(again.booking_id,booked.booking_id);
   const general='/api/agents/general/message';
   await api('PUT','/api/settings',admin,{settings:{'agents.general.help_reply':'Custom help'}});
   assert.equal((await api('POST',general,null,{content:'Hello'})).reply,'Custom help');
   assert.match((await api('POST',general,customer,{content:'Opening hours?'})).reply,/9:00 AM to 7:00 PM/);
   await api('POST',general,stranger,{content:'Booking status '+booking.booking_id},404);
   await api('POST',general,manager,{content:'Packages'},403);
   await api('GET','/api/store/products',mechanic,undefined,403);
   const natural=await api('POST','/api/agents/booking/message',customer,{content:'Please book Service package for TEST-1 tomorrow at 2 pm at the workshop'},201);
   assert.ok(natural.conversation.state.confirmation_id);
   const stale=natural.conversation.state.confirmation_id;
   await api('POST','/api/agents/booking/message',customer,{conversation_id:natural.conversation.id,content:'pickup'},201);
   await api('POST','/api/agents/conversations/'+natural.conversation.id+'/book',customer,{confirmed:true,confirmation_id:stale},409);
   assert.equal((await api('GET','/api/reviews/insights?product_id='+product.id,manager)).summary.total_reviews,1);
   assert.match((await api('POST',general,null,{content:'List packages'})).reply,/100.00/);
   await api('POST',general,null,{content:'Booking status 1'},401);
   await api('GET','/api/reviews',null,undefined,401);
   assert.equal((await api('POST',general,null,{content:'Book an appointment'})).state.handoff,'BOOKING');
   const gc=(await api('POST','/api/agents/conversations',customer,{agent_type:'GENERAL'},201)).conversation;
   const url='/api/agents/conversations/'+gc.id+'/messages';
   assert.match((await api('POST',url,customer,{content:'Repair status '+booking.booking_id},201)).agentMessage.content,/Ready/);
   assert.match((await api('POST',url,customer,{content:'Engine noise'},201)).agentMessage.content,/Preliminary.*unavailable/);
   await api('POST','/api/translate',stranger,{type:'chat',id:summary.agentMessage.id,target:'ur'},404);
   await t.test('Google pin, driving fee, source isolation and cache with mocked HTTP',async()=>{
    const original=global.fetch;
    let translations=0;
    Object.assign(process.env,{GOOGLE_MAPS_ENABLED:'true',GOOGLE_TRANSLATE_ENABLED:'true',GOOGLE_MAPS_API_KEY:'test',GOOGLE_TRANSLATE_API_KEY:'test'});
    try{
     global.fetch=async(url,opts)=>{
      if(url.startsWith(base))return original(url,opts);
      if(url.startsWith('https://routes.googleapis.com/'))return Response.json({routes:[{distanceMeters:2300}]});
      if(url.startsWith('https://geocode.googleapis.com/'))return Response.json({results:[{formattedAddress:'Synthetic pin'}]});
      assert.ok(url.startsWith('https://translation.googleapis.com/'));
      translations++;
      return Response.json({data:{translations:[{translatedText:'Mock translation'}]}});
     };
     const estimate=(await api('POST','/api/pickups/estimate',customer,{latitude:33,longitude:73})).data;
     assert.equal(estimate.pickup_fee,115);assert.equal(estimate.address,'Synthetic pin');assert.equal(estimate.distance_method,'google_drive');
     for(const cached of [false,true])assert.equal((await api('POST','/api/translate',customer,{type:'service',id:service.service_id,target:'ur'})).cached,cached);
     assert.equal(translations,1);
     for(const [type,id] of [['product',product.id],['chat',summary.agentMessage.id]])assert.equal((await api('POST','/api/translate',customer,{type,id,target:'ur'})).translated,'Mock translation');
     global.fetch=(url,opts)=>url.startsWith(base)?original(url,opts):Promise.resolve(new Response('',{status:503}));
     await api('POST','/api/pickups/estimate',customer,{latitude:33,longitude:73},502);
    }finally{
      global.fetch=original;
      Object.assign(process.env,{GOOGLE_MAPS_ENABLED:'false',GOOGLE_TRANSLATE_ENABLED:'false',GOOGLE_MAPS_API_KEY:'',GOOGLE_TRANSLATE_API_KEY:''});
    }
   });
   const reminder=(await api('POST','/api/agents/reminders',customer,{vehicle_info:'Toyota',service_type:'Oil check',due_date:'2020-01-01'},201)).reminder;
   const scheduler=require('../src/jobs/maintenance.scheduler');await Promise.all([scheduler.processDueReminders(),scheduler.processDueReminders()]);assert.equal((await db.query("SELECT count(*)::int n FROM notifications WHERE user_id=$1 AND type='SERVICE_REMINDER'",[customer.id])).rows[0].n,1);
   await api('DELETE',`/api/agents/reminders/${reminder.id}`,stranger,undefined,404);
   await api('GET','/api/dashboard/customer',customer);await api('GET','/api/dashboard/mechanic',mechanic);await api('GET','/api/dashboard/inventory',manager);
  });
  await t.test('AI adapters use configured providers and conversation turns remain ordered',async()=>{
   const provider=require('http').createServer((req,res)=>{
    res.setHeader('Content-Type','application/json');
    if(req.url==='/predict')res.end(JSON.stringify({sentiment_label:'POSITIVE',confidence_score:0.93,model_version:'test-provider'}));
    else res.end(JSON.stringify({response:'Test provider response',done:true,done_reason:'stop'}));
   });
   await new Promise(r=>provider.listen(0,'127.0.0.1',r));
   const providerUrl=`http://127.0.0.1:${provider.address().port}`;
   try{
    await api('PUT','/api/settings',admin,{settings:{'bert.base_url':providerUrl,'llama.base_url':providerUrl}});
    const sentiment=await require('../src/integrations/sentiment.service').analyzeWithBert('Service feedback');assert.equal(sentiment.sentiment_label,'POSITIVE');
    // Exercise the approved path only against the loopback test provider.
    process.env.GENERAL_AI_QUALITY_APPROVED='true';
    const c=(await api('POST','/api/agents/conversations',customer,{agent_type:'GENERAL'},201)).conversation;
    const reply=await api('POST',`/api/agents/conversations/${c.id}/messages`,customer,{content:'Engine noise'},201);
    assert.ok(JSON.stringify(reply).includes('Test provider response'));
    await api('POST',`/api/agents/conversations/${c.id}/messages`,stranger,{content:'Not my conversation'},404);
    delete process.env.GENERAL_AI_QUALITY_APPROVED;
    await api('POST',`/api/agents/conversations/${c.id}/messages`,customer,{content:'Unavailable'},201);
    const draft=(await api('POST','/api/agents/conversations',customer,{agent_type:'BOOKING'},201)).conversation;
    const before=await db.query('SELECT count(*)::int AS n FROM service_bookings');
    await api('POST',`/api/agents/conversations/${draft.id}/messages`,customer,{content:'Oil service tomorrow Corolla'},201);
    await api('POST',`/api/agents/conversations/${draft.id}/messages`,customer,{content:'confirm'},201);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM service_bookings')).rows[0].n,before.rows[0].n);
    await Promise.all([api('POST',`/api/agents/conversations/${draft.id}/messages`,customer,{content:'One more question'},201),api('POST',`/api/agents/conversations/${draft.id}/messages`,customer,{content:'Another question'},201)]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM agent_messages WHERE conversation_id=$1',[draft.id])).rows[0].n,9);
   }finally{await new Promise(r=>provider.close(r));await api('PUT','/api/settings',admin,{settings:{'bert.base_url':null,'llama.base_url':null}});}
  });
  await t.test('refund then cancellation restores reservations once',async()=>{
   await api('POST',`/api/inventory/parts/${part.id}/adjustments`,manager,{type:'Purchase',quantity:2,destination_stock:'web'});
   await api('PUT',`/api/store/cart/items/${product.id}`,customer,{quantity:2});
   assert.equal((await api('GET','/api/store/cart',customer)).data[0].cart_total,'100.00');
   const o=(await api('POST','/api/store/checkout',customer,{delivery_address:'Test address',payment_method:'Bank Transfer',idempotency_key:'refund-transaction'},201)).data;
   await api('POST',`/api/store/orders/${o.id}/payments`,manager,{kind:'Payment'},201);
   await api('PUT',`/api/store/orders/${o.id}/status`,customer,{status:'Cancelled'},409);
   await api('POST',`/api/store/orders/${o.id}/payments`,manager,{kind:'Refund'},201);
   await api('PUT',`/api/store/orders/${o.id}/status`,manager,{status:'Packed'},409);
   await api('PUT',`/api/store/orders/${o.id}/status`,customer,{status:'Cancelled'});
   await api('PUT',`/api/store/orders/${o.id}/status`,customer,{status:'Cancelled'},403);
   assert.equal((await db.query('SELECT web_qty FROM inventory WHERE part_id=$1',[part.id])).rows[0].web_qty,2);
   assert.equal((await db.query('SELECT sum(amount) AS total FROM insha_store_revenue')).rows[0].total,'50.00');
  });
  await t.test('bounded pages, ownership before offset and invalid pagination',async()=>{
    for(const [path,user] of [
      ['vehicles',owner],['vehicles',customer],['vehicles/'+vehicle.vehicle_id+'/history',customer],
      ['services',null],['bays',null],['packages',null],['bookings',customer],['bookings/admin',owner],['bookings/assigned',mechanic],
      ['pickups',customer],['workers',owner],['jobs/assigned',mechanic],['jobs/vehicles/'+vehicle.vehicle_id+'/history',customer],
      ['inventory/parts',manager],['inventory/requisitions',manager],['inventory/transactions',manager],
      ['store/categories',null],['store/products',null],['store/orders',manager],['reviews',manager],
      ['agents/conversations',customer],['agents/reminders',customer],['notifications',customer]
    ]){
      const read=async offset=>{
        const body=await api('GET','/api/'+path+'?limit=1&offset='+offset,user);
        const list=body.data?.records||body.data||body.reviews||body.conversations||body.reminders||body.notifications;
        assert.ok(Array.isArray(list)&&list.length<=1,path);
        return list;
      };
      const first=await read(0),second=await read(1);
      if(second.length)assert.notDeepEqual(first,second,path);
      assert.equal((await read(999)).length,0,path);
      await api('GET','/api/'+path+'?limit=101',user,undefined,400);
    }
    for(const q of ['offset=-1','offset=1000001','limit=1&limit=2','limit=0','limit=1.5'])
      await api('GET','/api/packages?'+q,null,undefined,400);
    const own=(await api('GET','/api/store/orders?limit=1',order.other)).data;
    assert.ok(own.every(o=>o.id!==order.id));
  });
  if(process.env.RUN_LOAD==='true')await require('./catalogue-load')(db,base,makeUser,service.service_id);
 }finally{
  for(const client of clients)client.disconnect();if(io)await new Promise(r=>io.close(r));if(server?.listening)await new Promise(r=>server.close(r));if(db)await db.end();await setup.query(`DROP SCHEMA ${schema} CASCADE`);await setup.end();
 }
});
