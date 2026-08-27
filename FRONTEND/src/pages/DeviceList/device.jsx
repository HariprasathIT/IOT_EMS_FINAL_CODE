import { useState, useEffect } from 'react';
import { ChevronLeft, Trash2, Pencil, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import { Modal, Box } from '@mui/material';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import { toast } from 'react-toastify';
import API from '../../services/api';

const DEVICES_PER_PAGE = 12;

export default function DeviceList() {

  const [devices, setDevices] = useState([]); // ✅ FIRST

  const [currentPage, setCurrentPage] = useState(1);
  const [editDevice, setEditDevice] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    location: '',
  });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const totalPages = Math.ceil(devices.length / DEVICES_PER_PAGE);

  const startIndex = (currentPage - 1) * DEVICES_PER_PAGE;

  const currentDevices = devices.slice(
    startIndex,
    startIndex + DEVICES_PER_PAGE
  );

  const handleEdit = device => {
    setEditDevice(device);
    setEditForm({
      name: device.name,
      location: device.location,
    });
  };

  // ✅ LOCAL UPDATE
  const handleUpdate = async () => {
    try {
      await API.put(`/devices/${editDevice.id}`, {
        name: editForm.name,
        location: editForm.location,
      });

      toast.success('Device updated');
      setEditDevice(null);
      fetchDevices();
    } catch (err) {
      toast.error('Update failed');
    }
  };

  // ✅ LOCAL DELETE
  const handleDelete = async () => {
    try {
      await API.delete(`/devices/${deleteTarget.id}`);

      toast.success('Device deleted');
      setDeleteTarget(null);
      fetchDevices();
    } catch (err) {
      toast.error('Delete failed');
    }
  };


  const [deviceStates, setDeviceStates] = useState({});

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('deviceStates')) || {};
    const initial = {};

    devices.forEach(d => {
      initial[d.id] = saved[d.id] ?? true;
    });

    setDeviceStates(initial);
  }, [devices]);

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


  const fetchDevices = async () => {
    try {
      const res = await API.get('/devices');
      setDevices(res.data.devices);
    } catch (error) {
      toast.error('Failed to load devices');
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);


  return (
    <div className=" flex flex-col">
      <div className="flex items-center justify-between mb-7">
        <h6 className="text-[16px] font-bold text-[#000] dark:text-[#ffffff] ml-1">
          All Devices
        </h6>

        <AddDeviceModal setDevices={setDevices} devices={devices} />
      </div>

      <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
        {currentDevices.map((device) => (
          <div
            key={device.id}
            className="p-5 rounded-2xl bg-white dark:bg-[#1A1A1A] dark:text-gray-300 hover:shadow-xl border border-gray-200 dark:border-white/10 transition"
          >
            {/* 1️⃣ HEADER */}
            <div className="flex justify-between items-center pb-2 border-b border-gray-200 dark:border-white/10">
              <h6 className="font-bold text-[18px]">Zone {device.device_id}</h6>

              <div className="flex gap-2">
                <button
                  onClick={() => handleEdit(device)}
                  className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-white/10 transition"
                >
                  <Pencil size={16} />
                </button>

                <button
                  onClick={() => setDeleteTarget(device)}
                  className="p-1.5 rounded-md hover:bg-red-100 dark:hover:bg-red-500/20 text-red-500 transition"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {/* 2️⃣ NAME & LOCATION */}
            <div className="mt-3 text-sm font-semibold space-y-1">
              <p>Name: {device.name}</p>
              <p>Location: {device.location}</p>
            </div>

            {/* 3️⃣ STATUS WITH BG */}
            <div
              className={`mt-3 inline-block px-3 py-1 rounded-md text-[12px] font-medium ${
                device.status === 'online'
                  ? 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400'
                  : 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'
              }`}
            >
              ● {device.status}
            </div>

            {/* 4️⃣ CONTROL */}
            <div className="mt-5 pt-3 border-t border-gray-200 dark:border-white/10 flex justify-between items-center">
              <span className="text-sm text-gray-500">Control</span>

              <ToggleSwitch
                deviceId={device.id}
                isOn={deviceStates[device.id]}
                onChange={handleToggle}
              />
            </div>
          </div>
        ))}
      </div>

      {/* EDIT MODAL */}
      <Modal open={!!editDevice} onClose={() => setEditDevice(null)}>
        <Box
          sx={modalStyle}
          className="bg-white dark:bg-[#1A1A1A] text-black dark:text-white relative"
        >
          <button
            onClick={() => setEditDevice(null)}
            className="absolute right-4 top-4"
          >
            <X />
          </button>

          <h2 className="text-xl font-bold text-center mb-6">Edit Device</h2>

          <input
            value={editForm.name}
            onChange={(e) =>
              setEditForm({
                ...editForm,
                name: e.target.value,
              })
            }
            placeholder="Device Name"
            className="w-full mb-3 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
          />

          <input
            value={editForm.location}
            onChange={(e) =>
              setEditForm({
                ...editForm,
                location: e.target.value,
              })
            }
            placeholder="Location"
            className="w-full mb-3 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
          />

          <div className="flex gap-3">
            <button
              onClick={handleUpdate}
              className="flex-1 py-2 bg-[#ED1C24] text-white rounded-lg"
            >
              Update
            </button>

            <button
              onClick={() => setEditDevice(null)}
              className="flex-1 py-2 border rounded-lg"
            >
              Cancel
            </button>
          </div>
        </Box>
      </Modal>

      {/* DELETE MODAL */}
      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <Box sx={modalStyle}>
          <h3 className="text-lg font-bold mb-4 text-center">Delete Device</h3>

          <p className="text-center mb-6">
            Are you sure want to delete this device?
          </p>

          <div className="flex gap-3">
            <button
              className="flex-1 py-2 border rounded-lg"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>

            <button
              className="flex-1 py-2 bg-red-600 text-white rounded-lg"
              onClick={handleDelete}
            >
              Delete
            </button>
          </div>
        </Box>
      </Modal>

      {totalPages > 1 && (
        <Stack sx={{ alignItems: 'center', mt: 6 }}>
          <Pagination
            count={totalPages}
            page={currentPage}
            onChange={(_, p) => setCurrentPage(p)}
          />
        </Stack>
      )}
    </div>
  );
}

