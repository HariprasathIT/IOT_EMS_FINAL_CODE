// src/services/cycleManager.js

const { processQueue } = require('./alarmQueue');

const { processTemperatureAlerts } = require('./temperatureService');

const { processBatteryAlerts } = require('./batteryService');

/*
=========================================================
CONFIGURATION
=========================================================
*/

const EXPECTED_DEVICES = [1, 2, 3, 4, 5, 6];

const CYCLE_WINDOW_MS = 60 * 1000; // 1 minute

/*
=========================================================
CURRENT CYCLE STATE
=========================================================
*/

let receivedDevices = new Set();

let latestCycleData = {};

let cycleTimer = null;

let cycleStartedAt = null;

let isProcessingCycle = false;

/*
=========================================================
MAIN ENTRY
=========================================================
*/

function handleIncomingData(data) {
  try {
    if (!data || data.device_id == null) {
      console.log('⚠️ Invalid device data:', data);
      return;
    }

    const deviceId = Number(data.device_id);

    /*
    -------------------------------------------------------
    VALIDATE DEVICE
    -------------------------------------------------------
    */

    if (!EXPECTED_DEVICES.includes(deviceId)) {
      console.log(`⚠️ Ignoring unknown Device ${deviceId}`);

      return;
    }

    /*
    -------------------------------------------------------
    FIRST DEVICE
    -------------------------------------------------------
    
    If there is no active cycle, this device becomes the
    first device of a new cycle.
    */

    if (receivedDevices.size === 0 && !isProcessingCycle) {
      startCycle(deviceId);
    }

    /*
    -------------------------------------------------------
    LATEST READING WINS
    -------------------------------------------------------
    
    If the same device sends multiple times inside the
    same cycle, only its latest reading is kept.
    */

    latestCycleData[deviceId] = {
      ...data,
      device_id: deviceId,
    };

    receivedDevices.add(deviceId);

    console.log(
      `📥 Received Device ${deviceId} | ` +
        `Cycle devices: [` +
        `${Array.from(receivedDevices)
          .sort((a, b) => a - b)
          .join(', ')}` +
        `]`
    );

    /*
    -------------------------------------------------------
    ALL DEVICES RECEIVED
    -------------------------------------------------------
    
    If all expected devices arrive before 60 seconds,
    process immediately.
    */

    if (isFullCycle()) {
      console.log('');
      console.log('✅ All expected devices received before 1 minute');

      processCurrentCycle('ALL_DEVICES_RECEIVED');

      return;
    }
  } catch (error) {
    console.error('❌ handleIncomingData error:', error.message);
  }
}

/*
=========================================================
START NEW CYCLE
=========================================================
*/

function startCycle(firstDeviceId) {
  /*
  -------------------------------------------------------
  SAFETY
  -------------------------------------------------------
  */

  if (cycleTimer) {
    clearTimeout(cycleTimer);
    cycleTimer = null;
  }

  /*
  -------------------------------------------------------
  START TIME
  -------------------------------------------------------
  */

  cycleStartedAt = Date.now();

  console.log('');
  console.log('==========================================');
  console.log('🟢 NEW DEVICE CYCLE STARTED');
  console.log('==========================================');

  console.log(`First Device: ${firstDeviceId}`);

  console.log(`Window: ${CYCLE_WINDOW_MS / 1000} seconds`);

  console.log(`Started: ${new Date(cycleStartedAt).toLocaleTimeString()}`);

  console.log('==========================================');

  /*
  -------------------------------------------------------
  START 60 SECOND TIMER
  -------------------------------------------------------
  */

  cycleTimer = setTimeout(() => {
    cycleTimer = null;

    /*
    If data exists, process the current cycle.
    */

    if (receivedDevices.size > 0) {
      processCurrentCycle('TIME_WINDOW_COMPLETE');
    }
  }, CYCLE_WINDOW_MS);
}

/*
=========================================================
PROCESS CURRENT CYCLE
=========================================================
*/

