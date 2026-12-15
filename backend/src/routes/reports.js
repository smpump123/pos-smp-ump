import express from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// GET /api/reports/monthly?year=2026&month=11
// Menghasilkan laporan bulanan lengkap: ringkasan, breakdown metode bayar, top 10 produk, omzet harian, transaksi, dan rincian keuangan
router.get('/monthly', requireAuth, requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year, 10) || now.getFullYear();
    const month = parseInt(req.query.month, 10) || (now.getMonth() + 1);

    // 1. Ringkasan Transaksi Penjualan (Omzet, Total Diskon, Jumlah Transaksi)
    const salesSummaryQuery = await query(`
      SELECT 
        COALESCE(SUM(total), 0) AS total_omzet,
        COALESCE(SUM(diskon), 0) AS total_diskon,
        COUNT(id) AS total_transaksi
      FROM transactions
      WHERE EXTRACT(YEAR FROM created_at AT TIME ZONE 'Asia/Jakarta') = $1
        AND EXTRACT(MONTH FROM created_at AT TIME ZONE 'Asia/Jakarta') = $2
    `, [year, month]);

    const total_omzet = Number(salesSummaryQuery.rows[0].total_omzet);
    const total_diskon = Number(salesSummaryQuery.rows[0].total_diskon);
    const total_transaksi = parseInt(salesSummaryQuery.rows[0].total_transaksi, 10);

    // 2. Perhitungan Modal Produk Terjual (HPP) untuk menghitung Laba Bersih Penjualan
    const hppQuery = await query(`
      SELECT 
        COALESCE(SUM(ti.jumlah * COALESCE(p.harga_modal, 0)), 0) AS total_modal
      FROM transaction_items ti
      JOIN transactions t ON ti.id_transaksi = t.id
      LEFT JOIN products p ON ti.id_produk = p.id
      WHERE EXTRACT(YEAR FROM t.created_at AT TIME ZONE 'Asia/Jakarta') = $1
        AND EXTRACT(MONTH FROM t.created_at AT TIME ZONE 'Asia/Jakarta') = $2
    `, [year, month]);

    const total_modal = Number(hppQuery.rows[0].total_modal);
    const laba_kotor = total_omzet - total_modal;

    // 3. Ringkasan Pemasukan & Pengeluaran Non-Penjualan (Finance Entries)
    const financeSummaryQuery = await query(`
      SELECT 
        COALESCE(SUM(CASE WHEN jenis = 'IN' THEN jumlah ELSE 0 END), 0) AS total_pemasukan_lain,
        COALESCE(SUM(CASE WHEN jenis = 'OUT' THEN jumlah ELSE 0 END), 0) AS total_pengeluaran
      FROM finance_entries
      WHERE EXTRACT(YEAR FROM tanggal_entry) = $1
        AND EXTRACT(MONTH FROM tanggal_entry) = $2
    `, [year, month]);

    const total_pemasukan_lain = Number(financeSummaryQuery.rows[0].total_pemasukan_lain);
    const total_pengeluaran = Number(financeSummaryQuery.rows[0].total_pengeluaran);

    // Laba Bersih = (Laba Kotor Penjualan + Pemasukan Lain) - Pengeluaran Operasional
    const laba_bersih = laba_kotor + total_pemasukan_lain - total_pengeluaran;

    // 4. Breakdown Per Metode Bayar
    const paymentMethodsQuery = await query(`
      SELECT 
        metode_bayar,
        COUNT(id)::int AS jumlah_transaksi,
        COALESCE(SUM(total), 0)::numeric AS total_nominal
      FROM transactions
      WHERE EXTRACT(YEAR FROM created_at AT TIME ZONE 'Asia/Jakarta') = $1
        AND EXTRACT(MONTH FROM created_at AT TIME ZONE 'Asia/Jakarta') = $2
      GROUP BY metode_bayar
      ORDER BY total_nominal DESC
    `, [year, month]);

    // 5. Top 10 Produk Terlaris
    const topProductsQuery = await query(`
      SELECT 
        ti.nama_produk,
        SUM(ti.jumlah)::int AS total_terjual,
        COALESCE(SUM(ti.subtotal), 0)::numeric AS total_pendapatan
      FROM transaction_items ti
      JOIN transactions t ON ti.id_transaksi = t.id
      WHERE EXTRACT(YEAR FROM t.created_at AT TIME ZONE 'Asia/Jakarta') = $1
        AND EXTRACT(MONTH FROM t.created_at AT TIME ZONE 'Asia/Jakarta') = $2
      GROUP BY ti.nama_produk
      ORDER BY total_terjual DESC
      LIMIT 10
    `, [year, month]);

    // 6. Omzet Harian Sepanjang Bulan
    const dailyRevenueQuery = await query(`
      SELECT 
        TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM-DD') AS tanggal,
        COUNT(id)::int AS total_transaksi,
        COALESCE(SUM(total), 0)::numeric AS total_omzet
      FROM transactions
      WHERE EXTRACT(YEAR FROM created_at AT TIME ZONE 'Asia/Jakarta') = $1
        AND EXTRACT(MONTH FROM created_at AT TIME ZONE 'Asia/Jakarta') = $2
      GROUP BY DATE(created_at AT TIME ZONE 'Asia/Jakarta')
      ORDER BY tanggal ASC
    `, [year, month]);

    // 7. Daftar Seluruh Transaksi Sebulan
    const monthlyTransactionsQuery = await query(`
      SELECT t.*, 
        json_agg(
          json_build_object(
            'id', ti.id,
            'nama_produk', ti.nama_produk,
            'harga', ti.harga,
            'jumlah', ti.jumlah,
            'subtotal', ti.subtotal
          ) ORDER BY ti.id ASC
        ) as items
      FROM transactions t
      LEFT JOIN transaction_items ti ON t.id = ti.id_transaksi
      WHERE EXTRACT(YEAR FROM t.created_at AT TIME ZONE 'Asia/Jakarta') = $1
        AND EXTRACT(MONTH FROM t.created_at AT TIME ZONE 'Asia/Jakarta') = $2
      GROUP BY t.id
      ORDER BY t.created_at DESC
    `, [year, month]);

    // 8. Rincian Catatan Keuangan Sebulan
    const monthlyFinanceEntriesQuery = await query(`
      SELECT *
      FROM finance_entries
      WHERE EXTRACT(YEAR FROM tanggal_entry) = $1
        AND EXTRACT(MONTH FROM tanggal_entry) = $2
      ORDER BY tanggal_entry DESC, id DESC
    `, [year, month]);

    res.json({
      success: true,
      period: {
        year,
        month
      },
      summary: {
        total_omzet,
        total_transaksi,
        total_diskon,
        total_modal,
        laba_kotor,
        total_pemasukan_lain,
        total_pengeluaran,
        laba_bersih
      },
      payment_methods: paymentMethodsQuery.rows.map(r => ({
        metode_bayar: r.metode_bayar,
        jumlah_transaksi: parseInt(r.jumlah_transaksi, 10),
        total_nominal: Number(r.total_nominal)
      })),
      top_products: topProductsQuery.rows.map(r => ({
        nama_produk: r.nama_produk,
        total_terjual: parseInt(r.total_terjual, 10),
        total_pendapatan: Number(r.total_pendapatan)
      })),
      daily_revenue: dailyRevenueQuery.rows.map(r => ({
        tanggal: r.tanggal,
        total_transaksi: parseInt(r.total_transaksi, 10),
        total_omzet: Number(r.total_omzet)
      })),
      transactions: monthlyTransactionsQuery.rows,
      finance_entries: monthlyFinanceEntriesQuery.rows
    });
  } catch (error) {
    console.error('Error saat menghasilkan laporan bulanan:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data laporan bulanan.'
    });
  }
});

export default router;
