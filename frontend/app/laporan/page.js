'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { apiFetch, formatRupiah, formatTanggal, getCurrentUser, getNamaBulan } from '../../lib/api';
import Receipt from '../../components/Receipt';

export default function LaporanPage() {
  const [activeTab, setActiveTab] = useState('bulanan'); // 'bulanan' | 'riwayat'
  const [currentUser, setCurrentUser] = useState(null);

  // Tab 1: State Riwayat Transaksi
  const [transactions, setTransactions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingTx, setLoadingTx] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Tab 2: State Laporan Bulanan
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [errorReport, setErrorReport] = useState('');

  useEffect(() => {
    const user = getCurrentUser();
    if (user?.role === 'kasir') {
      window.location.href = '/laporan-harian';
      return;
    }
    setCurrentUser(user);
    fetchTransactions();
    fetchMonthlyReport(selectedYear, selectedMonth);
  }, []);

  const fetchTransactions = async (search = '') => {
    try {
      setLoadingTx(true);
      const query = search ? `?search=${encodeURIComponent(search)}&limit=100` : '?limit=100';
      const data = await apiFetch(`/transactions${query}`);
      setTransactions(data.transactions || []);
    } catch (err) {
      console.error('Gagal mengambil transaksi:', err);
    } finally {
      setLoadingTx(false);
    }
  };

  const handleSearchTx = (e) => {
    e.preventDefault();
    fetchTransactions(searchQuery);
  };

  const fetchMonthlyReport = async (year, month) => {
    try {
      setLoadingReport(true);
      setErrorReport('');
      const data = await apiFetch(`/reports/monthly?year=${year}&month=${month}`);
      setMonthlyReport(data);
    } catch (err) {
      setErrorReport(err.message || 'Gagal mengambil laporan bulanan.');
    } finally {
      setLoadingReport(false);
    }
  };

  const handleFilterMonthly = (e) => {
    e.preventDefault();
    fetchMonthlyReport(selectedYear, selectedMonth);
  };

  return (
    <div className="page-container">
      {/* HEADER HALAMAN */}
      <div className="page-header">
        <div>
          <h1 className="page-title">📑 Laporan & Riwayat Struk Kantin</h1>
          <p className="page-desc">
            Riwayat 100 transaksi penjualan terakhir, cetak ulang struk kasir, dan laporan keuangan bulanan lengkap.
          </p>
        </div>
      </div>

      {/* NAVIGASI 2 TAB */}
      <div className="report-tabs-nav">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'riwayat' ? 'active' : ''}`}
          onClick={() => setActiveTab('riwayat')}
        >
          🧾 Tab 1: Riwayat Transaksi & Cetak Ulang Struk
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'bulanan' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('bulanan');
            if (currentUser?.role === 'admin' && !monthlyReport) {
              fetchMonthlyReport(selectedYear, selectedMonth);
            }
          }}
        >
          📊 Tab 2: Laporan Keuangan Bulanan (Khusus Admin)
        </button>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: RIWAYAT TRANSAKSI & CETAK ULANG STRUK                   */}
      {/* ============================================================== */}
      {activeTab === 'riwayat' && (
        <div className="tab-pane">
          {/* BANNER INFORMASI PENYIMPANAN PERMANEN SUPABASE */}
          <div className="info-banner">
            <span className="banner-icon">🛡️</span>
            <div>
              <strong>Data Struk Tersimpan Permanen di Database Supabase:</strong>
              <p>
                Semua data struk transaksi kasir disimpan dengan aman di PostgreSQL Supabase cloud. Struk tidak akan hilang
                walaupun browser ditutup atau komputer dimatikan. Kasir maupun Admin dapat melakukan <em>re-print</em> struk kapan saja.
              </p>
            </div>
          </div>

          {/* FORM PENCARIAN STRUK */}
          <div className="card filter-card">
            <form onSubmit={handleSearchTx} className="search-form-row">
              <div className="search-input-wrapper flex-1">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Cari struk berdasarkan ID Transaksi (misal: 1 atau TRX-00001), Nama Kasir, atau Nama Menu..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Cari Struk
              </button>
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setSearchQuery('');
                    fetchTransactions('');
                  }}
                >
                  Reset
                </button>
              )}
            </form>
          </div>

          {/* TABEL 100 TRANSAKSI TERAKHIR */}
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">🧾 Daftar 100 Transaksi Penjualan Terakhir</h2>
              <span className="badge badge-info">{transactions.length} Transaksi Ditemukan</span>
            </div>

            {loadingTx ? (
              <div className="loading-state">
                <div className="spinner"></div>
                <p>Memuat riwayat transaksi dari database...</p>
              </div>
            ) : transactions.length === 0 ? (
              <div className="empty-state">
                <span>🛒</span>
                <p>Tidak ada transaksi yang cocok dengan pencarian.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>ID Struk</th>
                      <th>Tanggal & Waktu</th>
                      <th>Kasir</th>
                      <th>Item Belanja</th>
                      <th>Metode</th>
                      <th>Total Tagihan</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => {
                      const invoiceCode = `TRX-${String(tx.id).padStart(5, '0')}`;
                      const itemsSummary = tx.items && tx.items.length > 0
                        ? tx.items.map((it) => `${it.nama_produk} (${it.jumlah}x)`).join(', ')
                        : 'Item tidak tercatat';

                      return (
                        <tr key={tx.id}>
                          <td className="font-bold">{invoiceCode}</td>
                          <td>{formatTanggal(tx.created_at)}</td>
                          <td>{tx.nama_kasir || 'Kasir'}</td>
                          <td className="items-cell" title={itemsSummary}>
                            {itemsSummary.length > 40 ? `${itemsSummary.substring(0, 40)}...` : itemsSummary}
                          </td>
                          <td>
                            <span className="badge badge-payment">{tx.metode_bayar}</span>
                          </td>
                          <td className="font-bold text-success">{formatRupiah(tx.total)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-xs btn-primary"
                              onClick={() => setActiveReceipt(tx)}
                              title="Buka struk transaksi dan cetak ulang"
                            >
                              🖨️ Lihat / Print
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: LAPORAN BULANAN KHUSUS ADMIN                            */}
      {/* ============================================================== */}
      {activeTab === 'bulanan' && (
        <div className="tab-pane">
          {currentUser?.role !== 'admin' ? (
            /* TAMPILAN JIKA KASIR MENCOBA AKSES LAPORAN BULANAN */
            <div className="card admin-restricted-card">
              <div className="restricted-icon">🔒</div>
              <h2 className="restricted-title">Halaman Khusus Administrator</h2>
              <p className="restricted-desc">
                Maaf, laporan keuangan bulanan lengkap (termasuk modal HPP dan laba bersih) hanya dapat diakses oleh Administrator Kantin.
              </p>
              <div className="restricted-guidance">
                <span>💡 Petunjuk Kasir:</span> Anda tetap dapat mencari dan melakukan <strong>re-print seluruh struk transaksi</strong> pada tab <strong>Riwayat Transaksi & Cetak Ulang Struk</strong> di sebelah kiri.
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setActiveTab('riwayat')}
              >
                &larr; Buka Tab Riwayat Transaksi
              </button>
            </div>
          ) : (
            /* TAMPILAN RESMI ADMINISTRATOR */
            <>
              {/* FORM PILIH BULAN & TAHUN + TOMBOL CETAK */}
              <div className="card filter-card">
                <form onSubmit={handleFilterMonthly} className="filter-controls-inline">
                  <div className="form-group-inline">
                    <label htmlFor="filter-bulan">Bulan:</label>
                    <select
                      id="filter-bulan"
                      className="form-control"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                    >
                      {[
                        { v: '1', l: 'Januari' }, { v: '2', l: 'Februari' }, { v: '3', l: 'Maret' },
                        { v: '4', l: 'April' }, { v: '5', l: 'Mei' }, { v: '6', l: 'Juni' },
                        { v: '7', l: 'Juli' }, { v: '8', l: 'Agustus' }, { v: '9', l: 'September' },
                        { v: '10', l: 'Oktober' }, { v: '11', l: 'November' }, { v: '12', l: 'Desember' }
                      ].map((m) => (
                        <option key={m.v} value={m.v}>{m.l}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group-inline">
                    <label htmlFor="filter-tahun">Tahun:</label>
                    <select
                      id="filter-tahun"
                      className="form-control"
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(e.target.value)}
                    >
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>

                  <button type="submit" className="btn btn-primary">
                    📊 Tampilkan Laporan
                  </button>

                  <Link
                    href={`/laporan/cetak?year=${selectedYear}&month=${selectedMonth}`}
                    target="_blank"
                    className="btn btn-success"
                    title="Buka halaman cetak laporan format dokumen resmi A4"
                  >
                    🖨️ Buka Halaman Cetak (A4)
                  </Link>
                </form>
              </div>

              {errorReport && (
                <div className="alert alert-danger">
                  <span>⚠️</span> {errorReport}
                </div>
              )}

              {loadingReport ? (
                <div className="loading-state">
                  <div className="spinner"></div>
                  <p>Menghitung dan memuat laporan bulanan...</p>
                </div>
              ) : monthlyReport ? (
                <>
                  {/* 4 KARTU RINGKASAN LAPORAN BULANAN */}
                  <div className="stat-cards-grid">
                    <div className="stat-card stat-primary">
                      <div className="stat-card-header">
                        <span className="stat-card-title">Omzet Penjualan</span>
                        <span className="stat-card-icon">💰</span>
                      </div>
                      <div className="stat-card-value">{formatRupiah(monthlyReport.summary.total_omzet)}</div>
                      <div className="stat-card-meta">
                        <span>{monthlyReport.summary.total_transaksi} Transaksi | Diskon: {formatRupiah(monthlyReport.summary.total_diskon)}</span>
                      </div>
                    </div>

                    <div className="stat-card stat-success">
                      <div className="stat-card-header">
                        <span className="stat-card-title">Pemasukan Kas Lain</span>
                        <span className="stat-card-icon">📥</span>
                      </div>
                      <div className="stat-card-value">{formatRupiah(monthlyReport.summary.total_pemasukan_lain)}</div>
                      <div className="stat-card-meta"><span>Kas masuk non-penjualan</span></div>
                    </div>

                    <div className="stat-card stat-danger">
                      <div className="stat-card-header">
                        <span className="stat-card-title">Total Pengeluaran Kas</span>
                        <span className="stat-card-icon">📤</span>
                      </div>
                      <div className="stat-card-value">{formatRupiah(monthlyReport.summary.total_pengeluaran)}</div>
                      <div className="stat-card-meta"><span>Biaya belanja & operasional</span></div>
                    </div>

                    <div className="stat-card stat-primary">
                      <div className="stat-card-header">
                        <span className="stat-card-title">Estimasi Laba Bersih</span>
                        <span className="stat-card-icon">📈</span>
                      </div>
                      <div className={`stat-card-value ${monthlyReport.summary.laba_bersih >= 0 ? 'text-success' : 'text-danger'}`}>
                        {formatRupiah(monthlyReport.summary.laba_bersih)}
                      </div>
                      <div className="stat-card-meta">
                        <span>Laba Kotor ({formatRupiah(monthlyReport.summary.laba_kotor)}) - Biaya</span>
                      </div>
                    </div>
                  </div>

                  {/* 2 KOLOM: METODE BAYAR & TOP 10 PRODUK */}
                  <div className="dashboard-grid-2col">
                    {/* BREAKDOWN METODE BAYAR */}
                    <div className="card">
                      <div className="card-header">
                        <h2 className="card-title">💳 Distribusi Metode Pembayaran</h2>
                      </div>
                      <div className="table-responsive">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>Metode</th>
                              <th>Jumlah Transaksi</th>
                              <th>Total Nominal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {monthlyReport.payment_methods.length === 0 ? (
                              <tr><td colSpan="3" className="text-center">Belum ada transaksi</td></tr>
                            ) : (
                              monthlyReport.payment_methods.map((pm, idx) => (
                                <tr key={idx}>
                                  <td><span className="badge badge-payment">{pm.metode_bayar}</span></td>
                                  <td>{pm.jumlah_transaksi} Transaksi</td>
                                  <td className="font-bold">{formatRupiah(pm.total_nominal)}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* TOP 10 PRODUK TERLARIS */}
                    <div className="card">
                      <div className="card-header">
                        <h2 className="card-title">⭐ Top 10 Produk Terlaris</h2>
                      </div>
                      <div className="table-responsive">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>No</th>
                              <th>Nama Produk</th>
                              <th>Terjual</th>
                              <th>Pendapatan</th>
                            </tr>
                          </thead>
                          <tbody>
                            {monthlyReport.top_products.length === 0 ? (
                              <tr><td colSpan="4" className="text-center">Belum ada penjualan produk</td></tr>
                            ) : (
                              monthlyReport.top_products.map((tp, idx) => (
                                <tr key={idx}>
                                  <td>{idx + 1}</td>
                                  <td className="font-bold">{tp.nama_produk}</td>
                                  <td><span className="badge badge-success">{tp.total_terjual} porsi</span></td>
                                  <td className="font-bold text-success">{formatRupiah(tp.total_pendapatan)}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* OMZET HARIAN SEPANJANG BULAN */}
                  <div className="card">
                    <div className="card-header">
                      <h2 className="card-title">📅 Rekap Omzet Harian</h2>
                    </div>
                    <div className="table-responsive">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Tanggal</th>
                            <th>Jumlah Transaksi</th>
                            <th>Total Omzet</th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthlyReport.daily_revenue.length === 0 ? (
                            <tr><td colSpan="3" className="text-center">Tidak ada transaksi tercatat</td></tr>
                          ) : (
                            monthlyReport.daily_revenue.map((dr, idx) => (
                              <tr key={idx}>
                                <td>{formatTanggal(dr.tanggal, false)}</td>
                                <td>{dr.total_transaksi} Transaksi</td>
                                <td className="font-bold text-success">{formatRupiah(dr.total_omzet)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* RINCIAN CATATAN KAS OPERASIONAL BULANAN */}
                  <div className="card">
                    <div className="card-header">
                      <h2 className="card-title">📑 Rincian Kas Operasional ({getNamaBulan(selectedMonth)} {selectedYear})</h2>
                    </div>
                    <div className="table-responsive">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Tanggal</th>
                            <th>Jenis</th>
                            <th>Kategori</th>
                            <th>Keterangan</th>
                            <th>Jumlah</th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthlyReport.finance_entries.length === 0 ? (
                            <tr><td colSpan="5" className="text-center">Tidak ada catatan kas operasional pada bulan ini</td></tr>
                          ) : (
                            monthlyReport.finance_entries.map((fe) => (
                              <tr key={fe.id}>
                                <td>{formatTanggal(fe.tanggal_entry, false)}</td>
                                <td>
                                  <span className={`badge ${fe.jenis === 'IN' ? 'badge-success' : 'badge-danger'}`}>
                                    {fe.jenis === 'IN' ? 'Kas Masuk' : 'Kas Keluar'}
                                  </span>
                                </td>
                                <td className="font-bold">{fe.kategori}</td>
                                <td>{fe.keterangan || '-'}</td>
                                <td className={`font-bold ${fe.jenis === 'IN' ? 'text-success' : 'text-danger'}`}>
                                  {fe.jenis === 'IN' ? '+' : '-'}{formatRupiah(fe.jumlah)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
      )}

      {/* POPUP STRUK RE-PRINT */}
      {activeReceipt && (
        <Receipt
          transaction={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
