const { exec } = require('child_process');
const say = require('say');
const { updateBooking } = require('../data/mockBookings');

const ADB_CMD = process.env.ADB_PATH || 'adb';
const CALL_TIMEOUT_MS = Number(process.env.CALL_TIMEOUT_MS || 30000);

let isCallInProgress = false;

function runAdb(args) {
  return new Promise((resolve, reject) => {
    exec(`${ADB_CMD} ${args}`, { timeout: 10000 }, (error, stdout, stderr) => {
      if (error) return reject(new Error(stderr?.trim() || error.message));
      resolve(stdout.trim());
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function checkDeviceConnection() {
  try {
    const output = await runAdb('devices');
    const lines = output.split(/\r?\n/).slice(1).map((l) => l.trim()).filter(Boolean);
    const authorized = lines.filter((l) => /\s+device$/.test(l)).map((l) => l.split(/\s+/)[0]);
    if (authorized.length > 0) {
      return { connected: true, deviceId: authorized[0], message: `Connected (${authorized[0]})` };
    }
    return { connected: false, deviceId: null, message: 'No authorized Android device connected.' };
  } catch (err) {
    return { connected: false, deviceId: null, message: err.message };
  }
}

async function getCallState() {
  const filterCmd = process.platform === 'win32' ? 'findstr mCallState' : 'grep mCallState';
  try {
    const output = await runAdb(`shell dumpsys telephony.registry | ${filterCmd}`);
    const matches = [...output.matchAll(/mCallState=(\d)/g)].map((m) => Number(m[1]));
    if (matches.includes(2)) return 2;
    if (matches.includes(1)) return 1;
    return 0;
  } catch {
    return 0;
  }
}

function speakText(text) {
  return new Promise((resolve, reject) => {
    say.stop();
    // Speed 0.95 for crystal-clear voice over phone mic
    say.speak(text, null, 0.95, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

async function enableSpeakerphone() {
  try {
    await runAdb('shell service call audio 20 i32 1');
  } catch {}
}

async function endCall() {
  try {
    await runAdb('shell input keyevent KEYCODE_ENDCALL');
  } catch {}
}

async function makeReminderCall(booking) {
  if(process.env.VOICE_CALL_ENABLED!=='true')throw new Error('Voice disabled');
  if(!/^\+?[0-9]{7,15}$/.test(booking.customerPhone||''))throw new Error('Configure a valid test number privately');
  if (isCallInProgress) throw new Error('Another call is already in progress.');

  const device = await checkDeviceConnection();
  if (!device.connected) {
    updateBooking(booking.id, {
      status: 'Call_Failed',
      reminderSent: true,
      lastAttemptAt: new Date().toISOString(),
      errorReason: device.message
    });
    throw new Error(device.message);
  }

  isCallInProgress = true;
  updateBooking(booking.id, {
    status: 'Calling',
    reminderSent: true,
    lastAttemptAt: new Date().toISOString(),
    errorReason: null
  });

  try {
    const cleanPhone = booking.customerPhone.replace(/[^+\d]/g, '');
    console.log('[ADB] Dialing test recipient');
    await runAdb(`shell am start -a android.intent.action.CALL -d tel:${cleanPhone}`);

    const startTime = Date.now();
    let answered = false;

    while (Date.now() - startTime < CALL_TIMEOUT_MS) {
      await sleep(1500);
      const state = await getCallState();
      console.log(`[ADB] Booking ${booking.id} | mCallState = ${state}`);
      if (state === 2) {
        answered = true;
        break;
      }
      if (state === 0 && Date.now() - startTime > 5000) break;
    }

    if (!answered) {
      await endCall();
      return updateBooking(booking.id, {
        status: 'Call_Failed',
        errorReason: 'Customer did not answer or rejected the call.'
      });
    }

    console.log(`[ADB] Call answered! Turning on speakerphone & speaking reminder...`);
    await sleep(1200);
    await enableSpeakerphone();

    const message = `Hello ${booking.customerName}! This is an automated service reminder from Dab Automotive. Your ${booking.serviceName} for your ${booking.vehicle} is scheduled for ${booking.slotTime}. Thank you!`;
    console.log('[TTS] Speaking reminder');
    await speakText(message);

    await sleep(800);
    await endCall();

    return updateBooking(booking.id, {
      status: 'Call_Completed',
      errorReason: null
    });
  } catch (err) {
    await endCall();
    return updateBooking(booking.id, {
      status: 'Call_Failed',
      errorReason: err.message
    });
  } finally {
    isCallInProgress = false;
  }
}

module.exports = {
  checkDeviceConnection,
  makeReminderCall,
  getCallBusyStatus: () => isCallInProgress
};
