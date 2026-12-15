import express from 'express';
import { query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/finance
// Mengambil catatan keuangan pemasukan (IN) & pengeluaran (OUT)
router.get('/', requireAuth, async (req, res) => {
  try {
    const { jenis, month, year } = req.query;
    let sql = 'SELECT * FROM finance_entries WHERE 1=1';
    const params = [];

    if (jenis && (jenis === 'IN' || jenis === 'OUT')) {
      params.push(jenis);
      sql += ` AND jenis = $${params.length}`;
    }

    if (year) {
      params.push(parseInt(year, 10));
      sql += ` AND EXTRACT(YEAR FROM tanggal_entry) = $${params.length}`;
    }

    if (month) {
      params.push(parseInt(month, 10));
      sql += ` AND EXTRACT(MONTH FROM tanggal_entry) = $${params.length}`;
    }

    sql += ' ORDER BY tanggal_entry DESC, id DESC';

    const result = await query(sql, params);

    // Hitung ringkasan akumulasi
    let totalIn = 0;
    let totalOut = 0;
    result.rows.forEach(row => {
      const amt = Number(row.jumlah);
      if (row.jenis === 'IN') totalIn += amt;
      else if (row.jenis === 'OUT') totalOut += amt;
    });

    res.json({
      success: true,
      entries: result.rows,
      summary: {
        total_pemasukan: totalIn,
        total_pengeluaran: totalOut,
        saldo_bersih: totalIn - totalOut
      }
    });
  } catch (error) {
    console.error('Error saat mengambil data keuangan:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil catatan keuangan.'
    });
  }
});

// POST /api/finance
// Mencatat pemasukan (IN) atau pengeluaran (OUT) di luar penjualan
router.post('/', requireAuth, async (req, res) => {
  try {
    const { jenis, kategori, keterangan, jumlah, tanggal_entry } = req.body;

    if (!jenis || !kategori || jumlah === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Jenis (IN/OUT), kategori, dan jumlah wajib diisi.'
      });
    }

    if (!['IN', 'OUT'].includes(jenis)) {
      return res.status(400).json({
        success: false,
        message: 'Jenis hanya boleh "IN" (Pemasukan) atau "OUT" (Pengeluaran).'
      });
    }

    const numAmount = Number(jumlah);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah uang harus berupa angka lebih besar dari 0.'
      });
    }

    const dateVal = tanggal_entry || new Date().toISOString().split('T')[0];

    const result = await query(`
      INSERT INTO finance_entries (jenis, kategori, keterangan, jumlah, tanggal_entry, created_at)
      VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
      RETURNING *
    `, [jenis, kategori.trim(), (keterangan || '').trim(), numAmount, dateVal]);

    res.status(201).json({
      success: true,
      message: `Catatan ${jenis === 'IN' ? 'Pemasukan' : 'Pengeluaran'} berhasil disimpan.`,
      entry: result.rows[0]
    });
  } catch (error) {
    console.error('Error saat mencatat keuangan:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mencatat data keuangan.'
    });
  }
});

// DELETE /api/finance/:id
// Menghapus catatan keuangan
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query('DELETE FROM finance_entries WHERE id = $1 RETURNING *', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Catatan keuangan tidak ditemukan.' });
    }

    res.json({
      success: true,
      message: 'Catatan keuangan berhasil dihapus.'
    });
  } catch (error) {
    console.error('Error saat hapus catatan keuangan:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus catatan keuangan.'
    });
  }
});

export default router;
