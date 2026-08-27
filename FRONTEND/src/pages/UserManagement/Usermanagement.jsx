import { useState, useEffect } from 'react';
import { X, Pencil, Trash2 } from 'lucide-react';
import { Modal, Box } from '@mui/material';
import API from '../../services/api';
import { toast } from 'react-toastify';

export default function Usermanagement() {

  const [userData, setUserData] = useState({
    totalUsers: 0,
    users: []
  });

  useEffect(() => {
    fetchUsers();
  }, []);

  // Fetch
  const fetchUsers = async () => {
    try {
      const res = await API.get('/auth/users');
      setUserData(res.data);
    } catch (err) {
      console.error(err);

      const message =
        err.response?.data?.error || "Failed to fetch users";

      toast.error(message);
    }
  };

  const [editUser, setEditUser] = useState(null);
  const [deleteUser, setDeleteUser] = useState(null);

  // ADD
  const addUser = async (data) => {
    try {
      await API.post('/auth/users', data);

      toast.success("User added successfully");

      fetchUsers();
    } catch (err) {
      const message = err.response?.data?.error || "Failed to add user";
      toast.error(message);
    }
  };

  // UPDATE
  const updateUser = async (updated) => {
    try {
      await API.put(`/auth/users/${updated.id}`, updated);

      toast.success("User updated successfully");

      fetchUsers();
    } catch (err) {
      const message = err.response?.data?.error || "Update failed";
      toast.error(message);
    }
  };

  // DELETE
  const confirmDeleteUser = async () => {
    try {
      await API.delete(`/auth/users/${deleteUser.id}`);

      toast.success("User deleted successfully");

      fetchUsers();
      setDeleteUser(null);
    } catch (err) {
      const message = err.response?.data?.error || "Delete failed";
      toast.error(message);
    }
  };


  return (
    <div className="p-4 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <h6>All User</h6>
        <AddUserModal addUser={addUser} />
      </div>

      <div className="bg-white dark:bg-[#0D0D0DD9] rounded-3xl shadow-md overflow-hidden">

        {/* Header */}
        <div className="bg-[#ED1C24] text-white grid grid-cols-4 px-6 py-4 font-semibold text-sm">
          <div>Username</div>
          <div>Role</div>
          <div>Created At</div>
          <div>Actions</div>
        </div>

        {/* Body */}
        {userData.users.map(user => (
          <div
            key={user.id}
            className="grid grid-cols-4 items-center px-6 py-5 border-b  hover:bg-gray-50 dark:hover:bg-white/5 transition text-[14px]"
          >
            {/* Username */}
            <div className="font-semibold dark:text-white">
              {user.username}
            </div>

            {/* Role */}
            <div>
              <span className="px-3 py-1 rounded-full text-xs bg-gray-100 text-gray-700">
                {user.role}
              </span>
            </div>

            {/* Created At */}
            <div className="text-gray-500 text-sm">
              {new Date(user.created_at).toLocaleString()}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">

              <button
                onClick={() => setEditUser(user)}
                className="bg-gray-100 hover:bg-yellow-500 hover:text-white p-2 rounded-xl transition"
              >
                <Pencil size={16} />
              </button>

              <button
                onClick={() => setDeleteUser(user)}
                className="bg-gray-100 hover:bg-red-500 hover:text-white p-2 rounded-xl transition"
              >
                <Trash2 size={16} />
              </button>

            </div>
          </div>
        ))}
      </div>

      {editUser && (
        <EditUserModal
          user={editUser}
          updateUser={updateUser}
          onClose={() => setEditUser(null)}
        />
      )}

      {deleteUser && (
        <DeleteUserModal
          user={deleteUser}
          onClose={() => setDeleteUser(null)}
          onConfirm={confirmDeleteUser}
        />
      )}
    </div>
  );
}

