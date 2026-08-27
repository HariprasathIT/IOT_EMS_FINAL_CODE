const db = require('../config/db');
const { getOrCreateDeviceState, updateDeviceState } = require('./stateService');

const { addToQueue } = require('./alarmQueue');

const MIN_BATTERY_THRESHOLD = 1.25;
/*
=========================================================
BATTERY ALERT SERVICE
=========================================================

CLIENT CONFIGURES THE STARTING BATTERY LIMIT.

Example:

80%
 ↓
Stage 1 = 80
Stage 2 = 40
Stage 3 = 20
Stage 4 = 10
Stage 5 = 5
Stage 6 = 2.5
Stage 7 = 1.25
STOP


40%
 ↓
Stage 1 = 40
Stage 2 = 20
Stage 3 = 10
Stage 4 = 5
Stage 5 = 2.5
Stage 6 = 1.25
STOP


IMPORTANT:

- Client can configure any valid battery percentage.
- Stage count is NOT hard-coded.
- Every stage divides the previous threshold by 2.
- 1.25% is the final meaningful threshold.
- Never create a stage below 1.25%.
- Never create endless stages.
- Battery must recover to the configured limit before
  the alert state resets.
- Emergency OFF suppresses further battery alarms while
  battery remains abnormal.
- Once battery becomes normal, suppression is released.
- A future abnormal condition starts again from Stage 1.

=========================================================
*/

/*
=========================================================
FINAL BATTERY THRESHOLD
=========================================================

This is the minimum meaningful alert threshold.

Examples:

40 → 20 → 10 → 5 → 2.5 → 1.25 → STOP

80 → 40 → 20 → 10 → 5 → 2.5 → 1.25 → STOP

Anything below 1.25% does NOT create another stage.
=========================================================
*/


/*
=========================================================
VALIDATE BATTERY LIMIT
=========================================================
*/

function isValidBatteryLimit(value) {
  return Number.isFinite(value) && value > 0 && value <= 100;
}

/*
=========================================================
CALCULATE TOTAL NUMBER OF STAGES
=========================================================

This is DYNAMIC.

Example:

base = 40

40       → Stage 1
20       → Stage 2
10       → Stage 3
5        → Stage 4
2.5      → Stage 5
1.25     → Stage 6

Result = 6 stages.


base = 80

80       → Stage 1
40       → Stage 2
20       → Stage 3
10       → Stage 4
5        → Stage 5
2.5      → Stage 6
1.25     → Stage 7

Result = 7 stages.

=========================================================
*/

function calculateMaxBatteryStages(baseThreshold) {
  let threshold = baseThreshold;
  let stage = 1;

  while (threshold / 2 >= MIN_BATTERY_THRESHOLD) {
    threshold = threshold / 2;
    stage++;
  }

  return stage;
}

/*
=========================================================
GET THRESHOLD FOR A STAGE
=========================================================

Stage 1:

base

Stage 2:

base / 2

Stage 3:

base / 4

etc.
=========================================================
*/

function getStageThreshold(baseThreshold, stage) {
  if (stage <= 0) {
    return baseThreshold;
  }

  return baseThreshold / Math.pow(2, stage - 1);
}

/*
=========================================================
MAIN ENTRY
=========================================================
*/

async function processBatteryAlerts(cycleData) {
  console.log('🔋 Checking Battery Alerts...');

  /*
  -------------------------------------------------------
  GET CLIENT CONFIGURED BATTERY LIMIT
  -------------------------------------------------------
  */

  const config = await new Promise((resolve, reject) => {
    db.get(
      `
      SELECT battery_low
      FROM alerts_config
      WHERE id = 1
      LIMIT 1
      `,
      [],
      (err, row) => {
        if (err) {
          reject(err);
        } else {
          resolve(row);
        }
      }
    );
  });

  const baseThreshold = Number(config?.battery_low);

  /*
  -------------------------------------------------------
  VALIDATE
  -------------------------------------------------------
  */

  if (!isValidBatteryLimit(baseThreshold)) {
    console.log(
      '⚠️ Invalid battery limit. ' + 'Battery limit must be between 0 and 100.'
    );

    return;
  }

  /*
  -------------------------------------------------------
  CALCULATE DYNAMIC FINAL STAGE
  -------------------------------------------------------
  */

  const maxStages = calculateMaxBatteryStages(baseThreshold);

  console.log(`🔋 Configured battery limit: ${baseThreshold}%`);

  console.log(`🔢 Dynamic battery stages: ${maxStages}`);

  /*
  -------------------------------------------------------
  PROCESS EACH DEVICE
  -------------------------------------------------------
  */

  for (const device of Object.values(cycleData)) {
    const { device_id, battery } = device;

    if (device_id == null || battery == null) {
      continue;
    }

    await checkBattery(
      Number(device_id),
      Number(battery),
      baseThreshold,
    );
  }
}

