import React, { useState, useEffect } from 'react';
import temp1 from '../../assets/IMAGES/20-temp.png';
import temp2 from '../../assets/IMAGES/cloud-10.png';
import temp3 from '../../assets/IMAGES/cloud-30.png';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import { PieChart } from '@mui/x-charts/PieChart';
import API from '../../services/api';
import { Toaster } from 'react-hot-toast';
import socket from '../../services/socket';

function CurrentDateTime() {
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return (
    <div>
      <p className="text-[11px] text-gray-400 uppercase tracking-wide">
        Today
      </p>

      <p className="text-[18px] font-semibold text-gray-800 dark:text-gray-100">
        {currentTime.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}
      </p>

      <p className="text-[15px] text-gray-500 dark:text-gray-400 mt-0.5">
        {currentTime.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })}
      </p>
    </div>
  );
}

export default function Dashboard() {
  const [loading, setLoading] = useState(false);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [alarmState, setAlarmState] = useState(null);
  const [devices, setDevices] = useState([]);
  const [trendData, setTrendData] = useState([]);
  const [filter, setFilter] = useState('monthly');
  const [pieChartData, setPieChartData] = useState([]);
  const [allAverages, setAllAverages] = useState(null);
  const [monthlyBarData, setMonthlyBarData] = useState([]);
  const [deviceData, setDeviceData] = useState(null);
  const [deviceList, setDeviceList] = useState([]);
  const [chartDeviceId, setChartDeviceId] = useState(null);
  const [zoneDeviceId, setZoneDeviceId] = useState(null);
  const [dashboardStats, setDashboardStats] = useState([]);
  const username = localStorage.getItem('username') || 'Admin';

  // WEBSOCKET
  useEffect(() => {
    const handleSensorUpdate = (payload) => {
      console.log('📡 LIVE SENSOR UPDATE:', payload);

      setDevices((prev) =>
        prev.map((device) =>
          String(device.device_id) === String(payload.device_id)
            ? {
              ...device,
              status: 'online',
              temp: payload.temperature ?? device.temp,
              hum: payload.humidity ?? device.hum,
              battery: payload.battery ?? device.battery,
              last_seen: payload.timestamp ?? device.last_seen,
            }
            : device
        )
      );
    };

    const handleDeviceOffline = (data) => {
      console.log('🔴 DEVICE OFFLINE:', data);

      setDevices((prev) =>
        prev.map((device) =>
          String(device.device_id) === String(data.device_id)
            ? {
              ...device,
              status: 'offline',
            }
            : device
        )
      );
    };

    const handleDeviceOnline = (data) => {
      console.log('🟢 DEVICE ONLINE:', data);

      setDevices((prev) =>
        prev.map((device) =>
          String(device.device_id) === String(data.device_id)
            ? {
              ...device,
              status: 'online',
              last_seen: data.last_seen ?? device.last_seen,
            }
            : device
        )
      );
    };

    socket.on('sensor-update', handleSensorUpdate);
    socket.on('device-offline', handleDeviceOffline);
    socket.on('device-online', handleDeviceOnline);
    socket.on('alarm-state', setAlarmState);

    return () => {
      socket.off('sensor-update', handleSensorUpdate);
      socket.off('device-offline', handleDeviceOffline);
      socket.off('device-online', handleDeviceOnline);
      socket.off('alarm-state', setAlarmState);
    };
  }, []);

  // Fetch devices list and last reading per device (for carousel cards)
  useEffect(() => {
    const fetchDevices = async () => {
      try {
        setLoadingDevices(true);
        const listRes = await API.get('/analytics/dashboard');

        const deviceListRes = listRes.data?.devices || [];

        // ✅ Highest Temp Device
        const highestTempDevice = deviceListRes.reduce(
          (max, device) =>
            device.temperature > (max?.temperature ?? -Infinity) ? device : max,
          null
        );

        // ✅ Lowest Temp Device
        const lowestTempDevice = deviceListRes.reduce(
          (min, device) =>
            device.temperature < (min?.temperature ?? Infinity) ? device : min,
          null
        );

        setDashboardStats([
          {
            title: 'Today Avg Temperature',
            value: `${listRes.data.todayTemp || 0} °C`,
          },
          {
            title: 'Today Avg Humidity',
            value: `${listRes.data.humidity || 0} %`,
          },
          {
            title: 'Weekly Avg Temperature',
            value: `${listRes.data.weeklyAvg || 0} °C`,
          },
          {
            title: 'Monthly Avg Temperature',
            value: `${listRes.data.monthlyAvg || 0} °C`,
          },
          {
            title: 'Highest Temp Zone',
            value: highestTempDevice
              ? `zone ${highestTempDevice.device_id} - ${highestTempDevice.temperature} °C`
              : 'N/A',
          },
          {
            title: 'Lowest Temp Zone',
            value: lowestTempDevice
              ? `zone ${lowestTempDevice.device_id} - ${lowestTempDevice.temperature} °C`
              : 'N/A',
          },
        ]);

        setDeviceList(deviceListRes);

        if (deviceListRes.length > 0) {
          if (!chartDeviceId) {
            setChartDeviceId(deviceListRes[0].device_id);
          }

          if (!zoneDeviceId) {
            setZoneDeviceId(deviceListRes[0].device_id);
          }
        }

        const results = await Promise.allSettled(
          deviceListRes.map(async (d) => {
            try {
              const res = await API.get(`/analytics/device/${d.device_id}`);

              const labels = res.data?.labels || [];
              const temperature = res.data?.temperature || [];
              const humidity = res.data?.humidity || [];

              const lastIndex = temperature.length - 1;

              if (lastIndex < 0) {
                return {
                  id: d.id,
                  device_id: d.device_id,
                  name: d.name.replace('device_', 'Device '),
                  temp: null,
                  humidity: null,
                  bgColor: temp2,
                };
              }

              const latestTemp = temperature[lastIndex];
              const latestHum = humidity[lastIndex];

              const mins = d?.timestamp
                ? (Date.now() - new Date(d.timestamp).getTime()) / 60000
                : 999;

              return {
                id: d.id,
                device_id: d.device_id,

                name: d.name
                  ? d.name.replace('device_', 'Device ')
                  : `Device ${d.device_id}`,

                temp: latestTemp ?? 0,

                hum: latestHum ?? 0,

                battery: res.data?.battery?.at(-1) ?? 0,

                last_seen: d.timestamp || null,

                // Backend is the source of truth
                status: d.status || res.data?.status || 'offline',

                bgColor:
                  latestTemp < 25 ? temp2 : latestTemp < 30 ? temp1 : temp3,
              };
            } catch {
              return null;
            }
          })
        );

        const finalList = results
          .filter((r) => r.status === 'fulfilled' && r.value)
          .map((r) => r.value);

        const savedStates = JSON.parse(
          localStorage.getItem('deviceStates') || '{}'
        );

        const filteredDevices =
          finalList.length > 0
            ? finalList.filter((d) => savedStates[d.id] !== false)
            : [];

        setDevices((prev) => {
          const map = new Map(prev.map((d) => [d.id, d]));

          filteredDevices.forEach((d) => {
            map.set(d.id, {
              ...d,
              status: d.status || 'offline', // ✅ FIX
            });
          });

          return Array.from(map.values());
        });
      } catch (err) {
        console.error('Error loading devices:', err);
      } finally {
        setLoadingDevices(false);
      }
    };

    fetchDevices();
  }, []);

  useEffect(() => {
    if (!zoneDeviceId) return;

    async function loadZoneCard() {
      try {
        const res = await API.get(`/analytics/device/${zoneDeviceId}`);

        const t = res.data.temperature?.at(-1) ?? 0;
        const h = res.data.humidity?.at(-1) ?? 0;
        const b = res.data.battery?.at(-1) ?? 0;

        setDeviceData({
          temperature: t,
          humidity: h,
          battery: b,
          status: res.data.status || 'offline',
          lastSeen: res.data.lastSeen || null,
        });
      } catch (err) {
        console.error(err);
      }
    }

    loadZoneCard();
  }, [zoneDeviceId]);

  // Keep Zone Live Status synchronized with the device cards
  useEffect(() => {
    if (!zoneDeviceId) return;

    const selectedDevice = devices.find(
      (device) => String(device.device_id) === String(zoneDeviceId)
    );

    if (!selectedDevice) return;

    setDeviceData((prev) => ({
      ...prev,

      temperature: selectedDevice.temp ?? prev?.temperature ?? 0,

      humidity: selectedDevice.hum ?? prev?.humidity ?? 0,

      battery: selectedDevice.battery ?? prev?.battery ?? 0,

      status: selectedDevice.status || 'offline',

      lastSeen: selectedDevice.last_seen ?? prev?.lastSeen ?? null,
    }));
  }, [devices, zoneDeviceId]);

  const [weeklyAverage, setWeeklyAverage] = useState({
    temp: 0,
    hum: 0,
  });

  useEffect(() => {
    if (!chartDeviceId) return;
    loadCharts();

    async function loadCharts() {
      try {
        const trendRes = await API.get(`/analytics/last24hours`);

        const fullDayData = Array.from({ length: 24 }, (_, i) => {
          const hour = i.toString().padStart(2, '0') + ':00';

          const found = trendRes.data.find((d) => d.hour === hour);

          return {
            hour,
            temperature: found?.temperature ?? null,
            humidity: found?.humidity ?? null,
          };
        });

        setTrendData(fullDayData);



        const weeklyRes = await API.get(`/analytics/weekly-trend`);

        const formatted = weeklyRes.data.data.map((item) => ({
          name: new Date(item.date).toLocaleDateString('en-US', {
            weekday: 'short',
          }),

          temperature: item.avg_temp ?? 0,

          humidity: item.avg_hum ?? 0,
        }));

        setMonthlyBarData(formatted);

        // Weekly overall averages
        setWeeklyAverage({
          temp: weeklyRes.data.avgTemp,
          hum: weeklyRes.data.avgHum,
        });
      } catch (e) {
        console.log(e);
      }
    }
  }, [chartDeviceId]);

  useEffect(() => {
    if (!allAverages) return;

    const avgTemp = allAverages.avgTemp ?? allAverages.monthly?.avgTemp ?? 0;

    const avgHum = allAverages.avgHum ?? allAverages.monthly?.avgHum ?? 0;

    setPieChartData([
      {
        id: 0,
        value: avgTemp,
        color: '#ED1C24',
      },
      {
        id: 1,
        value: avgHum,
        color: '#FFC107',
      },
    ]);
  }, [allAverages]);

  useEffect(() => {
    async function loadAverage() {
      try {
        const res = await API.get('/analytics/average');

        setAllAverages(res.data);
      } catch (e) {
        console.error(e);
      }
    }

    loadAverage();
  }, []);
  // dashboard options (persisted)
  const [dashboardOptions, setDashboardOptions] = useState({
    graph: true,
    barChart: true,
    pieChart: true,
    singleDevice: true,
  });

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('dashboardOptions') || '{}');
    if (saved) setDashboardOptions((prev) => ({ ...prev, ...saved }));
  }, []);


  return (
    <>
      <Toaster position="top-right" />

      <div className="min-h-screen p-4 md:p-6 bg-[#f5f6fa] dark:bg-black">
        {/* DASHBOARD HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 px-2 mb-6">
          {/* LEFT */}
          <div>
            <h1 className="text-xl md:text-2xl font-semibold text-gray-900 dark:text-white">
              Welcome back, {username}
            </h1>

            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Here’s the current device monitoring overview.
            </p>
          </div>

          {/* RIGHT */}
          <div className="flex items-center justify-start sm:justify-end">
            <div
              className="
        inline-flex
        items-center
        gap-3
        px-4
        py-2.5
        rounded-xl
        bg-white
        dark:bg-[#1A1A1A]
        border
        border-gray-200
        dark:border-gray-700
        shadow-sm
      "
            >
              {/* Calendar Icon */}
              <div
                className="
          w-14
          h-14
          rounded-lg
          bg-red-50
          dark:bg-red-950/30
          flex
          items-center
          justify-center
          text-[#ED1C24]
        "
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
                  />
                </svg>
              </div>

              {/* Date & Time */}
              <CurrentDateTime />
            </div>
          </div>
        </div>

        {/* 6 DEVICE ROW */}
        <div className="grid grid-cols-12 gap-5 mb-7 px-2 ">
          {devices.slice(0, 6).map((device) => (
            <div
              key={device.id}
              className="
                col-span-12
                sm:col-span-6
                lg:col-span-4
                xl:col-span-2
                "
            >
              <div
                className="
    bg-white
    dark:bg-[#1A1A1A]
    rounded-[28px]
    shadow-md
    p-5
    hover:-translate-y-1
    transition-all
  "
              >
                {/* DEVICE HEADER */}
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <p className="text-[13px] font-bold text-slate-400">
                      zone {device.device_id}
                    </p>

                    <h2 className="text-[14px] font-bold">{device.name}</h2>
                  </div>

                  {/* STATUS */}
                  <span
                    className={`
        px-3
        py-1
        rounded-full
        text-[11px]
        font-semibold
        capitalize
        ${device.status === 'offline'
                        ? 'bg-red-100 text-red-600'
                        : 'bg-green-100 text-green-700'
                      }
      `}
                  >
                    {device.status || 'offline'}
                  </span>
                </div>

                {/* TEMPERATURE */}
                <div className="flex items-end gap-1 mb-3">
                  <h1 className="text-[30px] font-bold leading-none">
                    {device.temp ?? 0} °C
                  </h1>
                </div>

                {/* HUMIDITY + BATTERY */}
                <div className="grid grid-cols-2 gap-4 border-t pt-4">
                  {/* HUMIDITY */}
                  <div>
                    <p className="text-[11px] text-slate-400">Humidity</p>

                    <p className="text-[15px] font-semibold">
                      {device.hum ?? 0} %
                    </p>
                  </div>

                  {/* BATTERY */}
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">Battery</p>

                    <p className="text-[15px] font-semibold">
                      {device.battery ?? 0} %
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* KPI ROW */}
        <div className="grid grid-cols-12 gap-4 mb-7 sm:p-2">
          {dashboardStats.map((item, index) => (
            <div
              key={index}
              className="
                col-span-6
                md:col-span-4
                xl:col-span-2
                bg-white
                dark:bg-[#1A1A1A] 
                rounded-2xl
                shadow
                p-5
                "
            >
              <p className="text-xs text-gray-500">{item.title}</p>

              <h2 className="text-2xl font-bold mt-2">{item.value}</h2>
            </div>
          ))}
        </div>

        {/* Top Section */}
        <div className="grid grid-cols-12 gap-5 items-stretch sm:px-2 mb-6 ">
          {/*  GRAPH */}
          <div className="col-span-12 xl:col-span-8 ">
            <div className="bg-white rounded-3xl shadow-md h-[490px] xl:h-[490px] flex flex-col overflow-hidden dark:bg-[#1A1A1A] ">
              {/* Header */}
              <div className="flex justify-between items-center px-5 py-4 border-b">
                <h3 className="font-semibold text-[#ED1C24]">
                  Temperature & Humidity Trends
                </h3>

                <button className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs">
                  24 Hours
                </button>
              </div>

              <div className="flex-1 px-2 pt-2 pb-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={trendData}
                    margin={{
                      top: 8,
                      right: 15,
                      left: 30,
                      bottom: 18,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />

                    <XAxis
                      dataKey="hour"
                      interval={0}
                      tick={{
                        fontSize: 10,
                        fill: '#64748b',
                      }}
                      tickMargin={4}
                      axisLine={{
                        stroke: '#94a3b8',
                        strokeWidth: 1,
                      }}
                      tickLine={false}
                      height={30}
                      label={{
                        value: 'Hour',
                        position: 'insideBottom',
                        offset: -5,
                        style: {
                          fontSize: 11,
                          fontWeight: 500,
                        },
                      }}
                    />

                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]}
                      interval={0}
                      width={30}
                      tick={{
                        fontSize: 11,
                        fill: '#64748b',
                      }}
                      tickMargin={8}
                      tickLine={false}
                      axisLine={{
                        stroke: '#cbd5e1',
                        strokeWidth: 1,
                      }}
                      label={{
                        value: 'Temperature & Humidity',
                        angle: -90,
                        position: 'insideLeft',
                        dx: -25,
                        style: {
                          fontSize: 11,
                        },
                      }}
                    />

                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #ddd',
                        fontSize: '12px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="temperature"
                      stroke="#ef233c"
                      strokeWidth={3}
                      dot={false}
                      connectNulls
                    />

                    <Line
                      type="monotone"
                      dataKey="humidity"
                      stroke="#eab308"
                      strokeWidth={3}
                      dot={false}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* WEEKLY */}
          <div className="col-span-12 xl:col-span-4">
            <div
              className="
bg-white
dark:bg-[#1A1A1A] 
rounded-3xl
shadow-md
h-[490px]
lg:h-[490px]
p-5
flex flex-col
"
            >
              <div className="flex justify-between mb-5">
                <h3 className="font-semibold text-[#ED1C24]">
                  Weekly Temperature & Humidity Trend
                </h3>

                <span
                  className="
text-xs
bg-gray-100
dark:bg-[#1A1A1A] 
rounded-full
px-3 py-1
"
                >
                  7 Days
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-red-50 rounded-2xl px-4 py-3 flex items-center justify-between ">
                  <p className="text-sm text-gray-500">Avg Temp</p>
                  <h3 className="text-2xl font-bold text-[#ED1C24]">
                    {weeklyAverage.temp}°
                  </h3>
                </div>

                <div className="bg-yellow-50 rounded-2xl px-4 py-3 flex items-center justify-between">
                  <p className="text-sm text-gray-500">Avg Hum</p>
                  <h3 className="text-2xl font-bold text-[#c89a00]">
                    {weeklyAverage.hum}%
                  </h3>
                </div>
              </div>

              <div
                className="
grid grid-cols-3
text-xs
font-semibold
border-b
pb-3 mb-3
"
              >
                <div>Day</div>
                <div className="text-center">Temp</div>
                <div className="text-right">Hum</div>
              </div>

              <div className="flex-1 space-y-2">
                {monthlyBarData.map((d, i) => (
                  <div
                    key={i}
                    className="
grid grid-cols-3
py-2
text-sm
px-2
rounded-xl
hover:bg-gray-50
dark:hover:bg-[#242424]
"
                  >
                    <div>{d.name ?? d.day}</div>

                    <div className="text-center font-medium text-[#ED1C24]">
                      {d.temperature ?? d.temp}°
                    </div>

                    <div className="text-right font-medium text-[#c89a00]">
                      {d.humidity ?? d.hum}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:p-2">
          {/* Single Device */}
          {dashboardOptions.singleDevice && (
            <div className="w-full">
              <div
                className="
    w-full
    min-w-0
    bg-white
    dark:bg-[#1A1A1A]
    rounded-2xl
    shadow-md
    p-5
    sm:p-6
    min-h-[292px]
  "
              >
                <div className="flex flex-wrap items-center justify-between mb-4">
                  <h3 className="font-semibold text-[#ED1C24] dark:text-[#ffffff] ">
                    Zone live status{' '}
                  </h3>
                  <select
                    value={zoneDeviceId || ''}
                    onChange={(e) => setZoneDeviceId(e.target.value)}
                    className="text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#ed1c2396] focus:border-transparent"
                  >
                    {deviceList.length > 0 ? (
                      deviceList.map((dev) => (
                        <option key={dev.id} value={dev.device_id}>
                          {dev.name
                            ? dev.name.replace('device_', 'Device ')
                            : `Device ${dev.device_id}`}
                        </option>
                      ))
                    ) : (
                      <option disabled>No active devices</option>
                    )}
                  </select>
                </div>

                {deviceData ? (
                  <>
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                      <div className="flex-shrink-0">
                        <div className="text-7xl font-bold text-gray-900 dark:text-[#ffffff]">
                          {deviceData.temperature}
                          <span className="text-xl align-top">°</span>
                        </div>
                      </div>
                      <div className="flex-1 space-y-4 pt-2">
                        <div className="flex">
                          <span className="text-[14px] text-gray-600 dark:text-[#ffffff] w-20">
                            Battery
                          </span>
                          <span className="text-[14px] font-medium text-gray-900 dark:text-[#ffffff]">
                            = {deviceData.battery}%
                          </span>
                        </div>
                        <div className="flex">
                          <span className="text-[14px] text-gray-600 w-20 dark:text-[#ffffff]">
                            Humidity
                          </span>
                          <span className="text-[14px] font-medium text-gray-900 dark:text-[#ffffff]">
                            = {deviceData.humidity}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-gray-100">
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Current condition
                      </p>

                      {deviceData.status === 'online' ? (
                        <div className="mt-2">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>

                            <span className="text-sm font-semibold text-green-600">
                              Normal
                            </span>
                          </div>

                          <p className="text-xs text-gray-500 mt-1">
                            Device is communicating normally.
                          </p>

                          <p className="text-xs text-gray-400 mt-1">
                            Live sensor data is being received.
                          </p>
                        </div>
                      ) : (
                        <div className="mt-2">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>

                            <span className="text-sm font-semibold text-red-600">
                              Offline
                            </span>
                          </div>

                          <p className="text-xs text-gray-500 mt-1">
                            Device is not communicating.
                          </p>

                          <p className="text-xs text-gray-400 mt-1">
                            No sensor data has been received recently.
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-[180px] text-sm text-gray-500">
                    No data available
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bar Chart */}
          {dashboardOptions.barChart && (
            <div className="w-full">
              <div className="w-full h-auto xl:h-[292px] bg-white dark:bg-[#1A1A1A]  rounded-[22px] shadow-md p-6">
                <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                  <h3 className="font-semibold text-[#ED1C24] dark:text-[#ffffff]">
                    Weekly Average
                  </h3>

                  <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-[#ED1C24]"></span>
                      <span className="text-xs">Temperature</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-[#FFC107]"></span>
                      <span className="text-xs">Humidity</span>
                    </div>
                  </div>
                </div>

                <div className="w-full h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={monthlyBarData}
                      barCategoryGap="30%"
                      margin={{ top: 10, right: 10, left: -30, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#f0f0f0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#9ca3af', fontSize: 10 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#9ca3af', fontSize: 10 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#fff',
                          border: '1px solid #e5e7eb',
                          borderRadius: '8px',
                          padding: '8px 12px',
                        }}
                      />
                      <Bar
                        dataKey="temperature"
                        fill="#ED1C24"
                        radius={[12, 12, 0, 0]}
                        barSize={18}
                      />

                      <Bar
                        dataKey="humidity"
                        fill="#FFC107"
                        radius={[12, 12, 0, 0]}
                        barSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* Pie Chart */}
          {dashboardOptions.pieChart && (
            <div className="w-full ">
              <div className="w-full h-auto xl:h-[292px] bg-white dark:bg-[#1A1A1A]  rounded-2xl p-6 shadow-md">
                <div className="flex flex-wrap items-center justify-between mb-1">
                  <h3 className="font-semibold text-[14px] text-[#ED1C24] dark:text-[#ffffff]">
                    Average Temperature & Humidity
                  </h3>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8">
                  <div className="flex flex-col justify-center space-y-4 mt-4 sm:mt-20">
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-[#ED1C24] rounded-full"></div>
                      <div>
                        <div className="text-xs text-slate-500 dark:text-[#ffffff]">
                          Temperature
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-[#FFC107] rounded-full"></div>
                      <div>
                        <div className="text-xs text-slate-500 dark:text-[#ffffff]">
                          Humidity
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 flex items-center justify-center relative">
                    {loading ? (
                      <div className="animate-pulse text-gray-400 text-sm text-center">
                        Loading data...
                      </div>
                    ) : pieChartData?.length > 0 ? (
                      <PieChart
                        width={200}
                        height={200}
                        series={[
                          {
                            innerRadius: 45,
                            outerRadius: 95,
                            paddingAngle: 2,
                            cornerRadius: 4,
                            strokeWidth: 0,
                            stroke: 'none',
                            data: pieChartData.map((item) => ({
                              id: item.id,
                              value: item.value,
                              color: item.color,
                            })),
                          },
                        ]}
                        slotProps={{
                          legend: { hidden: true },
                          root: { sx: { backgroundColor: 'transparent' } },
                        }}
                      />
                    ) : (
                      <p className="text-sm text-slate-400">
                        No data available
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
