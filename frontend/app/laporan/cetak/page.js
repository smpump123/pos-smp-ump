'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiFetch, formatRupiah, formatTanggal, getNamaBulan } from '../../../lib/api';

function CetakLaporanContent() {
  const searchParams = useSearchParams();
  const year = searchParams.get('year') || String(new Date().getFullYear());
  const month = searchParams.get('month') || String(new Date().getMonth() + 1);

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchReport = async () => {
      try {
        setLoading(true);
        const data = await apiFetch(`/reports/monthly?year=${year}&month=${month}`);
        setReportData(data);
      } catch (err) {
        setError(err.message || 'Gagal mengambil data laporan untuk dicetak.');
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [year, month]);

  const handlePrint = () => {
    window.print();
  };

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(new Date());

  if (loading) {
    return (
      <div className="print-loading-screen">
        <div className="spinner"></div>
        <p>Menyiapkan dokumen laporan resmi A4...</p>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="print-error-screen">
        <h2>⚠️ Terjadi Kesalahan</h2>
        <p>{error || 'Laporan tidak ditemukan.'}</p>
        <button onClick={() => window.close()} className="btn btn-secondary">Tutup Halaman</button>
      </div>
    );
  }

  const { summary, payment_methods, top_products, daily_revenue, finance_entries } = reportData;

  return (
    <div className="cetak-page-wrapper">
      {/* TOMBOL AKSI ATAS (TIDAK IKUT TERCETAK) */}
      <div className="print-controls-bar no-print">
        <button onClick={() => window.close()} className="btn btn-secondary">
          ✕ Tutup Jendela
        </button>
        <button onClick={handlePrint} className="btn btn-success btn-lg">
          🖨️ Cetak Dokumen / Simpan PDF
        </button>
      </div>

      {/* DOKUMEN CETAK A4 RESMI */}
      <div id="cetak-laporan-area" className="a4-document-paper">
        {/* KOP RESMI SEKOLAH & KANTIN */}
        <div className="doc-kop-header">
          <div className="kop-logo-box">🏫</div>
          <div className="kop-text">
            <h1 className="kop-school-name">SMP UNIVERSITAS MUHAMMADIYAH PURWOKERTO</h1>
            <h2 className="kop-title">UNIT PENGELOLA KANTIN & KOPERASI SISWA</h2>
            <p className="kop-address">
              Jl. KH. Ahmad Dahlan, Dukuhwaluh, Kec. Kembaran, Kabupaten Banyumas, Jawa Tengah 53182
            </p>
          </div>
        </div>

        <div className="doc-divider-double"></div>

        {/* JUDUL LAPORAN */}
        <div className="doc-title-block">
          <h3 className="doc-report-title">LAPORAN KEUANGAN & OMZET KANTIN</h3>
          <p className="doc-report-period">
            Periode: <strong>{getNamaBulan(month).toUpperCase()} {year}</strong>
          </p>
        </div>

        {/* 1. RINGKASAN KEUANGAN UTAMA */}
        <div className="doc-section">
          <h4 className="doc-section-title">I. RINGKASAN ARUS KAS & LABA RUGI</h4>
          <table className="doc-table">
            <tbody>
              <tr>
                <td className="doc-label-col">Total Omzet Penjualan Kasir</td>
                <td className="doc-val-col font-bold">{formatRupiah(summary.total_omzet)}</td>
              </tr>
              <tr>
                <td className="doc-label-col">Total Transaksi Penjualan</td>
                <td className="doc-val-col">{summary.total_transaksi} Transaksi</td>
              </tr>
              <tr>
                <td className="doc-label-col">Total Diskon Diberikan</td>
                <td className="doc-val-col text-danger">-{formatRupiah(summary.total_diskon)}</td>
              </tr>
              <tr>
                <td className="doc-label-col">Estimasi Harga Pokok Penjualan (HPP Modal Menu)</td>
                <td className="doc-val-col text-danger">-{formatRupiah(summary.total_modal)}</td>
              </tr>
              <tr className="row-highlight">
                <td className="doc-label-col font-bold">Laba Kotor Penjualan (Omzet - Modal HPP)</td>
                <td className="doc-val-col font-bold text-success">{formatRupiah(summary.laba_kotor)}</td>
              </tr>
              <tr>
                <td className="doc-label-col">Total Pemasukan Kas Lain (Non-Penjualan)</td>
                <td className="doc-val-col text-success">+{formatRupiah(summary.total_pemasukan_lain)}</td>
              </tr>
              <tr>
                <td className="doc-label-col">Total Biaya Operasional / Kas Keluar</td>
                <td className="doc-val-col text-danger">-{formatRupiah(summary.total_pengeluaran)}</td>
              </tr>
              <tr className="row-total-accent">
                <td className="doc-label-col font-bold">ESTIMASI LABA BERSIH PERIODE INI</td>
                <td className="doc-val-col font-bold">{formatRupiah(summary.laba_bersih)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 2. REKAP PER METODE PEMBAYARAN */}
        <div className="doc-section">
          <h4 className="doc-section-title">II. DISTRIBUSI METODE PEMBAYARAN</h4>
          <table className="doc-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Metode Bayar</th>
                <th>Jumlah Transaksi</th>
                <th>Total Nominal</th>
                <th>Persentase</th>
              </tr>
            </thead>
            <tbody>
              {payment_methods.length === 0 ? (
                <tr><td colSpan="5" className="text-center">Tidak ada data</td></tr>
              ) : (
                payment_methods.map((pm, i) => {
                  const pct = summary.total_omzet > 0 
                    ? ((pm.total_nominal / summary.total_omzet) * 100).toFixed(1)
                    : 0;
                  return (
                    <tr key={i}>
                      <td className="text-center">{i + 1}</td>
                      <td className="font-bold">{pm.metode_bayar}</td>
                      <td>{pm.jumlah_transaksi} Transaksi</td>
                      <td className="font-bold">{formatRupiah(pm.total_nominal)}</td>
                      <td>{pct}%</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 3. TOP 10 PRODUK TERLARIS */}
        <div className="doc-section">
          <h4 className="doc-section-title">III. TOP 10 PRODUK / MENU PALING LAKU</h4>
          <table className="doc-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Menu / Produk</th>
                <th>Total Porsi Terjual</th>
                <th>Total Omzet</th>
              </tr>
            </thead>
            <tbody>
              {top_products.length === 0 ? (
                <tr><td colSpan="4" className="text-center">Tidak ada data</td></tr>
              ) : (
                top_products.map((p, i) => (
                  <tr key={i}>
                    <td className="text-center">{i + 1}</td>
                    <td className="font-bold">{p.nama_produk}</td>
                    <td>{p.total_terjual} porsi</td>
                    <td className="font-bold text-success">{formatRupiah(p.total_pendapatan)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 4. REKAP OMZET HARIAN */}
        <div className="doc-section">
          <h4 className="doc-section-title">IV. REKAPITULASI PENJUALAN HARIAN</h4>
          <table className="doc-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jumlah Transaksi</th>
                <th>Omzet Harian</th>
              </tr>
            </thead>
            <tbody>
              {daily_revenue.length === 0 ? (
                <tr><td colSpan="3" className="text-center">Tidak ada transaksi</td></tr>
              ) : (
                daily_revenue.map((dr, i) => (
                  <tr key={i}>
                    <td>{formatTanggal(dr.tanggal, false)}</td>
                    <td>{dr.total_transaksi} Transaksi</td>
                    <td className="font-bold">{formatRupiah(dr.total_omzet)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 5. RINCIAN PENGELUARAN & KAS MASUK NON-PENJUALAN */}
        {finance_entries.length > 0 && (
          <div className="doc-section">
            <h4 className="doc-section-title">V. RINCIAN CATATAN KAS OPERASIONAL</h4>
            <table className="doc-table">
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
                {finance_entries.map((fe, i) => (
                  <tr key={i}>
                    <td>{formatTanggal(fe.tanggal_entry, false)}</td>
                    <td>{fe.jenis === 'IN' ? 'Kas Masuk' : 'Kas Keluar'}</td>
                    <td className="font-bold">{fe.kategori}</td>
                    <td>{fe.keterangan || '-'}</td>
                    <td className="font-bold">{formatRupiah(fe.jumlah)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* KOLOM TANDA TANGAN RESMI */}
        <div className="doc-signatures-wrapper">
          <div className="sig-date-line">
            Purwokerto, {todayFormatted}
          </div>

          <div className="sig-columns">
            <div className="sig-box">
              <p className="sig-role">Mengetahui,</p>
              <p className="sig-title">Kepala Sekolah SMP UMP</p>
              <div className="sig-space"></div>
              <p className="sig-name font-bold underline">( .................................................... )</p>
              <p className="sig-nip">NIP/NBM: .......................................</p>
            </div>

            <div className="sig-box">
              <p className="sig-role">Dibuat & Diverifikasi,</p>
              <p className="sig-title">Pengelola Kantin / Administrator</p>
              <div className="sig-space"></div>
              <p className="sig-name font-bold underline">( .................................................... )</p>
              <p className="sig-nip">NBM: ...........................................</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CetakLaporanBulananPage() {
  return (
    <Suspense fallback={
      <div className="print-loading-screen">
        <div className="spinner"></div>
        <p>Memuat parameter cetak...</p>
      </div>
    }>
      <CetakLaporanContent />
    </Suspense>
  );
}
