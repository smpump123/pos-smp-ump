'use client';

import React, { useState, useEffect } from 'react';
import { apiFetch, formatRupiah } from '../../lib/api';
import Receipt from '../../components/Receipt';

export default function KasirPOSPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  
  // State Keranjang Belanja
  const [cart, setCart] = useState([]);
  const [diskon, setDiskon] = useState(0);
  const [metodeBayar, setMetodeBayar] = useState('Tunai');
  const [uangDibayar, setUangDibayar] = useState('');
  
  // State Transaksi & Struk
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [lastReceipt, setLastReceipt] = useState(null);

  const categories = ['Semua', 'Makanan', 'Minuman', 'Snack', 'Paket Hemat'];

  // Ambil data produk aktif dari API
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await apiFetch('/products?aktif_only=true');
      setProducts(data.products || []);
    } catch (err) {
      setErrorMessage(err.message || 'Gagal memuat produk kantin.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();

    // Muat struk terakhir dari localStorage jika ada
    try {
      const savedLast = localStorage.getItem('last_pos_receipt');
      if (savedLast) {
        setLastReceipt(JSON.parse(savedLast));
      }
    } catch {
      // ignore
    }
  }, []);

  // Filter produk berdasarkan kategori dan pencarian nama
  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'Semua' || p.kategori === selectedCategory;
    const matchesSearch = p.nama.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  // Tambah item ke keranjang
  const addToCart = (product) => {
    setErrorMessage('');
    if (product.stok <= 0) {
      setErrorMessage(`Stok untuk "${product.nama}" sudah habis!`);
      return;
    }

    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.id_produk === product.id);
      if (existing) {
        if (existing.jumlah + 1 > product.stok) {
          setErrorMessage(`Maksimal stok "${product.nama}" yang tersedia adalah ${product.stok}.`);
          return prevCart;
        }
        return prevCart.map((item) =>
          item.id_produk === product.id
            ? { ...item, jumlah: item.jumlah + 1, subtotal: (item.jumlah + 1) * item.harga }
            : item
        );
      } else {
        return [
          ...prevCart,
          {
            id_produk: product.id,
            nama_produk: product.nama,
            harga: Number(product.harga_jual),
            jumlah: 1,
            stok: product.stok,
            satuan: product.satuan || 'pcs',
            subtotal: Number(product.harga_jual)
          }
        ];
      }
    });
  };

  // Ubah jumlah item di keranjang
  const updateQuantity = (id_produk, delta) => {
    setErrorMessage('');
    setCart((prevCart) => {
      return prevCart
        .map((item) => {
          if (item.id_produk === id_produk) {
            const newQty = item.jumlah + delta;
            if (newQty > item.stok) {
              setErrorMessage(`Stok hanya tersisa ${item.stok}.`);
              return item;
            }
            if (newQty <= 0) return null;
            return {
              ...item,
              jumlah: newQty,
              subtotal: newQty * item.harga
            };
          }
          return item;
        })
        .filter(Boolean);
    });
  };

  // Hapus item dari keranjang
  const removeFromCart = (id_produk) => {
    setCart((prevCart) => prevCart.filter((item) => item.id_produk !== id_produk));
  };

  // Kosongkan keranjang
  const clearCart = () => {
    setCart([]);
    setDiskon(0);
    setUangDibayar('');
    setErrorMessage('');
  };

  // Hitung total belanja
  const subtotalCart = cart.reduce((sum, it) => sum + it.subtotal, 0);
  const totalBill = Math.max(0, subtotalCart - (Number(diskon) || 0));
  const numericPaid = Number(uangDibayar) || 0;
  const kembalian = metodeBayar === 'Tunai' ? Math.max(0, numericPaid - totalBill) : 0;

  // Tombol Cepat Nominal Uang Pas / Pecahan
  const setQuickCash = (amount) => {
    setUangDibayar(amount);
  };

  // Proses Pembayaran Kasir & Cetak Struk
  const handleCheckout = async () => {
    setErrorMessage('');
    if (cart.length === 0) {
      setErrorMessage('Pilih minimal satu menu untuk ditransaksikan.');
      return;
    }

    if (metodeBayar === 'Tunai' && numericPaid < totalBill) {
      setErrorMessage(`Uang yang dibayar (${formatRupiah(numericPaid)}) kurang dari total tagihan (${formatRupiah(totalBill)})!`);
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        items: cart.map((it) => ({
          id_produk: it.id_produk,
          nama_produk: it.nama_produk,
          harga: it.harga,
          jumlah: it.jumlah,
          subtotal: it.subtotal
        })),
        diskon: Number(diskon) || 0,
        metode_bayar: metodeBayar,
        uang_dibayar: metodeBayar === 'Tunai' ? numericPaid : totalBill
      };

      const result = await apiFetch('/transactions', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (!result.success) {
        throw new Error(result.message || 'Gagal memproses transaksi.');
      }

      // Simpan untuk re-print dan struk aktif
      const completedTransaction = result.transaction;
      setActiveReceipt(completedTransaction);
      setLastReceipt(completedTransaction);
      try {
        localStorage.setItem('last_pos_receipt', JSON.stringify(completedTransaction));
      } catch {
        // ignore
      }

      // Bersihkan keranjang dan segarkan stok produk
      clearCart();
      fetchProducts();
    } catch (err) {
      setErrorMessage(err.message || 'Terjadi kesalahan saat memproses checkout.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="pos-layout">
      {/* PANEL KIRI: KATALOG MENU KANTIN */}
      <div className="pos-catalog-panel">
        <div className="pos-catalog-header">
          <div className="pos-title-bar">
            <h2>🛍️ Kasir Kantin SMP UMP</h2>
            {lastReceipt && (
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => setActiveReceipt(lastReceipt)}
                title="Buka struk transaksi yang baru saja diselesaikan"
              >
                🧾 Buka Struk Terakhir (TRX-{String(lastReceipt.id).padStart(5, '0')})
              </button>
            )}
          </div>

          {/* SEARCH & FILTER KATEGORI */}
          <div className="pos-filter-bar">
            <div className="search-input-wrapper">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                className="form-control pos-search-input"
                placeholder="Cari menu kantin (misal: Nasi Goreng, Es Teh)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => setSearchQuery('')}
                >
                  ✕
                </button>
              )}
            </div>

            <div className="category-pills">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`category-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* NOTIFIKASI ERROR (JIKA ADA) */}
        {errorMessage && (
          <div className="alert alert-danger pos-alert">
            <span>⚠️</span> {errorMessage}
            <button type="button" className="close-alert-btn" onClick={() => setErrorMessage('')}>✕</button>
          </div>
        )}

        {/* GRID MENU / PRODUK */}
        <div className="pos-products-grid">
          {loading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Memuat menu kantin...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="pos-empty-products">
              <span>🍽️</span>
              <p>Tidak ada menu yang sesuai dengan pencarian "{searchQuery}".</p>
            </div>
          ) : (
            filteredProducts.map((p) => {
              const isLowStock = p.stok <= p.stok_minimum && p.stok > 0;
              const isOutOfStock = p.stok <= 0;

              return (
                <div
                  key={p.id}
                  className={`product-card ${isOutOfStock ? 'product-disabled' : ''}`}
                  onClick={() => !isOutOfStock && addToCart(p)}
                >
                  <div className="product-card-top">
                    <span className="product-category-tag">{p.kategori}</span>
                    {isOutOfStock ? (
                      <span className="badge badge-danger">Habis</span>
                    ) : isLowStock ? (
                      <span className="badge badge-warning">Stok Menipis</span>
                    ) : (
                      <span className="badge badge-success">Stok: {p.stok}</span>
                    )}
                  </div>

                  <div className="product-name">{p.nama}</div>

                  <div className="product-card-bottom">
                    <div className="product-price">{formatRupiah(p.harga_jual)}</div>
                    <button
                      type="button"
                      disabled={isOutOfStock}
                      className="btn-add-item"
                    >
                      {isOutOfStock ? 'Kosong' : '+ Tambah'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* PANEL KANAN: KERANJANG BELANJA & PEMBAYARAN */}
      <div className="pos-cart-panel">
        <div className="cart-header">
          <div className="cart-title">
            <span>🛒 Keranjang</span>
            <span className="cart-count badge badge-primary">{cart.length} item</span>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              className="btn btn-xs btn-outline-danger"
              onClick={clearCart}
            >
              Kosongkan
            </button>
          )}
        </div>

        {/* DAFTAR ITEM DI KERANJANG */}
        <div className="cart-items-list">
          {cart.length === 0 ? (
            <div className="cart-empty-state">
              <span className="cart-empty-icon">🧺</span>
              <p className="cart-empty-text">Keranjang masih kosong</p>
              <span className="cart-empty-sub">Klik menu di sebelah kiri untuk menambahkan pesanan</span>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.id_produk} className="cart-item-row">
                <div className="cart-item-info">
                  <div className="cart-item-name">{item.nama_produk}</div>
                  <div className="cart-item-price-unit">{formatRupiah(item.harga)}</div>
                </div>

                <div className="cart-item-controls">
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => updateQuantity(item.id_produk, -1)}
                  >
                    -
                  </button>
                  <span className="qty-value">{item.jumlah}</span>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => updateQuantity(item.id_produk, 1)}
                  >
                    +
                  </button>
                </div>

                <div className="cart-item-subtotal">
                  {formatRupiah(item.subtotal)}
                </div>

                <button
                  type="button"
                  className="cart-remove-btn"
                  onClick={() => removeFromCart(item.id_produk)}
                  title="Hapus item"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        {/* RINGKASAN TAGIHAN & PEMBAYARAN */}
        <div className="cart-footer">
          {/* PERHITUNGAN SUB & DISKON */}
          <div className="cart-calculation">
            <div className="calc-row">
              <span>Subtotal:</span>
              <span className="font-bold">{formatRupiah(subtotalCart)}</span>
            </div>

            <div className="calc-row calc-discount-row">
              <label htmlFor="diskon-input">Diskon (Rp):</label>
              <input
                id="diskon-input"
                type="number"
                min="0"
                step="500"
                className="form-control form-control-sm diskon-input"
                placeholder="0"
                value={diskon}
                onChange={(e) => setDiskon(Math.max(0, Number(e.target.value)))}
              />
            </div>

            <div className="calc-row calc-total-row">
              <span className="total-label">TOTAL TAGIHAN:</span>
              <span className="total-value">{formatRupiah(totalBill)}</span>
            </div>
          </div>

          {/* PILIHAN METODE BAYAR */}
          <div className="payment-method-section">
            <label className="section-label">Metode Pembayaran:</label>
            <div className="payment-method-tabs">
              {['Tunai', 'QRIS', 'Transfer'].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`payment-tab ${metodeBayar === m ? 'active' : ''}`}
                  onClick={() => {
                    setMetodeBayar(m);
                    if (m !== 'Tunai') setUangDibayar(totalBill);
                  }}
                >
                  {m === 'Tunai' ? '💵 Tunai' : m === 'QRIS' ? '📱 QRIS' : '🏦 Transfer'}
                </button>
              ))}
            </div>
          </div>

          {/* KHUSUS METODE TUNAI: INPUT UANG & KEMBALIAN */}
          {metodeBayar === 'Tunai' && (
            <div className="cash-payment-section">
              <div className="form-group">
                <label className="section-label" htmlFor="uang-dibayar">Uang Diterima:</label>
                <div className="cash-input-wrapper">
                  <span className="currency-prefix">Rp</span>
                  <input
                    id="uang-dibayar"
                    type="number"
                    min="0"
                    step="1000"
                    className="form-control cash-input"
                    placeholder="0"
                    value={uangDibayar}
                    onChange={(e) => setUangDibayar(e.target.value)}
                  />
                </div>
              </div>

              {/* TOMBOL CEPAT UANG PAS & PECAHAN */}
              <div className="quick-cash-buttons">
                <button
                  type="button"
                  className="btn-quick-cash"
                  onClick={() => setQuickCash(totalBill)}
                >
                  Uang Pas
                </button>
                {[10000, 20000, 50000, 100000].map((nominal) => (
                  <button
                    key={nominal}
                    type="button"
                    className="btn-quick-cash"
                    onClick={() => setQuickCash(nominal)}
                  >
                    {nominal / 1000}k
                  </button>
                ))}
              </div>

              {/* DISPLAY KEMBALIAN */}
              <div className="change-display-box">
                <span className="change-label">Kembalian:</span>
                <span className={`change-amount ${numericPaid >= totalBill ? 'text-success' : 'text-danger'}`}>
                  {formatRupiah(kembalian)}
                </span>
              </div>
            </div>
          )}

          {/* TOMBOL BAYAR & CETAK STRUK */}
          <button
            type="button"
            disabled={isSubmitting || cart.length === 0 || (metodeBayar === 'Tunai' && numericPaid < totalBill)}
            onClick={handleCheckout}
            className="btn btn-success btn-block btn-lg btn-checkout"
          >
            {isSubmitting ? 'Memproses Transaksi...' : '💳 BAYAR & CETAK STRUK'}
          </button>
        </div>
      </div>

      {/* POPUP STRUK CETAK THERMAL OTOMATIS */}
      {activeReceipt && (
        <Receipt
          transaction={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
