'use client';

import React, { useState, useEffect } from 'react';
import { apiFetch, formatRupiah, formatTanggal, getCurrentUser } from '../../lib/api';
import Receipt from '../../components/Receipt';

export default function LaporanHarianKasirPage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [alert, setAlert] = useState({ type: '', message: '' });

  // State Formulir Laporan Harian Kasir
  const [modalAwal, setModalAwal] = useState(100000); // Default kas modal awal laci Rp 100.000
  const [kasFisik, setKasFisik] = useState('');
  const [catatanKasir, setCatatanKasir] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSaved, setReportSaved] = useState(false);

  useEffect(() => {
    const user = getCurrentUser();
    setCurrentUser(user);
    fetchTodayTransactions();
  }, []);

  const fetchTodayTransactions = async (search = '') => {
    try {
      setLoading(true);
      const queryParam = search ? `?search=${encodeURIComponent(search)}&limit=100` : '?limit=100';
      const data = await apiFetch(`/transactions${queryParam}`);
      setTransactions(data.transactions || []);
    } catch (err) {
      console.error('Gagal memuat transaksi harian:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchTodayTransactions(searchQuery);
  };

  // Filter transaksi kasir hari ini
  const todayStr = new Date().toISOString().split('T')[0];
  const todayTransactions = transactions.filter((tx) => tx.created_at && tx.created_at.startsWith(todayStr));

  // Perhitungan otomatis omzet & metode bayar hari ini
  let totalOmzetHariIni = 0;
  let totalTunaiHariIni = 0;
  let totalQRISHariIni = 0;
  let totalTransferHariIni = 0;

  todayTransactions.forEach((tx) => {
    const amount = Number(tx.total) || 0;
    totalOmzetHariIni += amount;
    if (tx.metode_bayar === 'Tunai') totalTunaiHariIni += amount;
    else if (tx.metode_bayar === 'QRIS') totalQRISHariIni += amount;
    else if (tx.metode_bayar === 'Transfer') totalTransferHariIni += amount;
  });

  const targetKasTunai = Number(modalAwal) + totalTunaiHariIni;
  const numKasFisik = kasFisik === '' ? targetKasTunai : Number(kasFisik);
  const selisihKas = numKasFisik - targetKasTunai;

  // Simpan Laporan Harian Kasir ke Catatan Keuangan Sistem
  const handleSaveDailyReport = async (e) => {
    e.preventDefault();
    setIsSubmittingReport(true);
    setAlert({ type: '', message: '' });

    try {
      // Catat setoran hasil penjualan kasir ke buku kas finance_entries
      await apiFetch('/finance', {
        method: 'POST',
        body: JSON.stringify({
          jenis: 'IN',
          kategori: 'Setoran Penjualan Kasir Harian',
          keterangan: `Laporan Kasir: ${currentUser?.nama || 'Kasir'}. Total Omzet: ${formatRupiah(totalOmzetHariIni)} (Tunai: ${formatRupiah(totalTunaiHariIni)}, Non-Tunai: ${formatRupiah(totalQRISHariIni + totalTransferHariIni)}). Fisik Kas: ${formatRupiah(numKasFisik)}. Selisih: ${formatRupiah(selisihKas)}. Catatan: ${catatanKasir || 'Tidak ada'}`,
          jumlah: totalTunaiHariIni,
          tanggal_entry: todayStr
        })
      });

      setAlert({
        type: 'success',
        message: 'Laporan harian kasir berhasil disimpan dan disetorkan ke buku kas sistem!'
      });
      setReportSaved(true);
    } catch (err) {
      setAlert({
        type: 'danger',
        message: err.message || 'Gagal menyimpan laporan kasir harian.'
      });
    } finally {
      setIsSubmittingReport(false);
    }
  };

  return (
    <div className="page-container">
      {/* HEADER HALAMAN */}
      <div className="page-header">
        <div>
          <h1 className="page-title">📋 Laporan Harian Kasir & Re-print Struk</h1>
          <p className="page-desc">
            Pencatatan rekapitulasi kas harian, tutup kasir shift, dan cetak ulang seluruh struk transaksi pelanggan.
          </p>
        </div>
      </div>

      {alert.message && (
        <div className={`alert alert-${alert.type}`}>
          <span>{alert.type === 'success' ? '✅' : '⚠️'}</span> {alert.message}
          <button type="button" className="close-alert-btn" onClick={() => setAlert({ type: '', message: '' })}>✕</button>
        </div>
      )}

      {/* 1. KARTU REKAP TRANSAKSI HARI INI */}
      <div className="stat-cards-grid">
        <div className="stat-card stat-primary">
          <div className="stat-card-header">
            <span className="stat-card-title">Total Omzet Kasir Hari Ini</span>
            <span className="stat-card-icon">💰</span>
          </div>
          <div className="stat-card-value">{formatRupiah(totalOmzetHariIni)}</div>
          <div className="stat-card-meta">
            <span>{todayTransactions.length} Transaksi Selesai</span>
          </div>
        </div>

        <div className="stat-card stat-success">
          <div className="stat-card-header">
            <span className="stat-card-title">Penerimaan Kas Tunai</span>
            <span className="stat-card-icon">💵</span>
          </div>
          <div className="stat-card-value">{formatRupiah(totalTunaiHariIni)}</div>
          <div className="stat-card-meta"><span>Wajib ada di laci kasir</span></div>
        </div>

        <div className="stat-card stat-warning">
          <div className="stat-card-header">
            <span className="stat-card-title">Penerimaan Non-Tunai</span>
            <span className="stat-card-icon">📱</span>
          </div>
          <div className="stat-card-value">{formatRupiah(totalQRISHariIni + totalTransferHariIni)}</div>
          <div className="stat-card-meta">
            <span>QRIS: {formatRupiah(totalQRISHariIni)} | Transfer: {formatRupiah(totalTransferHariIni)}</span>
          </div>
        </div>
      </div>

      {/* 2. FORM PENUTUPAN & PENCATATAN KASIR HARIAN */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">📝 Formulir Pencatatan & Tutup Kasir Harian</h2>
          <span className="badge badge-info">Petugas: {currentUser?.nama || 'Kasir'}</span>
        </div>

        <form onSubmit={handleSaveDailyReport} className="modal-form" style={{ padding: 0 }}>
          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="modal-awal">Modal Awal Laci Kasir (Rp)</label>
              <input
                id="modal-awal"
                type="number"
                min="0"
                step="5000"
                className="form-control"
                value={modalAwal}
                onChange={(e) => setModalAwal(Number(e.target.value) || 0)}
              />
              <small className="text-muted">Uang kembalian yang disiapkan sebelum buka kasir</small>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="kas-fisik">Uang Fisik di Laci Saat Ini (Rp) *</label>
              <input
                id="kas-fisik"
                type="number"
                min="0"
                step="1000"
                required
                className="form-control font-bold"
                placeholder={String(targetKasTunai)}
                value={kasFisik}
                onChange={(e) => setKasFisik(e.target.value)}
              />
              <small className="text-muted">Target kas fisik seharusnya: <strong>{formatRupiah(targetKasTunai)}</strong></small>
            </div>
          </div>

          {/* INDIKATOR SELISIH KAS */}
          <div className="change-display-box" style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px' }}>
            <div>
              <span className="font-bold">Status Selisih Kas Laci: </span>
              <span className={selisihKas === 0 ? 'text-success font-bold' : selisihKas > 0 ? 'text-primary font-bold' : 'text-danger font-bold'}>
                {selisihKas === 0 ? 'SEIMBANG (PAS)' : selisihKas > 0 ? `LEBIH (+${formatRupiah(selisihKas)})` : `KURANG (${formatRupiah(selisihKas)})`}
              </span>
            </div>
            <div className="font-bold">
              Total Fisik Dihitung: {formatRupiah(numKasFisik)}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="catatan-kasir">Catatan Kasir / Keterangan Penutupan</label>
            <textarea
              id="catatan-kasir"
              rows="2"
              className="form-control"
              placeholder="Contoh: Seluruh transaksi tercatat rapi, uang kas fisik seimbang dengan sistem."
              value={catatanKasir}
              onChange={(e) => setCatatanKasir(e.target.value)}
            ></textarea>
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '14px' }}>
            <button
              type="submit"
              disabled={isSubmittingReport || reportSaved}
              className="btn btn-primary"
            >
              {isSubmittingReport ? 'Menyimpan...' : reportSaved ? '✓ Laporan Tersimpan' : '💾 Simpan Laporan Harian ke Sistem'}
            </button>
          </div>
        </form>
      </div>

      {/* 3. RIWAYAT TRANSAKSI & RE-PRINT STRUK KASIR */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">🖨️ Riwayat Transaksi & Re-print Struk Pelanggan</h2>
          <span className="badge badge-info">{transactions.length} Struk Tersimpan</span>
        </div>

        {/* PENCARIAN STRUK */}
        <form onSubmit={handleSearch} className="search-form-row" style={{ marginBottom: '16px', display: 'flex', gap: '10px' }}>
          <div className="search-input-wrapper flex-1">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="form-control"
              placeholder="Cari struk berdasarkan Nomor Struk (misal: 1 atau TRX-00001) atau nama menu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">Cari Struk</button>
          {searchQuery && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchQuery('');
                fetchTodayTransactions('');
              }}
            >
              Reset
            </button>
          )}
        </form>

        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Memuat daftar transaksi...</p>
          </div>
        ) : transactions.length === 0 ? (
          <div className="empty-state">
            <span>🛒</span>
            <p>Belum ada riwayat transaksi yang tercatat.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>No. Struk</th>
                  <th>Tanggal & Waktu</th>
                  <th>Kasir</th>
                  <th>Item Menu</th>
                  <th>Metode</th>
                  <th>Total Tagihan</th>
                  <th>Aksi Re-print</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const invoiceNo = `TRX-${String(tx.id).padStart(5, '0')}`;
                  const itemsSummary = tx.items && tx.items.length > 0
                    ? tx.items.map((it) => `${it.nama_produk} (${it.jumlah}x)`).join(', ')
                    : '-';

                  return (
                    <tr key={tx.id}>
                      <td className="font-bold">{invoiceNo}</td>
                      <td>{formatTanggal(tx.created_at)}</td>
                      <td>{tx.nama_kasir || 'Kasir'}</td>
                      <td title={itemsSummary}>
                        {itemsSummary.length > 35 ? `${itemsSummary.substring(0, 35)}...` : itemsSummary}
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
                          title="Cetak ulang struk kasir thermal 58mm"
                        >
                          🖨️ Re-print Struk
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

      {/* POPUP STRUK CETAK THERMAL RE-PRINT */}
      {activeReceipt && (
        <Receipt
          transaction={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
