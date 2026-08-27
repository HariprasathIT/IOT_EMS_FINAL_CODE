import { useEffect, useState } from 'react';
import { Modal, Box } from '@mui/material';

import {
  MapPin,
  Clock3,
  Thermometer,
  BatteryWarning,
  TriangleAlert,
  VolumeX,
  X,
} from 'lucide-react';

import socket from '../../services/socket';

export default function GlobalAlert() {
  const [alerts, setAlerts] = useState([]);

  /*
  ========================================================
  SOCKET EVENTS
  ========================================================
  */

  useEffect(() => {
    /*
    ------------------------------------------------------
    CONVERT BACKEND ALERT → FRONTEND ALERT ARRAY
    ------------------------------------------------------
    */

    const applyAlarmData = (data) => {
      if (!data) {
        setAlerts([]);
        return;
      }

      /*
      ----------------------------------------------------
      Backend may send:
      
      {
        active: true,
        alert: {
          type: 'TEMP_HIGH',
          stage: 4,
          payload: [...]
        }
      }
      ----------------------------------------------------
      */

      const alert = data.alert || data;

      if (data.active === false || !alert) {
        console.log('🔇 No active alarm from backend');

        setAlerts([]);
        return;
      }

      const incomingAlerts = Array.isArray(alert.payload) ? alert.payload : [];

      if (incomingAlerts.length === 0) {
        console.log('⚠️ Active alarm has no payload');

        setAlerts([]);
        return;
      }

      const normalizedAlerts = incomingAlerts.map((item) => ({
        ...item,

        type: item.type || alert.type,

        stage: item.stage ?? alert.stage,
      }));

      console.log('📡 Restored active alarm:', normalizedAlerts);

      setAlerts(normalizedAlerts);
    };

    /*
    ======================================================
    ALERT TRIGGER
    ======================================================
    
    Normal new alarm from backend.
    */

    const handleAlertTrigger = (data) => {
      console.log('🚨 ALERT RECEIVED:', data);

      const incomingAlerts = Array.isArray(data?.payload) ? data.payload : [];

      if (incomingAlerts.length === 0) {
        console.log('⚠️ Alert trigger received without payload');

        return;
      }

      setAlerts((prev) => {
        const newAlerts = incomingAlerts.map((item) => ({
          ...item,

          type: item.type || data.type,

          stage: item.stage ?? data.stage,
        }));

        /*
        --------------------------------------------------
        MERGE SAME DEVICE / TYPE / STAGE
        --------------------------------------------------
        */

        const merged = [...prev];

        for (const alert of newAlerts) {
          const exists = merged.some(
            (existing) =>
              existing.device_id === alert.device_id &&
              existing.type === alert.type &&
              existing.stage === alert.stage
          );

          if (!exists) {
            merged.push(alert);
          }
        }

        return merged;
      });
    };

    /*
    ======================================================
    ALERT RESET
    ======================================================
    
    Used when a particular device returns to normal.
    */

    const handleAlertReset = (data) => {
      console.log('♻️ Alert reset for Device:', data?.device_id);

      if (data?.device_id == null) {
        return;
      }

      setAlerts((prev) =>
        prev.filter((alert) => alert.device_id !== data.device_id)
      );
    };

    /*
    ======================================================
    NORMAL ALARM STOP
    ======================================================
    
    This happens when:
    
    1. 2-minute auto timeout
    2. User clicks Dismiss
    */

    const handleAlarmStop = () => {
      console.log('🔇 Alarm stopped → closing alert modal');

      setAlerts([]);
    };

    /*
    ======================================================
    EMERGENCY FORCE STOP
    ======================================================
    
    Backend has completely stopped the alarm system.
    
    Expected backend behavior:
    
    - Main Pi OFF
    - Alarm Pi OFF
    - current alarm cleared
    - queue cleared
    - no next queued alarm
    */

    const handleEmergencyStop = () => {
      console.log('🚨 Emergency stop received → closing modal');

      setAlerts([]);
    };

    /*
    ======================================================
    RESTORE ACTIVE ALARM AFTER REFRESH
    ======================================================
    
    This is the important part.
    
    Browser refresh destroys React state:
    
        alerts = []
    
    But backend still knows:
    
        alarmActive = true
    
    So we ask backend for the current state.
    */

    const handleAlarmState = (data) => {
      console.log('📡 Current alarm state received:', data);

      applyAlarmData(data);
    };

    /*
    ======================================================
    REQUEST CURRENT ALARM STATE
    ======================================================
    */

    const requestAlarmState = () => {
      console.log('🔎 Requesting current alarm state...');

      socket.emit('alarm-state-request');
    };

    /*
    ======================================================
    REGISTER SOCKET EVENTS
    ======================================================
    */

    socket.on('alert-trigger', handleAlertTrigger);

    socket.on('alert-reset', handleAlertReset);

    socket.on('alarm-stop', handleAlarmStop);

    socket.on('alarm-force-stop', handleEmergencyStop);

    socket.on('alarm-state', handleAlarmState);

    /*
    ======================================================
    SOCKET CONNECT HANDLER
    ======================================================
    
    Important for refresh.
    
    If socket is already connected:
        request immediately.
    
    If socket is still connecting:
        wait for connect.
    */

    socket.on('connect', requestAlarmState);

    /*
    ------------------------------------------------------
    If already connected, request immediately.
    ------------------------------------------------------
    */

    if (socket.connected) {
      requestAlarmState();
    }

    /*
    ======================================================
    CLEANUP
    ======================================================
    */

    return () => {
      socket.off('alert-trigger', handleAlertTrigger);

      socket.off('alert-reset', handleAlertReset);

      socket.off('alarm-stop', handleAlarmStop);

      socket.off('alarm-force-stop', handleEmergencyStop);

      socket.off('alarm-state', handleAlarmState);

      socket.off('connect', requestAlarmState);
    };
  }, []);

  /*
  ========================================================
  FILTER ALERT TYPES
  ========================================================
  */

  const tempAlerts = alerts.filter((alert) => alert.type?.includes('TEMP'));

  const batteryAlerts = alerts.filter((alert) =>
    alert.type?.includes('BATTERY')
  );

  /*
  ========================================================
  PRIORITY
  ========================================================
  
  Temperature has priority if both
  types somehow exist at the same time.
  ========================================================
  */

  const showTemp = tempAlerts.length > 0;

  const showBattery = !showTemp && batteryAlerts.length > 0;

  /*
  ========================================================
  NORMAL DISMISS
  ========================================================
  
  IMPORTANT:
  
  This is NOT emergency stop.
  
  It stops the CURRENT alarm only.
  
  Backend may continue with the next
  queued alarm.
  ========================================================
  */

  const handleDismiss = () => {
    console.log('🔇 User dismissed current alarm');

    /*
    Close UI immediately.
    */

    setAlerts([]);

    /*
    Tell backend to stop current alarm.
    */

    socket.emit('alarm-dismiss');
  };

  /*
  ========================================================
  EMERGENCY OFF
  ========================================================
  
  This is the HARD STOP.
  
  It must:
  
  - turn OFF Main Pi
  - turn OFF Alarm Pi
  - stop current alarm
  - clear queue
  - prevent Stage 2/3/4 queued alarms
  ========================================================
  */

  const handleEmergencyOff = () => {
    console.log('🚨 EMERGENCY OFF → STOP EVERYTHING');

    /*
    Close UI immediately.
    */

    setAlerts([]);

    /*
    Tell backend to force stop
    the COMPLETE alarm system.
    */

    socket.emit('alarm-force-stop');
  };

  /*
  ========================================================
  RENDER
  ========================================================
  */

  return (
    <>
      {/* ==================================================
          TEMPERATURE ALERT
      ================================================== */}

      <TemperatureWarningModal
        open={showTemp}
        alerts={tempAlerts}
        onDismiss={handleDismiss}
      />

      {/* ==================================================
          BATTERY ALERT
      ================================================== */}

      <BatteryWarningModal
        open={showBattery}
        alerts={batteryAlerts}
        onDismiss={handleDismiss}
      />

      {/* ==================================================
          EMERGENCY OFF
          
          ALWAYS AVAILABLE.
          
          This is intentionally OUTSIDE
          the modal.
          ================================================== */}

      <EmergencyFloatingButton onClick={handleEmergencyOff} />
    </>
  );
}

