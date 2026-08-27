require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');

const db = require('./config/db');
const analyticsRoutes = require('./routes/analyticsRoutes');
const deviceRoutes = require('./routes/deviceRoutes');
const sensorRoutes = require('./routes/sensorRoutes');
const authRoutes = require('./routes/authRoutes');
const alertRoutes = require('./routes/alertRoutes');
const reportRoutes = require('./routes/reportRoutes');

const { initSocket } = require('./socket/socketHandler');

const startHeartbeatMonitor = require('./services/heartbeatMonitor');

const app = express();
const server = http.createServer(app);

/*
========================================
MIDDLEWARE
========================================
*/
app.use(
  cors({
    origin: '*',
  })
);
app.use(express.json());

/*
========================================
ROUTES
========================================
*/
app.use('/api/devices', deviceRoutes);
app.use('/api/sensors', sensorRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/reports', reportRoutes);

app.get('/api/test', (req, res) => {
  res.json({ message: 'API working' });
});

/*
========================================
FRONTEND BUILD SERVE
========================================
*/
const frontendPath = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendPath));

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(frontendPath, 'index.html'));
});

/*
========================================
SOCKET INIT
========================================
*/
global.io = initSocket(server);

/*
========================================
START SERVER
========================================
*/
const PORT = process.env.PORT || 5000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);

  require('./serial/serialManager');

  startHeartbeatMonitor();
});

server.on('error', err => {
  console.log('Server Error:', err.message);
});
