import { ArrowRight, ChevronLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import React, { useEffect, useState } from 'react';
import API from '../../services/api';
import socket from '../../services/socket';

export default function ListPage() {
  const navigate = useNavigate();

  const [devices, setDevices] = useState([]);

  const [stats, setStats] = useState({
    total: 0,
    online: 0,
    warning: 0,
    offline: 0,
  });

  // ---------------------------------------------------------
  // LOAD DEVICES
  // ---------------------------------------------------------
  useEffect(() => {
    loadDevices();
  }, []);

const loadDevices = async () => {
  try {
    const res = await API.get('/devices/status');

    console.log('📡 Device List:', res.data);

    const rows = res.data.devices || res.data || [];

    const mapped = rows.map((d) => ({
      id: d.device_id,

      device_id: d.device_id,

      name: d.name || `R${d.device_id}`,

      temperature: d.temperature ?? '--',

      humidity: d.humidity ?? '--',

      battery: d.battery ?? 0,

      status: d.status || 'offline',
    }));

    setDevices(mapped);
  } catch (e) {
    console.error('Device list error:', e);
  }
};

  // ---------------------------------------------------------
  // LIVE SOCKET UPDATES
  // ---------------------------------------------------------
  useEffect(() => {
    const handleSensorUpdate = (payload) => {
      console.log('📡 Device List sensor-update:', payload);

      setDevices((prev) =>
        prev.map((device) =>
          String(device.device_id) === String(payload.device_id)
            ? {
                ...device,
                temperature: payload.temperature ?? device.temperature,
                humidity: payload.humidity ?? device.humidity,
                battery: payload.battery ?? device.battery,
                status: 'online',
              }
            : device
        )
      );
    };

    const handleDeviceOffline = (data) => {
      console.log('🔴 Device List offline:', data);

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
      console.log('🟢 Device List online:', data);

      setDevices((prev) =>
        prev.map((device) =>
          String(device.device_id) === String(data.device_id)
            ? {
                ...device,
                status: 'online',
              }
            : device
        )
      );
    };

    socket.on('sensor-update', handleSensorUpdate);
    socket.on('device-offline', handleDeviceOffline);
    socket.on('device-online', handleDeviceOnline);

    return () => {
      socket.off('sensor-update', handleSensorUpdate);
      socket.off('device-offline', handleDeviceOffline);
      socket.off('device-online', handleDeviceOnline);
    };
  }, []);

  // ---------------------------------------------------------
  // UPDATE SUMMARY COUNTS
  // ---------------------------------------------------------
  useEffect(() => {
    setStats({
      total: devices.length,

      online: devices.filter((device) => device.status === 'online').length,

      warning: devices.filter((device) => device.status === 'warning').length,

      offline: devices.filter((device) => device.status === 'offline').length,
    });
  }, [devices]);

  // ---------------------------------------------------------
  // UI
  // ---------------------------------------------------------
  return (
    <div className="p-4 md:p-6 bg-[#f5f6fa] dark:bg-[#0D0D0DD9] min-h-screen">
      {/* =====================================================
          HEADER
      ===================================================== */}
      <div className="flex items-center justify-between mb-7">
        <Link to="/">
          <button
            className="
              p-2
              bg-white
              rounded-xl
              shadow
              dark:bg-[#ffffff50]
              hover:bg-gray-50
              transition
            "
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </Link>

        <h6 className="text-md font-bold">Device List</h6>
      </div>

      {/* =====================================================
          DESKTOP TABLE
      ===================================================== */}
      <div
        className="
          hidden
          lg:block
          bg-white
          dark:bg-[#0D0D0DD9]
          rounded-3xl
          shadow-md
          overflow-hidden
        "
      >
        {/* TABLE HEADER */}
        <div
          className="
            bg-[#ED1C24]
            text-white
            grid
            grid-cols-6
            px-6
            py-4
            font-semibold
            text-sm
          "
        >
          <div>ID</div>

          <div>Device Name</div>

          <div>Temp</div>

          <div>Humidity</div>

          <div>Battery</div>

          <div>View</div>
        </div>

        {/* TABLE ROWS */}
        {devices.map((device) => (
          <div
            key={device.device_id}
            className="
              grid
              grid-cols-6
              items-center
              px-6
              py-5
              border-b
              hover:bg-gray-50
              dark:hover:bg-white/5
              transition
              text-[14px]
            "
          >
            {/* ID */}
            <div className="font-semibold">{device.device_id}</div>

            {/* DEVICE NAME */}
            <div className="font-semibold">{device.name}</div>

            {/* TEMPERATURE */}
            <div>
              {device.temperature !== '--' ? `${device.temperature}°` : '--'}
            </div>

            {/* HUMIDITY */}
            <div>{device.humidity !== '--' ? `${device.humidity}%` : '--'}</div>

            {/* BATTERY */}
            <div>{device.battery}%</div>

            {/* VIEW */}
            <div>
              <button
                onClick={() => navigate(`/device/${device.device_id}`)}
                className="
                  bg-gray-100
                  hover:bg-yellow-500
                  dark:text-slate-900
                  dark:hover:text-white
                  p-2
                  rounded-xl
                  transition
                "
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* =====================================================
          MOBILE CARDS
      ===================================================== */}
      <div
        className="
          grid
          grid-cols-1
          md:grid-cols-2
          gap-5
          lg:hidden
        "
      >
        {devices.map((device) => (
          <div
            key={device.device_id}
            className="
              bg-white
              dark:bg-[#1A1A1A]
              rounded-3xl
              shadow-md
              p-6
            "
          >
            {/* DEVICE HEADER */}
            <div className="flex justify-between mb-5">
              <div>
                <p className="text-xs text-gray-400">
                  Device {device.device_id}
                </p>

                <h3 className="font-bold text-lg">{device.name}</h3>
              </div>
            </div>

            {/* DEVICE VALUES */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Temperature</p>

                <b>
                  {device.temperature !== '--'
                    ? `${device.temperature}°`
                    : '--'}
                </b>
              </div>

              <div>
                <p className="text-gray-500">Humidity</p>

                <b>{device.humidity !== '--' ? `${device.humidity}%` : '--'}</b>
              </div>

              <div>
                <p className="text-gray-500">Battery</p>

                <b>{device.battery}%</b>
              </div>
            </div>

            {/* VIEW BUTTON */}
            <button
              onClick={() => navigate(`/device/${device.device_id}`)}
              className="
                mt-5
                w-full
                bg-[#ED1C24]
                text-white
                rounded-xl
                py-2.5
                font-medium
                hover:bg-[#d71920]
                transition
              "
            >
              View Device
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
