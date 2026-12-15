require('dotenv').config();
const express = require('express');
const cors = require('cors');
const callRoutes = require('./routes/callRoutes');
const { startReminderScheduler } = require('./jobs/reminderScheduler');

const app = express();
const PORT = process.env.PORT || 5050;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Dab Automotive ADB Voice Reminder Agent',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/calls', callRoutes);

app.listen(PORT, () => {
  console.log(`[SERVER] Dab Automotive ADB Voice Agent running on http://localhost:${PORT}`);
  startReminderScheduler();
});
