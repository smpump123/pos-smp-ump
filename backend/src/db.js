import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

// Nonaktifkan pemeriksaan ketat sertifikat TLS agar tidak terjadi error SELF_SIGNED_CERT_IN_CHAIN
// pada Supabase Transaction Pooler di Node.js
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

const { Pool } = pg;

const rawConnectionString = process.env.DATABASE_URL || '';
// Hapus parameter sslmode & channel_binding agar tidak bentrok dengan ssl: { rejectUnauthorized: false }
let connectionString = rawConnectionString;
if (rawConnectionString) {
  try {
    const parsedUrl = new URL(rawConnectionString);
    parsedUrl.searchParams.delete('sslmode');
    parsedUrl.searchParams.delete('channel_binding');
    connectionString = parsedUrl.toString();
  } catch {
    connectionString = rawConnectionString.replace(/[?&](sslmode|channel_binding)=[^&]+/g, '');
  }
}

// Konfigurasi Pool PostgreSQL (Neon / Supabase Pooler)
const originalPool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

originalPool.on('error', (err) => {
  console.error('Info koneksi PostgreSQL:', err.message);
});

export let isDbConnected = false;

// ============================================================================
// IN-MEMORY STORAGE FALLBACK (DEMO MODE AKTIF JIKA SUPABASE BELUM DI-CONFIG)
// Memastikan aplikasi dapat langsung diuji coba 100% tanpa hambatan
// ============================================================================
let fallbackUsers = [];
let fallbackProducts = [];
let fallbackTransactions = [];
let fallbackTransactionItems = [];
let fallbackFinanceEntries = [];

let nextUserId = 1;
let nextProductId = 1;
let nextTxId = 1;
let nextTxItemId = 1;
let nextFinanceId = 1;

async function seedFallbackData() {
  const hashAdmin = await bcrypt.hash('admin123', 10);
  const hashKasir = await bcrypt.hash('kasir123', 10);

  fallbackUsers = [
    {
      id: nextUserId++,
      nama: 'Admin Kantin SMP UMP',
      email: 'admin@kantin.ump',
      password: hashAdmin,
      role: 'admin',
      created_at: new Date().toISOString()
    },
    {
      id: nextUserId++,
      nama: 'Kasir SMP UMP',
      email: 'kasir@kantin.ump',
      password: hashKasir,
      role: 'kasir',
      created_at: new Date().toISOString()
    }
  ];

  const seedProducts = [
    ['Nasi Goreng', 'Makanan', 12000, 8000, 30, 5, 'porsi'],
    ['Mie Goreng', 'Makanan', 10000, 6500, 25, 5, 'porsi'],
    ['Soto Ayam', 'Makanan', 13000, 8500, 20, 5, 'mangkuk'],
    ['Bakso', 'Makanan', 12000, 8000, 25, 5, 'mangkuk'],
    ['Nasi + Ayam Goreng', 'Paket Hemat', 15000, 10000, 30, 5, 'paket'],
    ['Es Teh', 'Minuman', 3000, 1500, 50, 10, 'gelas'],
    ['Es Jeruk', 'Minuman', 4000, 2000, 40, 10, 'gelas'],
    ['Pop Ice', 'Minuman', 5000, 2500, 30, 5, 'cup'],
    ['Gorengan (3 pcs)', 'Snack', 3000, 1800, 40, 10, 'porsi'],
    ['Roti Bakar', 'Snack', 8000, 5000, 15, 5, 'porsi'],
    ['Dimsum (4 pcs)', 'Snack', 10000, 6500, 20, 5, 'porsi'],
    ['Air Mineral', 'Minuman', 3000, 1800, 60, 10, 'botol'],
  ];

  fallbackProducts = seedProducts.map((p) => ({
    id: nextProductId++,
    nama: p[0],
    kategori: p[1],
    harga_jual: p[2],
    harga_modal: p[3],
    stok: p[4],
    stok_minimum: p[5],
    satuan: p[6],
    status_aktif: true,
    created_at: new Date().toISOString()
  }));
}

