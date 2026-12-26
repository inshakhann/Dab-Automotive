if(!['test','production'].includes(process.env.NODE_ENV))require('dotenv').config();
const express = require('express');




const app = express();
const PORT = process.env.PORT || 5050;

app.use('/api/calls',(req,res,next)=>{
  if(process.env.VOICE_CALL_ENABLED!=='true')return res.sendStatus(503);
  if(!process.env.CALL_AGENT_TOKEN || req.get('Authorization')!=='Bearer '+process.env.CALL_AGENT_TOKEN)return res.sendStatus(403);
  next();
});
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Dab Automotive ADB Voice Reminder Agent',
    timestamp: new Date().toISOString()
  });
});

if(process.env.VOICE_CALL_ENABLED==='true')app.use('/api/calls', require('./routes/callRoutes'));

module.exports=app;
if(require.main===module)app.listen(PORT, '127.0.0.1', () => {
  console.log(`[SERVER] Dab Automotive ADB Voice Agent running on http://localhost:${PORT}`);
  if(process.env.VOICE_CALL_ENABLED==='true' && process.env.CALL_SCHEDULER_ENABLED==='true') require('./jobs/reminderScheduler').startReminderScheduler();
});
