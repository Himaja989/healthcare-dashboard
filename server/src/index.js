require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 200,
  message: { success: false, message: 'Too many requests, please try again later.' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many login attempts, please try again later.' }
});

app.use('/api/', limiter);
app.use('/api/auth/login', authLimiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() });
});

// API Routes
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/patients',     require('./routes/patients'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/resources',    require('./routes/resources'));
app.use('/api/reports',      require('./routes/reports'));
app.use('/api/doctors',      require('./routes/doctors'));
app.use('/api/billing',      require('./routes/billing'));
app.use('/api/lab',          require('./routes/lab'));
app.use('/api/pharmacy',     require('./routes/pharmacy'));
app.use('/api/icu',          require('./routes/icu'));
app.use('/api/ot',           require('./routes/ot'));

// Departments (simple read-only list used by forms)
const { authenticate } = require('./middleware/auth');
const { query: dbQuery } = require('./db');
app.get('/api/departments', authenticate, async (req, res, next) => {
  try {
    const result = await dbQuery('SELECT id, name, code FROM departments ORDER BY name');
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
});

// Notifications feed
app.get('/api/notifications', authenticate, async (req, res, next) => {
  try {
    const notifications = [];

    // Critical patients currently admitted
    const critical = await dbQuery(`
      SELECT p.first_name || ' ' || p.last_name AS name, p.mrn, d.name AS department
      FROM patients p LEFT JOIN departments d ON p.department_id = d.id
      WHERE p.status = 'critical' AND p.admitted_at IS NOT NULL AND p.discharged_at IS NULL
      ORDER BY p.admitted_at DESC LIMIT 5
    `);
    critical.rows.forEach(r => notifications.push({
      type: 'critical', color: 'red',
      title: `${r.name} — Critical`,
      body: `${r.mrn} · ${r.department || 'Unknown dept'}`,
      time: 'Now'
    }));

    // Admitted today
    const admittedToday = await dbQuery(`
      SELECT p.first_name || ' ' || p.last_name AS name, p.mrn, p.admitted_at
      FROM patients p
      WHERE p.admitted_at >= CURRENT_DATE AND p.admitted_at < CURRENT_DATE + INTERVAL '1 day'
      ORDER BY p.admitted_at DESC LIMIT 5
    `);
    admittedToday.rows.forEach(r => notifications.push({
      type: 'admission', color: 'blue',
      title: `New Admission: ${r.name}`,
      body: `${r.mrn} admitted today`,
      time: new Date(r.admitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));

    // Discharged today
    const dischargedToday = await dbQuery(`
      SELECT p.first_name || ' ' || p.last_name AS name, p.mrn, p.discharged_at
      FROM patients p
      WHERE p.discharged_at >= CURRENT_DATE AND p.discharged_at < CURRENT_DATE + INTERVAL '1 day'
      ORDER BY p.discharged_at DESC LIMIT 3
    `);
    dischargedToday.rows.forEach(r => notifications.push({
      type: 'discharge', color: 'green',
      title: `Discharged: ${r.name}`,
      body: `${r.mrn} discharged today`,
      time: new Date(r.discharged_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));

    // Today's upcoming appointments (scheduled, from now onward)
    const upcomingAppts = await dbQuery(`
      SELECT
        p.first_name || ' ' || p.last_name AS patient_name,
        a.doctor_name, a.appointment_time, a.visit_type
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      WHERE a.appointment_date = CURRENT_DATE
        AND a.status = 'scheduled'
        AND a.appointment_time >= NOW()::TIME
      ORDER BY a.appointment_time
      LIMIT 5
    `);
    upcomingAppts.rows.forEach(r => notifications.push({
      type: 'appointment', color: 'purple',
      title: `Upcoming: ${r.patient_name}`,
      body: `${r.doctor_name} · ${r.visit_type} at ${String(r.appointment_time).slice(0,5)}`,
      time: String(r.appointment_time).slice(0, 5)
    }));

    // Total unread count
    const unread = critical.rows.length + admittedToday.rows.length;

    res.json({ success: true, data: { notifications, unread } });
  } catch (err) { next(err); }
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`\n🏥 Healthcare Dashboard API running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   Health check: http://localhost:${PORT}/health\n`);
});

module.exports = app;
