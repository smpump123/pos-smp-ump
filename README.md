# Web POS & Manajemen Keuangan Kantin SMP UMP
### SMP Universitas Muhammadiyah Purwokerto

Aplikasi berbasis web modern untuk Kasir Point of Sales (POS) dan Manajemen Keuangan Kantin SMP Universitas Muhammadiyah Purwokerto. Dibangun dari nol menggunakan arsitektur **Express.js (ESM)** di backend, **Next.js 14 App Router** di frontend, dan database **PostgreSQL di Supabase (Transaction Pooler)** menggunakan driver murni `pg`.

---

## 🛠️ Keputusan Teknologi & Arsitektur

1. **Bahasa Pemrograman**: 100% JavaScript (ESM). Tanpa TypeScript.
2. **Database**: PostgreSQL di **Supabase** via library `pg` (Port 6543 Transaction Pooler, SSL `rejectUnauthorized: false`). Tanpa `@supabase/supabase-js`, tanpa Prisma, tanpa PostgreSQL lokal / docker-compose.
3. **Backend**: Node.js + Express.js dengan ES Module (`"type": "module"`).
4. **Frontend**: Next.js 14 App Router dengan styling CSS murni di `globals.css` (tanpa Tailwind).
5. **Autentikasi**: Custom JWT (`jsonwebtoken` + `bcryptjs`) dengan durasi token 8 jam (jam operasional sekolah).

---

## 📁 Struktur Folder Project

```text
kp_pos_kantin_smp_ump/
│
├── SUPABASE.md                 # Panduan lengkap setup Supabase
├── README.md                   # Petunjuk instalasi & pengujian sistem
│
├── backend/                    # Server API Express.js
│   ├── .env.example            # Contoh variabel lingkungan backend
│   ├── .env                    # Variabel konfigurasi aktif (DATABASE_URL, JWT_SECRET)
│   ├── package.json            # Dependensi Express, pg, bcryptjs, jwt, cors, dotenv
│   ├── schema.sql              # Skema 5 tabel database & index performa
│   └── src/
│       ├── db.js               # Koneksi pg Pool Supabase + initDb auto seed
│       ├── index.js            # Entry point Express API server
│       ├── middleware/
│       │   └── auth.js         # Middleware requireAuth & requireAdmin
│       └── routes/
│           ├── auth.js         # Endpoint login, me, register, users
│           ├── products.js     # Endpoint CRUD produk & tambah stok
│           ├── transactions.js # Endpoint checkout kasir (BEGIN/COMMIT/ROLLBACK)
│           ├── finance.js      # Endpoint kas masuk & keluar non-penjualan
│           ├── dashboard.js    # Endpoint summary & chart 7 hari
│           └── reports.js      # Endpoint laporan bulanan lengkap
│
└── frontend/                   # Aplikasi Web POS Next.js 14
    ├── .env.local.example      # Contoh variabel lingkungan frontend
    ├── .env.local              # Konfigurasi aktif (NEXT_PUBLIC_API_URL)
    ├── package.json            # Dependensi Next.js, React, React-DOM
    ├── next.config.js          # Konfigurasi Next.js
    ├── jsconfig.json           # Path alias (@/*)
    ├── lib/
    │   └── api.js              # Fetch client terpusat, JWT manager & formatter IDR
    ├── components/
    │   └── Receipt.js          # Komponen struk kasir thermal 58mm (cetak & reprint)
    └── app/
        ├── globals.css         # Styling global UI + media print (struk & A4)
        ├── layout.js           # Layout utama + sidebar navigasi + proteksi auth
        ├── page.js             # Halaman Dashboard (statistik & grafik 7 hari)
        ├── login/
        │   └── page.js         # Halaman login dengan tombol pengujian cepat
        ├── kasir/
        │   └── page.js         # Halaman Kasir POS (katalog, keranjang, bayar, struk)
        ├── menu/
        │   └── page.js         # Manajemen Menu & Produk (CRUD)
        ├── keuangan/
        │   └── page.js         # Manajemen Kas Masuk (IN) & Kas Keluar (OUT)
        ├── stok/
        │   └── page.js         # Monitoring stok & tombol tambah stok
        └── laporan/
            ├── page.js         # Tab 1: Riwayat Struk (100 tx) & Tab 2: Laporan Bulanan
            └── cetak/
                └── page.js     # Halaman cetak laporan resmi format A4 bertanda tangan
```

---

## 🔑 Akun Demo Resmi untuk Pengujian

Sistem telah dilengkapi fungsi `initDb()` yang secara otomatis menyemai dua akun dan 12 produk menu kantin:

