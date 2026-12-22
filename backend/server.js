import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import rateLimit from 'express-rate-limit';

import { connectDB, disconnectDB, getDbStatus } from './src/config/db.js';
import { getEmailStatus } from './src/services/emailService.js';
import openApiSpec from './src/config/openapi.js';
import dbStore from './src/models/store.js';
import {
  verifyAuth,
  authorizeRoles,
  verifySocketToken,
  sanitizeRequestInput
} from './src/middleware/auth.js';

// Route Imports
import authRoutes from './src/routes/authRoutes.js';
import doctorRoutes from './src/routes/doctorRoutes.js';
import appointmentRoutes from './src/routes/appointmentRoutes.js';
import patientRoutes from './src/routes/patientRoutes.js';
import prescriptionRoutes from './src/routes/prescriptionRoutes.js';
import recordRoutes from './src/routes/recordRoutes.js';
import notificationRoutes from './src/routes/notificationRoutes.js';
import receptionistRoutes from './src/routes/receptionistRoutes.js';
import analyticsRoutes from './src/routes/analyticsRoutes.js';
import aiRoutes from './src/routes/aiRoutes.js';

dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Allowed CORS origins (configure ALLOWED_ORIGINS as comma-separated URLs in production)
const defaultDevOrigins = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'http://localhost:8081'
];
const envOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins = envOrigins.length > 0 ? envOrigins : IS_PROD ? [] : defaultDevOrigins;

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser clients (mobile native apps, curl, server-to-server health checks)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origin ${origin} is not permitted by CORS policy.`));
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true
};

// Initialize Socket.IO with restricted CORS and JWT authentication
const io = new SocketIOServer(server, {
  cors: corsOptions
});

io.use(async (socket, next) => {
  const token =
    socket.handshake.auth?.token ||
    socket.handshake.headers?.authorization;
  const user = await verifySocketToken(token);
  if (!user) {
    return next(new Error('Unauthorized realtime connection. Valid JWT required.'));
  }
  socket.user = user;
  next();
});

// Security headers (no sensitive leakage)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  if (IS_PROD) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(sanitizeRequestInput);

// Global API rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});
app.use('/api/', limiter);

// Stricter rate limiter for authentication endpoints (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: IS_PROD ? 30 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again after 15 minutes.' }
});
app.use('/api/auth/', authLimiter);

// Attach Socket.IO to requests
app.use((req, _res, next) => {
  req.io = io;
  next();
});

// Socket.IO Connection Handling (room strictly bound to authenticated user)
io.on('connection', (socket) => {
  const userId = socket.user.id;
  socket.join(`user_${userId}`);
  if (socket.user.role === 'DOCTOR' && socket.user.docId) {
    socket.join(`doctor_${socket.user.docId}`);
  }

  socket.on('disconnect', () => {
    // Socket.IO handles room cleanup automatically
  });
});

// Health check endpoint (truthful database status)
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'HEALTHY',
    product: 'MediFlow AI Healthcare Platform',
    version: '1.2.2',
    database: getDbStatus(),
    email: getEmailStatus(),
    timestamp: new Date().toISOString()
  });
});

// OpenAPI 3.0 Documentation Spec
app.get('/api/docs/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});

// Seed reset endpoint: DISABLED in production, ADMIN-only in non-production
app.post('/api/seed/reset', verifyAuth, authorizeRoles('ADMIN'), (_req, res) => {
  if (IS_PROD) {
    return res.status(403).json({ error: 'Database reset endpoint is permanently disabled in production.' });
  }
  dbStore.reset();
  res.json({ success: true, message: 'MediFlow AI development store reset to baseline synthetic state.' });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/specializations', (req, res, next) => {
  req.url = '/specializations' + req.url;
  doctorRoutes(req, res, next);
});
app.use('/api/clinics', (req, res, next) => {
  req.url = '/clinics' + req.url;
  doctorRoutes(req, res, next);
});
app.use('/api/appointments', appointmentRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/records', recordRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/receptionist', receptionistRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/ai', aiRoutes);

// Fallback for undefined routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: `API route ${req.originalUrl} not found.` });
});

// Centralized Error Handling Middleware (never leak stack traces in production)
app.use((err, _req, res, _next) => {
  if (err && err.message && err.message.includes('CORS policy')) {
    return res.status(403).json({ error: err.message });
  }
  console.error('Unhandled Application Error:', IS_PROD ? err.message : err);
  const status = err.statusCode || 500;
  const message = IS_PROD && status === 500
    ? 'An unexpected internal server error occurred.'
    : err.message || 'An unexpected internal server error occurred.';
  res.status(status).json({ error: message });
});

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`Received ${signal}. Closing MediFlow AI server gracefully...`);
  io.close();
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
};

// Server Startup (skip automatic bind when imported under test mode)
const startServer = async () => {
  await connectDB();
  server.listen(PORT, () => {
    console.log('\n======================================================');
    console.log(`MediFlow AI Backend API Server Listening on Port ${PORT}`);
    console.log(`URL: http://localhost:${PORT}`);
    console.log(`OpenAPI: http://localhost:${PORT}/api/docs/openapi.json`);
    console.log('Roles: PATIENT | DOCTOR | RECEPTIONIST | ADMIN');
    console.log('======================================================\n');
  });
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

if (process.env.NODE_ENV !== 'test') {
  startServer();
}

export { app, server, io };
