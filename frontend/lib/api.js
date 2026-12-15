// Helper API client, Token Manager, dan Formatter untuk Kantin SMP UMP

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

/**
 * Mengambil token JWT dari localStorage
 */
export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('kantin_token');
}

/**
 * Mengambil profil user yang sedang login dari localStorage
 */
export function getCurrentUser() {
  if (typeof window === 'undefined') return null;
  const userStr = localStorage.getItem('kantin_user');
  if (!userStr) return null;
  try {
    return JSON.parse(userStr);
  } catch {
    return null;
  }
}

/**
 * Menyimpan token dan data user ke localStorage
 */
export function setAuthSession(token, user) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('kantin_token', token);
  localStorage.setItem('kantin_user', JSON.stringify(user));
}

/**
 * Menghapus sesi login dan mengarahkan ke halaman login
 */
export function logout() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('kantin_token');
  localStorage.removeItem('kantin_user');
  window.location.href = '/login';
}

/**
 * Wrapper HTTP Fetch terpusat dengan autentikasi otomatis Bearer Token
 * Otomatis menangani 401 Unauthorized dan me-redirect ke /login
 */
export async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  try {
    const response = await fetch(url, {
      ...options,
      headers
    });

    if (response.status === 401) {
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        logout();
      }
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.message || 'Sesi login telah berakhir. Silakan login kembali.');
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(data.message || `Terjadi kesalahan (Kode: ${response.status})`);
    }

    return data;
  } catch (error) {
    throw error;
  }
}

/**
 * Format angka ke mata uang Rupiah Indonesia (contoh: Rp 15.000)
 */
export function formatRupiah(number) {
  const val = Number(number) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(val);
}

/**
 * Format tanggal dan waktu standar Indonesia (contoh: 24 Nov 2026, 14:10)
 */
export function formatTanggal(dateString, includeTime = true) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '-';

  const options = {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  };

  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
    options.hour12 = false;
  }

  return new Intl.DateTimeFormat('id-ID', options).format(date);
}

/**
 * Format nama bulan Indonesia (1 = Januari, 12 = Desember)
 */
export function getNamaBulan(monthNumber) {
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  return bulan[(parseInt(monthNumber, 10) - 1)] || '';
}
