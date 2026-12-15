'use client';

import React, { useState, useEffect } from 'react';
import { apiFetch, formatRupiah, getCurrentUser } from '../../lib/api';

export default function MenuProdukPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [alert, setAlert] = useState({ type: '', message: '' });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({
    nama: '',
    kategori: 'Makanan',
    harga_jual: '',
    harga_modal: '',
    stok: 0,
    stok_minimum: 5,
    satuan: 'porsi'
  });
  const [submitting, setSubmitting] = useState(false);

  const categories = ['Semua', 'Makanan', 'Minuman', 'Snack', 'Paket Hemat'];
  const formCategories = ['Makanan', 'Minuman', 'Snack', 'Paket Hemat'];

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const data = await apiFetch('/products');
      setProducts(data.products || []);
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Gagal memuat produk.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const user = getCurrentUser();
    if (user?.role === 'kasir') {
      window.location.href = '/kasir';
      return;
    }
    fetchProducts();
  }, []);

  const openAddModal = () => {
    setEditingProduct(null);
    setFormData({
      nama: '',
      kategori: 'Makanan',
      harga_jual: '',
      harga_modal: '',
      stok: 10,
      stok_minimum: 5,
      satuan: 'porsi'
    });
    setIsModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingProduct(p);
    setFormData({
      nama: p.nama,
      kategori: p.kategori,
      harga_jual: p.harga_jual,
      harga_modal: p.harga_modal,
      stok: p.stok,
      stok_minimum: p.stok_minimum,
      satuan: p.satuan || 'porsi'
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProduct(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert({ type: '', message: '' });

    try {
      if (editingProduct) {
        // Edit produk
        await apiFetch(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(formData)
        });
        setAlert({ type: 'success', message: `Produk "${formData.nama}" berhasil diperbarui!` });
      } else {
        // Tambah produk
        await apiFetch('/products', {
          method: 'POST',
          body: JSON.stringify(formData)
        });
        setAlert({ type: 'success', message: `Produk "${formData.nama}" berhasil ditambahkan!` });
      }

      closeModal();
      fetchProducts();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Gagal menyimpan produk.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (p) => {
    if (!confirm(`Yakin ingin menghapus produk "${p.nama}"?`)) return;

    try {
      await apiFetch(`/products/${p.id}`, { method: 'DELETE' });
      setAlert({ type: 'success', message: `Produk "${p.nama}" berhasil dihapus.` });
      fetchProducts();
    } catch (err) {
      setAlert({ type: 'danger', message: err.message || 'Gagal menghapus produk.' });
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === 'Semua' || p.kategori === selectedCategory;
    const matchesSearch = p.nama.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="page-container">
      {/* HEADER HALAMAN */}
      <div className="page-header">
        <div>
          <h1 className="page-title">📦 Manajemen Stok & Menu Kantin</h1>
          <p className="page-desc">Kelola ketersediaan stok, batas minimum, harga jual, harga modal, dan varian menu kantin.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          + Tambah Menu Baru
        </button>
      </div>

      {alert.message && (
        <div className={`alert alert-${alert.type}`}>
          <span>{alert.type === 'success' ? '✅' : '⚠️'}</span> {alert.message}
          <button type="button" className="close-alert-btn" onClick={() => setAlert({ type: '', message: '' })}>✕</button>
        </div>
      )}

      {/* FILTER & PENCARIAN */}
      <div className="card filter-card">
        <div className="filter-row">
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="form-control"
              placeholder="Cari nama menu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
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

      {/* TABEL DAFTAR PRODUK */}
      <div className="card">
        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Memuat daftar produk...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="empty-state">
            <span>🍽️</span>
            <p>Tidak ada produk yang ditemukan.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Menu / Produk</th>
                  <th>Kategori</th>
                  <th>Harga Jual</th>
                  <th>Harga Modal</th>
                  <th>Stok</th>
                  <th>Batas Min</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p, idx) => (
                  <tr key={p.id}>
                    <td>{idx + 1}</td>
                    <td className="font-bold">{p.nama}</td>
                    <td>
                      <span className="badge badge-category">{p.kategori}</span>
                    </td>
                    <td className="font-bold text-success">{formatRupiah(p.harga_jual)}</td>
                    <td className="text-muted">{formatRupiah(p.harga_modal)}</td>
                    <td>
                      <span className={`badge ${p.stok <= p.stok_minimum ? (p.stok <= 0 ? 'badge-danger' : 'badge-warning') : 'badge-success'}`}>
                        {p.stok} {p.satuan || 'pcs'}
                      </span>
                    </td>
                    <td>{p.stok_minimum} {p.satuan || 'pcs'}</td>
                    <td>
                      {p.status_aktif ? (
                        <span className="badge badge-success">Aktif</span>
                      ) : (
                        <span className="badge badge-danger">Nonaktif</span>
                      )}
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-xs btn-outline-primary"
                          onClick={() => openEditModal(p)}
                        >
                          ✏️ Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-outline-danger"
                          onClick={() => handleDelete(p)}
                        >
                          🗑️ Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL FORM TAMBAH / EDIT PRODUK */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title">
                {editingProduct ? '✏️ Edit Menu Kantin' : '➕ Tambah Menu Kantin Baru'}
              </h2>
              <button type="button" className="close-btn" onClick={closeModal}>✕</button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label className="form-label" htmlFor="nama-produk">Nama Produk / Menu *</label>
                <input
                  id="nama-produk"
                  type="text"
                  required
                  className="form-control"
                  placeholder="contoh: Nasi Goreng Spesial"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="kategori-produk">Kategori *</label>
                  <select
                    id="kategori-produk"
                    className="form-control"
                    value={formData.kategori}
                    onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                  >
                    {formCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="satuan-produk">Satuan</label>
                  <input
                    id="satuan-produk"
                    type="text"
                    className="form-control"
                    placeholder="porsi, gelas, cup, paket, pcs"
                    value={formData.satuan}
                    onChange={(e) => setFormData({ ...formData, satuan: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="harga-jual">Harga Jual (Rp) *</label>
                  <input
                    id="harga-jual"
                    type="number"
                    min="0"
                    step="500"
                    required
                    className="form-control"
                    placeholder="12000"
                    value={formData.harga_jual}
                    onChange={(e) => setFormData({ ...formData, harga_jual: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="harga-modal">Harga Modal / HPP (Rp)</label>
                  <input
                    id="harga-modal"
                    type="number"
                    min="0"
                    step="500"
                    className="form-control"
                    placeholder="8000"
                    value={formData.harga_modal}
                    onChange={(e) => setFormData({ ...formData, harga_modal: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="stok-produk">Stok Awal</label>
                  <input
                    id="stok-produk"
                    type="number"
                    min="0"
                    required
                    className="form-control"
                    value={formData.stok}
                    onChange={(e) => setFormData({ ...formData, stok: parseInt(e.target.value, 10) || 0 })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="stok-min">Stok Minimum (Peringatan)</label>
                  <input
                    id="stok-min"
                    type="number"
                    min="0"
                    required
                    className="form-control"
                    value={formData.stok_minimum}
                    onChange={(e) => setFormData({ ...formData, stok_minimum: parseInt(e.target.value, 10) || 0 })}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Batal
                </button>
                <button type="submit" disabled={submitting} className="btn btn-primary">
                  {submitting ? 'Menyimpan...' : (editingProduct ? 'Simpan Perubahan' : 'Tambahkan Menu')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