| Role | Email | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@kantin.ump` | `admin123` | Akses penuh: Dashboard, Kasir, Menu, Keuangan, Laporan Bulanan, Cetak A4, Manajemen Akun |
| **Kasir** | `kasir@kantin.ump` | `kasir123` | Akses operasional: Dashboard, Kasir POS, Riwayat Transaksi & Cetak Ulang Struk |

---

## 🚀 Panduan Menjalankan Project

### Langkah 1: Persiapan Database Supabase

1. Buat project baru di [Supabase](https://supabase.com) dengan region **Singapore (`ap-southeast-1`)**.
2. Ambil connection string **Transaction Pooler (Port 6543)** dari menu **Project Settings > Database > Connection pooling (Mode: Transaction)**.
3. Panduan lengkap dapat dibaca pada file [`SUPABASE.md`](./SUPABASE.md).

---

### Langkah 2: Menjalankan Backend API

1. Buka terminal, masuk ke folder `backend`:
   ```bash
   cd backend
   ```
2. Pastikan file `.env` sudah terisi dengan `DATABASE_URL` Supabase Anda:
   ```env
   PORT=5000
   FRONTEND_URL=http://localhost:3000
   JWT_SECRET=supersecret_jwt_key_kantin_smp_ump_purwokerto_2026
   DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
   ```
3. Install dependensi backend:
   ```bash
   npm install
   ```
4. Jalankan backend:
   ```bash
   npm run dev
   ```
   Server backend akan aktif di `http://localhost:5000` dan otomatis menjalankan `initDb()` (membuat tabel serta menyemai akun & produk jika database masih kosong).

---

### Langkah 3: Menjalankan Frontend Next.js

1. Buka terminal baru, masuk ke folder `frontend`:
   ```bash
   cd frontend
   ```
2. Pastikan file `.env.local` sudah berisi:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:5000/api
   ```
3. Install dependensi frontend:
   ```bash
   npm install
   ```
4. Jalankan aplikasi web:
   ```bash
   npm run dev
   ```
5. Buka browser di [http://localhost:3000](http://localhost:3000).

---

## 🧪 Alur Pengujian Fitur (Testing Guide)

### 1. Pengujian Autentikasi & Login
- Buka `http://localhost:3000/login`.
- Klik tombol demo **Administrator** atau **Petugas Kasir**, lalu klik **Masuk ke Sistem**.
- Sistem akan memvalidasi password via `bcrypt`, menerbitkan token JWT 8 jam, menyimpannya di browser, dan mengarahkan langsung ke halaman Kasir (`/kasir`).

### 2. Pengujian Transaksi Kasir POS & Struk Thermal
- Buka menu **Kasir / POS**.
- Filter kategori (*Makanan*, *Minuman*, *Snack*, dsb.) atau gunakan kolom pencarian.
- Klik menu untuk menambahkan ke keranjang (stok akan divalidasi).
- Masukkan diskon jika ada, pilih metode bayar:
  - **Tunai**: Gunakan tombol uang cepat (Uang Pas, 10k, 20k, 50k, 100k) atau masukkan angka nominal diterima. Kembalian akan dihitung otomatis.
  - **QRIS / Transfer**: Otomatis bernilai pas.
- Klik tombol **BAYAR & CETAK STRUK**.
- Transaksi dijalankan dengan proteksi ACID (`BEGIN ... COMMIT`). Stok produk berkurang otomatis.
- Modal struk kasir thermal 58mm langsung muncul otomatis dengan tombol **Print Struk** (`window.print()`).
- Jika popup tertutup, kasir dapat mengklik tombol **Buka Struk Terakhir** di bagian atas untuk membukanya kembali.

### 3. Pengujian Cetak Ulang Struk (Re-print Struk Lama)
- Buka menu **Laporan** &rarr; **Tab 1: Riwayat Transaksi & Cetak Ulang Struk**.
- Tersedia tabel 100 transaksi terakhir yang tersimpan permanen di PostgreSQL Supabase.
- Cari transaksi berdasarkan ID struk, nama kasir, atau menu yang dibeli.
- Klik tombol **🖨️ Lihat / Print** pada transaksi manapun untuk memunculkan struk dan mencetak ulang kapan saja.

### 4. Pengujian Manajemen Menu & Stok
- Buka menu **Menu & Produk**: Coba tambah menu baru, ubah harga, atau hapus menu.
- Buka menu **Stok**: Pantau produk dengan status *Aman*, *Menipis*, atau *Habis*. Klik **+ Tambah Stok** untuk melakukan restok instan.

### 5. Pengujian Keuangan Kas Non-Penjualan
- Buka menu **Keuangan**:
  - Klik **+ Catat Kas Masuk / Keluar**.
  - Catat pengeluaran seperti *Belanja Bahan Baku* atau *Gas Elpiji*.
  - Ringkasan Kas Masuk, Kas Keluar, dan Saldo Bersih akan terhitung otomatis.

### 6. Pengujian Laporan Bulanan & Cetak Dokumen A4 Resmi (Khusus Admin)
- Login sebagai Admin (`admin@kantin.ump`).
- Buka menu **Laporan** &rarr; **Tab 2: Laporan Keuangan Bulanan (Khusus Admin)**.
  *(Catatan: Jika login sebagai Kasir, sistem akan menampilkan peringatan "Hanya Admin" dan mengarahkan kasir untuk tetap bisa re-print struk di Tab 1).*
- Pilih Bulan dan Tahun, lalu klik **Tampilkan Laporan**.
- Tampil 4 kartu ringkasan (Omzet, Pemasukan, Pengeluaran, Laba Bersih), breakdown metode pembayaran, top 10 produk terlaris, rekap harian, dan rincian kas.
- Klik tombol **🖨️ Buka Halaman Cetak (A4)**.
- Jendela baru terbuka menampilkan dokumen A4 ber-KOP resmi SMP UMP, tabel rekapitulasi, dan kolom tanda tangan Kepala Sekolah & Pengelola Kantin yang siap dicetak atau disimpan ke PDF.
