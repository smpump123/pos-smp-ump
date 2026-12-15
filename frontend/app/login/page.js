'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { setAuthSession } from '../../lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setIsLoading(true);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
      const response = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Login gagal. Silakan periksa kembali email dan password.');
      }

      // Simpan sesi autentikasi ke localStorage
      setAuthSession(data.token, data.user);

      // Arahkan ke panel sesuai role masing-masing
      if (data.user?.role === 'admin') {
        router.push('/');
      } else {
        router.push('/kasir');
      }
    } catch (error) {
      setErrorMessage(error.message || 'Terjadi kesalahan saat menghubungi server.');
    } finally {
      setIsLoading(false);
    }
  };

  const fillCredentials = (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMessage('');
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        {/* HEADER KARTU LOGIN */}
        <div className="login-header">
          <div className="login-icon">🏫</div>
          <h1 className="login-title">Kantin SMP UMP</h1>
          <p className="login-subtitle">
            Sistem Informasi POS & Keuangan<br />
            <strong>SMP Universitas Muhammadiyah Purwokerto</strong>
          </p>
        </div>

        {/* NOTIFIKASI ERROR */}
        {errorMessage && (
          <div className="alert alert-danger">
            <span>⚠️</span> {errorMessage}
          </div>
        )}

        {/* FORM LOGIN */}
        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email Pengguna</label>
            <input
              id="email"
              type="email"
              required
              className="form-control"
              placeholder="contoh: admin@kantin.ump"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Kata Sandi (Password)</label>
            <input
              id="password"
              type="password"
              required
              className="form-control"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn btn-primary btn-block btn-lg"
          >
            {isLoading ? 'Memverifikasi...' : 'Masuk ke Sistem'}
          </button>
        </form>

        {/* AKUN DEMO RESMI UNTUK PENGUJIAN */}
        <div className="demo-accounts-box">
          <p className="demo-box-title">PILIH AKUN LOGIN PENGUJIAN:</p>
          <div className="demo-buttons-grid">
            <button
              type="button"
              className="btn btn-outline-admin"
              onClick={() => fillCredentials('admin@kantin.ump', 'admin123')}
            >
              <div className="demo-btn-role">⭐ Administrator</div>
              <div className="demo-btn-email">admin@kantin.ump</div>
              <div className="demo-btn-pass">Password: admin123</div>
            </button>

            <button
              type="button"
              className="btn btn-outline-kasir"
              onClick={() => fillCredentials('kasir@kantin.ump', 'kasir123')}
            >
              <div className="demo-btn-role">👤 Petugas Kasir</div>
              <div className="demo-btn-email">kasir@kantin.ump</div>
              <div className="demo-btn-pass">Password: kasir123</div>
            </button>
          </div>
        </div>

        <div className="login-footer-info">
          &copy; 2026 Kantin SMP Muhammadiyah Purwokerto. Hak Cipta Dilindungi.
        </div>
      </div>
    </div>
  );
}