/*
============================================================
TEMPERATURE MODAL
============================================================
*/

function TemperatureWarningModal({ open, alerts, onDismiss }) {
  const currentStage = getHighestStage(alerts);

  return (
    <Modal
      open={open}
      disableEscapeKeyDown
      sx={{
        zIndex: 9999,
      }}
    >
      <Box sx={modalStyle}>
        {/* HEADER */}

        <AlertHeader
          type="temperature"
          count={alerts.length}
          stage={currentStage}
        />

        {/* DEVICE GRID */}

        <div
          className="
            flex-1
            overflow-y-auto
            px-4
            py-4
            sm:px-5
          "
        >
          <div
            className="
              grid
              grid-cols-1
              gap-3
              sm:grid-cols-2
            "
          >
            {alerts.map((device) => (
              <AlertDeviceCard
                key={`${device.device_id}-${device.stage}-${device.type}`}
                device={device}
                type="temperature"
              />
            ))}
          </div>
        </div>

        {/* FULL WIDTH DISMISS */}

        <AlertFooter onDismiss={onDismiss} />
      </Box>
    </Modal>
  );
}

/*
============================================================
BATTERY MODAL
============================================================
*/

function BatteryWarningModal({ open, alerts, onDismiss }) {
  const currentStage = getHighestStage(alerts);

  return (
    <Modal
      open={open}
      disableEscapeKeyDown
      sx={{
        zIndex: 9999,
      }}
    >
      <Box sx={modalStyle}>
        {/* HEADER */}

        <AlertHeader
          type="battery"
          count={alerts.length}
          stage={currentStage}
        />

        {/* SAME 2-COLUMN GRID */}

        <div
          className="
            flex-1
            overflow-y-auto
            px-4
            py-4
            sm:px-5
          "
        >
          <div
            className="
              grid
              grid-cols-1
              gap-3
              sm:grid-cols-2
            "
          >
            {alerts.map((device) => (
              <AlertDeviceCard
                key={`${device.device_id}-${device.stage}-${device.type}`}
                device={device}
                type="battery"
              />
            ))}
          </div>
        </div>

        {/* FULL WIDTH DISMISS */}

        <AlertFooter onDismiss={onDismiss} />
      </Box>
    </Modal>
  );
}

