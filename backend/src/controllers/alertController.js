const db = require('../config/db');
const { resetTemperatureState } = require('../services/temperatureService');

/*
============================
SET TEMPERATURE
============================
*/
exports.setTemperature = (req, res) => {
  const { scope, device_id, temp_high, temp_low } = req.body;

  if (scope === 'all') {
    db.run(
      `UPDATE device_alerts SET temp_high=?, temp_low=?`,
      [temp_high, temp_low],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });

        resetTemperatureState(); // 🔥 IMPORTANT

        res.json({ success: true });
      }
    );
  } else {
    db.run(
      `UPDATE device_alerts SET temp_high=?, temp_low=? WHERE device_id=?`,
      [temp_high, temp_low, device_id],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });

        resetTemperatureState(device_id); // 🔥 IMPORTANT

        res.json({ success: true });
      }
    );
  }
};


/*
============================
GET DEVICES
============================
*/
exports.getDevices = (req, res) => {
  db.all(
    `SELECT 
        d.device_id, 
        d.name, 
        d.location, 
        d.status,
        s.temperature, 
        s.battery,

        a.temp_high as high,
        a.temp_low as low,

        ac.battery_low as battery_limit   -- 🔥 ADD THIS

     FROM devices d

     LEFT JOIN (
        SELECT * FROM sensor_logs
        WHERE (device_id, timestamp) IN (
          SELECT device_id, MAX(timestamp)
          FROM sensor_logs
          GROUP BY device_id
        )
     ) s ON d.device_id = s.device_id

     LEFT JOIN device_alerts a 
        ON d.device_id = a.device_id

     LEFT JOIN alerts_config ac   -- 🔥 ADD THIS
        ON 1=1                    -- 🔥 GLOBAL CONFIG

    `,
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json(rows);
    }
  );
};

/*
============================
UPDATE SINGLE DEVICE
============================
*/
exports.updateDevice = (req, res) => {
  const { temp_high, temp_low } = req.body;
  const deviceId = req.params.id;

  db.run(
    `UPDATE device_alerts SET temp_high=?, temp_low=? WHERE device_id=?`,
    [temp_high, temp_low, deviceId],
    function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json({ success: true });
    }
  );
};

/*
============================
SET BATTERY LIMIT
============================
*/
exports.setBattery = (req, res) => {
  const { battery_low } = req.body;

  if (battery_low == null || Number.isNaN(Number(battery_low))) {
    return res.status(400).json({
      error: 'Valid battery limit is required',
    });
  }

  const limit = Number(battery_low);

  db.run(
    `INSERT INTO alerts_config (id, battery_low)
     VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE
     SET battery_low = excluded.battery_low`,
    [limit],
    function (err) {
      if (err) {
        return res.status(500).json({
          error: err.message,
        });
      }

      /*
      ========================================
      RESET BATTERY PROGRESSION STATE
      ========================================
      New configuration starts from Stage 1.
      
      IMPORTANT:
      This does NOT trigger an alarm.
      The next device cycle evaluates the
      new battery limit.
      ========================================
      */
      db.run(
        `
        UPDATE device_alert_state
        SET
          battery_stage = 0,
          battery_last_threshold = NULL,
          battery_triggered_at = NULL
        `,
        [],
        resetErr => {
          if (resetErr) {
            console.error(
              '❌ Battery state reset error:',
              resetErr.message
            );

            return res.status(500).json({
              error: resetErr.message,
            });
          }

          console.log('🔋 Battery limit updated:', limit);
          console.log('♻️ Battery alert state reset for all devices');

          res.json({
            success: true,
            battery_low: limit,
          });
        }
      );
    }
  );
};

