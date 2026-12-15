-- ====================================================================
-- SCHEMA DATABASE KANTIN SMP UMP (Universitas Muhammadiyah Purwokerto)
-- Database: PostgreSQL (Supabase Transaction Pooler)
-- ====================================================================

-- 1. TABEL USERS (Pengguna / Akun Sistem)
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    nama VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'kasir')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABEL PRODUCTS (Menu / Produk Kantin)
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

-- 3. TABEL TRANSACTIONS (Riwayat Transaksi Penjualan Kasir)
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

-- 4. TABEL TRANSACTION_ITEMS (Rincian Item Per Transaksi)
CREATE TABLE IF NOT EXISTS transaction_items (
    id SERIAL PRIMARY KEY,
    id_transaksi INT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    id_produk INT REFERENCES products(id) ON DELETE SET NULL,
    nama_produk VARCHAR(150) NOT NULL,
    harga NUMERIC(12, 2) NOT NULL DEFAULT 0,
    jumlah INT NOT NULL DEFAULT 1,
    subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0
);

-- 5. TABEL FINANCE_ENTRIES (Catatan Keuangan Pemasukan & Pengeluaran Non-Penjualan)
CREATE TABLE IF NOT EXISTS finance_entries (
    id SERIAL PRIMARY KEY,
    jenis VARCHAR(10) NOT NULL CHECK (jenis IN ('IN', 'OUT')),
    kategori VARCHAR(50) NOT NULL,
    keterangan TEXT,
    jumlah NUMERIC(12, 2) NOT NULL DEFAULT 0,
    tanggal_entry DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- INDEXES UNTUK MEMPERCEPAT QUERY LAPORAN, DASHBOARD, & PENCARIAN STRUK
-- ====================================================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_products_kategori ON products(kategori);
CREATE INDEX IF NOT EXISTS idx_products_status_aktif ON products(status_aktif);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_transactions_id_kasir ON transactions(id_kasir);
CREATE INDEX IF NOT EXISTS idx_transactions_metode ON transactions(metode_bayar);
CREATE INDEX IF NOT EXISTS idx_tx_items_transaksi ON transaction_items(id_transaksi);
CREATE INDEX IF NOT EXISTS idx_tx_items_produk ON transaction_items(id_produk);
CREATE INDEX IF NOT EXISTS idx_finance_tanggal ON finance_entries(tanggal_entry);
CREATE INDEX IF NOT EXISTS idx_finance_jenis ON finance_entries(jenis);
