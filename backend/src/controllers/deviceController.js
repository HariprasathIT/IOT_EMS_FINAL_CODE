const db = require('../config/db');

exports.addDevice = (req, res) => {
  const { device_id, name, location } = req.body;

  if (!device_id || !name || !location) {
    return res.status(400).json({
      error: 'All fields required',
    });
  }

  // 🔍 Check if device already exists
  db.get(
    `SELECT * FROM devices WHERE device_id = ?`,
    [device_id],
    (err, row) => {
      if (err) {
        return res.status(500).json({
          error: err.message,
        });
      }

      if (row) {
        return res.status(400).json({
          error: `Device ${device_id} already exists`,
        });
      }

      // ========================
      // ✅ INSERT DEVICE
      // ========================
      db.run(
        `INSERT INTO devices (device_id, name, location)
         VALUES (?, ?, ?)`,
        [device_id, name, location],
        function (err) {
          if (err) {
            return res.status(500).json({
              error: err.message,
            });
          }

          const newDeviceId = this.lastID;

         // ========================
          // ✅ INSERT ALERT CONFIG (IMPORTANT FIX)
          // ========================
db.run(
  `INSERT INTO device_alerts
   (device_id, temp_high, temp_low, battery_low)
   VALUES (?, ?, ?, ?)`,
  [device_id, 20, 10, 3],
  err => {
    if (err) {
      return res.status(500).json({
        error: 'Device added but alert config failed',
        details: err.message,
      });
    }
 
    res.json({
      message: 'Device + alert config added successfully',
      id: newDeviceId,
    });
  }
);
        }
      );
    }
  );
};

exports.getDevicesStatus = (req, res) => {
  db.get(
    `SELECT interval_minutes FROM alerts_config LIMIT 1`,
    [],
    (intervalErr, intervalRow) => {
      if (intervalErr) {
        return res.status(500).json({
          error: intervalErr.message,
        });
      }

      const intervalMinutes = intervalRow?.interval_minutes || 5;
      const offlineMinutes = intervalMinutes * 2;

      const sql = `
        SELECT 
          d.id,
          d.device_id,
          d.name,
          d.location,

          (
            SELECT temperature
            FROM sensor_logs
            WHERE device_id = d.device_id
            ORDER BY timestamp DESC
            LIMIT 1
          ) AS temperature,

          (
            SELECT humidity
            FROM sensor_logs
            WHERE device_id = d.device_id
            ORDER BY timestamp DESC
            LIMIT 1
          ) AS humidity,

          (
            SELECT battery
            FROM sensor_logs
            WHERE device_id = d.device_id
            ORDER BY timestamp DESC
            LIMIT 1
          ) AS battery,

          (
            SELECT timestamp
            FROM sensor_logs
            WHERE device_id = d.device_id
            ORDER BY timestamp DESC
            LIMIT 1
          ) AS lastReading

        FROM devices d
        ORDER BY d.device_id ASC
      `;

      db.all(sql, [], (err, rows) => {
        if (err) {
          return res.status(500).json({
            error: err.message,
          });
        }

        const now = new Date();

        const devices = rows.map(device => {
          let status = 'offline';

          if (device.lastReading) {
            const lastSeen = new Date(device.lastReading);
            const diffMinutes = (now - lastSeen) / 1000 / 60;

            if (diffMinutes <= offlineMinutes) {
              status = 'online';
            }
          }

          return {
            ...device,
            status,
          };
        });

        res.json({
          success: true,
          totalDevices: devices.length,
          devices,
        });
      });
    }
  );
};

exports.getAllDevices = (req, res) => {
  exports.getDevicesStatus(req, res);
};

