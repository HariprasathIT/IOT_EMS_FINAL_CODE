import { useEffect, useState } from 'react';
import { ChevronLeft, NotebookPen } from 'lucide-react';
import { toast } from 'react-hot-toast';
import img1 from '../../assets/IMAGES/Settings/sett-img-1.png';
import img2 from '../../assets/IMAGES/Settings/sett-img-2.png';
import img4 from '../../assets/IMAGES/Settings/sett-img-4.png';
import dayjs from 'dayjs';
import API from '../../services/api';
import lightImg from '../../assets/IMAGES/Settings/2.jpg';
import darkImg from '../../assets/IMAGES/Settings/sett-img-5.jpg';
import { Modal, Box } from '@mui/material';
import { X } from 'lucide-react';
import DeviceList from '../DeviceList/device';
import Usermanagement from '../UserManagement/Usermanagement';

function CustomTabPanel({ children, value, index }) {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
    >
      {value === index && <div className="mt-8">{children}</div>}
    </div>
  );
}

export default function Settingspage({ setTheme }) {
  const [value, setValue] = useState(0);

  // THEME STATE
  const [theme, setThemeState] = useState(
    localStorage.getItem('theme') || 'light'
  );

  useEffect(() => {
    setThemeState(localStorage.getItem('theme') || 'light');
  }, []);

  // APPLY THEME ON LOAD
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleChange = newValue => {
    setValue(newValue);
  };

  const tabs = [
    { label: 'Dashboard Options', id: 0 },
    { label: 'Devices Control', id: 2 },
    { label: 'User Management', id: 4 },
    { label: 'Theme & Display', id: 1 },

  ];

  const [toggles, setToggles] = useState({
    barChart: true,
    graph: true,
    pieChart: true,
    singleDevice: true,
  });

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('dashboardOptions'));
    if (saved) {
      setToggles(prev => ({ ...prev, ...saved }));
    }
  }, []);

  const dashboardCards = [
    { id: 'barChart', img: img4, title: 'Bar Chart' },
    { id: 'pieChart', img: img2, title: 'Pie Chart' },
    { id: 'singleDevice', img: img1, title: 'Single Device Info' },
  ];

  const handleToggle = id => {
    setToggles(prev => {
      const updated = { ...prev, [id]: !prev[id] };
      localStorage.setItem('dashboardOptions', JSON.stringify(updated));
      toast.success(`${id} ${updated[id] ? 'Enabled' : 'Disabled'}`);
      return updated;
    });
  };

  const [openModal, setOpenModal] = useState(null);
  const [activeType, setActiveType] = useState(null);

  useEffect(() => {
    const last = localStorage.getItem('lastScheduledType');
    if (last) setActiveType(last);
  }, []);

  const [activeSchedule, setActiveSchedule] = useState(null);

  useEffect(() => {
    fetchActiveSchedule();
  }, []);

  const fetchActiveSchedule = async () => {
    try {
      const res = await API.get('/report/schedule/latest');
      if (res.data?.data) {
        setActiveSchedule(res.data.data);
        setActiveType(res.data.data.type);
      } else {
        setActiveSchedule(null);
        setActiveType(null);
      }
    } catch (err) {
      console.error('Error fetching active schedule:', err);
    }
  };

  const handleCancelSchedule = async () => {
    if (!activeSchedule?.type) return;
    try {
      await API.delete(`/report/schedule/${activeSchedule.type}`);
      toast.success(`${activeSchedule.type} schedule canceled`);
      setActiveSchedule(null);
      setActiveType(null);
    } catch (err) {
      toast.error('Failed to cancel schedule', err);
    }
  };

  const [openIntervalModal, setOpenIntervalModal] = useState(false);
  const [intervalData, setIntervalData] = useState(null);

  useEffect(() => {
    fetchInterval();
  }, []);

  const fetchInterval = async () => {
    try {
      const res = await API.get('/alerts/settings');

      const minutes = res.data?.interval_minutes;

      if (minutes) {
        setIntervalData({
          value: minutes,
          unit: 'Minutes',
        });
      }
    } catch (err) {
      console.log('Failed to load interval', err);
    }
  };

  return (
    <>
      <div className="min-h-fit p-6 transition">
        <div className="flex items-center justify-between mb-7">
          <div className="flex items-center gap-5">
            <button className="flex items-center gap-2 px-2 py-2 bg-white  dark:bg-[#ffffff50] rounded-lg shadow-sm hover:shadow-md transition-shadow">
              <ChevronLeft className="w-4 h-4 text-slate-500  dark:text-[#ffffff]" />
            </button>
          </div>
        </div>

        <div
          className="
            w-full rounded-sm shadow-sm p-10 transition
           bg-white dark:bg-[#0D0D0DD9]
           text-black
          "
        >
          {/* Tabs Header */}
          <div className="mb-4">
            <ul
              className="flex flex-wrap gap-4 text-sm font-medium text-center"
              role="tablist"
            >
              {tabs.map(tab => (
                <li key={tab.id} role="presentation">
                  <button
                    onClick={() => handleChange(tab.id)}
                    className={`inline-block h-[40px] w-[180px] font-medium rounded-lg transition-colors
                    ${value === tab.id
                        ? 'bg-[#ED1C24] text-white dark:text-black dark:bg-white'
                        : 'text-[#000] hover:bg-[#f3f3f3] dark:text-white dark:hover:bg-[#333] border border-gray-300 dark:border-[#ffffff50]'
                      }
                  `}
                    type="button"
                    role="tab"
                    aria-controls={`tabpanel-${tab.id}`}
                    aria-selected={value === tab.id}
                  >
                    {tab.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>


          <CustomTabPanel value={value} index={0}>
            <div>
              <h6 className="text-[16px] font-bold text-[#000] dark:text-[#ffffff]  ml-1">
                Dashboard Options
              </h6>

              <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 mt-7">
                {dashboardCards.map(card => (
                  <div
                    key={card.id}
                    className="
  p-4  rounded-2xl hover:shadow-xl flex flex-col items-center
  bg-white dark:bg-[#1A1A1A]
  transition-shadow duration-200"
                  >
                    <img
                      src={card.img}
                      alt={card.title}
                      className="w-full h-[150px] object-cover rounded-lg"
                    />
                    <div className="mt-3 flex flex-col items-center">
                      <h6 className="text-[14px] text-[#202224] dark:text-white font-medium mb-2">
                        {card.title}
                      </h6>
                      <ToggleSwitch
                        deviceId={card.id}
                        isOn={toggles[card.id]}
                        onChange={() => handleToggle(card.id)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CustomTabPanel>

          <CustomTabPanel value={value} index={1}>
            <div>
              <h6 className="text-[16px] font-bold text-[#000]  dark:text-[#ffffff]  ml-1">
                Dark Mode / Light Mode
              </h6>
            </div>

            <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 mt-7">
              {/* LIGHT MODE CARD */}
              <div
                onClick={() => setTheme('light')}
                className={`
      cursor-pointer p-4  rounded-2xl transition
      bg-white dark:bg-[#1A1A1A] 
      hover:shadow-xl
      ${theme === 'light'
                    ? 'border-[#ED1C24]  dark:border-[#ffffff50]  shadow-lg'
                    : 'border-gray-300 dark:border-gray-600'
                  }
    `}
              >
                <img
                  src={lightImg}
                  className="w-full h-[150px] object-cover rounded-lg"
                />

                <h6 className="mt-4 text-[14px] text-[#202224] dark:text-white font-medium">
                  Light Mode
                </h6>
              </div>

              {/* DARK MODE CARD */}
              <div
                onClick={() => setTheme('dark')}
                className={`
    cursor-pointer p-4  rounded-2xl transition
    bg-white dark:bg-[#1A1A1A] 
    hover:shadow-xl
    ${theme === 'dark'
                    ? 'border-[#fff] shadow-lg'
                    : 'border-gray-300 dark:border-[#ffffff]'
                  }
  `}
              >
                <img
                  src={darkImg}
                  className="w-full h-[150px] object-cover rounded-lg"
                />

                <h6 className="mt-4 text-[14px] text-[#202224] dark:text-white font-medium">
                  Dark Mode
                </h6>
              </div>
            </div>
          </CustomTabPanel>

          <CustomTabPanel value={value} index={2}>
            <div className="">
              <DeviceList />
            </div>
          </CustomTabPanel>

          <CustomTabPanel value={value} index={3}>
            <div className="mt-7 flex flex-col gap-6">

              {/* BUTTON */}
              <button
                onClick={() => setOpenIntervalModal(true)}
                className="w-fit px-6 py-2 rounded-lg text-[14px] font-medium 
      bg-[#ED1C24] text-white dark:bg-white dark:text-black"
              >
                Add Set Interval
              </button>

              {/* ACTIVE INTERVAL */}
              {intervalData ? (
                <div className="border rounded-lg p-4 flex justify-between items-center bg-white dark:bg-[#1A1A1A] shadow-sm">
                  <div>
                    <p className="font-medium text-[#ED1C24]">
                      Active Interval
                    </p>
                    <p className="text-sm text-gray-500">
                      Every {intervalData.value} {intervalData.unit}
                    </p>
                  </div>

                  <button
                    onClick={() => setIntervalData(null)}
                    className="px-4 py-2 bg-red-500 text-white rounded"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <p className="text-gray-500 text-sm italic">
                  No interval set.
                </p>
              )}

              {/* MODAL */}
              <IntervalModal
                open={openIntervalModal}
                onClose={() => setOpenIntervalModal(false)}
                defaultData={intervalData}
                onSave={(data) => {
                  setIntervalData(data);
                  setOpenIntervalModal(false);
                }}
                theme={theme}
              />
            </div>
          </CustomTabPanel>

          <CustomTabPanel value={value} index={4}>
            <div >
              <Usermanagement />
            </div>
          </CustomTabPanel>
        </div>
      </div>
    </>
  );
}

function ToggleSwitch({ deviceId, isOn, onChange }) {
  return (
    <label className="flex cursor-pointer select-none items-center">
      <div className="relative">
        {/* Hidden checkbox */}
        <input
          type="checkbox"
          checked={isOn}
          onChange={() => onChange(deviceId)}
          className="sr-only"
        />

        {/* Background */}
        <div
          className={`block h-[32px] w-[64px] rounded-full transition-colors duration-300 ${isOn ? 'bg-[#DEAF11]' : 'bg-[#BBC0C7]'
            }`}
        >
          {/* ON text */}
          <span
            className={`absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-semibold transition-opacity duration-300 ${isOn ? 'text-white opacity-100' : 'opacity-0'
              }`}
          >
            On
          </span>

          {/* OFF text */}
          <span
            className={`absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-semibold transition-opacity duration-300 ${!isOn ? 'text-gray-600 opacity-100' : 'opacity-0'
              }`}
          >
            Off
          </span>
        </div>

        {/* Toggle Dot */}
        <div
          className={`absolute top-1 h-[24px] w-[24px] rounded-full bg-white dark:bg-[#1A1A1A] shadow-md transition-transform duration-300 ${isOn ? 'translate-x-[2.3rem]' : 'translate-x-1'
            }`}
        />
      </div>
    </label>
  );
}

function Devicecontrol() {
  // ✅ Static devices
  const [devices] = useState([
    { id: 1, name: "Device 1" },
    { id: 2, name: "Device 2" },
    { id: 3, name: "Device 3" },
    { id: 4, name: "Device 4" },
    { id: 5, name: "Device 5" },
    { id: 6, name: "Device 6" },
  ]);

  const [deviceStates, setDeviceStates] = useState({});

  // ✅ Load from localStorage
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('deviceStates')) || {};
    const initial = {};

    devices.forEach(d => {
      initial[d.id] = saved[d.id] ?? true; // default ON
    });

    setDeviceStates(initial);
  }, [devices]);

  // ✅ Toggle handler
  const handleToggle = (deviceId) => {
    setDeviceStates(prev => {
      const updated = {
        ...prev,
        [deviceId]: !prev[deviceId],
      };

      localStorage.setItem('deviceStates', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <div className="min-h-fit  rounded-shadow-sm bg-white dark:bg-[#bd1c1c]">
      <div className="rounded-lg p-6 sm:p-8 shadow-sm">

        {/* Header */}
        <div className="flex justify-between border-b pb-3 px-3 font-semibold text-[140px] text-black dark:text-white">
          <span>Device</span>
          <span>Enable / Disable</span>
        </div>

        {/* Device List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6 dark:bg-[#1A1A1A]  ">
          {Array.from({ length: 3 }).map((_, colIndex) => {
            const columnDevices = devices.slice(
              colIndex * 6,
              (colIndex + 1) * 6
            );

            return (
              <div key={colIndex} className="space-y-4">
                {columnDevices.map(device => (
                  <div
                    key={device.id}
                    className="flex justify-between items-center border-b pb-2 px-3"
                  >
                    <span className="text-gray-800 dark:text-white font-medium text-[15px]">
                      {device.name}
                    </span>

                    <ToggleSwitch
                      deviceId={device.id}
                      isOn={deviceStates[device.id]}
                      onChange={handleToggle}
                    />
                  </div>
                ))}
              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
}

function ReportScheduleModal({ type, onClose, onScheduled }) {
  const [time, setTime] = useState(dayjs().format('HH:mm'));
  const [day, setDay] = useState('Monday');
  const [monthDay, setMonthDay] = useState(1);
  const [formats, setFormats] = useState({
    excel: true,
    pdf: false,
  });
  const [loading, setLoading] = useState(false);

  const handleCheckboxChange = key => {
    setFormats(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSendReport = async () => {
    if (!formats.excel && !formats.pdf) {
      toast.error('Please select at least one format (Excel or PDF)');
      return;
    }

    try {
      setLoading(true);

      const payload = {
        scheduleType: type,
        time,
        day,
        monthDay,
        formats,
      };

      await API.post('/report/schedule', payload);

      toast.success(`  ${type} report scheduled successfully`);
      localStorage.setItem('lastScheduledType', type); // save for future
      onScheduled(type); // highlight active button
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Failed to schedule report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadExisting = async () => {
      const res = await API.get('/report/schedule/latest');
      const s = res.data?.data;
      if (s && s.type === type) {
        setTime(s.time);
        setFormats(s.formats || { excel: true, pdf: false });
        setMonthDay(s.monthDay || 1);
        setDay(s.day || 'Monday');
      }
    };
    loadExisting();
  }, [type]);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-[#1A1A1A] rounded-xl shadow-xl p-6 w-[420px]">
        <h2 className="text-lg font-semibold text-[#ED1C24] mb-4 text-center">
          {type.charAt(0).toUpperCase() + type.slice(1)} Report Schedule
        </h2>

        {/* Weekly */}
        {type === 'weekly' && (
          <div className="mb-4">
            <label className="block text-sm text-gray-600 mb-1">
              Select Day:
            </label>
            <select
              value={day}
              onChange={e => setDay(e.target.value)}
              className="w-full border rounded p-2 text-sm"
            >
              {[
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday',
                'Saturday',
                'Sunday',
              ].map(d => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </div>
        )}

        {/* Monthly */}
        {type === 'monthly' && (
          <div className="mb-4">
            <label className="block text-sm text-gray-600 mb-1">
              Day of Month:
            </label>
            <input
              type="number"
              min="1"
              max="31"
              value={monthDay}
              onChange={e => setMonthDay(e.target.value)}
              className="w-full border rounded p-2 text-sm"
            />
          </div>
        )}

        {/* Time */}
        <div className="mb-4">
          <label className="block text-sm text-gray-600 mb-1">
            Select Time:
          </label>
          <input
            type="time"
            value={time}
            onChange={e => setTime(e.target.value)}
            className="w-full border rounded p-2 text-sm"
          />
        </div>

        {/* Formats */}
        <div className="mb-5">
          <label className="block text-sm text-gray-600 mb-2">
            Report Format:
          </label>
          <div className="flex gap-5">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formats.excel}
                onChange={() => handleCheckboxChange('excel')}
              />
              <span className="text-sm">Excel (.xlsx)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formats.pdf}
                onChange={() => handleCheckboxChange('pdf')}
              />
              <span className="text-sm">PDF</span>
            </label>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex justify-end gap-2">
          <button
            disabled={loading}
            onClick={onClose}
            className="px-4 py-2 text-sm bg-gray-100 rounded hover:bg-gray-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            disabled={loading}
            onClick={handleSendReport}
            className="px-4 py-2 text-sm bg-[#ED1C24] text-white rounded hover:bg-[#c3171b] disabled:opacity-50"
          >
            {loading ? 'Sending...' : 'Send Report'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CustomReportModal({ onClose }) {
  const [fromDate, setFromDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [toDate, setToDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [formats, setFormats] = useState({ excel: true, pdf: false });
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!formats.excel && !formats.pdf) {
      toast.error('Select at least one format');
      return;
    }

    try {
      setLoading(true);

      const payload = {
        fromDate,
        toDate,
        formats,
        delivery: {
          download: true,
          email: true,
        },
      };

      const res = await API.post('/../report/custom', payload, {
        responseType: 'blob',
      });

      // ✅ AUTO DOWNLOAD
      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const contentType = res.headers['content-type'];
      const ext = contentType.includes('pdf') ? 'pdf' : 'xlsx';
      a.href = url;
      a.download = `Custom-Report-${fromDate}-to-${toDate}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast.success('Custom report generated & sent');
      onClose();
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate custom report');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-[#1A1A1A] rounded-xl shadow-xl p-6 w-[420px]">
        <h2 className="text-lg font-semibold text-[#ED1C24] mb-4 text-center">
          Custom Report
        </h2>

        {/* FROM DATE */}
        <div className="mb-4">
          <label className="block text-sm mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            className="w-full border rounded p-2"
          />
        </div>

        {/* TO DATE */}
        <div className="mb-4">
          <label className="block text-sm mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            className="w-full border rounded p-2"
          />
        </div>

        {/* FORMAT */}
        <div className="mb-4 flex gap-6">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formats.excel}
              onChange={() =>
                setFormats(prev => ({ ...prev, excel: !prev.excel }))
              }
            />
            Excel
          </label>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formats.pdf}
              onChange={() => setFormats(prev => ({ ...prev, pdf: !prev.pdf }))}
            />
            PDF
          </label>
        </div>

        {/* ACTIONS */}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 rounded">
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={loading}
            className="px-4 py-2 bg-[#ED1C24] text-white rounded"
          >
            {loading ? 'Generating...' : 'Send Report'}
          </button>
        </div>
      </div>
    </div>
  );
}

function IntervalModal({ open, onClose, onSave, theme, defaultData }) {
  const [value, setValue] = useState(5);
  const [unit, setUnit] = useState('Minutes');
  const [loading, setLoading] = useState(false);

  // ✅ SET DEFAULT VALUE WHEN MODAL OPENS
  useEffect(() => {
    if (open && defaultData) {
      setValue(defaultData.value);
      setUnit(defaultData.unit);
    }
  }, [open, defaultData]);

  const handleSave = async () => {
    if (!value || value <= 0) return;

    setLoading(true);

    // simulate small delay (optional)
    setTimeout(() => {
      onSave({ value, unit });
      setLoading(false);
    }, 300);
  };

  return (
    <Modal open={open} onClose={onClose}>
      <Box
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 500,
          p: 4,
          borderRadius: 3,
          
          outline: 'none',
        }}
        className="bg-white dark:bg-[#1A1A1A] text-black dark:text-white relative"
      >
        {/* CLOSE */}
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-gray-500"
        >
          ✕
        </button>

        {/* TITLE */}
        <h2 className="text-lg font-semibold mb-6 text-[#202224] dark:text-white">
          Interval Configuration
        </h2>

        {/* DEVICE */}
        <div className="mb-5">
          <p className="text-[13px] mb-2 text-gray-500">Devices</p>
          <input
            value="All Devices"
            readOnly
            className="w-full px-3 py-2 border rounded-lg bg-gray-100 dark:bg-[#2A2A2A] text-[13px]"
          />
        </div>

        {/* INPUTS */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-[13px] mb-2 text-gray-500">
              Update Every
            </p>
            <input
              type="number"
              min={1}
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="w-full px-3 py-2 border rounded-lg text-[13px] dark:text-white dark:bg-[#2A2A2A]"
            />
          </div>

          <div>
            <p className="text-[13px] mb-2 text-gray-500">
              Time Unit
            </p>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-[13px]  dark:text-white dark:bg-[#2A2A2A]"
            >
              <option>Minutes</option>
            </select>
          </div>
        </div>

        {/* BUTTONS */}
        <div className="flex justify-center gap-4 mt-8">
          <button
            onClick={onClose}
            className="px-5 py-2 border border-red-500 text-red-500 rounded-lg text-[13px]"
          >
            Cancel
          </button>

          <button
            onClick={handleSave}
            disabled={!value || loading}
            className="px-5 py-2 bg-red-500 text-white rounded-lg text-[13px]"
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </Box>
    </Modal>
  );
}




