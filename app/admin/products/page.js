"use client";
import Sidebar from '@/components/Sidebar';
import useAuthCheck from '@/components/useAuthCheck';
import React, { useState, useEffect } from 'react';
import '../../../app/globals.css';
import Boot from '@/components/Boot';
import Link from 'next/link';



const FILTER_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'Products', value: 'product' },
  { label: 'Services', value: 'service' },
];



export default function ProductsPage() {
  let user = useAuthCheck();
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [sort, setSort] = useState("priceAsc");

  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);


  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/products?search=${encodeURIComponent(searchQuery)}&type=${encodeURIComponent(filter)}&sort=${encodeURIComponent(sort)}&page=${pagination.currentPage}`
      );
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
        setPagination(prev => ({ ...prev, totalPages: data.totalPages }));
      }
    } catch (err) {
      console.error('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  };


  const defaultFormData = {
    name: '',
    productId: '',
    type: 'product',
    mrp: '',
    stock: '',
    expiryDate: "",
    purchaseValue: "",          // NEW
    category: categories[0] // NEW
  };

  const [formData, setFormData] = useState(defaultFormData);

  useEffect(() => {
    setLoadingCategories(true);
    fetch('/api/settings?fields=productCategories')
      .then(res => res.json())
      .then(data => {
        setCategories(data.categories || []);
      })
      .catch(err => {
        console.error('Failed to load categories:', err);
        setCategories([]);
      })
      .finally(() => setLoadingCategories(false));
  }, []);

  useEffect(() => { fetchProducts(); }, [searchQuery, filter, sort, pagination.currentPage]);

  const handleFormChange = (e) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  };

  const resetForm = () => {
    setFormData(defaultFormData);
    setEditingProduct(null);
    setModalOpen(false);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setFormLoading(true);
    const method = editingProduct ? 'PUT' : 'POST';
    const url = '/api/products';
    const body = editingProduct ? { ...formData, id: editingProduct._id } : formData;
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await res.json();
      if (result.success) {
        fetchProducts();
        resetForm();
      } else {
        alert(result.msg);
      }
    } catch (err) {
      alert('Something went wrong.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEdit = product => {
    setEditingProduct(product);
    setFormData({
      ...product,
      expiryDate: product.expiryDate ? product.expiryDate.slice(0, 10) : "",
      purchaseValue: product.purchaseValue || 0,        // NEW
      category: product.category || categories[0] // NEW
    });
    setModalOpen(true);
  };

  if (!user) { return <Sidebar />; }
  if (!user.features?.includes("ViewProducts")) return <Link href={"/"}>Unauthorized Click to GO BACK !!</Link>;

  return (
    <div className="flex min-h-screen bg-gray-50 h-screen">
      <Sidebar user={user} />
      <main className="flex-1 p-6 max-w-full overflow-x-auto">
        <div className="flex justify-between items-center mb-6 space-x-6">
          <h1 className="text-3xl font-semibold text-indigo-700">Products</h1>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 w-full max-w-full">
            {/* Search Input */}
            <div className="flex flex-1 min-w-0">
              <input
                type="search"
                placeholder="Search products..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="flex-grow bg-white text-gray-800 placeholder-gray-400 rounded-xl px-4 py-3 shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 transition duration-300 ease-in-out border border-transparent hover:border-indigo-300"
                aria-label="Search products"
              />
            </div>
            {/* Filters and Sorting */}
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              {/* Filter by Type */}
              <select
                value={filter}
                onChange={e => setFilter(e.target.value)}
                className="appearance-none bg-white text-gray-700 rounded-xl px-4 py-3 shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 border border-transparent hover:border-indigo-300 transition duration-300 ease-in-out min-w-[160px]"
                aria-label="Filter by type"
              >
                {FILTER_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {/* Sort Options */}
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="appearance-none bg-white text-gray-700 rounded-xl px-4 py-3 shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 border border-transparent hover:border-indigo-300 transition duration-300 ease-in-out min-w-[160px]"
                aria-label="Sort products"
              >
                <option value="priceAsc">Price: Low to High</option>
                <option value="priceDesc">Price: High to Low</option>
                <option value="alphaAsc">Alphabetical: A to Z</option>
                <option value="alphaDesc">Alphabetical: Z to A</option>
                <option value="stockDesc">Stock: High to Low</option>
                <option value="stockAsc">Stock: Low to High</option>
              </select>
            </div>
            {/* Add Product Button */}
            {user.features?.includes("AddProduct") ? (
              <button
                onClick={() => setModalOpen(true)}
                className="bg-indigo-600 text-white px-6 py-3 rounded-xl shadow-lg hover:bg-indigo-700 transition duration-300 ease-in-out whitespace-nowrap"
              >
                Add Product
              </button>
            ) : (
              <button
                className="bg-gray-200 text-gray-400 px-6 py-3 rounded-xl shadow-none cursor-not-allowed whitespace-nowrap"
                disabled tabIndex={-1}
                aria-disabled="true"
                title="You do not have permission to add products"
              >
                Add Product
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto shadow-lg rounded-xl bg-white">
          <table className="min-w-full text-sm text-gray-800">
            <thead className="text-xs text-indigo-500 uppercase bg-indigo-100 tracking-wider">
              <tr>
                <th className="px-6 py-4 text-left">Name</th>
                <th className="px-6 py-4 text-left">Type</th>
                <th className="px-6 py-4 text-right">MRP</th>
                <th className="px-6 py-4 text-right">Purchase Value</th>
                <th className="px-6 py-4 text-left">Category</th>
                <th className="px-6 py-4 text-right">Stock</th>
                <th className="px-6 py-4 text-center">Expiry</th>
                <th className="px-6 py-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-6 text-gray-400">Loading...</td>
                </tr>
              ) : products && products.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center py-6 text-gray-400">No products found.</td>
                </tr>
              ) : (
                products.map(p => (
                  <tr key={p._id} className="hover:bg-gray-50 transition duration-200 border-t border-gray-200">
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {p.name}
                    </td>
                    <td className="px-6 py-4 capitalize">{p.type}</td>
                    <td className="px-6 py-4 text-right">{`₹${p.mrp ? p.mrp.toFixed(2) : "-"}`}</td>
                    <td className="px-6 py-4 text-right">{`₹${p.purchaseValue ? p.purchaseValue.toFixed(2) : "-"}`}</td>
                    <td className="px-6 py-4 text-left">
                      <span className="px-2 py-1 bg-indigo-100 rounded-lg text-indigo-800 text-xs font-medium">
                        {p.category || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">{p.type === 'product' ? p.stock : '-'}</td>
                    <td className="px-6 py-4 text-center">
                      {p.expiryDate ? new Date(p.expiryDate).toLocaleDateString('en-GB') : '-'}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {user.features?.includes("EditProduct") ? (
                        <button
                          onClick={() => handleEdit(p)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-indigo-200 bg-white shadow-sm text-sm font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800 hover:shadow-md transition-all duration-200"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-pencil-square" viewBox="0 0 16 16">
                            <path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z" />
                            <path fillRule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z" />
                          </svg>
                          Edit
                        </button>
                      ) : (
                        <button
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-gray-200 bg-gray-100 shadow-none text-sm font-medium text-gray-400 cursor-not-allowed"
                          disabled tabIndex={-1}
                          aria-disabled="true"
                          title="You do not have permission to edit products"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-pencil-square" viewBox="0 0 16 16">
                            <path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z" />
                            <path fillRule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z" />
                          </svg>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-center items-center gap-4 p-4 border-t border-gray-200 bg-white">
              <button
                onClick={() => setPagination(prev => ({ ...prev, currentPage: Math.max(1, prev.currentPage - 1) }))}
                disabled={pagination.currentPage === 1}
                className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-gray-700">
                Page {pagination.currentPage} of {pagination.totalPages}
              </span>
              <button
                onClick={() => setPagination(prev => ({ ...prev, currentPage: Math.min(prev.totalPages, prev.currentPage + 1) }))}
                disabled={pagination.currentPage === pagination.totalPages}
                className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </div>

        {/* EDIT/ADD FORM MODAL */}
        {modalOpen && (
          <div className="fixed inset-0 bg-opacity-10 backdrop-blur-md flex justify-center items-center z-50">
            <form
              onSubmit={handleSubmit}
              className="bg-white p-6 rounded shadow-xl w-full max-w-xl"
            >
              <h2 className="text-xl font-bold mb-4">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                {/* Type */}
                <div className="flex flex-col">
                  <label htmlFor="type" className="mb-1 font-medium text-gray-700">
                    Type
                  </label>
                  <select
                    id="type"
                    name="type"
                    value={formData.type}
                    onChange={handleFormChange}
                    className="input-field"
                  >
                    <option value="product">Product</option>
                    <option value="service">Service</option>
                  </select>
                </div>

                {/* Category */}
                <div className="flex flex-col">
                  <label htmlFor="category" className="mb-1 font-medium text-gray-700">
                    Category
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleFormChange}
                    disabled={loadingCategories}
                    className="input-field"
                  >
                    {loadingCategories ? (
                      <option>Loading categories...</option>
                    ) : categories.length === 0 ? (
                      <option>No categories available</option>
                    ) : (
                      <>
                        <option value="">Select a category</option>
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </>
                    )}
                  </select>
                </div>


                {/* Name */}
                <div className="flex flex-col">
                  <label htmlFor="name" className="mb-1 font-medium text-gray-700">
                    Name
                  </label>
                  <input
                    id="name"
                    name="name"
                    placeholder="Name"
                    value={formData.name}
                    onChange={handleFormChange}
                    required
                    className="input-field"
                  />
                </div>
                {/* Product ID */}
                <div className="flex flex-col">
                  <label htmlFor="productId" className="mb-1 font-medium text-gray-700">
                    Product ID
                  </label>
                  <input
                    id="productId"
                    name="productId"
                    placeholder="Product ID"
                    value={formData.productId}
                    onChange={handleFormChange}
                    required
                    className="input-field"
                  />
                </div>


                {/* Purchase Value */}
                <div className="flex flex-col">
                  <label htmlFor="purchaseValue" className="mb-1 font-medium text-gray-700">
                    Purchase Value (₹)
                  </label>
                  <input
                    id="purchaseValue"
                    name="purchaseValue"
                    type="number"
                    placeholder="Purchase Value"
                    value={formData.purchaseValue}
                    onChange={handleFormChange}
                    required
                    className="input-field"
                  />
                </div>

                {/* MRP */}
                <div className="flex flex-col">
                  <label htmlFor="mrp" className="mb-1 font-medium text-gray-700">
                    MRP (₹)
                  </label>
                  <input
                    id="mrp"
                    name="mrp"
                    type="number"
                    placeholder="MRP"
                    value={formData.mrp}
                    onChange={handleFormChange}
                    required
                    className="input-field"
                  />
                </div>

                {/* Stock - only for product */}
                {formData.type === 'product' && (
                  <div className="flex flex-col">
                    <label htmlFor="stock" className="mb-1 font-medium text-gray-700">
                      Stock
                    </label>
                    <input
                      id="stock"
                      name="stock"
                      type="number"
                      placeholder="Stock"
                      value={formData.stock}
                      onChange={handleFormChange}
                      className="input-field"
                      required
                    />
                  </div>
                )}
                {/* Expiry - only for product */}
                {formData.type === 'product' && (
                  <div className="flex flex-col">
                    <label htmlFor="expiryDate" className="mb-1 font-medium text-gray-700">
                      Expiry Date
                    </label>
                    <input
                      id="expiryDate"
                      name="expiryDate"
                      type="date"
                      placeholder="Expiry Date"
                      value={formData.expiryDate}
                      onChange={handleFormChange}
                      className="input-field"
                    />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button
                  type="button"
                  onClick={resetForm}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-4 py-2 rounded transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2 rounded transition"
                >
                  {formLoading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
