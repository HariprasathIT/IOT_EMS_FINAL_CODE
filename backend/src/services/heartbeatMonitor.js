const db = require('../config/db');
const { getIO } = require('../socket/socketHandler');

const OFFLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes
const CHECK_INTERVAL_MS = 30000; // 30 seconds

const offlineDevices = new Set();

function startHeartbeatMonitor() {
  setInterval(() => {
    const query = `
      SELECT
        device_id,
        status,
        last_seen
      FROM devices
    `;

    db.all(query, [], (err, devices) => {
      if (err) {
        console.log('Heartbeat error:', err.message);
        return;
      }

      let io;

      try {
        io = getIO();
      } catch {
        return;
      }

      const now = Date.now();

      devices.forEach(device => {
        if (!device.last_seen) {
          return;
        }

        const lastSeen = new Date(device.last_seen).getTime();
        const diffMs = now - lastSeen;

        const isInvalidTimestamp = Number.isNaN(lastSeen);

        if (isInvalidTimestamp || diffMs >= OFFLINE_THRESHOLD_MS) {
          if (offlineDevices.has(device.device_id)) {
            return;
          }

          db.run(
            `
            UPDATE devices
            SET status='offline'
            WHERE device_id=?
            `,
            [device.device_id],
            err => {
              if (err) {
                console.log(
                  `Failed to mark Device ${device.device_id} offline:`,
                  err.message
                );
              }
            }
          );

          offlineDevices.add(device.device_id);

          console.log(`Device ${device.device_id} offline`);

          io.emit('device-offline', {
            device_id: device.device_id,
            status: 'offline',
          });
        } else {
          if (
            offlineDevices.has(device.device_id) ||
            device.status !== 'online'
          ) {
            offlineDevices.delete(device.device_id);

            db.run(
              `
              UPDATE devices
              SET status='online'
              WHERE device_id=?
              `,
              [device.device_id],
              err => {
                if (err) {
                  console.log(
                    `Failed to mark Device ${device.device_id} online:`,
                    err.message
                  );
                }
              }
            );

            io.emit('device-online', {
              device_id: device.device_id,
              status: 'online',
            });

            console.log(`Device ${device.device_id} online`);
          }
        }
      });
    });
  }, CHECK_INTERVAL_MS);
}

module.exports = startHeartbeatMonitor;
