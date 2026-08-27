import * as React from 'react';
import {
  Box,
  Drawer,
  CssBaseline,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  IconButton,
  Divider,
  Tooltip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Button,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import DevicesIcon from '@mui/icons-material/Devices';
import ListAltIcon from '@mui/icons-material/ListAlt';
import ThermostatIcon from '@mui/icons-material/Thermostat';
import AssessmentIcon from '@mui/icons-material/Assessment';
import SupportAgentIcon from '@mui/icons-material/SupportAgent';
import SettingsIcon from '@mui/icons-material/Settings';

import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import NotificationsActiveRoundedIcon from '@mui/icons-material/NotificationsActiveRounded';
import SettingsSuggestRoundedIcon from '@mui/icons-material/SettingsSuggestRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';

import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import ThermostatOutlinedIcon from '@mui/icons-material/ThermostatOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import LogoutIcon from '@mui/icons-material/Logout';

import { styled } from '@mui/material/styles';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import WhiteLogo from '../../assets/LOGOS/Nystai-normal-logo-1.svg';
import DarkLogo from '../../assets/LOGOS/Nystai-normal-logo-2.svg';
import closelogo from '../../assets/LOGOS/closelogo-normal.svg';
import closelogodark from '../../assets/LOGOS/closelogo-fullwhite.svg';

import Battery60OutlinedIcon from '@mui/icons-material/Battery60Outlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import { OctagonAlert, UserRoundPlus } from 'lucide-react';

const drawerWidth = 240;

const openedMixin = theme => ({
  width: drawerWidth,
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen,
  }),
  overflowX: 'hidden',
});

const closedMixin = theme => ({
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  overflowX: 'hidden',
  width: `75px`,
});

const DrawerHeader = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: theme.spacing(0, 1),
  ...theme.mixins.toolbar,
}));

const StyledDrawer = styled(Drawer)(({ theme, open, appTheme }) => ({
  width: drawerWidth,
  flexShrink: 0,
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',

  ...(open && {
    ...openedMixin(theme),
    '& .MuiDrawer-paper': openedMixin(theme),
  }),

  ...(!open && {
    ...closedMixin(theme),
    '& .MuiDrawer-paper': closedMixin(theme),
  }),

  '& .MuiDrawer-paper': {
    backgroundColor: appTheme === 'dark' ? '#1A1A1A' : '#FAFAFA',

    overflowX: 'hidden',
    overflowY: 'hidden',

    color: '#000',
  },
}));

const allMenuItems = [
  {
    text: 'Overview',
    icon: <DashboardRoundedIcon />,
    path: '/Overview',
  },
  {
    text: 'Zone List',
    icon: <ViewListRoundedIcon />,
    path: '/List',
  },
  {
    text: 'Reports',
    icon: <DescriptionRoundedIcon />,
    path: '/datareports',
  },
  {
    text: 'Alert Settings',
    icon: <NotificationsActiveRoundedIcon />,
    path: '/alert-settings',
    role: 'MASTER',
  },
  {
    text: 'Settings',
    icon: <SettingsSuggestRoundedIcon />,
    path: '/settings',
    role: 'MASTER',
  },
];

