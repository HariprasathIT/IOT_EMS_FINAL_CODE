const db = require('../config/db');
const { getIO } = require('../socket/socketHandler');
const { getOrCreateDeviceState, updateDeviceState } = require('./stateService');
const { addToQueue } = require('./alarmQueue');

const {
  isTemperatureSuppressed,
  clearTemperatureSuppression,
} = require('./stateService');

const TEST_MODE = true;

const STAGE_DELAYS = TEST_MODE
  ? {
      2: 4 * 60 * 1000, // 4 min
      3: 4 * 60 * 1000, // 4 min
      4: 4 * 60 * 1000, // 4 min
    }
  : {
      2: 15 * 60 * 1000, // 15 min
      3: 60 * 60 * 1000, // 1 hour
      4: 60 * 60 * 1000, // 1 hour
    };

/*
=========================================================
MAIN ENTRY
=========================================================
*/
async function processTemperatureAlerts(cycleData) {
  console.log('🌡️ Checking Temperature Alerts...');

  /*
  -------------------------------------------------------
  COMMON TEMPERATURE CONFIGURATION
  -------------------------------------------------------
  One temperature limit applies to all devices.
  -------------------------------------------------------
  */
  const config = await new Promise((resolve, reject) => {
    db.get(
      `
      SELECT temp_high, temp_low
      FROM device_alerts
      LIMIT 1
      `,
      [],
      (err, row) => {
        if (err) reject(err);
        else resolve(row);
      }
    );
  });

  if (!config) {
    console.log('⚠️ Temperature limit not configured');
    return;
  }

  const { temp_high, temp_low } = config;

  console.log(`🌡️ Temperature limits → LOW: ${temp_low} | HIGH: ${temp_high}`);

  /*
  -------------------------------------------------------
  PROCESS DEVICES
  -------------------------------------------------------
  */
  for (const device of Object.values(cycleData)) {
    const { device_id, temperature } = device;

    if (temperature == null) continue;

    await checkTemperature(device_id, temperature, temp_high, temp_low);
  }
}

/*
=========================================================
CORE TEMPERATURE LOGIC
=========================================================
*/

async function checkTemperature(deviceId, temperature, high, low) {
  const now = Date.now();
  const io = getIO();

  const state = await getOrCreateDeviceState(deviceId);

  const isViolation = temperature > high || temperature < low;

  /*
  -------------------------------------------------------
  NORMAL
  -------------------------------------------------------
  */

  if (!isViolation) {
    /*
  -------------------------------------------------------
  Condition is NORMAL.
  
  NOW and ONLY NOW do we:
  
  - reset Stage
  - reset timer
  - release emergency suppression
  -------------------------------------------------------
  */

    await updateDeviceState(deviceId, {
      temp_stage: 0,
      temp_triggered_at: null,
      temp_cooldown_until: null,
      last_temp: temperature,
    });

  await clearTemperatureSuppression(deviceId);

    return;
  }

  /*
=========================================================
EMERGENCY SUPPRESSION
=========================================================

Condition is still abnormal, but user already
pressed Emergency OFF.

Do NOT:
- increment stage
- create Stage 4
- create another alarm

Keep the existing DB stage.
=========================================================
*/

if (await isTemperatureSuppressed(deviceId)) {
  console.log(
    `🚫 Device ${deviceId} TEMP alarm suppressed ` +
      `→ condition still abnormal`
  );

  return;
}

  /*
  -------------------------------------------------------
  COOLDOWN
  -------------------------------------------------------
  */
  if (state.temp_cooldown_until && now < state.temp_cooldown_until) {
    return;
  }

  /*
-------------------------------------------------------
STAGE PROGRESSION
-------------------------------------------------------
*/

  let newStage = 0;

  if (state.temp_stage === 0) {
    newStage = 1;
  } else if (state.temp_stage === 1) {
    newStage = 2;
  } else if (state.temp_stage === 2) {
    newStage = 3;
  } else if (state.temp_stage === 3) {
    newStage = 4;
  } else if (state.temp_stage >= 4) {
    /*
  -----------------------------------------------------
  STAGE 4 IS FINAL
  -----------------------------------------------------
  Temperature is still violating the limit.

  Do NOT generate another alarm.
  Do NOT move back to Stage 1.
  Do NOT generate another Stage 4.
  -----------------------------------------------------
  */

    console.log(`🛑 Device ${deviceId} already reached Stage 4`);

    console.log(`🛑 Device ${deviceId} temperature still abnormal`);

    console.log(
      `🔕 No further temperature alarm until temperature becomes normal`
    );

    return;
  }

  /*
  -------------------------------------------------------
  STAGE DELAY
  -------------------------------------------------------
  */
  const lastTime = state.temp_triggered_at || now;

  if (STAGE_DELAYS[newStage] && now - lastTime < STAGE_DELAYS[newStage]) {
    return;
  }

  /*
  -------------------------------------------------------
  SAVE STATE
  -------------------------------------------------------
  */
  await updateDeviceState(deviceId, {
    temp_stage: newStage,
    temp_triggered_at: now,
    temp_cooldown_until: now + 2000,
    last_temp: temperature,
  });

  const alertType = temperature > high ? 'TEMP_HIGH' : 'TEMP_LOW';

  console.log(`🚨 Device ${deviceId} – ${alertType} – Stage ${newStage}`);

  /*
  -------------------------------------------------------
  ADD TO CENTRAL ALARM QUEUE
  -------------------------------------------------------
  */
  addToQueue({
    type: alertType,
    stage: newStage,

    payload: [
      {
        device_id: deviceId,
        type: alertType,
        stage: newStage,
        temperature,
        timestamp: now,
      },
    ],
  });
}

/*
=========================================================
RESET STATE
=========================================================
*/
async function resetTemperatureState(deviceId = null) {
  try {
    if (deviceId) {
      await updateDeviceState(deviceId, {
        temp_stage: 0,
        temp_triggered_at: null,
        temp_cooldown_until: null,
      });
    } else {
      await new Promise((resolve, reject) => {
        db.run(
          `
          UPDATE device_alert_state
          SET
            temp_stage = 0,
            temp_triggered_at = NULL,
            temp_cooldown_until = NULL
          `,
          err => {
            if (err) reject(err);
            else resolve();
          }
        );
      });
    }

    console.log('♻️ Temperature state reset (DB)');
  } catch (err) {
    console.error('Reset error:', err.message);
  }
}

module.exports = {
  processTemperatureAlerts,
  resetTemperatureState,
};