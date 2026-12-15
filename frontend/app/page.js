'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, formatRupiah, formatTanggal, getCurrentUser } from '../lib/api';
import Receipt from '../components/Receipt';

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      const [sumRes, chartRes] = await Promise.all([
        apiFetch('/dashboard/summary'),
        apiFetch('/dashboard/chart')
      ]);

      setSummary(sumRes.summary);
      setLowStockProducts(sumRes.low_stock_products || []);
      setRecentTransactions(sumRes.recent_transactions || []);
      setChartData(chartRes.chart_data || []);
    } catch (err) {
      setError(err.message || 'Gagal memuat ringkasan dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const user = getCurrentUser();
    if (user?.role === 'kasir') {
      window.location.href = '/kasir';
      return;
    }
    fetchDashboardData();
  }, []);

  // Hitung nilai maksimum untuk skala grafik batang
  const maxRevenue = chartData.reduce((max, item) => Math.max(max, item.total_omzet), 100000);

  return (
    <div className="dashboard-container">
      {/* JUDUL HALAMAN & REFRESH */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard Kantin SMP UMP</h1>
          <p className="page-desc">Ringkasan performa penjualan harian, arus kas, dan kondisi stok terkini.</p>
        </div>
        <div className="page-actions">
          <Link href="/menu" className="btn btn-primary">
            📦 Kelola Stok
          </Link>
          <button onClick={fetchDashboardData} className="btn btn-secondary" title="Muat Ulang Data">
            🔄 Segarkan
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger">
          <span>⚠️</span> {error}
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Memuat data dashboard...</p>
        </div>
      ) : (
        <>
          {/* 4 STAT KARTU RINGKASAN */}
          <div className="stat-cards-grid">
            <div className="stat-card stat-primary">
              <div className="stat-card-header">
                <span className="stat-card-title">Omzet Hari Ini</span>
                <span className="stat-card-icon">💰</span>
              </div>
              <div className="stat-card-value">{formatRupiah(summary?.omzet_hari_ini || 0)}</div>
              <div className="stat-card-meta">
                <span>{summary?.jumlah_transaksi_hari_ini || 0} transaksi berhasil</span>
              </div>
            </div>

            <div className="stat-card stat-success">
              <div className="stat-card-header">
                <span className="stat-card-title">Pemasukan Lain</span>
                <span className="stat-card-icon">📥</span>
              </div>
              <div className="stat-card-value">{formatRupiah(summary?.pemasukan_hari_ini || 0)}</div>
              <div className="stat-card-meta">
                <span>Catatan kas masuk non-penjualan</span>
              </div>
            </div>

            <div className="stat-card stat-danger">
              <div className="stat-card-header">
                <span className="stat-card-title">Pengeluaran Hari Ini</span>
                <span className="stat-card-icon">📤</span>
              </div>
              <div className="stat-card-value">{formatRupiah(summary?.pengeluaran_hari_ini || 0)}</div>
              <div className="stat-card-meta">
                <span>Operasional, belanja bahan, dsb.</span>
              </div>
            </div>

            <div className="stat-card stat-warning">
              <div className="stat-card-header">
                <span className="stat-card-title">Stok Menipis</span>
                <span className="stat-card-icon">⚠️</span>
              </div>
              <div className="stat-card-value">{summary?.total_stok_menipis_count || 0} Produk</div>
              <div className="stat-card-meta">
                <Link href="/menu" className="link-action">Lihat rincian stok &rarr;</Link>
              </div>
            </div>
          </div>

          {/* GRAFIK OMZET 7 HARI TERAKHIR */}
          <div className="card dashboard-card">
            <div className="card-header">
              <h2 className="card-title">📈 Grafik Omzet Penjualan (7 Hari Terakhir)</h2>
              <span className="badge badge-info">Tren Mingguan</span>
            </div>
            <div className="chart-wrapper">
              <div className="bar-chart-container">
                {chartData.map((d, idx) => {
                  const percentage = maxRevenue > 0 ? (d.total_omzet / maxRevenue) * 100 : 0;
                  return (
                    <div key={idx} className="bar-col">
                      <div className="bar-tooltip">
                        <strong>{d.label}</strong>
                        <div>{formatRupiah(d.total_omzet)}</div>
                        <small>{d.jumlah_transaksi} Transaksi</small>
                      </div>
                      <div className="bar-track">
                        <div 
                          className="bar-fill" 
                          style={{ height: `${Math.max(percentage, 5)}%` }}
                        ></div>
                      </div>
                      <div className="bar-nominal">{formatRupiah(d.total_omzet)}</div>
                      <div className="bar-label">{d.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2 KOLOM: STOK MENIPIS & 5 TRANSAKSI TERAKHIR */}
          <div className="dashboard-grid-2col">
            {/* DAFTAR STOK MENIPIS */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">⚠️ Produk Perlu Restok Segera</h2>
                <Link href="/menu" className="btn btn-sm btn-outline">
                  Kelola Stok
                </Link>
              </div>
              {lowStockProducts.length === 0 ? (
                <div className="empty-state-sm">
                  <span>✅</span> Semua stok produk dalam batas aman!
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Menu / Produk</th>
                        <th>Kategori</th>
                        <th>Sisa Stok</th>
                        <th>Batas Min.</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStockProducts.map((p) => (
                        <tr key={p.id}>
                          <td className="font-bold">{p.nama}</td>
                          <td>
                            <span className="badge badge-category">{p.kategori}</span>
                          </td>
                          <td>
                            <span className="badge badge-danger">
                              {p.stok} {p.satuan || 'pcs'}
                            </span>
                          </td>
                          <td>{p.stok_minimum} {p.satuan || 'pcs'}</td>
                          <td>
                            <Link href="/menu" className="btn btn-xs btn-primary">
                              + Tambah
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* 5 TRANSAKSI TERAKHIR */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">🧾 5 Transaksi Terakhir</h2>
                <Link href="/laporan" className="btn btn-sm btn-outline">
                  Semua Riwayat
                </Link>
              </div>
              {recentTransactions.length === 0 ? (
                <div className="empty-state-sm">
                  <span>🛒</span> Belum ada transaksi penjualan hari ini.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>No. Struk</th>
                        <th>Waktu</th>
                        <th>Metode</th>
                        <th>Total</th>
                        <th>Struk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentTransactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="font-bold">TRX-{String(tx.id).padStart(5, '0')}</td>
                          <td>{formatTanggal(tx.created_at)}</td>
                          <td>
                            <span className="badge badge-payment">{tx.metode_bayar}</span>
                          </td>
                          <td className="font-bold text-success">{formatRupiah(tx.total)}</td>
                          <td>
                            <button
                              type="button"
                              onClick={() => setActiveReceipt(tx)}
                              className="btn btn-xs btn-secondary"
                              title="Lihat Struk"
                            >
                              👁️ Struk
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* POPUP STRUK CETAK */}
      {activeReceipt && (
        <Receipt 
          transaction={activeReceipt} 
          onClose={() => setActiveReceipt(null)} 
        />
      )}
    </div>
  );
}
