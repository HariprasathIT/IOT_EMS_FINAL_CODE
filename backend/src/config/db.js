const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcrypt');

const db = new sqlite3.Database('./database.sqlite', err => {
  if (err) {
    console.error('Database error:', err.message);
  } else {
    console.log('SQLite connected.');
  }
});

db.serialize(() => {
  // Enable WAL mode
  db.run(`PRAGMA journal_mode=WAL;`);
  db.run(`PRAGMA foreign_keys = ON;`);

  /*
  ========================================
  USERS TABLE
  ========================================
  */
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('MASTER', 'USER')),
      permissions TEXT DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  /*
  ========================================
  DEVICES TABLE
  ========================================
  */
  db.run(`
   CREATE TABLE IF NOT EXISTS devices (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 device_id INTEGER UNIQUE NOT NULL,
 name TEXT NOT NULL,
 location TEXT,
 status TEXT DEFAULT 'online',
 control_enabled INTEGER DEFAULT 1,
 battery_limit REAL DEFAULT 3.2,
 last_seen DATETIME,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
  `);

  /*
  ========================================
  SENSOR LOGS TABLE
  ========================================
  */
  db.run(`
    CREATE TABLE IF NOT EXISTS sensor_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id INTEGER NOT NULL,
      temperature REAL,
      humidity REAL,
      battery REAL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(device_id) REFERENCES devices(device_id)
    )
  `);

  /*
  ========================================
  SETTINGS TABLE
  ========================================
  */
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      interval_value INTEGER NOT NULL,
      interval_unit TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  /*
  ========================================
  ALERT CONFIG TABLE
  ========================================
  */
  db.run(`
    CREATE TABLE IF NOT EXISTS alerts_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temp_high REAL,
      temp_low REAL,
      battery_low REAL,
      alarm_enabled INTEGER DEFAULT 0
    )
  `);
  /*
  ========================================
  device_alert TABLE
  ========================================
  */

  db.run(`
CREATE TABLE IF NOT EXISTS device_alerts (
id INTEGER PRIMARY KEY AUTOINCREMENT,
device_id INTEGER UNIQUE,
temp_high REAL DEFAULT 50,
temp_low REAL DEFAULT 20,
battery_low REAL DEFAULT 3.2,
updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
FOREIGN KEY(device_id)
REFERENCES devices(device_id)
)
`);

/*
========================================
DEVICE ALERT STATE (RUNTIME ENGINE)
========================================
*/
db.run(`
CREATE TABLE IF NOT EXISTS device_alert_state (
  device_id INTEGER PRIMARY KEY,

  temp_stage INTEGER DEFAULT 0,
  temp_triggered_at INTEGER,
  temp_cooldown_until INTEGER,

  battery_stage INTEGER DEFAULT 0,
  battery_last_threshold REAL,
  battery_triggered_at INTEGER,

  last_temp REAL,
  last_battery REAL,

  FOREIGN KEY(device_id) REFERENCES devices(device_id)
)
`);

});

// ========================================
// CREATE DEFAULT MASTER USER
// ========================================

function createDefaultMaster() {
  db.get(
    `SELECT id FROM users WHERE role = 'MASTER' LIMIT 1`,
    async (err, row) => {
      if (err) {
        console.error('Master check error:', err.message);
        return;
      }

      // MASTER already exists
      if (row) {
        return;
      }

      const username = 'Boeing';
      const password = 'Master@123';

      try {
        const hashedPassword = await bcrypt.hash(password, 10);

        db.run(
          `INSERT INTO users
           (username, password, role, permissions)
           VALUES (?, ?, ?, ?)`,
          [
            username,
            hashedPassword,
            'MASTER',
            JSON.stringify(['ALL']),
          ],
          err => {
            if (err) {
              console.error(
                'Default Master creation error:',
                err.message
              );
            } else {
              console.log(
                '✅ Default MASTER account created'
              );
            }
          }
        );
      } catch (error) {
        console.error(
          'Master password hash error:',
          error.message
        );
      }
    }
  );
}

createDefaultMaster();

module.exports = db;


 
// ----------------------------------------
// INDEXES for sensor_logs (performance)
// ----------------------------------------
db.serialize(() => {
  // Index on timestamp — speeds up the 400-day range DELETE and all time-based queries
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_sensor_logs_timestamp
    ON sensor_logs(timestamp)
  `);
 
  // Composite index on device_id + timestamp — speeds up per-device queries & charts
  db.run(`
    CREATE INDEX IF NOT EXISTS idx_sensor_logs_device_timestamp
    ON sensor_logs(device_id, timestamp)
  `);
});
 
// ----------------------------------------
// CLEANUP: Delete sensor_logs older than 400 days
// ----------------------------------------
function cleanupOldLogs() {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 400);
  const cutoffISO = cutoff.toISOString().replace('T', ' ').slice(0, 19); // SQLite DATETIME format
 
  db.run(
    `DELETE FROM sensor_logs WHERE timestamp < ?`,
    [cutoffISO],
    function (err) {
      if (err) {
        console.error('[Cleanup] Error deleting old sensor_logs:', err.message);
      } else {
        console.log(`[Cleanup] Deleted ${this.changes} rows )`);
      }
    }
  );
}
 
// Run once immediately on startup (clears any backlog)
cleanupOldLogs();
 
// Run every 24 hours automatically
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours
setInterval(cleanupOldLogs, CLEANUP_INTERVAL_MS);