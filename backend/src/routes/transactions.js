import express from 'express';
import { pool, query } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// GET /api/transactions
// Melihat riwayat transaksi lengkap dengan detail item-nya
router.get('/', requireAuth, async (req, res) => {
  try {
    const { search, limit = 100, offset = 0 } = req.query;

    let baseQuery = `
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
      FROM transactions t
      LEFT JOIN transaction_items ti ON t.id = ti.id_transaksi
    `;

    const whereClauses = [];
    const params = [];

    if (search && search.trim() !== '') {
      params.push(`%${search.trim().toLowerCase()}%`);
      const pIdx = `$${params.length}`;
      // Cari berdasarkan ID transaksi, nama kasir, atau nama produk dalam item
      whereClauses.push(`(
        CAST(t.id AS TEXT) LIKE ${pIdx} OR 
        LOWER(t.nama_kasir) LIKE ${pIdx} OR 
        EXISTS (
          SELECT 1 FROM transaction_items ti2 
          WHERE ti2.id_transaksi = t.id AND LOWER(ti2.nama_produk) LIKE ${pIdx}
        )
      )`);
    }

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    }

    baseQuery += ' GROUP BY t.id ORDER BY t.created_at DESC';

    params.push(parseInt(limit, 10));
    baseQuery += ` LIMIT $${params.length}`;

    params.push(parseInt(offset, 10));
    baseQuery += ` OFFSET $${params.length}`;

    const result = await query(baseQuery, params);

    res.json({
      success: true,
      transactions: result.rows
    });
  } catch (error) {
    console.error('Error saat mengambil riwayat transaksi:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil riwayat transaksi.'
    });
  }
});

// GET /api/transactions/:id
// Mengambil 1 transaksi spesifik lengkap dengan items untuk struk re-print
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;

    const txResult = await query('SELECT * FROM transactions WHERE id = $1', [id]);
    if (txResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan.' });
    }

    const itemsResult = await query(`
      SELECT id, id_produk, nama_produk, harga, jumlah, subtotal
      FROM transaction_items
      WHERE id_transaksi = $1
      ORDER BY id ASC
    `, [id]);

    const transaction = {
      ...txResult.rows[0],
      items: itemsResult.rows
    };

    res.json({
      success: true,
      transaction
    });
  } catch (error) {
    console.error('Error saat mengambil detail transaksi:', error);
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil detail transaksi.'
    });
  }
});

// POST /api/transactions
// Membuat transaksi baru (checkout kasir) dengan Database Transaction BEGIN / COMMIT / ROLLBACK
router.post('/', requireAuth, async (req, res) => {
  const client = await pool.connect();

  try {
    const { items, diskon = 0, metode_bayar = 'Tunai', uang_dibayar = 0 } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Keranjang belanja kosong. Pilih minimal 1 produk.'
      });
    }

    const discountAmount = Number(diskon) || 0;
    const paidAmount = Number(uang_dibayar) || 0;

    // MULAI DATABASE TRANSACTION
    await client.query('BEGIN');

    let subtotalCalculated = 0;
    const validatedItems = [];

    // 1. Validasi & Cek Stok Tiap Item
    for (const item of items) {
      const qty = parseInt(item.jumlah, 10);
      if (isNaN(qty) || qty <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Jumlah untuk item "${item.nama_produk || 'Produk'}" harus lebih dari 0.`
        });
      }

      // Kunci baris produk dengan FOR UPDATE untuk mencegah race condition stok
      const productQuery = await client.query(
        'SELECT id, nama, harga_jual, stok, status_aktif FROM products WHERE id = $1 FOR UPDATE',
        [item.id_produk]
      );

      if (productQuery.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Produk ID ${item.id_produk} tidak ditemukan di database.`
        });
      }

      const product = productQuery.rows[0];

      if (!product.status_aktif) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Produk "${product.nama}" saat ini sedang dinonaktifkan.`
        });
      }

      if (product.stok < qty) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Stok produk "${product.nama}" tidak cukup! Stok tersisa: ${product.stok}, diminta: ${qty}.`
        });
      }

      const itemPrice = Number(product.harga_jual);
      const itemSubtotal = itemPrice * qty;
      subtotalCalculated += itemSubtotal;

      validatedItems.push({
        id_produk: product.id,
        nama_produk: product.nama,
        harga: itemPrice,
        jumlah: qty,
        subtotal: itemSubtotal
      });
    }

    const finalTotal = Math.max(0, subtotalCalculated - discountAmount);
    let changeAmount = 0;

    if (metode_bayar === 'Tunai') {
      if (paidAmount < finalTotal) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Uang yang dibayarkan (Rp ${paidAmount.toLocaleString('id-ID')}) kurang dari total tagihan (Rp ${finalTotal.toLocaleString('id-ID')}).`
        });
      }
      changeAmount = paidAmount - finalTotal;
    } else {
      // Untuk QRIS dan Transfer dianggap uang pas
      changeAmount = 0;
    }

    const cashierName = req.user.nama || 'Kasir SMP UMP';
    const cashierId = req.user.id || null;

    // 2. Insert ke Tabel transactions
    const txInsertResult = await client.query(`
      INSERT INTO transactions (total, diskon, metode_bayar, uang_dibayar, kembalian, nama_kasir, id_kasir, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
      RETURNING *
    `, [
      finalTotal,
      discountAmount,
      metode_bayar,
      metode_bayar === 'Tunai' ? paidAmount : finalTotal,
      changeAmount,
      cashierName,
      cashierId
    ]);

    const newTransaction = txInsertResult.rows[0];
    const insertedItems = [];

    // 3. Insert ke Tabel transaction_items & Kurangi Stok Produk
    for (const valItem of validatedItems) {
      const itemInsert = await client.query(`
        INSERT INTO transaction_items (id_transaksi, id_produk, nama_produk, harga, jumlah, subtotal)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `, [
        newTransaction.id,
        valItem.id_produk,
        valItem.nama_produk,
        valItem.harga,
        valItem.jumlah,
        valItem.subtotal
      ]);
      insertedItems.push(itemInsert.rows[0]);

      // Kurangi stok di tabel products
      await client.query(`
        UPDATE products
        SET stok = stok - $1
        WHERE id = $2
      `, [valItem.jumlah, valItem.id_produk]);
    }

    // COMMIT TRANSAKSI DATABASE
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Transaksi berhasil disimpan.',
      transaction: {
        ...newTransaction,
        subtotal: subtotalCalculated,
        items: insertedItems
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error saat checkout transaksi:', error);
    res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada sistem saat memproses transaksi.'
    });
  } finally {
    client.release();
  }
});

export default router;