async function processCurrentCycle(reason) {
  /*
  -------------------------------------------------------
  PREVENT DUPLICATE PROCESSING
  -------------------------------------------------------
  */

  if (isProcessingCycle) {
    console.log('⏳ Cycle already processing — ignoring duplicate');

    return;
  }

  /*
  -------------------------------------------------------
  NOTHING TO PROCESS
  -------------------------------------------------------
  */

  if (receivedDevices.size === 0) {
    return;
  }

  /*
  -------------------------------------------------------
  LOCK CYCLE PROCESSING
  -------------------------------------------------------
  */

  isProcessingCycle = true;

  /*
  -------------------------------------------------------
  STOP TIMER
  -------------------------------------------------------
  */

  if (cycleTimer) {
    clearTimeout(cycleTimer);
    cycleTimer = null;
  }

  /*
  -------------------------------------------------------
  COPY CURRENT CYCLE DATA
  -------------------------------------------------------
  
  IMPORTANT:
  We copy before resetting the cycle.
  */

  const cycleData = {
    ...latestCycleData,
  };

  const receivedIds = Array.from(receivedDevices).sort((a, b) => a - b);

  /*
  -------------------------------------------------------
  LOG CYCLE
  -------------------------------------------------------
  */

  console.log('');
  console.log('==========================================');
  console.log('🔄 PROCESSING DEVICE CYCLE');
  console.log('==========================================');

  console.log(`Reason: ${reason}`);

  console.log(`Devices received: ${receivedIds.join(', ')}`);

  console.log(`Device count: ${receivedIds.length}`);

  console.log(`Expected devices: ${EXPECTED_DEVICES.join(', ')}`);

  const missingDevices = EXPECTED_DEVICES.filter(
    deviceId => !receivedDevices.has(deviceId)
  );

  if (missingDevices.length > 0) {
    console.log(`⚠️ Missing devices: ${missingDevices.join(', ')}`);
  } else {
    console.log('✅ No devices missing');
  }

  console.log('Cycle data:', cycleData);

  console.log('==========================================');

  /*
  -------------------------------------------------------
  RESET SENSOR CYCLE MEMORY
  -------------------------------------------------------
  
  IMPORTANT:
  
  This ONLY resets cycle collection.
  
  It does NOT reset:
  
  - Temperature stage
  - Battery stage
  - Alarm queue
  - Alarm state
  - Device alert state
  
  Those are persistent separately.
  */

  resetCycle();

  /*
  -------------------------------------------------------
  PROCESS ALERTS
  -------------------------------------------------------
  
  ORDER:
  
  1. Temperature
  2. Battery
  3. Start alarm queue
  */

  try {
    /*
    =====================================================
    TEMPERATURE
    =====================================================
    */

    await processTemperatureAlerts(cycleData);

    /*
    =====================================================
    BATTERY
    =====================================================
    */

    await processBatteryAlerts(cycleData);

    /*
    =====================================================
    BOTH ALERT SERVICES FINISHED
    =====================================================
    */

    console.log('');
    console.log('==========================================');

    console.log('📦 ALERT PROCESSING COMPLETE');

    console.log('🚦 STARTING ALARM QUEUE');

    console.log('==========================================');

    /*
    -------------------------------------------------------
    START QUEUE ONLY ONCE
    -------------------------------------------------------
    */

    processQueue();
  } catch (error) {
    console.error('❌ Cycle alert processing error:', error);
  } finally {
    /*
    -------------------------------------------------------
    RELEASE PROCESSING LOCK
    -------------------------------------------------------
    */

    isProcessingCycle = false;
  }
}

/*
=========================================================
CHECK FULL CYCLE
=========================================================
*/

function isFullCycle() {
  return EXPECTED_DEVICES.every(deviceId => receivedDevices.has(deviceId));
}

/*
=========================================================
RESET CURRENT SENSOR CYCLE
=========================================================
*/

function resetCycle() {
  receivedDevices.clear();

  latestCycleData = {};

  cycleStartedAt = null;
}

/*
=========================================================
GET MISSING DEVICES
=========================================================
*/

function getMissingDevices() {
  return EXPECTED_DEVICES.filter(deviceId => !receivedDevices.has(deviceId));
}

/*
=========================================================
GET CURRENT CYCLE STATUS
=========================================================
*/

function getCycleStatus() {
  return {
    active: receivedDevices.size > 0,

    processing: isProcessingCycle,

    startedAt: cycleStartedAt,

    receivedDevices: Array.from(receivedDevices).sort((a, b) => a - b),

    missingDevices: getMissingDevices(),

    deviceCount: receivedDevices.size,

    expectedDeviceCount: EXPECTED_DEVICES.length,

    windowMs: CYCLE_WINDOW_MS,
  };
}

/*
=========================================================
EXPORTS
=========================================================
*/

module.exports = {
  handleIncomingData,
  getMissingDevices,
  getCycleStatus,
};
