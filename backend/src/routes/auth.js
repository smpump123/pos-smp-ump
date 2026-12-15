import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'kantin_smp_ump_secret_key_jwt_2026_super_secure';

// POST /api/auth/login
// Login dengan email dan password, mengembalikan token JWT 8 jam dan profil user
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email dan password wajib diisi.'
      });
    }

    const result = await query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password yang Anda masukkan salah.'
      });
    }

    const user = result.rows[0];
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Email atau password yang Anda masukkan salah.'
      });
    }

    const payload = {
      id: user.id,
      nama: user.nama,
      email: user.email,
      role: user.role
    };

    // Token JWT berlaku selama 8 jam (sesuai jam operasional sekolah)
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' });

    res.json({
      success: true,
      message: 'Login berhasil.',
      token,
      user: payload
    });
  } catch (error) {
    console.error('Error saat login:', error);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat proses login.'
    });
  }
});

// GET /api/auth/me
// Cek status validitas token saat ini
router.get('/me', requireAuth, async (req, res) => {
  try {
    const result = await query('SELECT id, nama, email, role, created_at FROM users WHERE id = $1', [req.user.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User tidak ditemukan.' });
    }
    res.json({
      success: true,
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Error saat cek auth/me:', error);
    res.status(500).json({ success: false, message: 'Gagal mengambil data user.' });
  }
});

// POST /api/auth/register
// Khusus Admin: Mendaftarkan akun kasir atau admin baru
router.post('/register', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { nama, email, password, role } = req.body;

    if (!nama || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Nama, email, password, dan role wajib diisi.'
      });
    }

    if (!['admin', 'kasir'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role hanya boleh "admin" atau "kasir".'
      });
    }

    const checkExisting = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email.trim()]);
    if (checkExisting.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Email sudah digunakan oleh akun lain.'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await query(`
      INSERT INTO users (nama, email, password, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, nama, email, role, created_at
    `, [nama.trim(), email.trim().toLowerCase(), hashedPassword, role]);

    res.status(201).json({
      success: true,
      message: `Akun ${role} atas nama ${nama} berhasil dibuat.`,
      user: result.rows[0]
    });
  } catch (error) {
    console.error('Error saat register user:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal membuat user baru.'
    });
  }
});

// GET /api/auth/users
// Khusus Admin: Melihat daftar semua user pengguna sistem
router.get('/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await query(`
      SELECT id, nama, email, role, created_at
      FROM users
      ORDER BY id ASC
    `);
    res.json({
      success: true,
      users: result.rows
    });
  } catch (error) {
    console.error('Error saat mengambil daftar user:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar user.'
    });
  }
});

export default router;
