const db = require('../config/db');

const getDeviceAnalytics = (req, res) => {
  const { id } = req.params;

  // Get device status from devices table.
  // devices.status is the single source of truth.
  db.get(
    `
    SELECT
      device_id,
      status,
      last_seen
    FROM devices
    WHERE device_id = ?
    LIMIT 1
    `,
    [id],
    (deviceErr, deviceRow) => {
      if (deviceErr) {
        console.error('Device Status Error:', deviceErr);

        return res.status(500).json({
          error: 'Failed to fetch device status',
        });
      }

      if (!deviceRow) {
        return res.status(404).json({
          error: 'Device not found',
        });
      }

      // Fetch full graph data
      const query = `
        SELECT
          temperature,
          humidity,
          battery,
          timestamp
        FROM sensor_logs
        WHERE device_id = ?
          AND temperature IS NOT NULL
          AND humidity IS NOT NULL
        ORDER BY timestamp ASC
      `;

      db.all(query, [id], (err, rows) => {
        if (err) {
          console.error('Device Analytics Error:', err);

          return res.status(500).json({
            error: 'Failed to load device analytics',
          });
        }

        return res.json({
          deviceId: Number(id),

          // Backend heartbeat status
          status: deviceRow.status || 'offline',

          // Backend heartbeat last seen
          lastSeen: deviceRow.last_seen || null,

          labels: rows.map(row => {
            const parts = row.timestamp?.split(' ');
            return parts?.[1] || row.timestamp;
          }),

          temperature: rows.map(row => row.temperature),

          humidity: rows.map(row => row.humidity),

          battery: rows.map(row => row.battery),
        });
      });
    }
  );
};

const getDashboardAnalytics = (req, res) => {
const deviceQuery = `
  SELECT
    d.id,
    d.device_id,
    d.name,
    d.location,
    s.temperature,
    s.humidity,
    s.battery,
    s.timestamp,
    d.last_seen,
    d.status
  FROM devices d
  LEFT JOIN sensor_logs s
    ON s.id = (
      SELECT id
      FROM sensor_logs
      WHERE device_id = d.device_id
      ORDER BY timestamp DESC
      LIMIT 1
    )
  ORDER BY d.device_id
`;

  const statsQuery = `
SELECT
ROUND((
 SELECT AVG(temperature)
 FROM sensor_logs
 WHERE DATE(timestamp)=DATE('now','localtime')
),1) todayTemp,

ROUND((
 SELECT AVG(humidity)
 FROM sensor_logs
 WHERE DATE(timestamp)=DATE('now','localtime')
),1) humidity,

ROUND((
 SELECT AVG(temperature)
 FROM sensor_logs
 WHERE timestamp>=datetime('now','-7 days','localtime')
),1) weeklyAvg,

ROUND((
 SELECT AVG(temperature)
 FROM sensor_logs
 WHERE timestamp>=datetime('now','-30 days','localtime')
),1) monthlyAvg
`;

  db.all(deviceQuery, [], (err, rows) => {
    if (err) {
      return res.status(500).json({
        error: 'Failed loading dashboard',
      });
    }

    db.get(statsQuery, [], (err2, stats) => {
      if (err2) {
        return res.status(500).json({
          error: 'Failed loading stats',
        });
      }

      const onlineDevices = rows.filter(d => d.status === 'online');

      res.json({
        totalDevices: rows.length,
        activeDevices: onlineDevices.length,

        todayTemp: stats?.todayTemp || 0,
        humidity: stats?.humidity || 0,
        weeklyAvg: stats?.weeklyAvg || 0,
        monthlyAvg: stats?.monthlyAvg || 0,

        alerts: 0,
        health: 98,

        devices: rows,
      });
    });
  });
};

const getTodayAverage = (req, res) => {
  const query = `
    SELECT 
      AVG(temperature) as avgTemp,
      AVG(humidity) as avgHum
    FROM sensor_logs
    WHERE DATE(timestamp) = DATE('now','localtime')
  `;

  db.get(query, [], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json({
      avgTemp: row.avgTemp ? Number(row.avgTemp.toFixed(1)) : null,
      avgHum: row.avgHum ? Number(row.avgHum.toFixed(1)) : null,
    });
  });
};

