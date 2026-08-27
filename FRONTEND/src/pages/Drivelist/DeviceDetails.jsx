import React, { useEffect, useState } from 'react';
import { ChevronLeft, TrendingUp } from 'lucide-react';
import API from '../../services/api';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Link } from 'react-router-dom';
import { PieChart } from '@mui/x-charts/PieChart';
import MultiDateRangePicker from './InlineDatePicker';
import { formatIST } from '../../utils/time';
import { useParams } from 'react-router-dom';

export default function DeviceDetails() {
  const DEMO_MODE = false;

  const { id } = useParams();

  const [deviceMeta, setDeviceMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [selectedDates, setSelectedDates] = useState([]);
  const [rangeSummary, setRangeSummary] = useState(null);
  const [rangeLoading, setRangeLoading] = useState(false);

  /* ----------------------------
helpers
-----------------------------*/

  const getISTDate = () => {
    const now = new Date();
    const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString().split('T')[0];
  };

  /* ----------------------------
fetch today device data
GET /devices/:id
-----------------------------*/
const fetchToday = async (initial = false) => {
  try {
    // Only show loading screen during first load
    if (initial) {
      setLoading(true);
    }

    const res = await API.get(`/devices/${id}`);

    setDeviceMeta(res.data || null);
  } catch (err) {
    console.error('Device fetch error:', err);

    // Don't destroy existing data during background refresh
    if (initial) {
      setDeviceMeta(null);
    }
  } finally {
    if (initial) {
      setLoading(false);
    }
  }
};

  /* ----------------------------
calendar range summary
GET range analytics
-----------------------------*/
  const handleRangeSelect = async (dates) => {
    if (!dates?.length) return;

    setSelectedDates(dates);

    const from = dates[0];
    const to = dates[dates.length - 1];

    try {
      setRangeLoading(true);

      const res = await API.get(
        `/devices/${id}?view=range&from=${from}&to=${to}`
      );

      setRangeSummary(res.data?.summary || null);
    } catch (err) {
      console.error('Range summary error:', err);

      setRangeSummary(null);
    } finally {
      setRangeLoading(false);
    }
  };

  /* ----------------------------
initial load
-----------------------------*/
useEffect(() => {
  if (!id) return;

  fetchToday(true);

  const today = getISTDate();

  setSelectedDates([today]);
  handleRangeSelect([today]);
}, [id]);

  /* ----------------------------
loading states
-----------------------------*/
  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  if (!deviceMeta) {
    return <div className="p-6">No device found</div>;
  }

  /* ----------------------------
safe values
-----------------------------*/
  const deviceId = deviceMeta?.deviceId ?? deviceMeta?.id ?? id;

  const daysCount = rangeSummary?.days ?? selectedDates?.length ?? 0;

  const temp = rangeSummary?.avgTemp ?? null;

  const hum = rangeSummary?.avgHum ?? null;
  return (
    <>
      <div className="w-full min-h-fit p-2 sm:p-6 lg:p-6">
        {/* ===== Top Header ===== */}

        <div className="mb-6">
          <div className="flex items-start gap-3">
            {/* Back */}
            <Link to="/List">
              <button
                className="
          flex
          items-center
          justify-center
          w-9
          h-9
          bg-white
          dark:bg-[#ffffff20]
          rounded-xl
          shadow-sm
          hover:shadow-md
          transition
        "
              >
                <ChevronLeft className="w-4 h-4 text-slate-500 dark:text-white" />
              </button>
            </Link>

            {/* Device title */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-xl sm:text-2xl font-bold ">
                  {deviceMeta?.name || `R${id}`}
                </h1>

                <span
                  className={`
            px-2.5
            py-1
            rounded-full
            text-xs
            font-medium
            ${
              deviceMeta?.status === 'online'
                ? 'bg-green-100 text-green-700'
                : 'bg-red-100 text-red-600'
            }
          `}
                >
                  {deviceMeta?.status || 'offline'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs sm:text-sm">
                <span className="text-gray-500">Device ID: {deviceId}</span>

                <span className="text-gray-300">•</span>

                <span className="text-gray-500">
                  Last Sync:{' '}
                  <span className="font-medium text-gray-700 dark:text-white">
                    {deviceMeta?.today?.timestamp
                      ? formatIST(deviceMeta.today.timestamp)
                      : '--'}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ===== MAIN CONTENT GRID ===== */}
        <div
          className="
    grid
    grid-cols-1
    md:grid-cols-2
    xl:grid-cols-12
    gap-4
    items-stretch
  "
        >
          {/* CALENDAR */}
          <div className="md:col-span-2 xl:col-span-4">
            <Calender onRangeSelect={handleRangeSelect} />
          </div>

          {/* TWO CARDS */}
          <div className="col-span-12 sm:col-span-6 lg:col-span-2 lg:row-span-2 grid grid-rows-2 gap-4">
            {/* TEMP CARD */}
            <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl h-full flex flex-col justify-center shadow-md p-6">
              <h6 className="text-sm text-[#ED1C24] dark:text-white">
                Avg Temperature ({daysCount || 0} Days)
              </h6>

              <h3 className="font-semibold text-[24px] mt-6">
                {rangeLoading
                  ? '...'
                  : temp !== null && !isNaN(temp)
                    ? `${Number(temp).toFixed(2)}°C`
                    : '--'}
              </h3>
            </div>

            {/* HUMIDITY CARD */}
            <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl h-full flex flex-col justify-center shadow-md p-6">
              <h6 className="text-sm text-[#ED1C24] dark:text-white">
                Avg Humidity ({daysCount || 0} Days)
              </h6>

              <h3 className="font-semibold text-[24px] mt-6">
                {rangeLoading
                  ? '...'
                  : hum !== null && !isNaN(hum)
                    ? `${Number(hum).toFixed(2)}%`
                    : '--'}
              </h3>
            </div>
          </div>

          {/* OTHER COMPONENTS */}
          <DeviceInfo today={deviceMeta.today} deviceId={deviceMeta.deviceId} />
          <Thisweek id={id} />
          <Graph id={id} />
          <Circlechart today={deviceMeta.today} />
        </div>
      </div>
    </>
  );
}

const Calender = ({ onRangeSelect }) => (
  <div className="bg-white rounded-2xl h-full shadow-md flex items-center justify-center">
    <div className="w-full h-full flex items-center justify-center">
      <MultiDateRangePicker onRangeSelect={onRangeSelect} />
    </div>
  </div>
);

function Thisweek({ id }) {
  const [activeTab, setActiveTab] = useState('today');
  const [data, setData] = useState(null);

  const formatValue = (val) => {
    return val !== null && val !== undefined && !isNaN(val)
      ? Number(val).toFixed(1)
      : '—';
  };

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const fetchData = async () => {
    try {
      const [hourRes, weekRes, monthRes] = await Promise.all([
        API.get(`/devices/${id}?view=hourly`),
        API.get(`/devices/${id}?view=weekly`),
        API.get(`/devices/${id}?view=monthly`),
      ]);

      console.log('hourly:', hourRes.data);
      console.log('weekly:', weekRes.data);
      console.log('monthly:', monthRes.data);

      setData({
        hours: hourRes?.data?.hourlyBreakdown || [],
        week: weekRes?.data?.weeklyBreakdown || [],
        months: monthRes?.data?.monthlyBreakdown || [],
      });
    } catch (err) {
      console.error('Analytics Fetch Error:', err);

      setData({
        hours: [],
        week: [],
        months: [],
      });
    }
  };

  if (!data) {
    return (
      <div className="md:col-span-1 xl:col-span-3">
        <Tabs active={activeTab} setActiveTab={setActiveTab} />
        <Header active={activeTab} />
        <p className="text-sm text-gray-500 mt-4">No analytics data yet</p>
      </div>
    );
  }
  const { hours, week, months } = data;

  // TODAY – fixed 12 slots (2 hours each)
  const twoHourSlots = Array.from({ length: 12 }, (_, i) => {
    const start = i * 2;
    const end = start + 2;

    const match = hours.find(
      (h) => parseInt(h.hour) >= start && parseInt(h.hour) < end
    );

    return {
      time: `${String(start).padStart(2, '0')}:00 - ${String(end).padStart(2, '0')}:00`,

      temp: formatValue(match?.avgTemp),
      hum: formatValue(match?.avgHum),
    };
  });

  // WEEK – always 7 days (Mon → Sun)
  const fullWeek = (() => {
    const today = new Date();
    const diff = today.getDay() === 0 ? -6 : 1 - today.getDay();
    const monday = new Date(today.setDate(today.getDate() + diff));

    const days = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);

      const iso = d.toISOString().split('T')[0];
      const match = week.find((w) => w.date === iso);

      days.push({
        date: iso,
        temp: formatValue(match?.avgTemp),
        hum: formatValue(match?.avgHum),
      });
    }

    return days;
  })();

  // MONTH – show all 12 months, match by YYYY-MM
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  const currentYear = new Date().getFullYear();

  const fullMonth = monthNames.map((name, i) => {
    const monthKey = `${currentYear}-${String(i + 1).padStart(2, '0')}`;

    const match = months.find((m) => m.month === monthKey);

    return {
      month: name,
      temp: formatValue(match?.avgTemp),
      hum: formatValue(match?.avgHum),
    };
  });

  const renderRows = () => {
    if (activeTab === 'today') {
      return twoHourSlots.map((row, i) => (
        <Row key={i} label={row.time} temp={row.temp} hum={row.hum} />
      ));
    }
    if (activeTab === 'week') {
      return fullWeek.map((row, i) => (
        <Row key={i} label={row.date} temp={row.temp} hum={row.hum} />
      ));
    }
    return fullMonth.map((row, i) => (
      <Row key={i} label={row.month} temp={row.temp} hum={row.hum} />
    ));
  };

  return (
    <div className="col-span-12 lg:col-span-3 row-span-3">
      <div className="w-full h-full bg-white dark:bg-[#1A1A1A] rounded-[22px] shadow-md p-5">
        {/* Tabs */}
        <Tabs active={activeTab} setActiveTab={setActiveTab} />

        {/* Header */}
        <Header active={activeTab} />

        {/* Body */}
        <div style={{ maxHeight: '520px' }} className="overflow-y-auto">
          {renderRows()}
        </div>
      </div>
    </div>
  );
}

const Row = ({ label, temp, hum }) => (
  <div
    className="
      grid
      grid-cols-3
      gap-3
      px-1
      py-3
      text-xs
      font-medium
      border-b
      border-gray-50
      last:border-0
    "
  >
    <div className="text-gray-700 dark:text-white">{label}</div>

    <div className="text-center text-gray-700 dark:text-white">
      {temp === '—' ? '—' : `${temp}°C`}
    </div>

    <div className="text-right text-gray-700 dark:text-white">
      {hum === '—' ? '—' : `${hum}%`}
    </div>
  </div>
);

const Tabs = ({ active, setActiveTab }) => (
  <div
    className="
      grid
      grid-cols-3
      items-center
      border-b
      mb-5
    "
  >
    {['week', 'today', 'month'].map((tab) => (
      <button
        key={tab}
        type="button"
        onClick={() => setActiveTab(tab)}
        className={`
          relative
          w-full
          py-3
          text-center
          text-xs
          font-medium
          transition
          ${
            active === tab
              ? 'text-red-600'
              : 'text-gray-500 hover:text-gray-700'
          }
        `}
      >
        {tab === 'week' && 'This Week'}
        {tab === 'today' && 'Today'}
        {tab === 'month' && 'This Month'}

        {active === tab && (
          <span
            className="
              absolute
              left-2
              right-2
              bottom-[-1px]
              h-[2px]
              bg-red-600
              rounded-full
            "
          />
        )}
      </button>
    ))}
  </div>
);

const Header = ({ active }) => (
  <div
    className="
      grid
      grid-cols-3
      gap-3
      px-1
      mb-1
      pb-3
      border-b
      text-xs
      font-medium
      text-gray-500
    "
  >
    <div>
      {active === 'today' ? 'Time' : active === 'week' ? 'Date' : 'Month'}
    </div>

    <div className="text-center">Temp</div>

    <div className="text-right">Hum</div>
  </div>
);

const Graph = ({ id }) => {
  const activeTab = '24hours';
  const [graphData, setGraphData] = useState({ hourly: [], weekly: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGraphData();
  }, [id]);

  const fetchGraphData = async () => {
    try {
      const [hourRes, weekRes] = await Promise.all([
        API.get(`/devices/${id}?view=hourly`),
        API.get(`/devices/${id}?view=weekly`),
      ]);

      setGraphData({
        hourly: hourRes.data.hourlyBreakdown || [],
        weekly: weekRes.data.weeklyBreakdown || [],
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 text-sm text-gray-500">Fetching 24 hour trend...</div>
    );
  }

  const build24HourGraph = () => {
    const hours = Array.from({ length: 24 }, (_, i) => ({
      hour: String(i).padStart(2, '0'),
      value: null,
      humidity: null,
    }));

    graphData.hourly.forEach((item) => {
      const idx = Number(item.hour);

      if (idx >= 0 && idx < 24) {
        hours[idx].value = item.avgTemp;
        hours[idx].humidity = item.avgHum;
      }
    });

    return hours;
  };

  const graph24 = build24HourGraph();

  return (
    <div className="col-span-12 lg:col-span-5 row-span-1">
      <div className="w-full h-full min-h-[320px] bg-white dark:bg-[#1A1A1A] rounded-2xl shadow-md">
        <div className="h-full p-5">
          {/* Title + Tabs */}
          <div className="flex flex-wrap items-center gap-4 mb-4 border-b">
            <button className="pb-3 px-1 font-medium text-[#ED1C24] text-[14px] dark:text-[#ffffff]">
              24 Hour Temperature & Humidity Trends{' '}
            </button>

            <div className="flex gap-3 ml-auto">
              <button
                className="flex items-center gap-2 px-3 py-1 rounded text-xs
bg-gray-900 text-white"
              >
                <span className="w-2 h-2 rounded-full bg-current"></span>
                24 Hours
              </button>
            </div>
          </div>

          {/* GRAPH */}
          <div className="w-full" style={{ height: 'calc(100% - 70px)' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={graph24}
                margin={{ top: 10, right: 0, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorValue24" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D0CCF4" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#D0CCF4" stopOpacity={0} />
                  </linearGradient>

                  <linearGradient
                    id="colorValueWeek"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#9ca3af" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#9ca3af" stopOpacity={0} />
                  </linearGradient>

                  <linearGradient
                    id="colorHumidity"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#5951A466" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#5951A466" stopOpacity={0} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="0"
                  stroke="#f3f4f6"
                  vertical={false}
                />
                <XAxis
                  dataKey={activeTab === '24hours' ? 'hour' : 'day'}
                  axisLine={false}
                  tickLine={false}
                  dy={5}
                  tick={{ fill: '#9ca3af', fontSize: 10 }} // SMALL FONT
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#9ca3af', fontSize: 10 }} // SMALL FONT
                />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    padding: '8px 12px',
                  }}
                />

                {/* 24 HOURS */}
                {activeTab === '24hours' && (
                  <>
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#ED1C24"
                      strokeWidth={1}
                      fill="url(#colorValue24)"
                      dot={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="humidity"
                      stroke="#FFC107"
                      strokeWidth={1}
                      fill="url(#colorHumidity)"
                      strokeDasharray="5 5"
                      dot={false}
                    />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

const Circlechart = ({ today }) => {
  if (!today) return <p>No Data</p>;

  const temperature = today.temperature ?? 0;
  const humidity =
    today.humidity !== null && !isNaN(today.humidity)
      ? Number(today.humidity)
      : 0;
  const pieChartData = [
    { id: 1, value: temperature, color: '#ED1C24' },
    { id: 2, value: humidity, color: '#FFC107' },
  ];

  return (
    <div className="col-span-12 sm:col-span-6 lg:col-span-4 row-span-1">
      <div className="w-full h-full min-h-[292px] bg-white dark:bg-[#1A1A1A] rounded-2xl p-6 shadow-md">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[14px] text-[#ED1C24] dark:text-[#ffffff]">
            Temperature & Humidity
          </h3>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8 mt-4">
          <div className="flex flex-col justify-center space-y-4 mt-4 sm:mt-7">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-[#ED1C24] rounded-full"></div>
              <div className="text-xs text-slate-500 dark:text-[#ffffff]">
                Temperature: <b>{temperature}°C</b>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-3 h-3 bg-[#FFC107] rounded-full"></div>
              <div className="text-xs text-slate-500 dark:text-[#ffffff]">
                Humidity: <b>{humidity}%</b>
              </div>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center relative">
            <PieChart
              width={200}
              height={200}
              series={[
                {
                  innerRadius: 45,
                  outerRadius: 95,
                  paddingAngle: 2,
                  cornerRadius: 4,
                  data: pieChartData,
                },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

const DeviceInfo = ({ today, deviceId }) => {
  if (!today) return null;

  const safeTemp =
    today.temperature !== null && !isNaN(today.temperature)
      ? `${Number(today.temperature).toFixed(1)}°C`
      : '--';

  const safeHum =
    today.humidity !== null && !isNaN(today.humidity)
      ? `${Number(today.humidity).toFixed(1)}%`
      : '--';

  const safeBattery =
    today.battery !== null && !isNaN(today.battery)
      ? Number(today.battery).toFixed(2)
      : '--';

  return (
    <div className="col-span-12 sm:col-span-6 lg:col-span-3 row-span-1 lg:row-span-2">
      <div className="bg-white dark:bg-[#1A1A1A] rounded-2xl h-full min-h-[340px] p-5 shadow-md">
        <h3 className="text-lg font-semibold mb-2">Device Information</h3>

        <div className="space-y-0 mt-5">
          <div className="flex justify-between gap-4 py-3 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-600">Device ID</span>
            <span className="text-sm font-semibold">{deviceId}</span>
          </div>

          <div className="flex justify-between gap-4 py-3 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-600">
              Temperature
            </span>
            <span className="text-sm font-semibold">{safeTemp}</span>
          </div>

          <div className="flex justify-between gap-4 py-3 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-600">Humidity</span>
            <span className="text-sm font-semibold">{safeHum}</span>
          </div>

          <div className="flex justify-between gap-4 py-3 border-b border-gray-100">
            <span className="text-sm font-medium text-gray-600">Battery</span>
            <span className="text-sm font-semibold">{safeBattery}%</span>
          </div>

          <div className="flex flex-col gap-1 py-3">
            <span className="text-sm font-medium text-gray-600">Last Sync</span>

            <span className="text-sm font-semibold">
              {today.timestamp ? formatIST(today.timestamp) : '--'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