/*
============================================================
HEADER
============================================================
*/

function AlertHeader({ type, count, stage }) {
  const isTemperature = type === 'temperature';

  return (
    <div
      className="
        shrink-0
        px-5
        pt-5
        pb-3
        text-center
        text-white
        sm:px-6
        sm:pt-6
      "
    >
      {/* ICON */}

      <div
        className="
          mx-auto
          flex
          h-16
          w-16
          items-center
          justify-center
          rounded-full
          bg-white/15
          ring-2
          ring-white/30
          sm:h-20
          sm:w-20
        "
      >
        {isTemperature ? (
          <TriangleAlert size={40} strokeWidth={2.3} />
        ) : (
          <BatteryWarning size={40} strokeWidth={2.3} />
        )}
      </div>

      {/* TITLE */}

      <h2
        className="
          mt-3
          text-xl
          font-extrabold
          tracking-wide
          sm:mt-4
          sm:text-3xl
        "
      >
        {isTemperature ? 'TEMPERATURE ALERT' : 'LOW BATTERY ALERT'}
      </h2>

      {/* SUMMARY */}

      <div
        className="
          mt-2
          flex
          items-center
          justify-center
          gap-2
          text-xs
          font-medium
          text-white/85
          sm:text-sm
        "
      >
        <span>
          {count} {count === 1 ? 'device' : 'devices'} affected
        </span>

        {/* ONLY TEMPERATURE HAS STAGE */}

        {isTemperature && (
          <>
            <span className="text-white/40">•</span>

            <span>Stage {stage || 1}</span>
          </>
        )}
      </div>
    </div>
  );
}

/*
============================================================
DEVICE CARD
============================================================
*/