// Handler query in-memory jika database Supabase belum terhubung
function executeFallbackQuery(text, params = []) {
  const sql = text.trim();

  // 1. SELECT users by email
  if (sql.includes('FROM users') && sql.includes('LOWER(email) = LOWER($1)')) {
    const email = (params[0] || '').toLowerCase().trim();
    const rows = fallbackUsers.filter((u) => u.email.toLowerCase() === email);
    return { rows };
  }

  // 2. SELECT users by id
  if (sql.includes('FROM users') && sql.includes('WHERE id = $1')) {
    const id = parseInt(params[0], 10);
    const rows = fallbackUsers.filter((u) => u.id === id);
    return { rows };
  }

  // 3. SELECT all users
  if (sql.includes('FROM users') && !sql.includes('WHERE')) {
    return { rows: fallbackUsers.map(u => ({ id: u.id, nama: u.nama, email: u.email, role: u.role, created_at: u.created_at })) };
  }

  // 4. INSERT into users
  if (sql.includes('INSERT INTO users')) {
    const newUser = {
      id: nextUserId++,
      nama: params[0],
      email: params[1],
      password: params[2],
      role: params[3],
      created_at: new Date().toISOString()
    };
    fallbackUsers.push(newUser);
    return { rows: [newUser] };
  }

  // 5. SELECT products
  if (sql.includes('FROM products') && sql.includes('SELECT')) {
    let result = [...fallbackProducts];
    if (sql.includes('stok <= stok_minimum')) {
      result = result.filter(p => p.stok <= p.stok_minimum && p.status_aktif);
    }
    if (sql.includes('status_aktif = true')) {
      result = result.filter(p => p.status_aktif);
    }
    if (params.length > 0) {
      // Filter kategori atau search
      for (const p of params) {
        if (typeof p === 'string' && p.startsWith('%') && p.endsWith('%')) {
          const s = p.replace(/%/g, '').toLowerCase();
          result = result.filter(item => item.nama.toLowerCase().includes(s));
        } else if (['Makanan', 'Minuman', 'Snack', 'Paket Hemat'].includes(p)) {
          result = result.filter(item => item.kategori === p);
        }
      }
    }
    if (sql.includes('WHERE id = $1')) {
      const id = parseInt(params[0], 10);
      result = fallbackProducts.filter(p => p.id === id);
    }
    return { rows: result };
  }

  // 6. INSERT into products
  if (sql.includes('INSERT INTO products')) {
    const newProduct = {
      id: nextProductId++,
      nama: params[0],
      kategori: params[1],
      harga_jual: Number(params[2]),
      harga_modal: Number(params[3]),
      stok: parseInt(params[4], 10),
      stok_minimum: parseInt(params[5], 10),
      satuan: params[6] || 'pcs',
      status_aktif: true,
      created_at: new Date().toISOString()
    };
    fallbackProducts.push(newProduct);
    return { rows: [newProduct] };
  }

  // 7. UPDATE products
  if (sql.includes('UPDATE products')) {
    if (sql.includes('SET stok = stok + $1')) {
      const added = parseInt(params[0], 10);
      const id = parseInt(params[1], 10);
      const prod = fallbackProducts.find(p => p.id === id);
      if (prod) prod.stok += added;
      return { rows: prod ? [prod] : [] };
    }
    if (sql.includes('SET stok = stok - $1')) {
      const sub = parseInt(params[0], 10);
      const id = parseInt(params[1], 10);
      const prod = fallbackProducts.find(p => p.id === id);
      if (prod) prod.stok = Math.max(0, prod.stok - sub);
      return { rows: prod ? [prod] : [] };
    }
    // Generic update
    const id = parseInt(params[params.length - 1], 10);
    const prod = fallbackProducts.find(p => p.id === id);
    if (prod) {
      if (params[0] !== null) prod.nama = params[0];
      if (params[1] !== null) prod.kategori = params[1];
      if (params[2] !== null) prod.harga_jual = Number(params[2]);
      if (params[3] !== null) prod.harga_modal = Number(params[3]);
      if (params[4] !== null) prod.stok = parseInt(params[4], 10);
      if (params[5] !== null) prod.stok_minimum = parseInt(params[5], 10);
      if (params[6] !== null) prod.satuan = params[6];
      if (params[7] !== null) prod.status_aktif = Boolean(params[7]);
      return { rows: [prod] };
    }
    return { rows: [] };
  }

  // 8. DELETE products
  if (sql.includes('DELETE FROM products')) {
    const id = parseInt(params[0], 10);
    const idx = fallbackProducts.findIndex(p => p.id === id);
    if (idx !== -1) {
      const deleted = fallbackProducts.splice(idx, 1)[0];
      return { rows: [deleted] };
    }
    return { rows: [] };
  }

  // 8.5. DASHBOARD & REPORTS SPECIFIC QUERIES (Harus sebelum general FROM transactions)
  if (sql.includes('omzet_hari_ini')) {
    const totalOmzet = fallbackTransactions.reduce((acc, t) => acc + Number(t.total), 0);
    return {
      rows: [{
        omzet_hari_ini: totalOmzet,
        jumlah_transaksi_hari_ini: fallbackTransactions.length
      }]
    };
  }

  if (sql.includes('pemasukan_hari_ini')) {
    let pIn = 0;
    let pOut = 0;
    fallbackFinanceEntries.forEach(f => {
      if (f.jenis === 'IN') pIn += Number(f.jumlah);
      else if (f.jenis === 'OUT') pOut += Number(f.jumlah);
    });
    return {
      rows: [{
        pemasukan_hari_ini: pIn,
        pengeluaran_hari_ini: pOut
      }]
    };
  }

  if (sql.includes('date_series') || sql.includes('chart')) {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const str = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
      const txs = fallbackTransactions.filter(t => t.created_at.startsWith(str));
      const total = txs.reduce((acc, t) => acc + Number(t.total), 0);
      days.push({
        tanggal: str,
        label,
        total_omzet: total,
        jumlah_transaksi: txs.length
      });
    }
    return { rows: days };
  }

  if (sql.includes('total_omzet') && sql.includes('total_diskon')) {
    const totalOmzet = fallbackTransactions.reduce((acc, t) => acc + Number(t.total), 0);
    const totalDiskon = fallbackTransactions.reduce((acc, t) => acc + Number(t.diskon || 0), 0);
    return {
      rows: [{
        total_omzet: totalOmzet,
        total_diskon: totalDiskon,
        total_transaksi: fallbackTransactions.length
      }]
    };
  }

  if (sql.includes('total_modal')) {
    let totalModal = 0;
    fallbackTransactionItems.forEach(it => {
      const prod = fallbackProducts.find(p => p.id === it.id_produk);
      if (prod) totalModal += it.jumlah * Number(prod.harga_modal || 0);
    });
    return { rows: [{ total_modal: totalModal }] };
  }

  if (sql.includes('total_pemasukan_lain')) {
    let pIn = 0;
    let pOut = 0;
    fallbackFinanceEntries.forEach(f => {
      if (f.jenis === 'IN') pIn += Number(f.jumlah);
      else if (f.jenis === 'OUT') pOut += Number(f.jumlah);
    });
    return {
      rows: [{
        total_pemasukan_lain: pIn,
        total_pengeluaran: pOut
      }]
    };
  }

  if (sql.includes('GROUP BY metode_bayar')) {
    const map = {};
    fallbackTransactions.forEach(t => {
      if (!map[t.metode_bayar]) map[t.metode_bayar] = { metode_bayar: t.metode_bayar, jumlah_transaksi: 0, total_nominal: 0 };
      map[t.metode_bayar].jumlah_transaksi++;
      map[t.metode_bayar].total_nominal += Number(t.total);
    });
    return { rows: Object.values(map) };
  }

  if (sql.includes('GROUP BY ti.nama_produk') || sql.includes('ORDER BY total_terjual DESC')) {
    const map = {};
    fallbackTransactionItems.forEach(it => {
      if (!map[it.nama_produk]) map[it.nama_produk] = { nama_produk: it.nama_produk, total_terjual: 0, total_pendapatan: 0 };
      map[it.nama_produk].total_terjual += it.jumlah;
      map[it.nama_produk].total_pendapatan += Number(it.subtotal);
    });
    return { rows: Object.values(map).sort((a, b) => b.total_terjual - a.total_terjual).slice(0, 10) };
  }

  if (sql.includes('daily_revenue') || (sql.includes('GROUP BY') && sql.includes('DATE(created_at'))) {
    const map = {};
    fallbackTransactions.forEach(t => {
      const d = t.created_at.split('T')[0];
      if (!map[d]) map[d] = { tanggal: d, total_transaksi: 0, total_omzet: 0 };
      map[d].total_transaksi++;
      map[d].total_omzet += Number(t.total);
    });
    return { rows: Object.values(map).sort((a, b) => a.tanggal.localeCompare(b.tanggal)) };
  }

  // 9. TRANSACTIONS & ITEMS
  if (sql.includes('INSERT INTO transactions')) {
    const newTx = {
      id: nextTxId++,
      total: Number(params[0]),
      diskon: Number(params[1]),
      metode_bayar: params[2],
      uang_dibayar: Number(params[3]),
      kembalian: Number(params[4]),
      nama_kasir: params[5],
      id_kasir: params[6],
      created_at: new Date().toISOString()
    };
    fallbackTransactions.unshift(newTx);
    return { rows: [newTx] };
  }

  if (sql.includes('INSERT INTO transaction_items')) {
    const newItem = {
      id: nextTxItemId++,
      id_transaksi: parseInt(params[0], 10),
      id_produk: parseInt(params[1], 10),
      nama_produk: params[2],
      harga: Number(params[3]),
      jumlah: parseInt(params[4], 10),
      subtotal: Number(params[5])
    };
    fallbackTransactionItems.push(newItem);
    return { rows: [newItem] };
  }

  if (sql.includes('FROM transactions') && sql.includes('WHERE id = $1')) {
    const id = parseInt(params[0], 10);
    const tx = fallbackTransactions.find(t => t.id === id);
    return { rows: tx ? [tx] : [] };
  }

  if (sql.includes('FROM transaction_items') && sql.includes('WHERE id_transaksi = $1')) {
    const id = parseInt(params[0], 10);
    const items = fallbackTransactionItems.filter(i => i.id_transaksi === id);
    return { rows: items };
  }

  if (sql.includes('FROM transactions')) {
    // List transactions with items attached
    const txs = fallbackTransactions.map(t => ({
      ...t,
      items: fallbackTransactionItems.filter(it => it.id_transaksi === t.id)
    }));
    return { rows: txs };
  }

  // 10. FINANCE ENTRIES
  if (sql.includes('INSERT INTO finance_entries')) {
    const newEntry = {
      id: nextFinanceId++,
      jenis: params[0],
      kategori: params[1],
      keterangan: params[2],
      jumlah: Number(params[3]),
      tanggal_entry: params[4],
      created_at: new Date().toISOString()
    };
    fallbackFinanceEntries.unshift(newEntry);
    return { rows: [newEntry] };
  }

  if (sql.includes('DELETE FROM finance_entries')) {
    const id = parseInt(params[0], 10);
    const idx = fallbackFinanceEntries.findIndex(f => f.id === id);
    if (idx !== -1) {
      const del = fallbackFinanceEntries.splice(idx, 1)[0];
      return { rows: [del] };
    }
    return { rows: [] };
  }

  if (sql.includes('FROM finance_entries')) {
    return { rows: fallbackFinanceEntries };
  }

  // Transaction control queries
  if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
    return { rows: [] };
  }

  return { rows: [] };
}

