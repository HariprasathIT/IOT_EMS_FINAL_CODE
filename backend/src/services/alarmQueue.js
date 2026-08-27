const { getIO } = require('../socket/socketHandler');

const {
  suppressAllTemperatureAlarms,
  suppressAllBatteryAlarms,
  isTemperatureSuppressed,
  isBatterySuppressed,
} = require('./stateService');

let queue = [];
let isProcessing = false;
let alarmActive = false;
let currentAlert = null;
let autoTimer = null;

/*
=========================================================
AUTO TIME PER STAGE
=========================================================
*/

const AUTO_TIMEOUT = {
  1: 2 * 60 * 1000,
  2: 2 * 60 * 1000,
  3: 2 * 60 * 1000,
  4: 2 * 60 * 1000,
};

/*
=========================================================
CHECK ALARM SUPPRESSION
=========================================================
*/

async function isAlarmSuppressed(type) {
  if (type === 'TEMP') {
    return await isTemperatureSuppressedForAnyDevice();
  }

  if (type === 'BATTERY') {
    return await isBatterySuppressedForAnyDevice();
  }

  return false;
}

/*
=========================================================
CHECK TEMP SUPPRESSION
=========================================================
*/

async function isTemperatureSuppressedForAnyDevice() {
  /*
  We don't need to know which device here.

  addToQueue() receives the device payload, so the
  device-specific check is performed there.
  */

  return false;
}

/*
=========================================================
CHECK BATTERY SUPPRESSION
=========================================================
*/

async function isBatterySuppressedForAnyDevice() {
  return false;
}

/*
=========================================================
ADD ALERT TO QUEUE
=========================================================

Rules:

1. Validate alert
2. Check Emergency OFF suppression
3. Merge same TYPE + STAGE
4. Merge unique devices
5. Do not process queue here
6. cycleManager starts processQueue()
=========================================================
*/

async function addToQueue(alert) {
  if (!alert?.type || !alert?.stage) {
    console.error('❌ Invalid alert:', alert);
    return;
  }

  const payload = Array.isArray(alert.payload) ? alert.payload : [];

  /*
  ========================================================
  CHECK DEVICE-LEVEL EMERGENCY SUPPRESSION
  ========================================================
  */

  const isTemperature = alert.type.startsWith('TEMP');
  const isBattery = alert.type.startsWith('BATTERY');

  /*
  --------------------------------------------------------
  TEMPERATURE
  --------------------------------------------------------
  */

  if (isTemperature) {
    const allowedPayload = [];

    for (const device of payload) {
      const suppressed = await isTemperatureSuppressed(device.device_id);

      if (suppressed) {
        console.log(
          `🚫 Device ${device.device_id} TEMP alarm suppressed ` +
            `→ Stage ${alert.stage}`
        );

        continue;
      }

      allowedPayload.push(device);
    }

    /*
    If every device is suppressed,
    don't create queue item.
    */

    if (allowedPayload.length === 0) {
      console.log(
        `🚫 ${alert.type} Stage ${alert.stage} ` + `completely suppressed`
      );

      return;
    }

    alert = {
      ...alert,
      payload: allowedPayload,
    };
  }

  /*
  --------------------------------------------------------
  BATTERY
  --------------------------------------------------------
  */

  if (isBattery) {
    const allowedPayload = [];

    for (const device of payload) {
      const suppressed = await isBatterySuppressed(device.device_id);

      if (suppressed) {
        console.log(
          `🚫 Device ${device.device_id} BATTERY alarm suppressed ` +
            `→ Stage ${alert.stage}`
        );

        continue;
      }

      allowedPayload.push(device);
    }

    /*
    If every device is suppressed,
    don't create queue item.
    */

    if (allowedPayload.length === 0) {
      console.log(
        `🚫 ${alert.type} Stage ${alert.stage} ` + `completely suppressed`
      );

      return;
    }

    alert = {
      ...alert,
      payload: allowedPayload,
    };
  }

  /*
  ========================================================
  ADD / MERGE
  ========================================================
  */

  console.log(`➕ Adding alert: ${alert.type} Stage ${alert.stage}`);

  /*
  --------------------------------------------------------
  FIND SAME TYPE + SAME STAGE
  --------------------------------------------------------
  */

  const existing = queue.find(
    item => item.type === alert.type && item.stage === alert.stage
  );

  /*
  --------------------------------------------------------
  MERGE
  --------------------------------------------------------
  */

  if (existing) {
    const incomingPayload = Array.isArray(alert.payload) ? alert.payload : [];

    for (const device of incomingPayload) {
      const alreadyExists = existing.payload.some(
        existingDevice =>
          existingDevice.device_id === device.device_id &&
          existingDevice.stage === device.stage
      );

      if (!alreadyExists) {
        existing.payload.push(device);
      }
    }

    console.log(
      `🔗 Merged ${alert.type} Stage ${alert.stage} ` +
        `into existing queue item`
    );

    return;
  }

  /*
  --------------------------------------------------------
  NEW QUEUE ITEM
  --------------------------------------------------------
  */

  queue.push({
    ...alert,
    payload: Array.isArray(alert.payload) ? alert.payload : [],
  });

  console.log(`📦 Queue size: ${queue.length}`);
}

