'use client';

import React from 'react';
import { formatRupiah, formatTanggal } from '../lib/api';

/**
 * Komponen Struk Kasir Kantin SMP UMP
 * Didesain khusus sesuai standar struk kasir thermal 58mm.
 * Dilengkapi fungsi cetak (window.print()) dan tombol tutup.
 */
export default function Receipt({ transaction, onClose }) {
  if (!transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const invoiceNo = `TRX-${String(transaction.id).padStart(5, '0')}`;
  const subtotal = transaction.items 
    ? transaction.items.reduce((acc, it) => acc + Number(it.subtotal || (it.harga * it.jumlah)), 0)
    : Number(transaction.total) + Number(transaction.diskon || 0);

  return (
    <div className="receipt-modal-backdrop">
      <div className="receipt-modal-content">
        {/* Tombol Aksi (Tidak Ikut Tercetak Saat Print) */}
        <div className="receipt-actions no-print">
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={onClose}
          >
            ✕ Tutup
          </button>
          <button 
            type="button" 
            className="btn btn-primary" 
            onClick={handlePrint}
          >
            🖨️ Print Struk
          </button>
        </div>

        {/* AREA STRUK CETAK THERMAL 58MM */}
        <div id="receipt-print-area" className="receipt-paper">
          {/* HEADER STRUK */}
          <div className="receipt-header">
            <h2 className="receipt-title">KANTIN SMP UMP</h2>
            <p className="receipt-subtitle">SMP Univ. Muhammadiyah Purwokerto</p>
            <p className="receipt-address">Jl. KH. Ahmad Dahlan, Kembaran, Purwokerto</p>
            <div className="receipt-divider-dashed"></div>
          </div>

          {/* META TRANSAKSI */}
          <div className="receipt-meta">
            <div className="receipt-row">
              <span>No. Struk:</span>
              <span className="font-bold">{invoiceNo}</span>
            </div>
            <div className="receipt-row">
              <span>Tanggal:</span>
              <span>{formatTanggal(transaction.created_at)}</span>
            </div>
            <div className="receipt-row">
              <span>Kasir:</span>
              <span>{transaction.nama_kasir || 'Kasir'}</span>
            </div>
            <div className="receipt-row">
              <span>Metode:</span>
              <span className="font-bold">{transaction.metode_bayar || 'Tunai'}</span>
            </div>
            <div className="receipt-divider-dashed"></div>
          </div>

          {/* DAFTAR ITEM BELANJA */}
          <div className="receipt-items">
            {transaction.items && transaction.items.map((item, idx) => (
              <div key={idx} className="receipt-item-block">
                <div className="receipt-item-name">{item.nama_produk}</div>
                <div className="receipt-row receipt-item-detail">
                  <span>{item.jumlah} x {formatRupiah(item.harga)}</span>
                  <span>{formatRupiah(item.subtotal || (item.harga * item.jumlah))}</span>
                </div>
              </div>
            ))}
            <div className="receipt-divider-dashed"></div>
          </div>

          {/* TOTAL & PEMBAYARAN */}
          <div className="receipt-summary">
            <div className="receipt-row">
              <span>Subtotal:</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>
            {Number(transaction.diskon) > 0 && (
              <div className="receipt-row text-danger">
                <span>Diskon:</span>
                <span>-{formatRupiah(transaction.diskon)}</span>
              </div>
            )}
            <div className="receipt-divider-solid"></div>
            <div className="receipt-row receipt-total-row">
              <span>TOTAL:</span>
              <span>{formatRupiah(transaction.total)}</span>
            </div>
            <div className="receipt-divider-solid"></div>
            <div className="receipt-row">
              <span>Bayar ({transaction.metode_bayar}):</span>
              <span>{formatRupiah(transaction.uang_dibayar || transaction.total)}</span>
            </div>
            <div className="receipt-row font-bold">
              <span>Kembalian:</span>
              <span>{formatRupiah(transaction.kembalian || 0)}</span>
            </div>
            <div className="receipt-divider-dashed"></div>
          </div>

          {/* FOOTER STRUK */}
          <div className="receipt-footer">
            <p>*** TERIMA KASIH ***</p>
            <p>Kantin SMP Muhammadiyah Purwokerto</p>
            <p>Makanan Halal, Sehat & Berkah</p>
            <p className="receipt-timestamp">{new Date().toLocaleString('id-ID')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
