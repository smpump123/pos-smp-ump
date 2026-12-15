'use client';

import React, { useState, useEffect } from 'react';
import { apiFetch, formatRupiah, formatTanggal, getCurrentUser } from '../../lib/api';

export default function KeuanganPage() {
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ total_pemasukan: 0, total_pengeluaran: 0, saldo_bersih: 0 });
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ type: '', message: '' });

  // Filter State
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [filterType, setFilterType] = useState('ALL');

  // Modal State Form Entry
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    jenis: 'OUT',
    kategori: 'Belanja Bahan Baku',
    keterangan: '',
    jumlah: '',
    tanggal_entry: new Date().toISOString().split('T')[0]
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchFinanceData = async () => {
    try {
      setLoading(true);
      let query = `?year=${selectedYear}&month=${selectedMonth}`;
      if (filterType !== 'ALL') {
        query += `&jenis=${filterType}`;
      }
      const data = await apiFetch(`/finance${query}`);
      setEntries(data.entries || []);
      setSummary(data.summary || { total_pemasukan: 0, total_pengeluaran: 0, saldo_bersih: 0 });
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Gagal memuat catatan keuangan.' });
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
    fetchFinanceData();
  }, [selectedMonth, selectedYear, filterType]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert({ type: '', message: '' });

    try {
      await apiFetch('/finance', {
        method: 'POST',
        body: JSON.stringify(formData)
      });

      setAlert({ type: 'success', message: `Catatan ${formData.jenis === 'IN' ? 'Pemasukan' : 'Pengeluaran'} berhasil disimpan!` });
      setIsModalOpen(false);
      setFormData({
        jenis: 'OUT',
        kategori: 'Belanja Bahan Baku',
        keterangan: '',
        jumlah: '',
        tanggal_entry: new Date().toISOString().split('T')[0]
      });
      fetchFinanceData();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Gagal menyimpan catatan keuangan.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entry) => {
    if (!confirm(`Hapus catatan ${entry.kategori} senilai ${formatRupiah(entry.jumlah)}?`)) return;

    try {
      await apiFetch(`/finance/${entry.id}`, { method: 'DELETE' });
      setAlert({ type: 'success', message: 'Catatan keuangan berhasil dihapus.' });
      fetchFinanceData();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Gagal menghapus catatan.' });
    }
  };

  return (
    <div className="page-container">
      {/* HEADER HALAMAN */}
      <div className="page-header">
        <div>
          <h1 className="page-title">💰 Manajemen Keuangan & Kas Kantin</h1>
          <p className="page-desc">Catat arus kas masuk (pemasukan di luar penjualan) dan arus kas keluar (belanja bahan, gas, operasional).</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          + Catat Kas Masuk / Keluar
        </button>
      </div>

      {alert.message && (
        <div className={`alert alert-${alert.type}`}>
          <span>{alert.type === 'success' ? '✅' : '⚠️'}</span> {alert.message}
          <button type="button" className="close-alert-btn" onClick={() => setAlert({ type: '', message: '' })}>✕</button>
        </div>
      )}

      {/* 3 KARTU RINGKASAN SALDO KAS */}
      <div className="stat-cards-grid">
        <div className="stat-card stat-success">
          <div className="stat-card-header">
            <span className="stat-card-title">Total Kas Masuk (IN)</span>
            <span className="stat-card-icon">📥</span>
          </div>
          <div className="stat-card-value">{formatRupiah(summary.total_pemasukan)}</div>
          <div className="stat-card-meta"><span>Pemasukan non-penjualan / modal tambahan</span></div>
        </div>

        <div className="stat-card stat-danger">
          <div className="stat-card-header">
            <span className="stat-card-title">Total Kas Keluar (OUT)</span>
            <span className="stat-card-icon">📤</span>
          </div>
          <div className="stat-card-value">{formatRupiah(summary.total_pengeluaran)}</div>
          <div className="stat-card-meta"><span>Pengeluaran belanja bahan, utilitas, gaji</span></div>
        </div>

        <div className="stat-card stat-primary">
          <div className="stat-card-header">
            <span className="stat-card-title">Saldo Arus Kas Bersih</span>
            <span className="stat-card-icon">💵</span>
          </div>
          <div className={`stat-card-value ${summary.saldo_bersih >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatRupiah(summary.saldo_bersih)}
          </div>
          <div className="stat-card-meta"><span>Selisih Pemasukan - Pengeluaran</span></div>
        </div>
      </div>

      {/* FILTER PERIODE & JENIS */}
      <div className="card filter-card">
        <div className="filter-controls-inline">
          <div className="form-group-inline">
            <label htmlFor="select-month">Bulan:</label>
            <select
              id="select-month"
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
            <label htmlFor="select-year">Tahun:</label>
            <select
              id="select-year"
              className="form-control"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div className="form-group-inline">
            <label htmlFor="select-type">Jenis:</label>
            <select
              id="select-type"
              className="form-control"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="ALL">Semua (IN & OUT)</option>
              <option value="IN">Hanya Pemasukan (IN)</option>
              <option value="OUT">Hanya Pengeluaran (OUT)</option>
            </select>
          </div>
        </div>
      </div>

      {/* TABEL RIWAYAT ARUS KAS */}
      <div className="card">
        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Memuat catatan keuangan...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="empty-state">
            <span>📝</span>
            <p>Belum ada catatan keuangan pada periode ini.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Tanggal</th>
                  <th>Jenis</th>
                  <th>Kategori</th>
                  <th>Keterangan</th>
                  <th>Jumlah Nominal</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, idx) => (
                  <tr key={entry.id}>
                    <td>{idx + 1}</td>
                    <td>{formatTanggal(entry.tanggal_entry, false)}</td>
                    <td>
                      <span className={`badge ${entry.jenis === 'IN' ? 'badge-success' : 'badge-danger'}`}>
                        {entry.jenis === 'IN' ? '📥 Kas Masuk' : '📤 Kas Keluar'}
                      </span>
                    </td>
                    <td className="font-bold">{entry.kategori}</td>
                    <td>{entry.keterangan || '-'}</td>
                    <td className={`font-bold ${entry.jenis === 'IN' ? 'text-success' : 'text-danger'}`}>
                      {entry.jenis === 'IN' ? '+' : '-'}{formatRupiah(entry.jumlah)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-xs btn-outline-danger"
                        onClick={() => handleDelete(entry)}
                        title="Hapus Catatan"
                      >
                        🗑️ Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL INPUT CATATAN KEUANGAN */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">💰 Catat Pemasukan / Pengeluaran Kas</h2>
              <button type="button" className="close-btn" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label className="form-label">Jenis Catatan Kas *</label>
                <div className="radio-pills">
                  <label className={`radio-pill ${formData.jenis === 'OUT' ? 'active-out' : ''}`}>
                    <input
                      type="radio"
                      name="jenis"
                      value="OUT"
                      checked={formData.jenis === 'OUT'}
                      onChange={() => setFormData({ ...formData, jenis: 'OUT', kategori: 'Belanja Bahan Baku' })}
                    />
                    📤 Pengeluaran (OUT)
                  </label>
                  <label className={`radio-pill ${formData.jenis === 'IN' ? 'active-in' : ''}`}>
                    <input
                      type="radio"
                      name="jenis"
                      value="IN"
                      checked={formData.jenis === 'IN'}
                      onChange={() => setFormData({ ...formData, jenis: 'IN', kategori: 'Modal Awal Kasir' })}
                    />
                    📥 Pemasukan (IN)
                  </label>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="kategori-entry">Kategori *</label>
                  <input
                    id="kategori-entry"
                    type="text"
                    required
                    className="form-control"
                    placeholder={formData.jenis === 'OUT' ? 'Belanja Bahan, Gas, Kebersihan, dll.' : 'Modal Tambahan, Sponsorship, dll.'}
                    value={formData.kategori}
                    onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="tanggal-entry">Tanggal *</label>
                  <input
                    id="tanggal-entry"
                    type="date"
                    required
                    className="form-control"
                    value={formData.tanggal_entry}
                    onChange={(e) => setFormData({ ...formData, tanggal_entry: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="jumlah-entry">Jumlah Nominal (Rp) *</label>
                <input
                  id="jumlah-entry"
                  type="number"
                  min="100"
                  step="500"
                  required
                  className="form-control"
                  placeholder="contoh: 50000"
                  value={formData.jumlah}
                  onChange={(e) => setFormData({ ...formData, jumlah: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="keterangan-entry">Keterangan / Catatan Tambahan</label>
                <textarea
                  id="keterangan-entry"
                  rows="3"
                  className="form-control"
                  placeholder="Detail barang atau keperluan..."
                  value={formData.keterangan}
                  onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
                ></textarea>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? 'Menyimpan...' : 'Simpan Catatan Kas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
