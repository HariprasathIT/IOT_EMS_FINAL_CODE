const db = require('../config/db');

exports.getDashboardGraph = (req, res) => {
  db.all(
    `
    SELECT device_id, temperature, humidity, timestamp
    FROM sensor_logs
    ORDER BY timestamp ASC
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

exports.getSingleDeviceGraph = (req, res) => {
  const deviceId = req.params.id;

  db.all(
    `
    SELECT temperature, humidity, battery, timestamp
    FROM sensor_logs
    WHERE device_id = ?
    ORDER BY timestamp ASC
    `,
    [deviceId],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json(rows);
    }
  );
};

exports.getLatestSensorData = (req, res) => {
  db.all(
    `
    SELECT s1.*
    FROM sensor_logs s1
    INNER JOIN (
      SELECT device_id, MAX(timestamp) AS max_time
      FROM sensor_logs
      GROUP BY device_id
    ) s2
    ON s1.device_id = s2.device_id
    AND s1.timestamp = s2.max_time
    ORDER BY s1.device_id ASC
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