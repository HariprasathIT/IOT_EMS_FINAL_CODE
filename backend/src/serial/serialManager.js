

const { SerialPort } = require('serialport');
const db = require('../config/db');

const DEBUG = false;

let serialBuffer = '';

const port = new SerialPort({
  path: process.env.SERIAL_PORT || 'COM3',
  baudRate: Number(process.env.BAUD_RATE) || 9600,
  autoOpen: false,
});

port.open(err => {
  if (err) {
    console.log('Serial Open Error:', err.message);
    return;
  }

  console.log('USB Serial Port Connected');

  port.on('data', chunk => {
    try {
      const chunkString = chunk.toString();

      serialBuffer += chunkString;

      let lines = serialBuffer.split('\n');
      serialBuffer = lines.pop();

      lines.forEach(line => {
        if (DEBUG) console.log('RAW LINE:', JSON.stringify(line));
        handleSerialLine(line.trim());
      });
    } catch (error) {
      console.log('Serial Chunk Error:', error.message);
    }
  });
});

port.on('error', err => {
  console.log('Serial Port Error:', err.message);
});

port.on('close', () => {
  console.log('USB disconnected');
});

/*
============================
HANDLE SERIAL LINE
============================
*/
function handleSerialLine(line) {
  try {
    if (!line || !line.trim()) return;

    // Ignore invalid lines
    if (!line.includes('ID')) return;

    const parsed = parseSerialData(line);
    if (!parsed) return;

    if (DEBUG) console.log('📥 Parsed:', parsed);

    updateLastSeen(parsed.id);

    if (parsed.t === null) return;

    saveSensorLog(parsed.id, parsed.t, parsed.h, parsed.b);
  } catch (error) {
    console.log('❌ Serial Read Error:', error.message);
  }
}
/*
============================
UPDATE LAST SEEN
============================
*/
function updateLastSeen(deviceId) {
  const lastSeen = new Date().toLocaleString('sv-SE', {
    timeZone: 'Asia/Kolkata',
    hourCycle: 'h23',
  });

  db.run(
    `UPDATE devices
     SET last_seen=?,
         status='online'
     WHERE device_id=?`,
    [lastSeen, deviceId],
    err => {
      if (err) {
        console.log('Last seen update error:', err.message);
      }
    }
  );
}

/*
============================
PARSE SERIAL DATA (FIXED)
============================
*/
function parseSerialData(line) {
  try {
    const regex =
      /ID(\d+):\s*T:\s*([0-9.]+)\s*H:\s*([0-9.]+)(?:\s*B:\s*([0-9.]+))?/i;

    const match = line.match(regex);

    if (!match) return null;

    return {
      id: parseInt(match[1]),
      t: parseFloat(match[2]),
      h: parseFloat(match[3]),
      b: match[4] ? parseFloat(match[4]) : null,
    };
  } catch (err) {
    console.log('❌ Parse error:', err.message);
    return null;
  }
}

/*
============================
SAVE SENSOR LOG
============================
*/
function saveSensorLog(deviceId, temperature, humidity, battery) {
  const { getIO } = require('../socket/socketHandler');
  const { handleIncomingData } = require('../services/cycleManager');

  const {
    processTemperatureAlerts,
  } = require('../services/temperatureService');

  const istTimestamp = new Date().toLocaleString('sv-SE', {
    timeZone: 'Asia/Kolkata',
    hourCycle: 'h23',
  });

  db.get(
    `SELECT * FROM sensor_logs
     WHERE device_id=?
     ORDER BY timestamp DESC
     LIMIT 1`,
    [deviceId],
    (err, lastRow) => {
      if (err) return;

      let finalBattery = battery ?? lastRow?.battery;
      let finalHumidity = humidity ?? lastRow?.humidity;

      const liveData = {
        device_id: deviceId,
        temperature,
        humidity: finalHumidity,
        battery: finalBattery,
        timestamp: istTimestamp,
      };

      db.run(
        `INSERT INTO sensor_logs
        (device_id,temperature,humidity,battery,timestamp)
        VALUES(?,?,?,?,?)`,
        [deviceId, temperature, finalHumidity, finalBattery, istTimestamp],
        function (err) {
          if (err) {
            console.log(err.message);
            return;
          }

          if (DEBUG) console.log('Saved:', liveData);

          try {
            const io = getIO();

            const payload = {
              type: 'LIVE_SENSOR',
              device_id: deviceId,
              temperature,
              humidity: finalHumidity,
              battery: finalBattery,
              timestamp: istTimestamp,
            };

            if (DEBUG) console.log('📡 EMIT DATA:', payload);

            io.emit('sensor-update', payload);

            io.emit('device-status', {
              device_id: deviceId,
              status: 'online',
              last_seen: istTimestamp,
            });

            handleIncomingData(payload, cycleData => {
              console.log('⏱️ PROCESSING FULL DEVICE CYCLE');
              console.log('🔥 FULL CYCLE DATA:', cycleData);

              processTemperatureAlerts(cycleData);
            });
          } catch (e) {
            console.log('❌ Socket emit error:', e);
          }
        }
      );
    }
  );
}

/*
============================
SAVE SENSOR LOG
============================
*/
function sendAlarmCommand(cmd) {
  console.log('📤 SENT TO DEVICE:', cmd);

  if (!port || !port.writable) {
    console.log('❌ Serial not ready');
    return;
  }

  port.write(cmd + '\n', err => {
    if (err) {
      console.log('❌ Serial write error:', err.message);
    }
  });
}

module.exports = {
  sendAlarmCommand,
};
