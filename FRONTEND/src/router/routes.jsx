import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';
import { useState, useEffect } from 'react';
import Loginform from '../pages/Auth/loginform.jsx';
import Dashboard from '../pages/Dashboard/Dashboard.jsx';
import ListPage from '../pages/Listpage/ListPage.jsx';
import DeviceList from '../pages/DeviceList/device.jsx';
import Settingspage from '../pages/Settings/settings.jsx';
import DeviceDetails from '../pages/Drivelist/DeviceDetails.jsx';
import MainLayout from '../components/layout/MainLayout.jsx';
import AlertSettings from '../pages/AlertSettings/AlertSettings.jsx';
import Datareports from '../pages/Datalogger/Datalogger.jsx';
import Usermanagement from '../pages/UserManagement/Usermanagement.jsx';

function ProtectedRoute({ children, allowedRoles = null }) {
  const token = localStorage.getItem('authToken');
  const userRole = localStorage.getItem('userRole');

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(userRole)) {
    return <Navigate to="/Overview" replace />;
  }

  return children;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  useEffect(() => {
    setIsAuthenticated(!!localStorage.getItem('authToken'));
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const expiry = localStorage.getItem('token_expiry');

    if (expiry && Date.now() > Number(expiry)) {
      localStorage.clear();
      window.location.href = '/login';
    }
  }, []);


  return (
    <Router>
      <Routes>

        {/* ROOT REDIRECT */}
        <Route
          path="/"
          element={
            isAuthenticated ? (
              <Navigate to="/Overview" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* PUBLIC */}
        <Route path="/login" element={<Loginform />} />

        {/* PROTECTED LAYOUT */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout theme={theme} setTheme={setTheme} />
            </ProtectedRoute>
          }
        >
          <Route path="/Overview" element={<Dashboard />} />
          <Route path="/list" element={<ListPage />} />
          <Route path="/device" element={<DeviceList />} />
          <Route path="/datareports" element={<Datareports />} />
          <Route
            path="/alert-settings"
            element={
              <ProtectedRoute requiredPermission="Alert Settings">
                <AlertSettings />
              </ProtectedRoute>
            }
          />

          <Route
            path="/user-management"
            element={
              <Usermanagement />
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute requiredPermission="Settings">
                <Settingspage setTheme={setTheme} />
              </ProtectedRoute>
            }
          />

          <Route path="/device/:id" element={<DeviceDetails />} />
        </Route>

      </Routes>
    </Router>
  );
}