exports.getSingleDeviceDetails = (req, res) => {
  const { id } = req.params;
  const { view, from, to } = req.query;

  // =========================
  // 🔥 CURRENT DATA
  // =========================
  if (!view) {
    db.get(
      `
SELECT
d.device_id,
d.name,
d.location,
d.status,

s.temperature,
s.humidity,
s.battery,
s.timestamp

FROM devices d
LEFT JOIN sensor_logs s
ON s.id = (
 SELECT id
 FROM sensor_logs
 WHERE device_id=d.device_id
 ORDER BY timestamp DESC
 LIMIT 1
)

WHERE d.device_id=?
`,
      [id],
      (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        return res.json({
          deviceId: row.device_id,
          name: row.name || `Zone ${row.device_id}`,
          location: row.location || `Zone ${row.device_id}`,
          status: row.status || 'online',

          today: {
            temperature: row.temperature,
            humidity: row.humidity,
            battery: row.battery,
            timestamp: row.timestamp,
          },
        });
      }
    );
    return;
  }

  // =========================
  // 🔥 HOURLY (TODAY ONLY)
  // =========================
  if (view === 'hourly') {
    db.all(
      `
      SELECT 
        strftime('%H', timestamp) as hour,
        ROUND(AVG(temperature),2) as avgTemp,
        ROUND(AVG(humidity),2) as avgHum
      FROM sensor_logs
      WHERE device_id = ?
      AND DATE(timestamp) = DATE('now','localtime')
      GROUP BY hour
      `,
      [id],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        res.json({ hourlyBreakdown: rows || [] });
      }
    );
    return;
  }

  // =========================
  // 🔥 WEEKLY (LAST 7 DAYS)
  // =========================
  if (view === 'weekly') {
    db.all(
      `
      SELECT 
        DATE(timestamp) as date,
        ROUND(AVG(temperature),2) as avgTemp,
        ROUND(AVG(humidity),2) as avgHum
      FROM sensor_logs
      WHERE device_id = ?
      AND DATE(timestamp) >= DATE('now','-6 days')
      GROUP BY DATE(timestamp)
      `,
      [id],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        res.json({ weeklyBreakdown: rows || [] });
      }
    );
    return;
  }

  // =========================
  // MONTHLY (THIS YEAR)
  // =========================
  if (view === 'monthly') {
    db.all(
      `
SELECT
strftime('%Y-%m', timestamp) as month,
ROUND(AVG(temperature),1) as avgTemp,
ROUND(AVG(humidity),1) as avgHum
FROM sensor_logs
WHERE device_id = ?
AND humidity IS NOT NULL
AND temperature IS NOT NULL
AND strftime('%Y', timestamp)=strftime('%Y','now')
GROUP BY strftime('%Y-%m', timestamp)
ORDER BY month
`,
      [id],
      (err, rows) => {
        if (err) {
          return res.status(500).json({
            error: err.message,
          });
        }

        res.json({
          monthlyBreakdown: rows || [],
        });
      }
    );
    return;
  }

  // =========================
  // 🔥 RANGE (CALENDAR)
  // =========================
  if (view === 'range' && from && to) {
    db.all(
      `
      SELECT temperature, humidity 
      FROM sensor_logs
      WHERE device_id = ?
      AND DATE(timestamp) BETWEEN ? AND ?
      `,
      [id, from, to],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        if (!rows.length) {
          return res.json({
            summary: {
              days: 0,
              avgTemp: null,
              avgHum: null,
            },
          });
        }

        const avgTemp =
          rows.reduce((sum, r) => sum + (r.temperature || 0), 0) / rows.length;

        const avgHum =
          rows.reduce((sum, r) => sum + (r.humidity || 0), 0) / rows.length;

        res.json({
          summary: {
            days:
              Math.ceil(
                (new Date(to) - new Date(from)) / (1000 * 60 * 60 * 24)
              ) + 1,
            avgTemp: Number(avgTemp.toFixed(2)),
            avgHum: Number(avgHum.toFixed(2)),
          },
        });
      }
    );
    return;
  }
};;

