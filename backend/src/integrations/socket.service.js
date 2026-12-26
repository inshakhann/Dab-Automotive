const {Server}=require('socket.io');
const {verifyAccessToken}=require('../config/jwt');
const {findUserById,findWorkerStatusByUserId}=require('../modules/auth/auth.repository');
const {canAccessJob}=require('../middleware/resource-access');
async function socketUser(token){
 const payload=verifyAccessToken(token);
 const id=Number(payload.sub);if(!Number.isInteger(id)||id<1||id>2147483647)throw new Error('Invalid session.');
 const user=await findUserById(id);
 if(!user||user.status!=='active'||user.token_version!==payload.token_version)throw new Error('Invalid session.');
 if(user.role==='mechanic'&&await findWorkerStatusByUserId(id)==='Inactive')throw new Error('Invalid session.');
 return user;
}
function attachSocket(server,app){
 const io=new Server(server,{cors:{origin:process.env.CLIENT_URL||false,methods:['GET','POST'],credentials:true}});
 app.set('socketio',io);
 io.use(async(socket,next)=>{try{
  let token=socket.handshake.auth?.token;
  if(!token){
   const cookie=socket.handshake.headers?.cookie||"";
   const name=process.env.DAB_DEMO==="1"?"dab_demo_access":"dab_access";
   const match=cookie.split(";").map(v=>v.trim()).find(v=>v.startsWith(name+"="));
   if(match)token=decodeURIComponent(match.slice(match.indexOf("=")+1));
  }
  socket.data.token=token;socket.data.user=await socketUser(token);next();
 }catch{next(new Error('Authentication required.'));}});
 io.on('connection',socket=>{
  const join=async(jobId,ack)=>{try{
   const user=await socketUser(socket.data.token);await canAccessJob(user,jobId);await socket.join(`job_${Number(jobId)}`);
   if(typeof ack==='function')ack({success:true});
  }catch{if(typeof ack==='function')ack({success:false,message:'Job access denied.'});else socket.emit('tracking_error',{message:'Job access denied.'});}};
  socket.on('join_job',join);socket.on('track_job',join);
  socket.on('leave_job',jobId=>socket.leave(`job_${Number(jobId)}`));
 });
 // Recheck access before every private room broadcast, including revoked JWTs and reassignment.
 app.set('broadcastJob',async(jobId,payload,event="status_updated")=>{
  const sockets=await io.in(`job_${jobId}`).fetchSockets();
  for(const socket of sockets){try{const user=await socketUser(socket.data.token);await canAccessJob(user,jobId);socket.emit(event,payload);}catch{socket.leave(`job_${jobId}`);}}
 });
 return io;
}
module.exports={attachSocket};
