import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './db.js';

import authRoutes from './routes/auth.js';
import productRoutes from './routes/products.js';
import transactionRoutes from './routes/transactions.js';
import financeRoutes from './routes/finance.js';
import dashboardRoutes from './routes/dashboard.js';
import reportRoutes from './routes/reports.js';

dotenv.config();

const app = express();

// Konfigurasi CORS agar mengizinkan akses dari frontend Vercel & lokal
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.options('*', cors()); // Menangani preflight request OPTIONS browser
app.use(express.json());

// Pastikan database/in-memory store sudah siap sebelum memproses API
let isDbInitialized = false;
app.use(async (req, res, next) => {
  if (!isDbInitialized) {
    console.log('--- KANTIN SMP UMP BACKEND STARTING ---');
    await initDb();
    isDbInitialized = true;
  }
  next();
});

// Endpoint Publik: Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Backend API Kantin SMP UMP berjalan dengan baik.',
    timestamp: new Date().toISOString()
  });
});

// Registrasi Route API
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);

// Fallback 404 Route
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Rute ${req.method} ${req.url} tidak ditemukan di server backend.`
  });
});

// Jalankan port listener HANYA saat dijalankan di laptop (bukan di Vercel)
if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`✓ Server Backend Kantin SMP UMP aktif di port ${PORT}`);
    console.log(`✓ Health check: http://localhost:${PORT}/api/health`);
  });
}

export default app;