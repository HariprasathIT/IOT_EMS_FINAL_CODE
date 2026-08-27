const db = require('../config/db');

/*
=========================================================
GET OR CREATE DEVICE STATE
=========================================================
*/
function getOrCreateDeviceState(device_id) {
  return new Promise((resolve, reject) => {
    db.get(
      `SELECT * FROM device_alert_state WHERE device_id = ?`,
      [device_id],
      (err, row) => {
        if (err) {
          return reject(err);
        }

        if (row) {
          return resolve(row);
        }

        /*
        ---------------------------------------------------
        CREATE DEFAULT STATE
        ---------------------------------------------------
        */

        db.run(
          `
          INSERT INTO device_alert_state (
            device_id,
            temp_stage,
            temp_triggered_at,
            temp_cooldown_until,
            last_temp,

            battery_stage,
            battery_last_threshold,
            battery_triggered_at,
            last_battery,

            temp_emergency_suppressed,
            battery_emergency_suppressed
          )
          VALUES (
            ?,
            0,
            NULL,
            NULL,
            NULL,

            0,
            NULL,
            NULL,
            NULL,

            0,
            0
          )
          `,
          [device_id],
          function (err) {
            if (err) {
              return reject(err);
            }

            db.get(
              `SELECT * FROM device_alert_state WHERE device_id = ?`,
              [device_id],
              (err, newRow) => {
                if (err) {
                  return reject(err);
                }

                resolve(newRow);
              }
            );
          }
        );
      }
    );
  });
}

/*
=========================================================
UPDATE DEVICE STATE
=========================================================
*/
function updateDeviceState(device_id, updates) {
  if (!updates || Object.keys(updates).length === 0) {
    return Promise.resolve();
  }

  const keys = Object.keys(updates);
  const values = Object.values(updates);

  const setClause = keys.map(key => `${key} = ?`).join(', ');

  return new Promise((resolve, reject) => {
    db.run(
      `
      UPDATE device_alert_state
      SET ${setClause}
      WHERE device_id = ?
      `,
      [...values, device_id],
      function (err) {
        if (err) {
          return reject(err);
        }

        resolve();
      }
    );
  });
}

/*
=========================================================
SET TEMPERATURE EMERGENCY SUPPRESSION
=========================================================
*/
async function suppressTemperatureAlarm(device_id) {
  await updateDeviceState(device_id, {
    temp_emergency_suppressed: 1,
  });

  console.log(`🚫 Device ${device_id} TEMP alarm suppressed`);
}

/*
=========================================================
SET BATTERY EMERGENCY SUPPRESSION
=========================================================
*/
async function suppressBatteryAlarm(device_id) {
  await updateDeviceState(device_id, {
    battery_emergency_suppressed: 1,
  });

  console.log(`🚫 Device ${device_id} BATTERY alarm suppressed`);
}

/*
=========================================================
CLEAR TEMPERATURE EMERGENCY SUPPRESSION
=========================================================
IMPORTANT:

Only call this after the temperature becomes NORMAL.
=========================================================
*/
async function clearTemperatureSuppression(device_id) {
  await updateDeviceState(device_id, {
    temp_emergency_suppressed: 0,
  });

  console.log(`🟢 Device ${device_id} TEMP suppression cleared`);
}

/*
=========================================================
CLEAR BATTERY EMERGENCY SUPPRESSION
=========================================================
IMPORTANT:

Only call this after battery becomes NORMAL.
=========================================================
*/
async function clearBatterySuppression(device_id) {
  await updateDeviceState(device_id, {
    battery_emergency_suppressed: 0,
  });

  console.log(`🟢 Device ${device_id} BATTERY suppression cleared`);
}

/*
=========================================================
CHECK TEMPERATURE SUPPRESSION
=========================================================
*/
async function isTemperatureSuppressed(device_id) {
  const state = await getOrCreateDeviceState(device_id);

  return Number(state.temp_emergency_suppressed) === 1;
}

/*
=========================================================
CHECK BATTERY SUPPRESSION
=========================================================
*/
async function isBatterySuppressed(device_id) {
  const state = await getOrCreateDeviceState(device_id);

  return Number(state.battery_emergency_suppressed) === 1;
}

/*
=========================================================
SUPPRESS ALL DEVICES - TEMPERATURE
=========================================================
Used by Emergency OFF.
=========================================================
*/
function suppressAllTemperatureAlarms() {
  return new Promise((resolve, reject) => {
    db.run(
      `
      UPDATE device_alert_state
      SET temp_emergency_suppressed = 1
      `,
      err => {
        if (err) {
          return reject(err);
        }

        console.log('🚫 TEMP emergency suppression enabled for ALL devices');

        resolve();
      }
    );
  });
}

/*
=========================================================
SUPPRESS ALL DEVICES - BATTERY
=========================================================
Used by Emergency OFF.
=========================================================
*/
function suppressAllBatteryAlarms() {
  return new Promise((resolve, reject) => {
    db.run(
      `
      UPDATE device_alert_state
      SET battery_emergency_suppressed = 1
      `,
      err => {
        if (err) {
          return reject(err);
        }

        console.log('🚫 BATTERY emergency suppression enabled for ALL devices');

        resolve();
      }
    );
  });
}

/*
=========================================================
CLEAR ALL TEMPERATURE SUPPRESSION
=========================================================
Normally this should happen when devices recover.
=========================================================
*/
function clearAllTemperatureSuppression() {
  return new Promise((resolve, reject) => {
    db.run(
      `
      UPDATE device_alert_state
      SET temp_emergency_suppressed = 0
      `,
      err => {
        if (err) {
          return reject(err);
        }

        console.log('🟢 TEMP emergency suppression cleared for ALL devices');

        resolve();
      }
    );
  });
}

/*
=========================================================
CLEAR ALL BATTERY SUPPRESSION
=========================================================
*/
function clearAllBatterySuppression() {
  return new Promise((resolve, reject) => {
    db.run(
      `
      UPDATE device_alert_state
      SET battery_emergency_suppressed = 0
      `,
      err => {
        if (err) {
          return reject(err);
        }

        console.log('🟢 BATTERY emergency suppression cleared for ALL devices');

        resolve();
      }
    );
  });
}

/*
=========================================================
EXPORT
=========================================================
*/
module.exports = {
  getOrCreateDeviceState,
  updateDeviceState,

  suppressTemperatureAlarm,
  suppressBatteryAlarm,

  clearTemperatureSuppression,
  clearBatterySuppression,

  isTemperatureSuppressed,
  isBatterySuppressed,

  suppressAllTemperatureAlarms,
  suppressAllBatteryAlarms,

  clearAllTemperatureSuppression,
  clearAllBatterySuppression,
};