/* ADD DEVICE MODAL */
function AddDeviceModal({ setDevices, devices }) {
  const [open, setOpen] = useState(false);
  const [activeIds, setActiveIds] = useState([]);

  const [formData, setFormData] = useState({
    id: '',
    name: '',
    location: '',
  });

  const handleSave = async () => {
    if (!formData.id || !formData.name || !formData.location) {
      toast.warning('All fields required');
      return;
    }

    try {
      await API.post('/devices/add', {
        device_id: formData.id,
        name: formData.name,
        location: formData.location,
      });

      toast.success('Device added');

      setFormData({
        id: '',
        name: '',
        location: '',
      });

      setOpen(false);

      window.location.reload(); // simple refresh (we optimize later)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Add failed');
    }
  };


  useEffect(() => {
    fetchIds();
  }, []);

  const fetchIds = async () => {
    try {
      const res = await API.get('/devices/active-ids');
      setActiveIds(res.data.activeIds);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="px-6 py-2 rounded-lg bg-[#ED1C24] text-white text-[14px]"
      >
        Add Device
      </button>

      <Modal open={open} onClose={() => setOpen(false)}>
        <Box sx={modalStyle} className="bg-white dark:bg-[#1A1A1A] text-black dark:text-white relative">
          <h2 className="text-xl font-bold text-center mb-6 text-[14px]">Add Device</h2>

          <TextField
            select
            fullWidth
            value={formData.id}
            onChange={(e) =>
              setFormData({
                ...formData,
                id: e.target.value,
              })
            }
            size="small"
            className="mb-3"
          >
            {activeIds.map((id) => (
              <MenuItem key={id} value={id}>
                Device {id}
              </MenuItem>
            ))}
          </TextField>
          <input
            placeholder="Device Name"
            value={formData.name}
            onChange={e =>
              setFormData({
                ...formData,
                name: e.target.value,
              })
            }
            className="w-full mb-3 px-3 py-2 mt-3 border rounded-lg dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600 focus:outline-none"
          />

          <input
            placeholder="Location"
            value={formData.location}
            onChange={e =>
              setFormData({
                ...formData,
                location: e.target.value,
              })
            }
            className="w-full mb-3 px-3 py-2 mt-3 border rounded-lg dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600 focus:outline-none"

          />

          <div className="flex gap-3">
            <button
              onClick={handleSave}
              className="flex-1 py-2 bg-[#ED1C24] text-white rounded-lg "
            >
              Save
            </button>

            <button
              onClick={() => setOpen(false)}
              className="flex-1 py-2 border rounded-lg"
            >
              Cancel
            </button>
          </div>
        </Box>
      </Modal>
    </>
  );
}

const modalStyle = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: 420,
  p: 4,
  borderRadius: 3,
  bgcolor: '#fff',
};


function ToggleSwitch({ deviceId, isOn, onChange }) {
  return (
    <label className="flex cursor-pointer items-center">
      <div className="relative">
        <input
          type="checkbox"
          checked={isOn}
          onChange={() => onChange(deviceId)}
          className="sr-only"
        />

        <div
          className={`h-[32px] w-[64px] rounded-full transition ${isOn ? 'bg-[#DEAF11]' : 'bg-[#BBC0C7]'
            }`}
        >
          <span
            className={`absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-semibold ${isOn ? 'text-white' : 'opacity-0'
              }`}
          >
            On
          </span>

          <span
            className={`absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-semibold ${!isOn ? 'text-gray-600' : 'opacity-0'
              }`}
          >
            Off
          </span>
        </div>

        <div
          className={`absolute top-1 h-[24px] w-[24px] rounded-full bg-white shadow-md transition ${isOn ? 'translate-x-[2.3rem]' : 'translate-x-1'
            }`}
        />
      </div>
    </label>
  );
}