/*
=========================================================
CORE BATTERY LOGIC
=========================================================
*/

/*
=========================================================
CORE BATTERY LOGIC
=========================================================
Dynamic stages:

Base 40:
Stage 1 → 40
Stage 2 → 20
Stage 3 → 10
Stage 4 → 5
Stage 5 → 2.5
Stage 6 → 1.25
STOP

Base 80:
Stage 1 → 80
Stage 2 → 40
Stage 3 → 20
Stage 4 → 10
Stage 5 → 5
Stage 6 → 2.5
Stage 7 → 1.25
STOP

No endless stages.
Minimum threshold = 1%.
=========================================================
*/

async function checkBattery(deviceId, battery, baseThreshold) {
  const now = Date.now();

  const state = await getOrCreateDeviceState(deviceId);

  const currentStage = Number(state.battery_stage || 0);

  /*
  -------------------------------------------------------
  IMPORTANT:
  The threshold for the CURRENT stage is calculated
  directly from the configured base threshold.

  Stage 1 = base
  Stage 2 = base / 2
  Stage 3 = base / 4
  Stage 4 = base / 8
  ...
  -------------------------------------------------------
  */


  const currentThreshold =
    currentStage === 0
      ? Number(baseThreshold)
      : Number(baseThreshold) / Math.pow(2, currentStage);

  console.log(
    `🔍 Device ${deviceId} Battery: ${battery}, ` +
      `Stage: ${currentStage}, ` +
      `Threshold: ${currentThreshold}`
  );

  /*
  =======================================================
  1. BATTERY RECOVERED
  =======================================================

  If battery reaches the configured base limit again,
  completely reset this device.

  Example:

  Base = 40

  Battery goes:
  40 → 20 → 10 → 5 → 2.5 → 1.25

  Then battery charges back to 40+.

  Reset:

  Stage = 0
  Next cycle starts again from Stage 1.
  */

  if (battery >= baseThreshold) {
    if (currentStage !== 0) {
      console.log(
        `🟢 Device ${deviceId} battery recovered ` +
          `→ resetting to ${baseThreshold}%`
      );
    }

    await updateDeviceState(deviceId, {
      battery_stage: 0,
      battery_last_threshold: baseThreshold,
      battery_triggered_at: null,
      last_battery: battery,
    });

    return;
  }

  /*
  =======================================================
  2. ALREADY AT FINAL THRESHOLD
  =======================================================

  Example Base = 40:

  Stage 6 = 1.25

  There is no Stage 7 because:

  1.25 / 2 = 0.625

  which is below our minimum practical threshold of 1%.
  */

if (currentStage > 0 && currentThreshold < MIN_BATTERY_THRESHOLD) {
  console.log(`🛑 Device ${deviceId} reached final battery stage`);

  return;
}

  /*
  =======================================================
  3. CHECK CURRENT THRESHOLD
  =======================================================

  The alarm should happen when battery is BELOW
  the threshold.

  Example Base = 40:

  Battery 41 → no alarm
  Battery 40 → no alarm
  Battery 39 → Stage 1 alarm
  */

  if (battery >= currentThreshold) {
    return;
  }

  /*
  =======================================================
  4. CALCULATE NEXT STAGE
  =======================================================
  */

  const newStage = currentStage + 1;

  /*
  -------------------------------------------------------
  Calculate the threshold that caused this stage.
  -------------------------------------------------------
  */

  const triggeredThreshold = Number(baseThreshold) / Math.pow(2, currentStage);

  /*
  -------------------------------------------------------
  Safety protection against endless stages.
  -------------------------------------------------------
  */

if (triggeredThreshold < MIN_BATTERY_THRESHOLD) {
  console.log(
    `🛑 Device ${deviceId} battery threshold ` +
      `${triggeredThreshold}% is below minimum ` +
      `${MIN_BATTERY_THRESHOLD}%. No more stages.`
  );

  return;
}

  /*
  -------------------------------------------------------
  Next threshold for the following stage.
  -------------------------------------------------------
  */

  const nextThreshold = triggeredThreshold / 2;

  /*
  =======================================================
  5. SAVE STATE
  =======================================================
  */

  await updateDeviceState(deviceId, {
    battery_stage: newStage,
    battery_last_threshold: nextThreshold,
    battery_triggered_at: now,
    last_battery: battery,
  });

  console.log(
    `🔋 Device ${deviceId} – Stage ${newStage} ` +
      `(Triggered: ${triggeredThreshold}% | ` +
      `Next threshold: ${nextThreshold}%)`
  );

  /*
  =======================================================
  6. ADD TO CENTRAL ALARM QUEUE
  =======================================================
  */

  addToQueue({
    type: 'BATTERY_LOW',
    stage: newStage,

    payload: [
      {
        device_id: deviceId,
        type: 'BATTERY_LOW',
        stage: newStage,
        battery,
        threshold: triggeredThreshold,
        nextThreshold,
        timestamp: now,
      },
    ],
  });
}