/* ───────── ADD USER MODAL (SAME UI) ───────── */
function AddUserModal({ addUser }) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    role: 'USER',
    permissions: []   // ✅ ADD THIS
  });

  const handleSave = () => {
    if (!formData.username.trim() || !formData.password.trim()) {
      toast.error("Username and password required");
      return;
    }

    if (formData.role === "USER" && formData.permissions.length === 0) {
      toast.error("Select at least one permission");
      return;
    }

    addUser(formData);
    setOpen(false);
  };

  const handlePermissionChange = (permission) => {
    setFormData(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter(p => p !== permission)
        : [...prev.permissions, permission]
    }));
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="px-6 py-2 rounded-lg bg-[#ED1C24] text-white text-[14px] "
      >
        Add User
      </button>

      <Modal open={open} onClose={() => setOpen(false)}>
        <Box sx={modalStyle} className="bg-white dark:bg-[#1A1A1A] text-black dark:text-white relative">
          <button onClick={() => setOpen(false)} className="absolute right-4 top-4">
            <X />
          </button>

          <h2 className="text-xl font-bold text-center mb-6 text-[14px]">
            Add User
          </h2>

          <input
            type="text"
            placeholder="Username"
            value={formData.username}
            onChange={e => setFormData({ ...formData, username: e.target.value })}
            className="w-full mb-3 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
          />

          <input
            type="password"
            placeholder="Password"
            value={formData.password}
            onChange={e => setFormData({ ...formData, password: e.target.value })}
            className="w-full mb-3 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
          />

          <select
            value={formData.role}
            onChange={e => setFormData({ ...formData, role: e.target.value })}
            className="w-full mb-4 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
          >
            <option value="USER">USER</option>
            <option value="MASTER">MASTER</option>
          </select>

          {formData.role === "USER" && (
            <div className="space-y-2 mb-4">

              {["Overview", "Zone List", "Reports", "Alert Settings", "Settings"].map((item) => (
                <label key={item} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="accent-red-500 w-4 h-4"
                    checked={formData.permissions.includes(item)}   // ✅ bind state
                    onChange={() => handlePermissionChange(item)}   // ✅ update state
                  />
                  {item}
                </label>
              ))}

            </div>
          )}



          <div className="flex gap-3">
            <button
              onClick={handleSave}
              className="flex-1 py-2 bg-[#ED1C24] text-white rounded-lg text-[14px]"
            >
              Save
            </button>
            <button
              onClick={() => setOpen(false)}
              className="flex-1 py-2 border rounded-lg text-[14px]"
            >
              Cancel
            </button>
          </div>
        </Box>
      </Modal>
    </>
  );
}

/* ───────── EDIT USER MODAL (SAME UI) ───────── */
function EditUserModal({ user, updateUser, onClose }) {

  const [Editform, setEditform] = useState({
    username: user?.username || "",
    password: "",
    role: user?.role || "USER",
    permissions: user?.permissions || []
  });

  const handlePermissionChange = (permission) => {
    setEditform(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter(p => p !== permission)
        : [...prev.permissions, permission]
    }));
  };

  const handleUpdateUser = () => {
    updateUser({ ...Editform, id: user.id });
    onClose();
  };

  useEffect(() => {
  setEditform({
    username: user?.username || "",
    password: "",
    role: user?.role || "USER",
    permissions: user?.permissions
      ? typeof user.permissions === "string"
        ? JSON.parse(user.permissions)
        : user.permissions
      : []
  });
}, [user]);

  return (
    <Modal open onClose={onClose}>
      <Box sx={modalStyle} className="bg-white dark:bg-[#1A1A1A] text-black dark:text-white relative">
        <button onClick={onClose} className="absolute right-4 top-4">
          <X />
        </button>

        <h2 className="text-xl font-bold text-center mb-6 text-[14px]">
          Edit User
        </h2>

        <input
          type="text"
          value={Editform.username}
          onChange={e => setEditform({ ...Editform, username: e.target.value })}
          className="w-full mb-4 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
        />

        <input
          type="password"
          placeholder="New Password (optional)"
          value={Editform.password}
          onChange={e => setEditform({ ...Editform, password: e.target.value })}
          className="w-full mb-4 px-3 py-2 border rounded-lg text-[14px] 
bg-white text-black 
dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
        />

        <select
          value={Editform.role}
          onChange={e => setEditform({ ...Editform, role: e.target.value })}
          className="w-full mb-4 px-3 py-2 border rounded-lg text-[14px] 
  bg-white text-black 
  dark:bg-[#2A2A2A] dark:text-white dark:border-gray-600"
        >
          <option value="USER">USER</option>
          <option value="MASTER">MASTER</option>
        </select>

        {Editform.role === "USER" && (
          <div className="space-y-2 mb-4">

            {["Overview", "Zone List", "Reports", "Alert Settings", "Settings"].map((item) => (
              <label key={item} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-red-500 w-4 h-4"
                  checked={Editform.permissions.includes(item)}
                  onChange={() => handlePermissionChange(item)}
                />
                {item}
              </label>
            ))}

          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={handleUpdateUser}
            className="flex-1 py-2 bg-[#ED1C24] text-white rounded-lg text-[14px]"
          >
            Update
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2 border rounded-lg text-[14px]"
          >
            Cancel
          </button>
        </div>
      </Box>
    </Modal>
  );
}

/* ───────── DELETE MODAL (SAME UI) ───────── */
function DeleteUserModal({ user, onClose, onConfirm }) {
  return (
    <Modal open onClose={onClose}>
      <Box sx={modalStyle}>
        <button onClick={onClose} className="absolute right-4 top-4">
          <X />
        </button>

        <h2 className="text-lg font-bold mb-4">Delete User</h2>

        <p className="text-[14px] mb-6">
          Are you sure you want to delete <b>{user.username}</b>?
        </p>

        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            className="flex-1 py-2 bg-red-600 text-white rounded-lg text-[14px]"
          >
            Delete
          </button>
          <button
            onClick={onClose}
            className="flex-1 py-2 border rounded-lg text-[14px]"
          >
            Cancel
          </button>
        </div>
      </Box>
    </Modal>
  );
}

/* SAME MODAL STYLE */
const modalStyle = {
  position: 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: 420,
  p: 4,
  borderRadius: 3,
  bgcolor: '#fff'
};