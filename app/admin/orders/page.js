"use client";
import React, { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import { ToastContainer, toast } from 'react-toastify';
import "../../../app/globals.css";
import Link from "next/link";
import useAuthCheck from "@/components/useAuthCheck";
import Boot from "@/components/Boot";

const Page = () => {
  let user = useAuthCheck();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showPdfPopup, setShowPdfPopup] = useState(false);
  const [pdfUrl, setPdfUrl] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [currentOrderId, setCurrentOrderId] = useState("");


  // Function to fetch orders with pagination, search, and filter
  const fetchOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      let query = `/api/orders?page=${currentPage}`;
      if (searchQuery) query += `&search=${encodeURIComponent(searchQuery)}`;
      if (statusFilter !== "all") query += `&status=${encodeURIComponent(statusFilter)}`;
      if (dateFrom) query += `&from=${encodeURIComponent(dateFrom)}`;
      if (dateTo) query += `&to=${encodeURIComponent(dateTo)}`;

      const res = await fetch(query);
      if (!res.ok) throw new Error(`Failed to fetch orders: ${res.status}`);
      const data = await res.json();
      setOrders(data.enrichedOrders || []);
      // Assuming your API includes pagination info (adjust as needed):
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error("Error fetching orders:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [currentPage, searchQuery, statusFilter, dateFrom, dateTo]);

  // Helpers for pagination
  const prevPage = () => setCurrentPage((prev) => Math.max(1, prev - 1));
  const nextPage = () => setCurrentPage((prev) => Math.min(totalPages, prev + 1));

  // Action: View, Edit, Print, etc.
  const onViewOrder = (orderId) => {
    // Navigate to order detail page
    window.location.href = `/orders/${orderId}`;
  };

  // Format date for display
  const formatDate = (dateStr) => {
    if (!dateStr) return "--";
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleViewBill = async (orderId) => {
    setCurrentOrderId(orderId);
    setPdfLoading(true);

    try {
      const response = await fetch('/api/bill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orderId }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate PDF');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      // Create a hidden iframe to load and print the PDF
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = url;

      document.body.appendChild(iframe);

      // Wait for the PDF to load, then print
      iframe.onload = () => {
        iframe.contentWindow.print();

        // Clean up after printing

      };

    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Failed to generate invoice');
    } finally {
      setPdfLoading(false);
    }
  };
  // Add this function to handle PDF download
  const handleDownloadPdf = () => {
    if (pdfUrl) {
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `invoice-${currentOrderId}.pdf`;
      link.click();
    }
  };

  // Add this function to close popup and cleanup
  const closePdfPopup = () => {
    setShowPdfPopup(false);
    if (pdfUrl) {
      URL.revokeObjectURL(pdfUrl);
      setPdfUrl("");
    }
    setCurrentOrderId("");
  };

  const totals = orders.reduce(
    (acc, order) => {
      if (order.status === 'refund') return acc;
      const orderTotal = order.bill?.total || 0;
      const orderPaid = order.transactions?.reduce((sum, txn) => sum + txn.amount, 0) || 0;
      acc.total += orderTotal;
      acc.paid += orderPaid;
      acc.remaining += (orderTotal - orderPaid);
      return acc;
    },
    { total: 0, paid: 0, remaining: 0 }
  );

 if (!user) { return <Sidebar/>; }
  if (!user.features?.includes("ViewOrders")) return <Link href={"/admin/dashboard"}>Unauthorized Click to here to go Back !!</Link>;


  return (
    <div className="flex min-h-screen overflow-y-hidden h-screen bg-slate-100 text-gray-800">
      <Sidebar user={user} />
      <ToastContainer position="top-center" />
      <div className="p-4 sm:p-6 flex-grow w-full overflow-y-auto">

        {/* Search & Filter Row */}
        <h1 className="text-2xl font-bold mb-4">Orders</h1>
        <div className="glass-card p-4 mb-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search by Order ID, Customer Name, etc. */}
          <div>
            <label htmlFor="search" className="block text-sm font-medium">
              Search
            </label>
            <input
              id="search"
              type="text"
              placeholder="Order ID / Customer / Phone"
              className="w-full input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Status Filter */}
          <div>
            <label htmlFor="status" className="block text-sm font-medium">
              Status
            </label>
            <select
              id="status"
              className="w-full input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
              <option value="refund">Refund</option>
            </select>
          </div>

          {/* Date Range */}
          <div>
            <label htmlFor="dateFrom" className="block text-sm font-medium">
              From
            </label>
            <input
              id="dateFrom"
              type="date"
              className="w-full input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="dateTo" className="block text-sm font-medium">
              To
            </label>
            <input
              id="dateTo"
              type="date"
              className="w-full input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="mb-4 text-red-600 bg-red-50 p-2 rounded">
            Error: {error}
          </div>
        )}

        {loading && (
          <div className="mb-4 text-gray-600 bg-gray-50 p-2 rounded">
            Loading...
          </div>
        )}

        {/* Orders Table */}
        <div className="overflow-x-auto bg-white rounded-lg shadow">
          <table className="w-full min-w-max text-sm text-gray-700">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-300 text-xs text-gray-600 uppercase tracking-wide">
                {[
                  "Order #", "Customer", "Date", "Status", "Items",
                  "Total", "Paid", "Remaining", "Payment", "Actions"
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 text-left whitespace-nowrap">
                    {heading}
                  </th>
                ))}
              </tr>
              {/* Totals Row */}
              <tr className="bg-yellow-50 font-bold">
                <td colSpan={5}></td>
                <td className="px-4 py-2">₹{totals.total.toLocaleString("en-IN")}</td>
                <td className="px-4 py-2 text-green-600">₹{totals.paid.toLocaleString("en-IN")}</td>
                <td className="px-4 py-2 text-red-600">₹{totals.remaining.toLocaleString("en-IN")}</td>
                <td colSpan={2}></td>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">
              {orders.map((order) => {
                const totalPaid = order.status === "refund" ? 0 : (order.transactions?.reduce((sum, txn) => sum + txn.amount, 0) || 0);
                const totalAmount = order.bill?.total || 0;
                const remaining = order.status === "refund" ? 0 : totalAmount - totalPaid;

                return (
                  <tr key={order._id} className="hover:bg-indigo-50 transition duration-150 ease-in-out">
                    <td className="px-4 py-2 font-semibold text-indigo-700">{order.orderId}</td>
                    <td className="px-4 py-2 text-gray-600">
                      {order.customer?.name || "--"}
                      {order.customer?.contact && (
                        <div className="text-xs text-gray-400">{order.customer.contact}</div>
                      )}
                    </td>
                    <td className="px-4 py-2">{formatDate(order.createdAt)}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${order.status === "pending"
                        ? "bg-yellow-100 text-yellow-700"
                        : order.status === "completed"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                        }`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center">{order.items?.length || 0}</td>
                    <td className="px-4 py-2 font-medium">₹{totalAmount.toLocaleString("en-IN")}</td>
                    <td className="px-4 py-2 text-green-600 font-medium">₹{totalPaid.toLocaleString("en-IN")}</td>
                    <td className={`px-4 py-2 font-semibold ${remaining === 0 ? "text-green-500" : "text-red-500"
                      }`}>
                      ₹{remaining.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2 text-gray-500">{order.transactions?.[0]?.method || "--"}</td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex items-center gap-2 justify-center">
                        {user.features?.includes("EditOrder") ? (
                          <Link
                            href={`/admin/orders/editorder?orderId=${order.orderId}`}
                            className="inline-flex items-center gap-1 rounded-full border border-indigo-300 bg-indigo-50 text-indigo-700 px-3 py-1 text-xs font-medium hover:bg-indigo-100 hover:text-indigo-800 transition"
                          >
                            Edit Order
                          </Link>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-gray-100 text-gray-400 px-3 py-1 text-xs font-medium cursor-not-allowed"
                            title="You do not have permission to edit orders"
                          >
                            Edit Order
                          </span>
                        )}


                        <button
                          disabled={pdfLoading}
                          onClick={() => handleViewBill(order.orderId)}
                          className="inline-flex items-center gap-1 rounded-full border border-green-300 bg-green-50 text-green-700 px-3 py-1 text-xs font-medium hover:bg-green-100 hover:text-green-800 transition"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="12"
                            height="12"
                            fill="currentColor"
                            className="bi bi-file-earmark-text"
                            viewBox="0 0 16 16"
                          >
                            <path d="M5.5 7a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1zM5.5 9a.5.5 0 0 0 0 1h5a.5.5 0 0 0 0-1zM5.5 11a.5.5 0 0 0 0 1h3a.5.5 0 0 0 0-1z" />
                            <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2M9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5z" />
                          </svg>
                          {pdfLoading ? "Wait" : "Bill"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {orders.length === 0 && !loading && (
                <tr>
                  <td colSpan="10" className="px-4 py-6 text-center text-gray-400 italic">
                    No orders found
                  </td>
                </tr>
              )}
            </tbody>
          </table>

        </div>

        {/* Pagination */}
        <div className="flex justify-between items-center mt-4">
          <button
            onClick={prevPage}
            disabled={currentPage === 1}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={nextPage}
            disabled={currentPage >= totalPages}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
      {showPdfPopup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">Invoice - {currentOrderId}</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadPdf}
                  disabled={pdfLoading || !pdfUrl}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center gap-2"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    fill="currentColor"
                    className="bi bi-download"
                    viewBox="0 0 16 16"
                  >
                    <path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5" />
                    <path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708z" />
                  </svg>
                  Download
                </button>
                <button
                  onClick={closePdfPopup}
                  className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 text-sm"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 p-4">
              {pdfLoading ? (
                <div className="flex items-center justify-center h-[70vh]">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Generating PDF...</p>
                  </div>
                </div>
              ) : pdfUrl ? (
                <iframe
                  src={pdfUrl}
                  className="w-full h-[99vh] border rounded-md"
                  title="Invoice PDF"
                />
              ) : (
                <div className="flex items-center justify-center h-[70vh]">
                  <p className="text-gray-500">Failed to load PDF</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Page;
