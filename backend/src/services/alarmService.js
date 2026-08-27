let sendCommandFn = null;

function registerAlarmSender(fn) {
  sendCommandFn = fn;
}

function alarmOn() {
  if (sendCommandFn) {
    sendCommandFn('*ON');
  } else {
    console.log('❌ Alarm sender not registered');
  }
}

function alarmOff() {
  if (sendCommandFn) {
    sendCommandFn('*OF');
  } else {
    console.log('❌ Alarm sender not registered');
  }
}

module.exports = {
  registerAlarmSender,
  alarmOn,
  alarmOff,
};