/*
=========================================================
PROCESS QUEUE
=========================================================
*/

async function processQueue() {
  if (isProcessing) {
    return;
  }

  if (alarmActive) {
    console.log('⏳ Waiting current alarm...');
    return;
  }

  if (queue.length === 0) {
    console.log('📭 Alarm queue empty');
    return;
  }

  isProcessing = true;

  const io = getIO();

  const { turnOnAlarm } = require('./alarmDeviceService');

  try {
    /*
    ------------------------------------------------------
    GET NEXT ALERT
    ------------------------------------------------------
    */

    const alert = queue.shift();

    if (!alert) {
      return;
    }

    currentAlert = alert;

    /*
    ------------------------------------------------------
    LOG
    ------------------------------------------------------
    */

    console.log('');
    console.log('==========================================');
    console.log(`📥 PROCESSING ${alert.type} STAGE ${alert.stage}`);

    console.log(`👥 Devices in this alarm: ${alert.payload.length}`);

    console.log(
      'Devices:',
      alert.payload.map(device => device.device_id)
    );

    console.log('==========================================');

    /*
    ------------------------------------------------------
    FRONTEND ALERT
    ------------------------------------------------------
    */

    io.emit('alert-trigger', {
      type: alert.type,
      stage: alert.stage,
      payload: alert.payload,
      timestamp: Date.now(),
    });

    /*
    ------------------------------------------------------
    MARK ALARM ACTIVE
    ------------------------------------------------------
    */

    alarmActive = true;

    /*
    ------------------------------------------------------
    AUTO STOP
    ------------------------------------------------------
    */

    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }

    const timeout = AUTO_TIMEOUT[alert.stage] || 2 * 60 * 1000;

    autoTimer = setTimeout(() => {
      console.log('⏱️ AUTO STOP TRIGGERED');

      stopAlarm();
    }, timeout);

    /*
    ------------------------------------------------------
    HARDWARE ON
    ------------------------------------------------------
    */

    turnOnAlarm()
      .then(() => {
        console.log('🔊 Alarm device ON success');
      })
      .catch(err => {
        console.error('❌ Alarm ON error:', err.message);
      });
  } catch (err) {
    console.error('❌ Queue processing error:', err.message);
  } finally {
    isProcessing = false;
  }
}

/*
=========================================================
NORMAL DISMISS
=========================================================

Normal Dismiss:

- OFF current physical alarm
- close current modal
- move to next queued alert

IMPORTANT:
It does NOT suppress future stages.
=========================================================
*/

