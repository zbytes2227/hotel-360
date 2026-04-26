"use client";
import React, { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import { ToastContainer, toast } from 'react-toastify';
import "../../../app/globals.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useAuthCheck from "@/components/useAuthCheck";
import Boot from "@/components/Boot";

const TransactionsPage = () => {
  let user = useAuthCheck();

  const [transactions, setTransactions] = useState([]);
  const [totalTransactions, setTotalTransactions] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const router = useRouter();
  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [formData, setFormData] = useState({
    transactionId: "",
    amount: "",
    type: "add",
    method: "cash",
    reference: "",
    status: "completed",
  });

  // Reset form
  const resetForm = () => {
    setFormData({
      transactionId: "",
      amount: "",
      type: "add",
      method: "cash",
      reference: "",
      status: "completed",
    });
  };

  // Fetch transactions with pagination, filters
  const fetchTransactions = async () => {
    setLoading(true);
    setError(null);
    try {
      let query = `/api/transactions?page=${currentPage}&limit=10`;
      if (searchQuery) query += `&search=${encodeURIComponent(searchQuery)}`;
      if (paymentMethodFilter !== "all") query += `&method=${encodeURIComponent(paymentMethodFilter)}`;
      if (dateFrom) query += `&from=${encodeURIComponent(dateFrom)}`;
      if (dateTo) query += `&to=${encodeURIComponent(dateTo)}`;

      const res = await fetch(query);
      if (!res.ok) throw new Error(`Failed to fetch transactions: ${res.status}`);
      const response = await res.json();
      if (!response.success) throw new Error(response.msg || 'Failed to fetch transactions');

      setTransactions(response.data || []);
      setTotalTransactions(response.total || 0);
      setTotalPages(response.totalPages || 1);
    } catch (err) {
      console.error("Error fetching transactions:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [currentPage, searchQuery, paymentMethodFilter, dateFrom, dateTo]);

  // Open modal for new transaction
  const openNewTransactionModal = () => {
    resetForm();
    setEditingTransaction(null);
    setShowModal(true);
  };

  // Open modal for edit transaction
  const openEditTransactionModal = (transaction) => {
    setFormData({
      transactionId: transaction.transactionId || "",
      amount: Math.abs(transaction.amount || 0).toString(),
      type: transaction.amount < 0 ? "subtract" : "add",
      method: transaction.method || "cash",
      reference: transaction.reference || "",
      status: transaction.status || "completed",
    });
    setEditingTransaction(transaction);
    setShowModal(true);
  };

  // Close modal
  const closeModal = () => {
    setShowModal(false);
    setEditingTransaction(null);
    resetForm();
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.amount || !formData.method) {
      toast.error("Amount and payment method are required");
      return;
    }

    try {
      // For order-payment edits, send only amount and method
      // For custom transactions, send all fields
      const isOrderPayment = !!editingTransaction?.orderId;
      const transactionData = isOrderPayment
        ? {
          amount: Number(formData.amount),
          method: formData.method,
        }
        : {
          transactionId: formData.transactionId || undefined,
          amount: formData.type === "add" ? Number(formData.amount) : Number(formData.amount),
          method: formData.method,
          reference: formData.reference,
          status: formData.status,
          type: formData.type === "add" ? "credit" : "debit", // Adjust if backend expects this
        };

      const url = editingTransaction
        ? `/api/transactions?id=${editingTransaction._id}`
        : '/api/transactions';
      const method = editingTransaction ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(transactionData),
      });

      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.msg || 'Failed to save transaction');

      toast.success(editingTransaction ? 'Transaction updated successfully' : 'Transaction created successfully');
      closeModal();
      fetchTransactions();
    } catch (err) {
      console.error("Error saving transaction:", err);
      toast.error(`Failed to save transaction: ${err.message}`);
    }
  };

  // Handle delete transaction
  const handleDeleteTransaction = async (id) => {
    if (!confirm('Are you sure you want to delete this transaction?')) return;

    try {
      const res = await fetch(`/api/transactions?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.msg || 'Failed to delete transaction');

      toast.success('Transaction deleted successfully');
      fetchTransactions();
    } catch (err) {
      console.error("Error deleting transaction:", err);
      toast.error(`Failed to delete transaction: ${err.message}`);
    }
  };

  // Pagination helpers
  const prevPage = () => setCurrentPage(prev => Math.max(1, prev - 1));
  const nextPage = () => setCurrentPage(prev => Math.min(totalPages, prev + 1));

  // Format date for display
  const formatDate = (dateStr) => {
    if (!dateStr) return "--";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Format currency
  const formatCurrency = (amount) => {
    return `₹${Math.abs(amount).toLocaleString("en-IN")}`;
  };

  // Payment method badge color
  const getPaymentMethodColor = (method) => {
    switch (method?.toLowerCase()) {
      case "cash": return "bg-green-100 text-green-700";
      case "online": return "bg-blue-100 text-blue-700";
      default: return "bg-gray-100 text-gray-700";
    }
  };

 if (!user) { return <Sidebar/>; }
  if (!user.features?.includes("ViewFinances")) return <Link href={"/"}>Unauthorized Click to GO BACK !!</Link>;

  return (
    <div className="flex min-h-screen overflow-y-hidden h-screen bg-slate-100 text-gray-800">

      <Sidebar user={user} />
      <ToastContainer position="top-center" />
      <div className="p-4 sm:p-6 flex-grow w-full overflow-y-auto">

        {/* Header */}

        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">Transactions</h1>

          <div className="flex items-center gap-4">
            {user.features?.includes("AddFinance") ? (
              <button
                onClick={openNewTransactionModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition font-medium"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-plus-circle" viewBox="0 0 16 16">
                  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16" />
                  <path d="M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4" />
                </svg>
                New Transaction
              </button>
            ) : (
              <button
                className="inline-flex items-center gap-2 px-4 py-2 bg-gray-200 text-gray-400 rounded-md font-medium cursor-not-allowed"
                disabled
                tabIndex={-1}
                aria-disabled="true"
                title="You do not have permission to add new transactions"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-plus-circle" viewBox="0 0 16 16">
                  <path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14m0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16" />
                  <path d="M8 4a.5.5 0 0 1 .5.5v3h3a.5.5 0 0 1 0 1h-3v3a.5.5 0 0 1-1 0v-3h-3a.5.5 0 0 1 0-1h3v-3A.5.5 0 0 1 8 4" />
                </svg>
                New Transaction
              </button>
            )}

            <div className="text-sm text-gray-600">Total: {totalTransactions}</div>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="glass-card p-4 mb-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="search" className="block text-sm font-medium mb-1">Search</label>
            <input
              id="search"
              type="text"
              placeholder="Order ID / Reference / Customer"
              className="w-full input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="method" className="block text-sm font-medium mb-1">Payment Method</label>
            <select
              id="method"
              className="w-full input"
              value={paymentMethodFilter}
              onChange={(e) => setPaymentMethodFilter(e.target.value)}
            >
              <option value="all">All Methods</option>
              <option value="cash">Cash</option>
              <option value="online">Online</option>
            </select>
          </div>
          <div>
            <label htmlFor="dateFrom" className="block text-sm font-medium mb-1">From Date</label>
            <input
              id="dateFrom"
              type="date"
              className="w-full input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="dateTo" className="block text-sm font-medium mb-1">To Date</label>
            <input
              id="dateTo"
              type="date"
              className="w-full input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        {/* Summary Cards */}
        {transactions.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-sm text-gray-600">Total Transactions</div>
              <div className="text-2xl font-bold text-gray-900">{totalTransactions}</div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-sm text-gray-600">Total Amount</div>
              <div className="text-2xl font-bold text-green-600">
                {formatCurrency(transactions.reduce((sum, t) => sum + (t.amount || 0), 0))}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-sm text-gray-600">Cash Payments</div>
              <div className="text-2xl font-bold text-blue-600">
                {transactions.filter(t => t.method?.toLowerCase() === "cash").length}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg shadow">
              <div className="text-sm text-gray-600">Online Payments</div>
              <div className="text-2xl font-bold text-purple-600">
                {transactions.filter(t => t.method?.toLowerCase() === "online").length}
              </div>
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-4 text-red-600 bg-red-50 p-3 rounded-md border border-red-200">
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="mb-4 text-blue-600 bg-blue-50 p-3 rounded-md border border-blue-200">
            <div className="flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              Loading...
            </div>
          </div>
        )}

        {/* Transactions Table */}
        <div className="overflow-x-auto bg-white rounded-lg shadow-md mt-4">
          <table className="w-full min-w-max text-sm text-gray-700">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs text-gray-600 uppercase tracking-wide">
                {["Transaction ID", "Order ID", "Customer", "Date", "Amount", "Method", "Reference", "Status", "Actions"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left whitespace-nowrap font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {transactions.map((t, i) => (
                <tr key={t._id || i} className="hover:bg-gray-50 transition duration-150 ease-in-out">
                  <td className="px-4 py-3 font-mono text-sm text-gray-900">
                    {t.transactionId || t._id?.slice(-8) || `TXN-${i + 1}`}
                  </td>
                  <td onClick={() => router.push(`/admin/orders/editorder?orderId=${t.orderId}`)} className="px-4 py-3 font-semibold text-indigo-600 hover:cursor-pointer">
                    {t.orderId || "--"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-gray-900 font-medium">
                      {t.customerName || "--"}
                    </div>
                    {t.customerContact && <div className="text-xs text-gray-500">{t.customerContact}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {formatDate(t.createdAt || t.date)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-green-600">
                    {formatCurrency(t.amount || 0)}
                    {t.amount < 0 && <span className="ml-1 text-red-600 text-xs">(Debit)</span>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${getPaymentMethodColor(t.method)}`}>
                      {t.method || "N/A"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 font-mono text-xs">
                    {t.reference || t.transactionId || "--"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${t.status === "completed" || t.status === "success" ? "bg-green-100 text-green-700" :
                      t.status === "pending" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"
                      }`}>
                      {t.status || "Completed"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {user.features?.includes("EditFinance") ? (
                        <button
                          onClick={() => openEditTransactionModal(t)}
                          className="inline-flex items-center gap-1 rounded-full border border-indigo-300 bg-indigo-50 text-indigo-700 px-2 py-1 text-xs font-medium hover:bg-indigo-100 hover:text-indigo-800 transition"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" className="bi bi-pencil-square" viewBox="0 0 16 16">
                            <path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z" />
                            <path fillRule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z" />
                          </svg>
                          Edit
                        </button>
                      ) : (
                        <button
                          className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-gray-100 text-gray-400 px-2 py-1 text-xs font-medium cursor-not-allowed"
                          disabled
                          tabIndex={-1}
                          aria-disabled="true"
                          title="You do not have permission to edit transactions"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" className="bi bi-pencil-square" viewBox="0 0 16 16">
                            <path d="M15.502 1.94a.5.5 0 0 1 0 .706L14.459 3.69l-2-2L13.502.646a.5.5 0 0 1 .707 0l1.293 1.293zm-1.75 2.456-2-2L4.939 9.21a.5.5 0 0 0-.121.196l-.805 2.414a.25.25 0 0 0 .316.316l2.414-.805a.5.5 0 0 0 .196-.12l6.813-6.814z" />
                            <path fillRule="evenodd" d="M1 13.5A1.5 1.5 0 0 0 2.5 15h11a1.5 1.5 0 0 0 1.5-1.5v-6a.5.5 0 0 0-1 0v6a.5.5 0 0 1-.5.5h-11a.5.5 0 0 1-.5-.5v-11a.5.5 0 0 1 .5-.5H9a.5.5 0 0 0 0-1H2.5A1.5 1.5 0 0 0 1 2.5z" />
                          </svg>
                          Edit
                        </button>
                      )}

                      {!t.orderId && (
                        user.features?.includes("DeleteFinance") ? (
                          <button
                            onClick={() => handleDeleteTransaction(t._id)}
                            className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 text-red-700 px-2 py-1 text-xs font-medium hover:bg-red-100 hover:text-red-800 transition"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" className="bi bi-trash" viewBox="0 0 16 16">
                              <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z" />
                              <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z" />
                            </svg>
                            Delete
                          </button>
                        ) : (
                          <button
                            className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-gray-100 text-gray-400 px-2 py-1 text-xs font-medium cursor-not-allowed"
                            disabled
                            tabIndex={-1}
                            aria-disabled="true"
                            title="You do not have permission to delete transactions"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="currentColor" className="bi bi-trash" viewBox="0 0 16 16">
                              <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z" />
                              <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z" />
                            </svg>
                            Delete
                          </button>
                        )
                      )}

                    </div>
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && !loading && (
                <tr>
                  <td colSpan="9" className="px-4 py-8 text-center text-gray-500 italic">No transactions found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-6">
          <button
            onClick={prevPage}
            disabled={currentPage === 1}
            className="px-4 py-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600 bg-white px-3 py-2 rounded-md border">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={nextPage}
            disabled={currentPage >= totalPages}
            className="px-4 py-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
          >
            Next
          </button>
        </div>

        {/* Transaction Modal */}
        {showModal && (
          <div className="fixed inset-0 backdrop-blur-xl flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between p-4 border-b">
                <h3 className="text-lg font-semibold">{editingTransaction ? "Edit Transaction" : "New Transaction"}</h3>
                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="bi bi-x" viewBox="0 0 16 16">
                    <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708" />
                  </svg>
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-4 space-y-4">
                {/* For custom transactions (not order), show transaction ID */}
                {!editingTransaction?.orderId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Transaction ID</label>
                    <input
                      type="text"
                      name="transactionId"
                      value={formData.transactionId}
                      onChange={handleInputChange}
                      className="w-full input"
                      placeholder="Auto-generated if empty"
                    />
                  </div>
                )}

                {/* For order-payment edits, show order ID (read-only) */}
                {editingTransaction?.orderId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Order ID</label>
                    <input
                      type="text"
                      className="w-full input bg-gray-100 cursor-not-allowed"
                      value={editingTransaction.orderId}
                      readOnly
                    />
                  </div>
                )}

                {/* Amount (always editable) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Amount *</label>
                  <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleInputChange}
                    className="w-full input"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    required
                  />
                </div>

                {/* Type (only for custom transactions) */}
                {!editingTransaction?.orderId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleInputChange}
                      className="w-full input"
                      required
                    >
                      <option value="add">Add (Credit)</option>
                      <option value="subtract">Subtract (Debit)</option>
                    </select>
                  </div>
                )}

                {/* Method (always editable) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method *</label>
                  <select
                    name="method"
                    value={formData.method}
                    onChange={handleInputChange}
                    className="w-full input"
                    required
                  >
                    <option value="cash">Cash</option>
                    <option value="online">Online</option>
                  </select>
                </div>

                {/* Reference (only for custom transactions) */}
                {!editingTransaction?.orderId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Reference</label>
                    <input
                      type="text"
                      name="reference"
                      value={formData.reference}
                      onChange={handleInputChange}
                      className="w-full input"
                      placeholder="Optional"
                    />
                  </div>
                )}

                {/* Status (only for custom transactions) */}
                {!editingTransaction?.orderId && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                      className="w-full input"
                    >
                      <option value="completed">Completed</option>
                      <option value="pending">Pending</option>
                      <option value="failed">Failed</option>
                    </select>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
                  >
                    {editingTransaction ? "Update" : "Create"} Transaction
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TransactionsPage;