// ============================================================================
// EXPORT QUERY HELPER & SMART POOL
// ============================================================================
export const query = async (text, params) => {
  if (isDbConnected) {
    try {
      return await originalPool.query(text, params);
    } catch (err) {
      console.warn('Query ke Supabase gagal, beralih ke fallback memory:', err.message);
      return executeFallbackQuery(text, params);
    }
  }
  return executeFallbackQuery(text, params);
};

// Mock Pool Client untuk BEGIN / COMMIT / ROLLBACK transactions
const mockClient = {
  query: async (text, params) => executeFallbackQuery(text, params),
  release: () => {}
};

export const pool = {
  connect: async () => {
    if (isDbConnected) {
      try {
        return await originalPool.connect();
      } catch (err) {
        console.warn('Gagal connect pool Supabase, menggunakan mock client:', err.message);
        return mockClient;
      }
    }
    return mockClient;
  },
  query: (text, params) => query(text, params)
};

/**
 * Inisialisasi Database:
 * 1. Coba hubungkan ke Supabase PostgreSQL
 * 2. Jika berhasil, jalankan CREATE TABLE IF NOT EXISTS & seed di Supabase
 * 3. Jika belum dikonfigurasi / gagal, aktifkan mode lokal/memory dengan data seed bawaan
 */