/*
=========================================================
CREATE BATTERY ALERT
=========================================================
*/

async function createBatteryAlert(
  deviceId,
  battery,
  stage,
  nextThreshold,
  now
) {
  /*
  -------------------------------------------------------
  SAVE STATE
  -------------------------------------------------------
  */

  await updateDeviceState(deviceId, {
    battery_stage: stage,

    /*
    IMPORTANT:

    This represents the threshold for
    the NEXT stage.

    Example base = 40:

    Stage 1:
        next = 20

    Stage 2:
        next = 10

    Stage 3:
        next = 5

    Stage 4:
        next = 2.5

    Stage 5:
        next = 1.25

    Stage 6:
        no more stage
    */

    battery_last_threshold: nextThreshold,

    battery_triggered_at: now,

    last_battery: battery,
  });

  /*
  -------------------------------------------------------
  LOG
  -------------------------------------------------------
  */

  console.log(
    `🔋 Device ${deviceId} – Stage ${stage} ` +
      `(Next threshold: ${nextThreshold}%)`
  );

  /*
  -------------------------------------------------------
  ADD CENTRAL ALARM QUEUE
  -------------------------------------------------------
  */

  addToQueue({
    type: 'BATTERY_LOW',

    stage,

    payload: [
      {
        device_id: deviceId,

        type: 'BATTERY_LOW',

        stage,

        battery,

        timestamp: now,
      },
    ],
  });
}

/*
=========================================================
RESET BATTERY STATE
=========================================================

IMPORTANT:

When manually resetting the battery state,
we restore the CLIENT CONFIGURED LIMIT.

Example:

Client configured = 40

After reset:

Stage = 0
Threshold = 40

NOT:

NULL
NOT:

20
NOT:

10
=========================================================
*/

async function resetBatteryState(deviceId = null) {
  try {
    /*
    =====================================================
    GET CURRENT CLIENT CONFIG
    =====================================================
    */

    const config = await new Promise((resolve, reject) => {
      db.get(
        `
            SELECT battery_low
            FROM alerts_config
            WHERE id = 1
            LIMIT 1
            `,
        [],
        (err, row) => {
          if (err) {
            reject(err);
          } else {
            resolve(row);
          }
        }
      );
    });

    const baseThreshold = Number(config?.battery_low);

    if (!isValidBatteryLimit(baseThreshold)) {
      console.log(
        '⚠️ Cannot reset battery state: ' + 'invalid configured battery limit'
      );

      return;
    }

    /*
    =====================================================
    SINGLE DEVICE
    =====================================================
    */

    if (deviceId != null) {
      await updateDeviceState(deviceId, {
        battery_stage: 0,

        /*
          Restore client configured limit.
          */

        battery_last_threshold: baseThreshold,

        battery_triggered_at: null,

        last_battery: null,
      });

      console.log(
        `♻️ Battery state reset for Device ${deviceId} ` +
          `→ threshold ${baseThreshold}%`
      );

      return;
    }

    /*
    =====================================================
    ALL DEVICES
    =====================================================
    */

    await new Promise((resolve, reject) => {
      db.run(
        `
          UPDATE device_alert_state
          SET
            battery_stage = 0,
            battery_last_threshold = ?,
            battery_triggered_at = NULL,
            last_battery = NULL
          `,
        [baseThreshold],
        err => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        }
      );
    });

    console.log(
      `♻️ Battery alert state reset for all devices ` +
        `→ threshold ${baseThreshold}%`
    );
  } catch (err) {
    console.error('❌ Battery reset error:', err.message);
  }
}

/*
=========================================================
EXPORTS
=========================================================
*/

module.exports = {
  processBatteryAlerts,
  resetBatteryState,
  calculateMaxBatteryStages,
  getStageThreshold,
};