import React, { useState, useEffect } from 'react'; // ✅ ADD useState
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Header from './Header.jsx';
import NightBg from '../../assets/IMAGES/night-bg.jpg';
import GlobalAlert from './GlobalAlert.jsx';


export default function MainLayout({ theme, setTheme }) {
  const [open, setOpen] = useState(false);

  const toggleSidebar = () => setOpen(prev => !prev);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    localStorage.setItem('theme', theme);
  }, [theme]);

  return (
    <div className={`flex min-h-screen ${theme === 'dark' ? 'relative' : ''}`}>
      {/* GLOBAL ALERT */}
      <GlobalAlert />

      {/* DARK MODE BACKGROUND */}
      {theme === 'dark' && (
        <>
          <div
            className="absolute inset-0 bg-cover bg-center z-0"
            style={{ backgroundImage: `url(${NightBg})` }}
          />
          <div className="absolute inset-0 bg-black/70 z-0" />
        </>
      )}

      {/* ✅ SIDEBAR WITH CONTROL */}
      <Sidebar appTheme={theme} open={open} />

      {/* RIGHT SIDE */}
      <div className="flex flex-col flex-1 relative z-10 h-screen overflow-hidden">
        {/* ✅ HEADER CONTROLS SIDEBAR */}
        <div className="sticky top-0 z-20">
          <Header
            theme={theme}
            setTheme={setTheme}
            toggleSidebar={toggleSidebar}
          />
        </div>

        {/* MAIN CONTENT */}
        <main
          className="
            flex-1 p-4 overflow-y-auto
            bg-[#f5f5f5] dark:bg-transparent
            text-black dark:text-white
          "
        >
          <Outlet context={{ theme }} />
        </main>
      </div>
    </div>
  );
}