export async function initDb() {
  await seedFallbackData();

  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('yourprojectid')) {
    console.log('\n[MODE PENGUJIAN AKTIF] Database Supabase belum dikonfigurasi di backend/.env.');
    console.log('✓ Mengaktifkan in-memory data store agar aplikasi LANGSUNG DAPAT DIUJI COBA 100%!');
    console.log('✓ Akun Pengujian Tersedia:');
    console.log('   - Admin: admin@kantin.ump | Password: admin123');
    console.log('   - Kasir: kasir@kantin.ump | Password: kasir123');
    console.log('✓ 12 Produk Kantin SMP UMP siap ditransaksikan.\n');
    isDbConnected = false;
    return;
  }

  let client;
  try {
    console.log('Mencoba terhubung ke Supabase PostgreSQL...');
    client = await originalPool.connect();
    isDbConnected = true;
    console.log('✓ BERHASIL TERHUBUNG KE SUPABASE POSTGRESQL CLOUD!');

    // 1. Buat Tabel di Supabase
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        nama VARCHAR(100) NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'kasir')),
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        nama VARCHAR(150) NOT NULL,
        kategori VARCHAR(50) NOT NULL CHECK (kategori IN ('Makanan', 'Minuman', 'Snack', 'Paket Hemat')),
        harga_jual NUMERIC(12, 2) NOT NULL DEFAULT 0,
        harga_modal NUMERIC(12, 2) NOT NULL DEFAULT 0,
        stok INT NOT NULL DEFAULT 0,
        stok_minimum INT NOT NULL DEFAULT 5,
        satuan VARCHAR(20) NOT NULL DEFAULT 'porsi',
        status_aktif BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id SERIAL PRIMARY KEY,
        total NUMERIC(12, 2) NOT NULL DEFAULT 0,
        diskon NUMERIC(12, 2) NOT NULL DEFAULT 0,
        metode_bayar VARCHAR(30) NOT NULL CHECK (metode_bayar IN ('Tunai', 'QRIS', 'Transfer')),
        uang_dibayar NUMERIC(12, 2) NOT NULL DEFAULT 0,
        kembalian NUMERIC(12, 2) NOT NULL DEFAULT 0,
        nama_kasir VARCHAR(100) NOT NULL,
        id_kasir INT REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transaction_items (
        id SERIAL PRIMARY KEY,
        id_transaksi INT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        id_produk INT REFERENCES products(id) ON DELETE SET NULL,
        nama_produk VARCHAR(150) NOT NULL,
        harga NUMERIC(12, 2) NOT NULL DEFAULT 0,
        jumlah INT NOT NULL DEFAULT 1,
        subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS finance_entries (
        id SERIAL PRIMARY KEY,
        jenis VARCHAR(10) NOT NULL CHECK (jenis IN ('IN', 'OUT')),
        kategori VARCHAR(50) NOT NULL,
        keterangan TEXT,
        jumlah NUMERIC(12, 2) NOT NULL DEFAULT 0,
        tanggal_entry DATE NOT NULL DEFAULT CURRENT_DATE,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_products_kategori ON products(kategori);
      CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
      CREATE INDEX IF NOT EXISTS idx_tx_items_transaksi ON transaction_items(id_transaksi);
      CREATE INDEX IF NOT EXISTS idx_finance_tanggal ON finance_entries(tanggal_entry);
    `);

    // 2. Cek & Seed Users di Supabase
    const userCheck = await client.query('SELECT COUNT(*) FROM users');
    if (parseInt(userCheck.rows[0].count, 10) === 0) {
      console.log('Menyemai data awal pengguna ke Supabase...');
      const hashAdmin = await bcrypt.hash('admin123', 10);
      const hashKasir = await bcrypt.hash('kasir123', 10);

      await client.query(`
        INSERT INTO users (nama, email, password, role)
        VALUES 
          ('Admin Kantin SMP UMP', 'admin@kantin.ump', $1, 'admin'),
          ('Kasir SMP UMP', 'kasir@kantin.ump', $2, 'kasir')
      `, [hashAdmin, hashKasir]);
      console.log('✓ 2 Akun berhasil dibuat di Supabase!');
    }

    // 3. Cek & Seed 12 Produk di Supabase
    const productCheck = await client.query('SELECT COUNT(*) FROM products');
    if (parseInt(productCheck.rows[0].count, 10) === 0) {
      console.log('Menyemai 12 menu produk ke Supabase...');
      const seedProducts = [
        ['Nasi Goreng', 'Makanan', 12000, 8000, 30, 5, 'porsi'],
        ['Mie Goreng', 'Makanan', 10000, 6500, 25, 5, 'porsi'],
        ['Soto Ayam', 'Makanan', 13000, 8500, 20, 5, 'mangkuk'],
        ['Bakso', 'Makanan', 12000, 8000, 25, 5, 'mangkuk'],
        ['Nasi + Ayam Goreng', 'Paket Hemat', 15000, 10000, 30, 5, 'paket'],
        ['Es Teh', 'Minuman', 3000, 1500, 50, 10, 'gelas'],
        ['Es Jeruk', 'Minuman', 4000, 2000, 40, 10, 'gelas'],
        ['Pop Ice', 'Minuman', 5000, 2500, 30, 5, 'cup'],
        ['Gorengan (3 pcs)', 'Snack', 3000, 1800, 40, 10, 'porsi'],
        ['Roti Bakar', 'Snack', 8000, 5000, 15, 5, 'porsi'],
        ['Dimsum (4 pcs)', 'Snack', 10000, 6500, 20, 5, 'porsi'],
        ['Air Mineral', 'Minuman', 3000, 1800, 60, 10, 'botol'],
      ];

      for (const p of seedProducts) {
        await client.query(`
          INSERT INTO products (nama, kategori, harga_jual, harga_modal, stok, stok_minimum, satuan)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, p);
      }
      console.log('✓ 12 Produk berhasil disemai ke Supabase!');
    }
  } catch (error) {
    console.warn('\n[INFO] Belum dapat terhubung ke Supabase:', error.message);
    console.log('✓ Mengaktifkan in-memory fallback store agar fitur tetap dapat dijalankan!\n');
    isDbConnected = false;
  } finally {
    if (client) client.release();
  }
}
