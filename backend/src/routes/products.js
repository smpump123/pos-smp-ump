import express from 'express';
import { query } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

// GET /api/products
// Melihat semua produk dengan filter pencarian dan kategori
router.get('/', requireAuth, async (req, res) => {
  try {
    const { search, kategori, aktif_only } = req.query;
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (aktif_only === 'true') {
      sql += ' AND status_aktif = true';
    }

    if (kategori && kategori !== 'Semua') {
      params.push(kategori);
      sql += ` AND kategori = $${params.length}`;
    }

    if (search && search.trim() !== '') {
      params.push(`%${search.trim().toLowerCase()}%`);
      sql += ` AND LOWER(nama) LIKE $${params.length}`;
    }

    sql += ' ORDER BY nama ASC';

    const result = await query(sql, params);
    res.json({
      success: true,
      products: result.rows
    });
  } catch (error) {
    console.error('Error saat mengambil produk:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil daftar produk.'
    });
  }
});

// POST /api/products
// Tambah produk baru
router.post('/', requireAuth, async (req, res) => {
  try {
    const { nama, kategori, harga_jual, harga_modal, stok, stok_minimum, satuan } = req.body;

    if (!nama || !kategori || harga_jual === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Nama produk, kategori, dan harga jual wajib diisi.'
      });
    }

    const result = await query(`
      INSERT INTO products (nama, kategori, harga_jual, harga_modal, stok, stok_minimum, satuan, status_aktif)
      VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      RETURNING *
    `, [
      nama.trim(),
      kategori,
      Number(harga_jual) || 0,
      Number(harga_modal) || 0,
      parseInt(stok, 10) || 0,
      parseInt(stok_minimum, 10) || 5,
      satuan || 'porsi'
    ]);

    res.status(201).json({
      success: true,
      message: 'Produk berhasil ditambahkan.',
      product: result.rows[0]
    });
  } catch (error) {
    console.error('Error saat menambah produk:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menambah produk baru.'
    });
  }
});

// PUT /api/products/:id
// Edit produk
router.put('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, kategori, harga_jual, harga_modal, stok, stok_minimum, satuan, status_aktif } = req.body;

    const result = await query(`
      UPDATE products
      SET nama = COALESCE($1, nama),
          kategori = COALESCE($2, kategori),
          harga_jual = COALESCE($3, harga_jual),
          harga_modal = COALESCE($4, harga_modal),
          stok = COALESCE($5, stok),
          stok_minimum = COALESCE($6, stok_minimum),
          satuan = COALESCE($7, satuan),
          status_aktif = COALESCE($8, status_aktif)
      WHERE id = $9
      RETURNING *
    `, [
      nama ? nama.trim() : null,
      kategori || null,
      harga_jual !== undefined ? Number(harga_jual) : null,
      harga_modal !== undefined ? Number(harga_modal) : null,
      stok !== undefined ? parseInt(stok, 10) : null,
      stok_minimum !== undefined ? parseInt(stok_minimum, 10) : null,
      satuan || null,
      status_aktif !== undefined ? Boolean(status_aktif) : null,
      id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    }

    res.json({
      success: true,
      message: 'Produk berhasil diperbarui.',
      product: result.rows[0]
    });
  } catch (error) {
    console.error('Error saat update produk:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui produk.'
    });
  }
});

// DELETE /api/products/:id
// Hapus produk
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query('DELETE FROM products WHERE id = $1 RETURNING id, nama', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    }

    res.json({
      success: true,
      message: `Produk "${result.rows[0].nama}" berhasil dihapus.`
    });
  } catch (error) {
    console.error('Error saat hapus produk:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menghapus produk. Jika produk sudah pernah ditransaksikan, produk tidak dapat dihapus permanen.'
    });
  }
});

// POST /api/products/:id/add-stock
// Tambah stok produk
router.post('/:id/add-stock', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { jumlah } = req.body;

    const tambahan = parseInt(jumlah, 10);
    if (isNaN(tambahan) || tambahan <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Jumlah penambahan stok harus berupa angka lebih besar dari 0.'
      });
    }

    const result = await query(`
      UPDATE products
      SET stok = stok + $1
      WHERE id = $2
      RETURNING *
    `, [tambahan, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Produk tidak ditemukan.' });
    }

    res.json({
      success: true,
      message: `Stok produk "${result.rows[0].nama}" berhasil ditambah sebanyak ${tambahan}. Stok sekarang: ${result.rows[0].stok}.`,
      product: result.rows[0]
    });
  } catch (error) {
    console.error('Error saat tambah stok:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal menambah stok produk.'
    });
  }
});

export default router;
