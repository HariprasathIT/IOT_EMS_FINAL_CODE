
let io;
/*
=========================================================
INITIALIZE SOCKET.IO
=========================================================
*/

function initSocket(server) {
  const { Server } = require('socket.io');

  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },

    transports: ['websocket'],
  });

  /*
  =======================================================
  CLIENT CONNECTION
  =======================================================
  */

  io.on('connection', socket => {
    console.log('⚡ Client connected:', socket.id);

    /*
    -----------------------------------------------------
    CONNECTION MESSAGE
    -----------------------------------------------------
    */

    socket.emit('system-message', {
      status: 'connected',
      message: 'socket connected',
    });

    /*
    =====================================================
    PING TEST
    =====================================================
    */

    socket.on('ping-test', data => {
      console.log('🏓 Ping:', data);
    });

    /*
    =====================================================
    NORMAL DISMISS
    =====================================================

    Frontend:
        Dismiss
           ↓
        alarm-dismiss
           ↓
        stopAlarm()
           ↓
        Current alarm OFF
           ↓
        Queue continues

    IMPORTANT:
    This does NOT clear the complete queue.
    =====================================================
    */

    socket.on('alarm-dismiss', async () => {
      try {
        console.log('');
        console.log('🔇 ALARM DISMISS REQUEST');

        const { stopAlarm } = require('../services/alarmQueue');

        await stopAlarm();

        console.log('✅ Current alarm dismissed');
      } catch (err) {
        console.error('❌ Alarm dismiss error:', err.message);
      }
    });

    /*
    =====================================================
    EMERGENCY ALARM OFF
    =====================================================

    Frontend:
        Emergency OFF
              ↓
        alarm-force-stop
              ↓
        forceStopAlarm()
              ↓
        MAIN PI OFF
              ↓
        ALARM PI OFF
              ↓
        CLEAR QUEUE
              ↓
        SUPPRESS NEW ALARMS

    NO CONFIRMATION REQUIRED.
    =====================================================
    */

    socket.on('alarm-force-stop', async () => {
      try {
        console.log('');
        console.log('🚨 EMERGENCY ALARM OFF REQUEST');

        const { forceStopAlarm } = require('../services/alarmQueue');

        if (typeof forceStopAlarm !== 'function') {
          console.error('❌ forceStopAlarm is not available');

          return;
        }

        await forceStopAlarm();

        console.log('✅ Emergency alarm OFF completed');
      } catch (err) {
        console.error('❌ Emergency alarm stop error:', err.message);
      }
    });


    socket.on('alarm-state-request', () => {
      try {
        const { getAlarmState } = require('../services/alarmQueue');

        const state = getAlarmState();

        socket.emit('alarm-state', state);
      } catch (err) {
        console.error('❌ Alarm state error:', err.message);
      }
    });

    /*
    =====================================================
    DISCONNECT
    =====================================================
    */

    socket.on('disconnect', reason => {
      console.log('❌ Client disconnected:', socket.id, '| Reason:', reason);
    });
  });

  console.log('WebSocket ready');

  return io;
}

/*
=========================================================
GET SOCKET.IO INSTANCE
=========================================================
*/

function getIO() {
  if (!io) {
    throw new Error('Socket not initialized');
  }

  return io;
}

/*
=========================================================
EXPORTS
=========================================================
*/

module.exports = {
  initSocket,
  getIO,
  
};