exports.getActiveDeviceIds = (req, res) => {
  db.get(
    `SELECT interval_minutes FROM alerts_config LIMIT 1`,
    [],
    (intervalErr, intervalRow) => {
      if (intervalErr) {
        return res.status(500).json({
          error: intervalErr.message,
        });
      }

      const intervalMinutes = intervalRow?.interval_minutes || 5;
      const offlineMinutes = intervalMinutes * 2;

      const sql = `
        SELECT DISTINCT device_id, MAX(timestamp) as lastReading
        FROM sensor_logs
        GROUP BY device_id
        ORDER BY device_id ASC
      `;

      db.all(sql, [], (err, rows) => {
        if (err) {
          return res.status(500).json({
            error: err.message,
          });
        }

        const now = new Date();

        const activeIds = rows
          .filter(row => {
            if (!row.lastReading) return false;

            const lastSeen = new Date(row.lastReading);
            const diffMinutes = (now - lastSeen) / 1000 / 60;

            return diffMinutes <= offlineMinutes;
          })
          .map(row => row.device_id);

        res.json({
          success: true,
          activeIds,
        });
      });
    }
  );
};

exports.updateDevice = (req, res) => {
  const { id } = req.params;
  const { name, location } = req.body;

  if (!name || !location) {
    return res.status(400).json({
      error: 'Name and location required',
    });
  }

  db.run(
    `
    UPDATE devices
    SET name = ?, location = ?
    WHERE id = ?
    `,
    [name, location, id],
    function (err) {
      if (err) {
        return res.status(500).json({
          error: err.message,
        });
      }

      if (this.changes === 0) {
        return res.status(404).json({
          error: 'Device not found',
        });
      }

      res.json({
        message: 'Device updated successfully',
      });
    }
  );
};

exports.deleteDevice = (req, res) => {
  const { id } = req.params;

  db.get(`SELECT device_id FROM devices WHERE id = ?`, [id], (err, row) => {
    if (err) {
      return res.status(500).json({
        error: err.message,
      });
    }

    if (!row) {
      return res.status(404).json({
        error: 'Device not found',
      });
    }

    const deviceId = row.device_id;

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      // 1. Delete sensor history
      db.run(`DELETE FROM sensor_logs WHERE device_id = ?`, [deviceId], err => {
        if (err) {
          return db.run('ROLLBACK', () => {
            res.status(500).json({
              error: err.message,
            });
          });
        }

        // 2. Delete alert configuration
        db.run(
          `DELETE FROM device_alerts WHERE device_id = ?`,
          [deviceId],
          err => {
            if (err) {
              return db.run('ROLLBACK', () => {
                res.status(500).json({
                  error: err.message,
                });
              });
            }

            // 3. Delete runtime alert state
            db.run(
              `DELETE FROM device_alert_state WHERE device_id = ?`,
              [deviceId],
              err => {
                if (err) {
                  return db.run('ROLLBACK', () => {
                    res.status(500).json({
                      error: err.message,
                    });
                  });
                }

                // 4. Delete device
                db.run(
                  `DELETE FROM devices WHERE id = ?`,
                  [id],
                  function (err) {
                    if (err) {
                      return db.run('ROLLBACK', () => {
                        res.status(500).json({
                          error: err.message,
                        });
                      });
                    }

                    if (this.changes === 0) {
                      return db.run('ROLLBACK', () => {
                        res.status(404).json({
                          error: 'Device not found',
                        });
                      });
                    }

                    // 5. Commit
                    db.run('COMMIT', err => {
                      if (err) {
                        return res.status(500).json({
                          error: err.message,
                        });
                      }

                      res.json({
                        success: true,
                        message: 'Device deleted successfully',
                        device_id: deviceId,
                      });
                    });
                  }
                );
              }
            );
          }
        );
      });
    });
  });
};

exports.sendCommandToDevice = (req, res) => {
  try {

    const { sendAlarmCommand } = require('../serial/serialManager');

    
    const { command } = req.body;

    if (!command) {
      return res.status(400).json({
        success: false,
        message: 'Command is required',
      });
    }

    sendAlarmCommand(command);

    res.json({
      success: true,
      message: 'Command sent successfully',
      command,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
