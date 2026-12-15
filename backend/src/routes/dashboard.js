import express from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/dashboard/summary
// Menghasilkan ringkasan ringkas untuk Dashboard POS
router.get('/summary', requireAuth, async (req, res) => {
  try {
    // 1. Ringkasan Hari Ini (Penjualan)
    const todaySalesQuery = await query(`
      SELECT 
        COALESCE(SUM(total), 0) AS omzet_hari_ini,
        COUNT(id) AS jumlah_transaksi_hari_ini
      FROM transactions
      WHERE DATE(created_at AT TIME ZONE 'Asia/Jakarta') = DATE(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')
    `);
    const { omzet_hari_ini, jumlah_transaksi_hari_ini } = todaySalesQuery.rows[0];

    // 2. Ringkasan Hari Ini (Pemasukan & Pengeluaran Non-Penjualan)
    const todayFinanceQuery = await query(`
      SELECT 
        COALESCE(SUM(CASE WHEN jenis = 'IN' THEN jumlah ELSE 0 END), 0) AS pemasukan_hari_ini,
        COALESCE(SUM(CASE WHEN jenis = 'OUT' THEN jumlah ELSE 0 END), 0) AS pengeluaran_hari_ini
      FROM finance_entries
      WHERE tanggal_entry = DATE(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')
    `);
    const { pemasukan_hari_ini, pengeluaran_hari_ini } = todayFinanceQuery.rows[0];

    // 3. Daftar Produk dengan Stok Menipis (stok <= stok_minimum)
    const lowStockQuery = await query(`
      SELECT id, nama, kategori, stok, stok_minimum, satuan, harga_jual
      FROM products
      WHERE stok <= stok_minimum AND status_aktif = true
      ORDER BY stok ASC
      LIMIT 10
    `);

    // 4. 5 Transaksi Terakhir Beserta Rincian Itemnya
    const recentTxQuery = await query(`
      SELECT t.*, 
        json_agg(
          json_build_object(
            'id', ti.id,
            'id_produk', ti.id_produk,
            'nama_produk', ti.nama_produk,
            'harga', ti.harga,
            'jumlah', ti.jumlah,
            'subtotal', ti.subtotal
          ) ORDER BY ti.id ASC
        ) as items
      FROM (
        SELECT * FROM transactions
        ORDER BY created_at DESC
        LIMIT 5
      ) t
      LEFT JOIN transaction_items ti ON t.id = ti.id_transaksi
      GROUP BY t.id, t.total, t.diskon, t.metode_bayar, t.uang_dibayar, t.kembalian, t.nama_kasir, t.id_kasir, t.created_at
      ORDER BY t.created_at DESC
    `);

    res.json({
      success: true,
      summary: {
        omzet_hari_ini: Number(omzet_hari_ini),
        jumlah_transaksi_hari_ini: parseInt(jumlah_transaksi_hari_ini, 10),
        pemasukan_hari_ini: Number(pemasukan_hari_ini),
        pengeluaran_hari_ini: Number(pengeluaran_hari_ini),
        total_stok_menipis_count: lowStockQuery.rows.length
      },
      low_stock_products: lowStockQuery.rows,
      recent_transactions: recentTxQuery.rows
    });
  } catch (error) {
    console.error('Error saat mengambil ringkasan dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data dashboard.'
    });
  }
});

// GET /api/dashboard/chart
// Menghasilkan grafik omzet 7 hari terakhir
router.get('/chart', requireAuth, async (req, res) => {
  try {
    const result = await query(`
      WITH date_series AS (
        SELECT generate_series(
          DATE(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta') - INTERVAL '6 days',
          DATE(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta'),
          '1 day'::interval
        )::date AS day
      )
      SELECT 
        TO_CHAR(ds.day, 'YYYY-MM-DD') as tanggal,
        TO_CHAR(ds.day, 'Dy, DD Mon') as label,
        COALESCE(SUM(t.total), 0)::numeric as total_omzet,
        COUNT(t.id)::int as jumlah_transaksi
      FROM date_series ds
      LEFT JOIN transactions t ON DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') = ds.day
      GROUP BY ds.day
      ORDER BY ds.day ASC
    `);

    res.json({
      success: true,
      chart_data: result.rows.map(r => ({
        tanggal: r.tanggal,
        label: r.label,
        total_omzet: Number(r.total_omzet),
        jumlah_transaksi: parseInt(r.jumlah_transaksi, 10)
      }))
    });
  } catch (error) {
    console.error('Error saat mengambil data grafik dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data grafik omzet.'
    });
  }
});

export default router;