async function stopAlarm() {
  if (!alarmActive && !currentAlert) {
    console.log('ℹ️ No active alarm to stop');
    return;
  }

  const io = getIO();

  const { turnOffAlarm } = require('./alarmDeviceService');

  console.log('');
  console.log('🔇 ALARM DISMISS REQUEST');
  console.log('🔇 Stopping alarm');

  try {
    /*
    ------------------------------------------------------
    STOP AUTO TIMER
    ------------------------------------------------------
    */

    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }

    /*
    ------------------------------------------------------
    PHYSICAL OFF
    ------------------------------------------------------
    */

    await turnOffAlarm();

    /*
    ------------------------------------------------------
    CLEAR CURRENT ALARM ONLY
    ------------------------------------------------------
    */

    alarmActive = false;
    currentAlert = null;
    isProcessing = false;

    /*
    ------------------------------------------------------
    FRONTEND
    ------------------------------------------------------
    */

    io.emit('alarm-stop');

    console.log('📡 Emitted alarm-stop');

    console.log('✅ Current alarm dismissed');

    /*
    ------------------------------------------------------
    NEXT QUEUED ALERT
    ------------------------------------------------------
    */

    setTimeout(() => {
      console.log('⏳ Moving to next alert...');

      processQueue();
    }, 1500);
  } catch (err) {
    console.error('❌ Stop error:', err.message);
  }
}

/*
=========================================================
EMERGENCY FORCE STOP
=========================================================

Emergency OFF means:

1. Stop Main Pi
2. Stop Alarm Pi
3. Clear current alarm
4. Clear queue
5. Stop timer
6. Persist TEMP suppression
7. Persist BATTERY suppression
8. Do NOT reset stages
9. Do NOT reset sensor conditions

Suppression remains until the actual condition
becomes NORMAL.
=========================================================
*/

async function forceStopAlarm() {
  const io = getIO();

  const { turnOffAlarm } = require('./alarmDeviceService');

  console.log('');
  console.log('==========================================');
  console.log('🚨 EMERGENCY FORCE STOP');
  console.log('==========================================');

  try {
    /*
    ======================================================
    1. PERSIST SUPPRESSION FIRST
    ======================================================
    */

    await suppressAllTemperatureAlarms();

    await suppressAllBatteryAlarms();

    /*
    ======================================================
    2. STOP AUTO TIMER
    ======================================================
    */

    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }

    /*
    ======================================================
    3. CLEAR QUEUE
    ======================================================
    */

    queue = [];

    console.log('🗑️ Alarm queue cleared');

    /*
    ======================================================
    4. CLEAR CURRENT ALARM
    ======================================================
    */

    alarmActive = false;
    currentAlert = null;
    isProcessing = false;

    /*
    ======================================================
    5. PHYSICAL OFF
    ======================================================
    */

    await turnOffAlarm();

    console.log('🔕 Physical alarm OFF');

    /*
    ======================================================
    6. FRONTEND
    ======================================================
    */

    io.emit('alarm-force-stop');

    io.emit('alarm-stop');

    console.log('📡 Emergency stop broadcast');

    console.log('🚫 TEMP alarms suppressed until NORMAL');

    console.log('🚫 BATTERY alarms suppressed until NORMAL');

    console.log('==========================================');
  } catch (err) {
    console.error('❌ Emergency force stop error:', err.message);
  }
}

/*
=========================================================
CHECK PENDING TEMP ALERT
=========================================================
*/

function hasPendingTempAlert(deviceId) {
  if (
    currentAlert &&
    currentAlert.type.startsWith('TEMP') &&
    currentAlert.payload?.some(device => device.device_id === deviceId)
  ) {
    return true;
  }

  return queue.some(
    alert =>
      alert.type.startsWith('TEMP') &&
      alert.payload?.some(device => device.device_id === deviceId)
  );
}

/*
=========================================================
GET CURRENT ALARM STATE
=========================================================
*/

function getAlarmState() {
  return {
    active: alarmActive,

    alert: currentAlert,

    queueLength: queue.length,

    queue: queue.map(alert => ({
      type: alert.type,
      stage: alert.stage,
      devices: alert.payload?.map(device => device.device_id),
    })),
  };
}

/*
=========================================================
EXPORT
=========================================================
*/

module.exports = {
  addToQueue,
  processQueue,
  stopAlarm,
  forceStopAlarm,
  hasPendingTempAlert,
  getAlarmState,
};