const getWeeklyAverages = (req, res) => {
  const query = `
    SELECT 
      DATE(timestamp) as date,
      ROUND(AVG(temperature), 1) as avg_temp,
      ROUND(AVG(humidity), 1) as avg_hum
    FROM sensor_logs
    WHERE timestamp >= datetime('now', '-7 days', 'localtime')
    GROUP BY DATE(timestamp)
    ORDER BY DATE(timestamp) ASC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      return res.status(500).json({
        error: 'Failed to fetch weekly data',
      });
    }

    // Create full 7-day list (fill missing dates)
    const result = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);

      const dateStr = d.toISOString().slice(0, 10);

      const found = rows.find(r => r.date === dateStr);

      result.push({
        date: dateStr,
        temperature: found ? found.avg_temp : null,
        humidity: found ? found.avg_hum : null,
      });
    }

    res.json(result);
  });
};

const getLast24HoursData = (req, res) => {
  const query = `
    SELECT
      strftime('%H:00', timestamp) AS hour,
      ROUND(AVG(temperature), 1) AS avg_temp,
      ROUND(AVG(humidity), 1) AS avg_hum
    FROM sensor_logs
    WHERE date(timestamp) = date('now', 'localtime')
      AND temperature IS NOT NULL
      AND humidity IS NOT NULL
    GROUP BY strftime('%Y-%m-%d %H', timestamp)
    ORDER BY hour ASC
  `;

  // console.log('========== 24 HOURS API ==========');
  // console.log('Current JS time:', new Date().toISOString());

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('24 Hours Trend Error:', err);

      return res.status(500).json({
        error: 'Failed to fetch 24h data',
      });
    }

    // console.log('RAW DB 24H ROWS:');
    // console.table(rows);

    // console.log('RAW ROW COUNT:', rows.length);

    const result = [];

    for (let i = 0; i < 24; i++) {
      const hour = String(i).padStart(2, '0') + ':00';

      const found = rows.find(row => row.hour === hour);

      result.push({
        hour,
        temperature: found ? found.avg_temp : null,
        humidity: found ? found.avg_hum : null,
      });
    }

    // console.log('FINAL 24H RESPONSE:');
    // console.table(result);

    // console.log('==================================');

    res.json(result);
  });
};

const getWeeklyTrend = (req, res) => {
  const query = `
    SELECT 
      DATE(timestamp) AS date,
      ROUND(AVG(temperature), 1) AS avg_temp,
      ROUND(AVG(humidity), 1) AS avg_hum
    FROM sensor_logs
    WHERE DATE(timestamp) >= DATE('now', '-6 days', 'localtime')
      AND DATE(timestamp) <= DATE('now', 'localtime')
      AND temperature IS NOT NULL
      AND humidity IS NOT NULL
    GROUP BY DATE(timestamp)
    ORDER BY DATE(timestamp) ASC
  `;

  // Overall 7-day average
  const averageQuery = `
    SELECT
      ROUND(AVG(temperature), 1) AS avg_temp,
      ROUND(AVG(humidity), 1) AS avg_hum
    FROM sensor_logs
    WHERE DATE(timestamp) >= DATE('now', '-6 days', 'localtime')
      AND DATE(timestamp) <= DATE('now', 'localtime')
      AND temperature IS NOT NULL
      AND humidity IS NOT NULL
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error('Weekly Trend Error:', err);

      return res.status(500).json({
        error: 'Failed to fetch weekly trend',
      });
    }

    db.get(averageQuery, [], (avgErr, average) => {
      if (avgErr) {
        console.error('Weekly Average Error:', avgErr);

        return res.status(500).json({
          error: 'Failed to fetch weekly average',
        });
      }

      // Always return exactly the last 7 calendar days.
      const result = [];

      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        const dateStr =
          date.getFullYear() +
          '-' +
          String(date.getMonth() + 1).padStart(2, '0') +
          '-' +
          String(date.getDate()).padStart(2, '0');

        const found = rows.find(row => row.date === dateStr);

        result.push({
          date: dateStr,
          avg_temp: found ? found.avg_temp : null,
          avg_hum: found ? found.avg_hum : null,
        });
      }

      res.json({
        data: result,

        // Overall average for the complete 7-day period
        avgTemp: average?.avg_temp ?? 0,
        avgHum: average?.avg_hum ?? 0,
      });
    });
  });
};

const getLast5DaysAllDevices = (req, res) => {
  const query = `
    SELECT 
      DATE(timestamp) as date,
      ROUND(AVG(temperature), 1) as avg_temp,
      ROUND(AVG(humidity), 1) as avg_hum
    FROM sensor_logs
    WHERE timestamp >= datetime('now', '-5 days', 'localtime')
    GROUP BY DATE(timestamp)
    ORDER BY DATE(timestamp) ASC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      return res.status(500).json({
        error: 'Failed to fetch last 5 days (all devices)',
      });
    }

    // Fill missing days
    const result = [];
    const today = new Date();

    for (let i = 4; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);

      const dateStr = d.toISOString().slice(0, 10);

      const found = rows.find(r => r.date === dateStr);

      result.push({
        day: dateStr,
        temperature: found ? found.avg_temp : null,
        humidity: found ? found.avg_hum : null,
      });
    }

    res.json(result);
  });
};

const getAverageByType=(req,res)=>{

const type=req.query.type || 'monthly';

let condition=
`timestamp>=datetime('now','-30 days','localtime')`;

if(type==='weekly'){
 condition=
`timestamp>=datetime('now','-7 days','localtime')`;
}

if(type==='yearly'){
 condition=
`timestamp>=datetime('now','-1 year','localtime')`;
}

const query=`
SELECT
ROUND(AVG(temperature),1) avgTemp,
ROUND(AVG(humidity),1) avgHum
FROM sensor_logs
WHERE ${condition}
`;

db.get(query,[],(err,row)=>{
 if(err){
   return res.status(500).json({
     error:'Failed averages'
   });
 }

 res.json({
   monthly:{
      avgTemp:row?.avgTemp || 0,
      avgHum:row?.avgHum || 0
   }
 });

});

};

module.exports = {
  getDeviceAnalytics,
  getDashboardAnalytics,
  getTodayAverage,
  getWeeklyAverages,
  getLast24HoursData,
  getWeeklyTrend,
  getLast5DaysAllDevices,
  getAverageByType,
};
