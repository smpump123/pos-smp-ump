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
const PORT = process.env.PORT || 5000;

// Konfigurasi Middleware
app.use(cors({
  origin: '*', // Mendukung koneksi dari frontend Next.js
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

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

// Inisialisasi Database dan Jalankan Server
async function startServer() {
  console.log('--- KANTIN SMP UMP BACKEND STARTING ---');
  await initDb();
  app.listen(PORT, () => {
    console.log(`✓ Server Backend Kantin SMP UMP aktif di port ${PORT}`);
    console.log(`✓ Health check: http://localhost:${PORT}/api/health`);
  });
}

startServer();
