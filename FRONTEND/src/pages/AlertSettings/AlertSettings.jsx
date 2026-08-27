import { useState, useEffect } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { Modal, Box } from '@mui/material';
import API from '../../services/api';
// import GlobalAlert from '../../components/layout/GlobalAlert';

function CustomTabPanel({ children, value, index }) {
  return (
    <div hidden={value !== index}>
      {value === index && <div className="mt-6">{children}</div>}
    </div>
  );
}

export default function AlertSettings() {
  const [value, setValue] = useState(0);
  const [openModal, setOpenModal] = useState(false);
  const [intervalData, setIntervalData] = useState(null);
  const [devices, setDevices] = useState([]);
  const [openBatteryModal, setOpenBatteryModal] = useState(false);
  const [batteryData, setBatteryData] = useState(null);

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      const res = await API.get('/alerts/devices');

      const sortedDevices = (res.data || []).sort(
        (a, b) => Number(a.device_id) - Number(b.device_id)
      );

      setDevices(sortedDevices);
    } catch (err) {
      console.log(err);
    }
  };

  const tabs = [
    { label: 'Temperature Alert', id: 0 },
    { label: 'Battery Alert', id: 1 },
  ];
  return (
    <>
      <div className="min-h-fit p-6">
        {/* TOP */}
        <div className="flex items-center mb-7">
          <button className="flex items-center gap-2 px-2 py-2 bg-white dark:bg-[#ffffff50] rounded-lg shadow-sm hover:shadow-md transition-shadow">
            <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-[#ffffff]" />
          </button>
        </div>

        {/* BOX */}
        <div className="p-10 bg-white dark:bg-[#0D0D0DD9] rounded-sm">
          {/* TABS */}
          <div className="flex gap-4 mb-6">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setValue(tab.id)}
                className={`text-[14px] px-4 py-2 rounded-lg ${
                  value === tab.id
                    ? 'bg-[#ED1C24] text-white'
                    : 'text-black dark:text-white border border-gray-300 dark:border-[#ffffff50] hover:bg-gray-200 dark:hover:bg-[#444]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB PANELS */}

          {/* TEMPERATURE ALERT */}
          <CustomTabPanel value={value} index={0}>
            <div className="flex flex-col gap-6">
              <div className="flex justify-between items-center gap-2">
                <h6 className="text-[18px] font-semibold">
                  Set Temperature Alerts
                </h6>

                {/* BUTTON */}
                <button
                  onClick={() => setOpenModal(true)}
                  className="w-fit px-6 py-2 bg-[#ED1C24] text-white rounded-lg text-[14px]"
                >
                  Set Temperature Alert
                </button>

                {/* MODAL */}
              </div>

              {/* TEMPERATURE DEVICE LIST - UPDATED UI */}
              <div className="bg-white dark:bg-[#0D0D0DD9] rounded-3xl shadow-md overflow-hidden">
                {/* Header */}
                <div className="bg-[#ED1C24] text-white grid grid-cols-5 px-6 py-4 font-semibold text-sm">
                  <div>ID</div>
                  <div>Device</div>
                  <div>Current Temp</div>
                  <div>High Limit</div>
                  <div>Low Limit</div>
                </div>

                {/* Body */}
                {devices.map((device) => (
                  <div
                    key={device.device_id}
                    className="
        grid grid-cols-5
        items-center
        px-6 py-5
        border-b
        hover:bg-gray-50
        dark:hover:bg-white/5
        transition
        text-[14px]
      "
                  >
                    {/* ID */}
                    <div className="font-semibold">{device.device_id}</div>

                    {/* Device */}
                    <div className="font-semibold">
                      {device.name || `R${device.device_id}`}
                    </div>

                    {/* Current Temperature */}
                    <div>
                      {device.temperature != null
                        ? `${device.temperature}°C`
                        : '--'}
                    </div>

                    {/* High Limit */}
                    <div className="text-red-500 font-semibold">
                      {device.high != null ? `${device.high}°C` : '--'}
                    </div>

                    {/* Low Limit */}
                    <div className="text-blue-500 font-semibold">
                      {device.low != null ? `${device.low}°C` : '--'}
                    </div>
                  </div>
                ))}
              </div>

              {/* MODAL */}
              <SetTemperatureModal
                open={openModal}
                onClose={() => setOpenModal(false)}
                currentLow={devices[0]?.low}
                currentHigh={devices[0]?.high}
                onSave={async (data) => {
                  try {
                    await API.post('/alerts/temperature', {
                      scope: 'all',
                      temp_high: data.highTemp,
                      temp_low: data.lowTemp,
                    });

                    await fetchAlerts();
                    setOpenModal(false);
                  } catch (err) {
                    console.error('Temperature alert save error:', err);
                  }
                }}
              />
            </div>
          </CustomTabPanel>

          {/* BATTERY ALERT */}
          <CustomTabPanel value={value} index={1}>
            <div className="flex flex-col gap-6">
              <div className="flex justify-between items-center gap-2">
                <h6 className="text-[18px] font-semibold">
                  Set Battery Alerts
                </h6>

                <button
                  onClick={() => setOpenBatteryModal(true)}
                  className="px-6 py-2 bg-[#ED1C24] text-white rounded-lg text-[14px]"
                >
                  Set Battery Alert
                </button>
              </div>

              {/* BATTERY DEVICE LIST - UPDATED UI */}
              <div className="bg-white dark:bg-[#0D0D0DD9] rounded-3xl shadow-md overflow-hidden">
                {/* Header */}
                <div className="bg-[#ED1C24] text-white grid grid-cols-4 px-6 py-4 font-semibold text-sm">
                  <div>ID</div>
                  <div>Device</div>
                  <div>Battery</div>
                  <div>Alert Limit</div>
                </div>

                {/* Body */}
                {devices.map((device) => (
                  <div
                    key={device.device_id}
                    className="
        grid grid-cols-4
        items-center
        px-6 py-5
        border-b
        hover:bg-gray-50
        dark:hover:bg-white/5
        transition
        text-[14px]
      "
                  >
                    {/* ID */}
                    <div className="font-semibold">{device.device_id}</div>

                    {/* Device */}
                    <div className="font-semibold">
                      {device.name || `R${device.device_id}`}
                    </div>

                    {/* Battery */}
                    <div className="font-semibold">
                      {device.battery != null ? `${device.battery}%` : '--'}
                    </div>

                    {/* Alert Limit */}
                    <div className="text-[#ED1C24] font-semibold">
                      {device.battery_limit != null
                        ? `${device.battery_limit}%`
                        : '--'}
                    </div>
                  </div>
                ))}
              </div>

              {/* MODAL */}
              <BatteryModal
                open={openBatteryModal}
                onClose={() => setOpenBatteryModal(false)}
                currentLimit={devices[0]?.battery_limit}
                onSave={async (limit) => {
                  try {
                    await API.post('/alerts/battery', {
                      battery_low: limit,
                    });

                    await fetchAlerts();
                  } catch (err) {
                    console.error('Battery alert save error:', err);
                  }
                }}
              />
            </div>
          </CustomTabPanel>

          {/* {batteryCooldownRemaining > 0 && (
            <div>
              Cooldown: {Math.ceil(batteryCooldownRemaining / 1000)} sec
            </div>
          )} */}
        </div>
      </div>
    </>
  );
}

// Temperature Interval Modal
function SetTemperatureModal({
  open,
  onClose,
  onSave,
  currentLow,
  currentHigh,
}) {
  const [lowTemp, setLowTemp] = useState(0);
  const [highTemp, setHighTemp] = useState(0);

  /*
  ========================================================
  LOAD EXISTING VALUES
  ========================================================
  */

  useEffect(() => {
    if (!open) return;

    const low = Number(currentLow);
    const high = Number(currentHigh);

    setLowTemp(Number.isFinite(low) ? low : 0);
    setHighTemp(Number.isFinite(high) ? high : 1);
  }, [open, currentLow, currentHigh]);

  /*
  ========================================================
  LOW CONTROLS
  ========================================================
  */

  const decreaseLow = () => {
    setLowTemp((prev) => {
      const next = prev - 1;

      // LOW must always remain below HIGH
      if (next >= highTemp) {
        return prev;
      }

      return next;
    });
  };

  const increaseLow = () => {
    setLowTemp((prev) => {
      const next = prev + 1;

      // LOW must always remain below HIGH
      if (next >= highTemp) {
        return prev;
      }

      return next;
    });
  };

  /*
  ========================================================
  HIGH CONTROLS
  ========================================================
  */

  const decreaseHigh = () => {
    setHighTemp((prev) => {
      const next = prev - 1;

      // HIGH must always remain above LOW
      if (next <= lowTemp) {
        return prev;
      }

      return next;
    });
  };

  const increaseHigh = () => {
    setHighTemp((prev) => prev + 1);
  };

  /*
  ========================================================
  SAVE VALIDATION
  ========================================================
  */

  const handleSave = () => {
    if (!Number.isFinite(lowTemp) || !Number.isFinite(highTemp)) {
      return;
    }

    if (lowTemp >= highTemp) {
      return;
    }

    onSave({
      lowTemp,
      highTemp,
    });
  };

  /*
  ========================================================
  RENDER
  ========================================================
  */

  return (
    <Modal open={open} onClose={onClose}>
      <Box
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',

          width: {
            xs: '92%',
            sm: 560,
          },

          maxHeight: '90vh',
          overflowY: 'auto',

          p: {
            xs: 3,
            sm: 4,
          },

          borderRadius: 3,

          bgcolor: '#fff',

          boxShadow: 24,
        }}
        className="
          dark:bg-[#1A1A1A]
          text-black
          dark:text-white
          relative
        "
      >
        {/* CLOSE */}

        <button
          onClick={onClose}
          className="
            absolute
            right-4
            top-4
            p-2
            rounded-full
            hover:bg-gray-100
            dark:hover:bg-white/10
          "
        >
          <X size={20} />
        </button>

        {/* HEADER */}

        <h2 className="text-xl sm:text-2xl font-bold mb-2">
          Set Temperature Alert
        </h2>

        <p className="text-sm text-gray-500 dark:text-gray-400 mb-7">
          Configure the temperature limits for all devices.
        </p>

        {/* VALUES */}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* LOW */}

          <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
              Low Temperature
            </p>

            <div className="flex items-center border border-gray-300 dark:border-white/20 rounded-xl h-[58px] overflow-hidden">
              <button
                type="button"
                onClick={decreaseLow}
                disabled={lowTemp + 1 >= highTemp}
                className="
                  px-5
                  h-full
                  text-2xl
                  bg-gray-100
                  dark:bg-white/10
                  hover:bg-gray-200
                  dark:hover:bg-white/20
                  disabled:opacity-30
                  disabled:cursor-not-allowed
                "
              >
                −
              </button>

              <div className="flex-1 text-center text-xl font-semibold">
                {lowTemp}°C
              </div>

              <button
                type="button"
                onClick={increaseLow}
                disabled={lowTemp + 1 >= highTemp}
                className="
                  px-5
                  h-full
                  text-2xl
                  bg-gray-100
                  dark:bg-white/10
                  hover:bg-gray-200
                  dark:hover:bg-white/20
                  disabled:opacity-30
                  disabled:cursor-not-allowed
                "
              >
                +
              </button>
            </div>
          </div>

          {/* HIGH */}

          <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
              High Temperature
            </p>

            <div className="flex items-center border border-gray-300 dark:border-white/20 rounded-xl h-[58px] overflow-hidden">
              <button
                type="button"
                onClick={decreaseHigh}
                disabled={highTemp - 1 <= lowTemp}
                className="
                  px-5
                  h-full
                  text-2xl
                  bg-gray-100
                  dark:bg-white/10
                  hover:bg-gray-200
                  dark:hover:bg-white/20
                  disabled:opacity-30
                  disabled:cursor-not-allowed
                "
              >
                −
              </button>

              <div className="flex-1 text-center text-xl font-semibold">
                {highTemp}°C
              </div>

              <button
                type="button"
                onClick={increaseHigh}
                className="
                  px-5
                  h-full
                  text-2xl
                  bg-gray-100
                  dark:bg-white/10
                  hover:bg-gray-200
                "
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* INFO */}

        <div className="mt-5 rounded-lg bg-gray-50 dark:bg-white/5 p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            The low temperature must always be lower than the high temperature.
          </p>
        </div>

        {/* BUTTONS */}

        <div className="flex justify-end gap-3 mt-7">
          <button
            type="button"
            onClick={onClose}
            className="
              px-5
              py-2.5
              border
              border-gray-300
              dark:border-white/20
              rounded-lg
              text-sm
              hover:bg-gray-100
              dark:hover:bg-white/10
            "
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={lowTemp >= highTemp}
            className="
              px-6
              py-2.5
              bg-[#ED1C24]
              text-white
              rounded-lg
              text-sm
              font-medium
              hover:bg-[#d71920]
              disabled:opacity-40
              disabled:cursor-not-allowed
            "
          >
            Save
          </button>
        </div>
      </Box>
    </Modal>
  );
}

function BatteryModal({ open, onClose, onSave, currentLimit }) {
  const [limit, setLimit] = useState(40);

  /*
  ========================================================
  LOAD EXISTING BATTERY LIMIT
  ========================================================
  */

  useEffect(() => {
    if (!open) return;

    const savedLimit = Number(currentLimit);

    if (Number.isFinite(savedLimit) && savedLimit >= 0 && savedLimit <= 100) {
      setLimit(savedLimit);
    } else {
      setLimit(40);
    }
  }, [open, currentLimit]);

  /*
  ========================================================
  DECREASE
  ========================================================
  */

  const decrease = () => {
    setLimit((prev) => Math.max(0, prev - 1));
  };

  /*
  ========================================================
  INCREASE
  ========================================================
  */

  const increase = () => {
    setLimit((prev) => Math.min(100, prev + 1));
  };

  /*
  ========================================================
  SAVE
  ========================================================
  */

  const handleSave = () => {
    if (limit < 0 || limit > 100) {
      return;
    }

    onSave(limit);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose}>
      <Box
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',

          width: {
            xs: '90%',
            sm: 420,
          },

          p: {
            xs: 3,
            sm: 4,
          },

          borderRadius: 3,

          bgcolor: '#fff',

          boxShadow: 24,
        }}
        className="
          dark:bg-[#1A1A1A]
          text-black
          dark:text-white
        "
      >
        {/* HEADER */}

        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-bold">Set Battery Limit</h2>

          <button
            onClick={onClose}
            className="
              p-2
              rounded-full
              hover:bg-gray-100
              dark:hover:bg-white/10
            "
          >
            <X size={20} />
          </button>
        </div>

        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          Set the battery percentage that starts the alert stages.
        </p>

        {/* VALUE */}

        <div className="flex items-center border border-gray-300 dark:border-white/20 rounded-xl h-[60px] overflow-hidden">
          <button
            type="button"
            onClick={decrease}
            disabled={limit <= 0}
            className="
              px-5
              h-full
              text-2xl
              bg-gray-100
              dark:bg-white/10
              hover:bg-gray-200
              dark:hover:bg-white/20
              disabled:opacity-30
            "
          >
            −
          </button>

          <div className="flex-1 text-center text-xl font-semibold">
            {limit}%
          </div>

          <button
            type="button"
            onClick={increase}
            disabled={limit >= 100}
            className="
              px-5
              h-full
              text-2xl
              bg-gray-100
              dark:bg-white/10
              hover:bg-gray-200
              dark:hover:bg-white/20
              disabled:opacity-30
            "
          >
            +
          </button>
        </div>

        {/* RANGE INFO */}

        <div className="mt-4 rounded-lg bg-gray-50 dark:bg-white/5 p-3">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Allowed range: <strong>0% – 100%</strong>
          </p>
        </div>

        {/* BUTTONS */}

        <div className="flex justify-end gap-3 mt-7">
          <button
            type="button"
            onClick={onClose}
            className="
              px-5
              py-2.5
              border
              border-gray-300
              dark:border-white/20
              rounded-lg
              text-sm
            "
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="
              px-6
              py-2.5
              bg-[#ED1C24]
              text-white
              rounded-lg
              text-sm
              font-medium
              hover:bg-[#d71920]
            "
          >
            Save
          </button>
        </div>
      </Box>
    </Modal>
  );
}