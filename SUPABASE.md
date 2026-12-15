# Panduan Konfigurasi Supabase - Kantin SMP UMP

Dokumen ini memandu langkah demi langkah pengaturan database PostgreSQL di **Supabase** untuk aplikasi Web POS & Manajemen Keuangan Kantin SMP UMP (Universitas Muhammadiyah Purwokerto).

---

## 1. Membuat Project Baru di Supabase

1. Buka browser dan login ke akun Supabase di [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Klik tombol **New Project**.
3. Pilih Organization Anda.
4. Isi form pembuatan project:
   - **Name**: `kantin-smp-ump` (atau nama lain yang Anda inginkan)
   - **Database Password**: Buat password yang kuat dan **simpan password ini baik-baik** (akan digunakan di connection string).
   - **Region**: Pilih **Singapore (`ap-southeast-1`)** agar koneksi dari Indonesia memiliki latensi paling rendah dan cepat.
   - **Pricing Plan**: Free (Gratis).
5. Klik **Create new project** dan tunggu 1-2 menit hingga status database aktif (Active).

---

## 2. Mengambil Connection String Transaction Pooler (Port 6543)

Supabase menyediakan koneksi langsung (port 5432) dan koneksi pooling (port 6543). Sesuai standar performa dan serverless/cloud Node.js, aplikasi ini **WAJIB menggunakan Transaction Pooler pada Port 6543**:

1. Di dashboard project Supabase Anda, buka menu sebelah kiri lalu klik **Project Settings** (ikon gear / roda gigi di pojok bawah kiri).
2. Pilih submenu **Database**.
3. Gulir ke bawah ke bagian **Connection pooling** atau klik tombol **Connect** di bagian atas navbar Supabase.
4. Pilih tab **Transaction** (bukan Session):
   - **Mode**: `Transaction`
   - **Port**: `6543`
5. Salin URL koneksi yang berformat:
   ```text
   postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```
6. Ganti `[YOUR-PASSWORD]` dengan password database yang Anda buat pada langkah 1.
   > **Perhatian**: Jika password mengandung karakter khusus (seperti `@`, `#`, `$`, `/`), pastikan karakter tersebut di-URL-encode (misal: `@` menjadi `%40`).

---

## 3. Memasang DATABASE_URL di File `backend/.env`

1. Masuk ke folder `backend/`.
2. Salin file `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   *(atau buat file `.env` baru jika di Windows)*.
3. Buka file `backend/.env` dan tempelkan connection string tadi ke variabel `DATABASE_URL`:
   ```env
   PORT=5000
   FRONTEND_URL=http://localhost:3000
   JWT_SECRET=kantin_smp_ump_secret_key_jwt_2026_super_secure
   DATABASE_URL=postgresql://postgres.yourprojectref:yourpassword@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require
   ```
   > **Catatan SSL**: Library `pg` di backend telah dikonfigurasi secara otomatis dengan `ssl: { rejectUnauthorized: false }` dan batasan `max: 5` koneksi untuk mengoptimalkan kuota Supabase free tier.

---

## 4. Menjalankan `schema.sql` di SQL Editor Supabase

Meskipun backend memiliki fitur otomatis `initDb` yang akan membuat tabel dan menyemai (seed) data saat backend pertama kali dijalankan, Anda dapat mengeksekusi script SQL secara manual di Supabase:

1. Di dashboard Supabase, klik menu **SQL Editor** (ikon terminal `>_` di menu sidebar kiri).
2. Klik tombol **New query**.
3. Buka file `backend/schema.sql` dari project ini, salin seluruh kodenya.
4. Tempelkan seluruh script SQL ke dalam editor Supabase.
5. Klik tombol **Run** (atau tekan `Ctrl + Enter`).
6. Pastikan muncul pesan sukses: `Success. No rows returned`.
7. Anda dapat memverifikasi tabel yang sudah terbuat melalui menu **Table Editor** di sidebar:
   - `users`
   - `products`
   - `transactions`
   - `transaction_items`
   - `finance_entries`

---

## 5. Akun Awal & Data Awal (Seed Data)

Setelah database terhubung dan backend dijalankan (`npm run dev`), sistem secara otomatis menyemai data default:

- **Akun Admin**:
  - Email: `admin@kantin.ump`
  - Password: `admin123`
  - Role: `admin` (Akses penuh: Kasir, Menu, Keuangan, Laporan Bulanan, Cetak Laporan, Tambah Akun)
- **Akun Kasir**:
  - Email: `kasir@kantin.ump`
  - Password: `kasir123`
  - Role: `kasir` (Akses POS Kasir, Riwayat Transaksi & Cetak Ulang Struk)
- **12 Produk Bawaan**:
  - Makanan: Nasi Goreng (Rp 12.000), Mie Goreng (Rp 10.000), Soto Ayam (Rp 13.000), Bakso (Rp 12.000)
  - Paket Hemat: Nasi + Ayam Goreng (Rp 15.000)
  - Minuman: Es Teh (Rp 3.000), Es Jeruk (Rp 4.000), Pop Ice (Rp 5.000), Air Mineral (Rp 3.000)
  - Snack: Gorengan 3 pcs (Rp 3.000), Roti Bakar (Rp 8.000), Dimsum 4 pcs (Rp 10.000)

Database Anda kini siap digunakan!