export default function Sidebar({ appTheme = 'light', open }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [logoutPopup, setLogoutPopup] = React.useState(false);

  const isDark = appTheme === 'dark';

  const permissions = JSON.parse(localStorage.getItem('permissions') || "[]");

  const menuItems = allMenuItems.filter(item => {
    // MASTER → show all
    if (permissions.includes("ALL")) return true;

    // USER → show only selected permissions
    return permissions.includes(item.text);
  });

  const handleLogoutClick = () => setLogoutPopup(true);

  const confirmLogout = () => {
    setLogoutPopup(false);

    // CLEAR ANY LOCAL USER DATA IF ANY
    localStorage.removeItem('authToken');
    localStorage.removeItem('token_expiry');
    localStorage.removeItem('userRole');
    localStorage.removeItem('username');
    sessionStorage.clear();

    navigate('/login');
  };

  return (
    <Box
      sx={{
        display: 'flex',
        height: '100vh',
        width: 'auto',
        overflow: 'hidden',
      }}
    >
      {' '}
      <CssBaseline />
      <StyledDrawer variant="permanent" open={open} appTheme={appTheme}>
        {/* LOGO */}
        <DrawerHeader
          sx={{
            color: isDark ? '#000' : '#000',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: open ? 1 : 2,
            borderRadius: '0 0 20px 20px',
            // py: '8px',
            backdropFilter: isDark ? 'blur(10px)' : 'none',
          }}
        >
          {open ? (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mx: 'auto',
              }}
            >
              <img
                src={isDark ? DarkLogo : WhiteLogo}
                alt="logo"
                style={{
                  width: '90%',
                  height: '81px',
                  marginTop: '10px',
                }}
              />
            </Box>
          ) : (
            <Box
              sx={{
                mx: 'auto',
                display: 'flex',
                justifyContent: 'center',
                height: "88px"
              }}
            >
              <img
                src={isDark ? closelogodark : closelogo}
                alt="triangle"
                style={{
                  width: '50px',
                }}
              />
            </Box>
          )}
        </DrawerHeader>

        <Divider sx={{ borderColor: 'rgba(255,255,255,0.12)' }} />

        {/* TOP MENU ITEMS */}
        <List
          sx={{
            px: 1.2,
            py: 2,
            flexGrow: 1,
            overflow: 'hidden',
          }}
        >
          {menuItems.map(item => {
            const isActive = location.pathname === item.path;

            return (
              <Tooltip
                key={item.text}
                title={!open ? item.text : ''}
                placement="right"
              >
                <ListItem
                  button
                  component={Link}
                  to={item.path}
                  sx={{
                    height: 50,
                    mb: 1,
                    px: open ? 2 : 1,
                    borderRadius: '14px',
                    justifyContent: open ? 'flex-start' : 'center',
                    position: 'relative',
                    overflow: 'hidden',

                    background: isActive
                      ? 'linear-gradient(135deg,#ED1C24,#ff4550)'
                      : 'transparent',
                    color: isActive ? '#fff' : '#5c5c5c',

                    transition: 'all .28s ease',

                    boxShadow: isActive
                      ? '0 6px 18px rgba(237,28,36,.22)'
                      : 'none',

                    '&:hover': {
                      backgroundColor: isActive ? '#ED1C24' : '#f2f4f7',

                      color: isActive ? '#fff' : '#111',

                      transform: 'translateX(2px)',
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 'auto',
                      mr: open ? 1.8 : 0,
                      color: isActive ? '#fff' : '#666',

                      transition: '.25s',

                      '& svg': {
                        fontSize: 22,
                      },
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>

                  {open && (
                    <ListItemText
                      primary={item.text}
                      primaryTypographyProps={{
                        fontSize: '14px',
                        fontWeight: isActive ? 600 : 500,
                        letterSpacing: '.2px',
                      }}
                    />
                  )}
                </ListItem>
              </Tooltip>
            );
          })}
        </List>

        {/* LOGOUT BUTTON AT BOTTOM */}
        <Divider sx={{ borderColor: 'rgba(255,255,255,0.2)' }} />

        <Tooltip title={!open ? 'Logout' : ''} placement="right">
          <ListItem
            button
            onClick={handleLogoutClick}
            sx={{
              color: '#000',
              backgroundColor: '#FAFAFA',
              justifyContent: open ? 'flex-start' : 'center',
              px: open ? 2 : 1,
              borderRadius: '14px',
              mx: 1.2,
              height: 50,
              border: 'none',
              background: 'transparent',
              transition: '0.3s',

              '&:hover': {
                background: '#f2f4f7',
                color: '#111',
              },

              '&:hover .MuiListItemIcon-root': {
                color: '#fff',
              },

              cursor: 'pointer',
            }}
          >
            <ListItemIcon
              sx={{
                color: '#ED1C24',
                minWidth: 'auto',
                mr: open ? 1.5 : 0,
                transition: '0.3s',
              }}
            >
              <LogoutIcon />
            </ListItemIcon>

            {open && (
              <ListItemText
                primary="Logout"
                primaryTypographyProps={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#000',
                }}
              />
            )}
          </ListItem>
        </Tooltip>
      </StyledDrawer>
      {/* LOGOUT CONFIRMATION POPUP */}
      <Dialog
        open={logoutPopup}
        onClose={() => setLogoutPopup(false)}
        PaperProps={{
          sx: {
            backgroundColor: '#FFf',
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
              mt: 'auto',
              mb: 2,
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
              '&:hover': {
                borderColor: '#b1121b',
                backgroundColor: 'rgba(237,28,36,0.1)',
              },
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
            autoFocus
          >
            Yes, Logout
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
