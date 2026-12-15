'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentUser, logout } from '../lib/api';
import './globals.css';

export default function RootLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
    const user = getCurrentUser();
    setCurrentUser(user);

    // Proteksi rute: Jika belum login dan bukan di halaman /login, redirect ke /login
    if (!user && pathname !== '/login') {
      router.push('/login');
      return;
    }

    // Proteksi RBAC Kasir: Kasir hanya boleh mengakses /kasir dan /laporan-harian
    if (user?.role === 'kasir') {
      const allowedKasirPaths = ['/kasir', '/laporan-harian'];
      if (!allowedKasirPaths.includes(pathname) && pathname !== '/login') {
        router.push('/kasir');
      }
    }
  }, [pathname, router]);

  // Halaman khusus tanpa sidebar (Login & Cetak Laporan PDF/Print)
  const isPlainPage = pathname === '/login' || pathname.startsWith('/laporan/cetak');

  // Menu navigasi spesifik terpisah sesuai Role Pengguna
  const adminNavItems = [
    { label: 'Dashboard', href: '/', icon: '📊' },
    { label: 'Keuangan', href: '/keuangan', icon: '💰' },
    { label: 'Laporan', href: '/laporan', icon: '📑' },
    { label: 'Stok', href: '/menu', icon: '📦' },
  ];

  const kasirNavItems = [
    { label: 'Kasir / POS', href: '/kasir', icon: '🛒' },
    { label: 'Laporan Harian', href: '/laporan-harian', icon: '📋' },
  ];

  const currentNavItems = currentUser?.role === 'kasir' ? kasirNavItems : adminNavItems;
  const navSectionTitle = currentUser?.role === 'kasir' ? 'PANEL KASIR' : 'PANEL ADMINISTRATOR';

  return (
    <html lang="id">
      <head>
        <title>Kantin SMP UMP - Web POS & Manajemen Keuangan</title>
        <meta name="description" content="Sistem Informasi Kasir & Manajemen Keuangan Kantin SMP Universitas Muhammadiyah Purwokerto" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      </head>
      <body>
        {isPlainPage ? (
          <main className="plain-container">{children}</main>
        ) : (
          <div className="app-shell">
            {/* SIDEBAR NAVIGASI */}
            <aside className="sidebar no-print">
              <div className="sidebar-brand">
                <div className="brand-logo">🏫</div>
                <div className="brand-text">
                  <h1 className="brand-title">Kantin SMP UMP</h1>
                  <span className="brand-subtitle">Univ. Muhammadiyah Purwokerto</span>
                </div>
              </div>

              <nav className="sidebar-nav">
                <div className="nav-section-title">{navSectionTitle}</div>
                {currentNavItems.map((item) => {
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`nav-link ${isActive ? 'nav-link-active' : ''}`}
                    >
                      <span className="nav-icon">{item.icon}</span>
                      <span className="nav-label">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* USER PROFILE & LOGOUT FOOTER */}
              <div className="sidebar-footer">
                <div className="user-profile-card">
                  <div className="user-avatar">
                    {currentUser?.nama ? currentUser.nama.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="user-info">
                    <span className="user-name">{currentUser?.nama || 'Pengguna'}</span>
                    <span className="user-email">{currentUser?.email || 'user@kantin.ump'}</span>
                    <div className="user-role-badge-wrapper">
                      <span className={`badge-role ${currentUser?.role === 'admin' ? 'badge-admin' : 'badge-kasir'}`}>
                        {currentUser?.role === 'admin' ? '⭐ Administrator' : '👤 Kasir'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="btn-logout"
                  title="Keluar dari akun"
                >
                  <span>🚪</span> Keluar
                </button>
              </div>
            </aside>

            {/* KONTEN UTAMA */}
            <div className="main-content-wrapper">
              <header className="top-header no-print">
                <div className="header-greeting">
                  <h2>Sistem Kasir & Keuangan</h2>
                  <p className="header-date">
                    {isClient && new Intl.DateTimeFormat('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    }).format(new Date())}
                  </p>
                </div>
                <div className="header-user-status">
                  <span className="status-indicator"></span>
                  <span className="status-text">
                    Online: {currentUser?.nama || 'Petugas'} ({currentUser?.role?.toUpperCase() || 'KASIR'})
                  </span>
                </div>
              </header>

              <main className="page-content">{children}</main>
            </div>
          </div>
        )}
      </body>
    </html>
  );
}
