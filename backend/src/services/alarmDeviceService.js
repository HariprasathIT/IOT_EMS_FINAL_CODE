const axios = require('axios');
const { sendAlarmCommand } = require('../serial/serialManager');

const ALARM_PI_URL = 'http://99.99.99.127:6000';

/*
========================
TURN ON BOTH
========================
*/
async function turnOnAlarm() {
  try {
    console.log('🔊 MAIN PI BUZZER ON');

    sendAlarmCommand('*ON');

    console.log('🚨 CALLING ALARM PI ON');

    const response = await axios.post(
      `${ALARM_PI_URL}/api/alarm/trigger`,
      {},
      {
        timeout: 5000,
      }
    );

    console.log('✅ ALARM PI ON SUCCESS:', response.status);
  } catch (err) {
    console.error('❌ ALARM ON ERROR:', err.message);
  }
}

/*
========================
TURN OFF BOTH
========================
*/
async function turnOffAlarm() {
  try {
    console.log('🔕 MAIN PI BUZZER OFF');

    sendAlarmCommand('*OF');

    console.log('🔕 CALLING ALARM PI OFF');

    const response = await axios.post(
      `${ALARM_PI_URL}/api/alarm/dismiss`,
      {},
      {
        timeout: 5000,
      }
    );

    console.log('✅ ALARM PI OFF SUCCESS:', response.status);
  } catch (err) {
    console.error('❌ ALARM OFF ERROR:', err.message);
  }
}

module.exports = {
  turnOnAlarm,
  turnOffAlarm,
};
