import React, { useEffect } from 'react';
import { Bell, Moon, Sun, Menu, ChevronDown } from 'lucide-react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogContentText,
    DialogActions,
    Button
} from '@mui/material';
import { useNavigate } from 'react-router-dom';


export default function Header({ toggleSidebar, theme, setTheme }) {

    // THEME

    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }

        localStorage.setItem('theme', theme);
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
    };


    const navigate = useNavigate();
    const [logoutPopup, setLogoutPopup] = React.useState(false);

    const handleLogoutClick = () => setLogoutPopup(true);

    const confirmLogout = () => {
        setLogoutPopup(false);

        localStorage.removeItem('authToken');
        localStorage.removeItem('token_expiry');
        localStorage.removeItem('userRole');
        localStorage.removeItem('username');
        sessionStorage.clear();

        navigate('/login');
    };
    const username = localStorage.getItem('username') || "User";
    const initial = username.charAt(0).toUpperCase();

    return (
      <>
        <div
          className={`w-full flex items-center justify-between p-5 border-b backdrop-blur-md
                       ${
                         theme === 'dark'
                           ? 'bg-[#1A1A1A] text-white border-white/10'
                           : 'bg-[#FAFAFA] text-black border-gray-200'
                       }
  `}
        >
          {/* LEFT */}
          {/* LEFT */}
          <div className="flex items-center gap-4">
            <button
              onClick={toggleSidebar}
              className="w-11 h-11 flex items-center justify-center rounded-[5px] border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition"
            >
              <svg
                width="16"
                height="12"
                viewBox="0 0 16 12"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M0.583252 1C0.583252 0.585788 0.919038 0.25 1.33325 0.25H14.6666C15.0808 0.25 15.4166 0.585786 15.4166 1C15.4166 1.41421 15.0808 1.75 14.6666 1.75L1.33325 1.75C0.919038 1.75 0.583252 1.41422 0.583252 1ZM0.583252 11C0.583252 10.5858 0.919038 10.25 1.33325 10.25L14.6666 10.25C15.0808 10.25 15.4166 10.5858 15.4166 11C15.4166 11.4142 15.0808 11.75 14.6666 11.75L1.33325 11.75C0.919038 11.75 0.583252 11.4142 0.583252 11ZM1.33325 5.25C0.919038 5.25 0.583252 5.58579 0.583252 6C0.583252 6.41421 0.919038 6.75 1.33325 6.75L7.99992 6.75C8.41413 6.75 8.74992 6.41421 8.74992 6C8.74992 5.58579 8.41413 5.25 7.99992 5.25L1.33325 5.25Z"
                  fill="currentColor"
                />
              </svg>
            </button>

            {/* EMS Title */}
            <div className="flex flex-col">
              <h1
                className={`text-lg md:text-xl font-bold tracking-tight ${
                  theme === 'dark' ? 'text-white' : 'text-gray-900'
                }`}
              >
                Environmental Management System
              </h1>
              <span
                className={`text-xs ${
                  theme === 'dark' ? 'text-gray-400' : 'text-gray-500'
                }`}
              >
                EMS Dashboard
              </span>
            </div>
          </div>

          {/* RIGHT */}
          <div className="flex items-center gap-3">
            {/* THEME */}
            <button
              onClick={toggleTheme}
              className="w-11 h-11 flex items-center justify-center rounded-full border border-gray-200 dark:border-white/10 hover:bg-gray-100 dark:hover:bg-white/10 transition"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* USER / LOGOUT */}
            <div
              onClick={handleLogoutClick}
              className="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10 transition"
            >
              <div className="w-9 h-9 flex items-center justify-center rounded-full bg-gray-300 text-sm font-semibold">
                {initial}
              </div>

              <span className="text-sm font-medium whitespace-nowrap">
                {username}
              </span>

              <ChevronDown size={16} className="opacity-60" />
            </div>
          </div>
        </div>

        {/* 🔴 LOGOUT POPUP */}
        <Dialog
          open={logoutPopup}
          onClose={() => setLogoutPopup(false)}
          PaperProps={{
            sx: {
              backgroundColor: '#FFF',
              borderRadius: '16px',
              padding: '10px 20px',
              minWidth: '350px',
              textAlign: 'center',
            },
          }}
        >
          <DialogTitle
            sx={{
              fontSize: '20px',
              fontWeight: '700',
              color: '#ED1C24',
              textAlign: 'center',
              pb: 0,
            }}
          >
            Confirm Logout
          </DialogTitle>

          <DialogContent>
            <DialogContentText
              sx={{
                color: '#000',
                fontSize: '16px',
                fontWeight: '500',
                mt: 1,
              }}
            >
              Are you sure you want to logout?
            </DialogContentText>
          </DialogContent>

          <DialogActions sx={{ justifyContent: 'center', mb: 1 }}>
            <Button
              onClick={() => setLogoutPopup(false)}
              variant="outlined"
              sx={{
                borderColor: '#ED1C24',
                color: '#ED1C24',
                px: 3,
                fontWeight: 600,
                borderRadius: '25px',
              }}
            >
              No
            </Button>

            <Button
              onClick={confirmLogout}
              variant="contained"
              sx={{
                backgroundColor: '#ED1C24',
                color: '#FFF',
                px: 3,
                fontWeight: 600,
                borderRadius: '25px',
              }}
            >
              Yes, Logout
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
}