function AlertDeviceCard({ device, type }) {
  const isTemperature = type === 'temperature';

  const stage = Number(device.stage) || 1;

  const value = isTemperature
    ? `${device.temperature ?? '--'}°C`
    : `${device.battery ?? '--'}%`;

  const timestamp = formatTimestamp(device.timestamp);

  return (
    <div
      className="
        rounded-xl
        border
        border-white/20
        bg-black/10
        p-3
        shadow-sm
        transition-all
        hover:bg-black/15
        sm:rounded-2xl
        sm:p-4
      "
    >
      {/* TOP ROW */}

      <div
        className="
          flex
          items-start
          justify-between
          gap-2
        "
      >
        {/* DEVICE */}

        <div className="min-w-0">
          <div
            className="
              flex
              items-center
              gap-2
            "
          >
            {isTemperature ? (
              <Thermometer size={19} />
            ) : (
              <BatteryWarning size={19} />
            )}

            <span
              className="
                text-sm
                font-bold
                sm:text-lg
              "
            >
              Device {device.device_id}
            </span>
          </div>

          {/* LOCATION */}

          <div
            className="
              mt-1.5
              flex
              items-center
              gap-1
              text-[11px]
              text-white/70
              sm:mt-2
              sm:text-sm
            "
          >
            <MapPin size={13} />

            <span>{device.location || device.zone || 'Zone'}</span>
          </div>
        </div>

        {/* ONLY TEMPERATURE SHOWS STAGE */}

        {isTemperature && (
          <div
            className="
              shrink-0
              rounded-full
              border
              border-white/30
              bg-white
              px-2.5
              py-1
              text-[10px]
              font-extrabold
              text-red-700
              sm:px-3
              sm:py-1.5
              sm:text-xs
            "
          >
            STAGE {stage}
          </div>
        )}
      </div>

      {/* VALUE */}

      <div
        className="
          mt-3
          flex
          items-end
          justify-between
          gap-2
          sm:mt-4
        "
      >
        <div>
          <div
            className="
              text-[10px]
              font-medium
              uppercase
              tracking-wider
              text-white/60
              sm:text-xs
            "
          >
            {isTemperature ? 'Temperature' : 'Battery Level'}
          </div>

          <div
            className="
              mt-0.5
              text-2xl
              font-extrabold
              tracking-tight
              sm:text-4xl
            "
          >
            {value}
          </div>
        </div>

        {/* TIME */}

        <div
          className="
            flex
            items-center
            gap-1
            text-[10px]
            text-white/65
            sm:text-xs
          "
        >
          <Clock3 size={13} />

          <span>{timestamp}</span>
        </div>
      </div>

      {/* ONLY TEMPERATURE HAS STAGE INDICATOR */}

      {isTemperature && (
        <div
          className="
            mt-3
            flex
            gap-1
            sm:mt-4
          "
        >
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className={`
                h-1
                flex-1
                rounded-full
                sm:h-1.5
                ${item <= stage ? 'bg-white' : 'bg-white/20'}
              `}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/*
============================================================
FULL WIDTH DISMISS
============================================================
*/

function AlertFooter({ onDismiss }) {
  return (
    <div
      className="
        shrink-0
        border-t
        border-white/15
        bg-black/10
        p-3
        sm:p-4
      "
    >
      <button
        type="button"
        onClick={onDismiss}
        className="
          flex
          w-full
          min-h-[42px]
          items-center
          justify-center
          gap-2
          rounded-xl
          border
          border-white/30
          bg-white/10
          px-4
          py-2
          text-sm
          font-bold
          text-white
          transition
          hover:bg-white/20
          active:scale-[0.98]
          sm:min-h-[48px]
          sm:text-base
        "
      >
        Dismiss
      </button>
    </div>
  );
}

/*
============================================================
EMERGENCY FLOATING BUTTON
============================================================
*/

function EmergencyFloatingButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Emergency alarm off"
      className="
        fixed
        bottom-4
        right-4
        z-[10000]

        flex
        items-center
        gap-1.5

        rounded-lg
        border-2
        border-white

        bg-red-700

        px-2.5
        py-2

        text-xs
        font-bold
        text-white

        shadow-2xl

        transition-all

        hover:bg-red-800
        hover:scale-105
        active:scale-95

        sm:bottom-5
        sm:right-5
        sm:gap-2
        sm:rounded-xl
        sm:px-3
        sm:py-2.5
        sm:text-sm
      "
    >
      <VolumeX size={16} />

      <span>EMERGENCY OFF</span>
    </button>
  );
}

/*
============================================================
MODAL STYLE
============================================================
*/

const modalStyle = {
  position: 'absolute',

  top: '50%',
  left: '50%',

  transform: 'translate(-50%, -50%)',

  width: {
    xs: '94vw',
    sm: '90vw',
    md: '850px',
  },

  maxWidth: '850px',

  height: {
    xs: '82vh',
    sm: '78vh',
    md: '720px',
  },

  maxHeight: '820px',

  borderRadius: '20px',

  background: 'linear-gradient(145deg, #d90000 0%, #b40000 100%)',

  color: '#fff',

  display: 'flex',

  flexDirection: 'column',

  overflow: 'hidden',

  border: '2px solid rgba(255,255,255,0.75)',

  boxShadow: '0 25px 80px rgba(0,0,0,0.45)',

  outline: 'none',
};

/*
============================================================
HELPERS
============================================================
*/

function getHighestStage(alerts) {
  if (!alerts.length) {
    return 1;
  }

  return Math.max(...alerts.map((alert) => Number(alert.stage) || 1));
}

function formatTimestamp(timestamp) {
  if (!timestamp) {
    return '--';
  }

  try {
    const date = new Date(timestamp);

    if (Number.isNaN(date.getTime())) {
      return timestamp;
    }

    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return timestamp;
  }
}
