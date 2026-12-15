import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'kantin_smp_ump_secret_key_jwt_2026_super_secure';

/**
 * Middleware untuk memvalidasi token JWT
 * Mengecek header Authorization: Bearer <token>
 * Jika tidak ada atau token expired/tidak valid, kembalikan 401
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Akses ditolak: Token autentikasi tidak ditemukan. Silakan login kembali.'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Akses ditolak: Token tidak valid atau sudah kadaluarsa. Silakan login kembali.',
      expired: error.name === 'TokenExpiredError'
    });
  }
}

/**
 * Middleware untuk membatasi akses hanya kepada role Admin
 * Jika bukan admin, kembalikan 403
 */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak: Fitur ini hanya dapat diakses oleh Administrator.'
    });
  }
  next();
}
