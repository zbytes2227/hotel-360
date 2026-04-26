"use client";

import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
}

export default function BillingPage() {
  const user = useAuthCheck();
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({ totalAmount: 0, totalCollected: 0, totalPending: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadBilling = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/billing?search=${encodeURIComponent(search)}&paymentStatus=${filter}&limit=100`);
      const json = await res.json();
      if (json.success) {
        setBills(json.bills || []);
        setSummary(json.summary || { totalAmount: 0, totalCollected: 0, totalPending: 0 });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadBilling();
  }, [user, search, filter]);

  const updateBill = async (bookingId, currentPaid) => {
    const next = prompt("Enter paid amount", currentPaid || 0);
    if (next === null) return;

    const res = await fetch("/api/billing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, amountPaid: Number(next) || 0 }),
    });
    const json = await res.json();
    if (!json.success) return alert(json.msg || "Failed to update bill");

    loadBilling();
  };

  const downloadBillPdf = async (bookingId, bookingCode) => {
    try {
      const res = await fetch("/api/bill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId }),
      });

      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        alert(error.msg || "Failed to generate PDF bill");
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `hotel-bill-${bookingCode}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      alert("Failed to generate PDF bill");
    }
  };

  const statusClass = useMemo(() => ({
    paid: "bg-emerald-100 text-emerald-700",
    partial: "bg-amber-100 text-amber-700",
    unpaid: "bg-rose-100 text-rose-700",
  }), []);

  if (!user) return <Sidebar />;

  return (
    <div className="modern-page">
      <div className="flex">
        <Sidebar user={user} />
        <main className="w-full p-4 md:p-6">
          <h1 className="modern-title">Billing System</h1>
          <p className="modern-subtitle">Auto-generated bills from bookings with tax, services, and payment tracking.</p>

          <section className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="modern-panel p-4"><p className="text-sm text-slate-500">Total Billing</p><p className="mt-1 text-2xl font-bold">{money(summary.totalAmount)}</p></div>
            <div className="modern-panel p-4"><p className="text-sm text-slate-500">Collected</p><p className="mt-1 text-2xl font-bold text-emerald-700">{money(summary.totalCollected)}</p></div>
            <div className="modern-panel p-4"><p className="text-sm text-slate-500">Pending</p><p className="mt-1 text-2xl font-bold text-amber-700">{money(summary.totalPending)}</p></div>
          </section>

          <section className="modern-panel mt-4 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Bills</h2>
              <div className="flex gap-2">
                <div>
                  <label htmlFor="billing-search" className="modern-label">Search Bills</label>
                  <input id="billing-search" value={search} onChange={(e) => setSearch(e.target.value)} className="modern-input" placeholder="Booking ID, guest, or room" />
                </div>
                <div>
                  <label htmlFor="billing-filter" className="modern-label">Payment Filter</label>
                  <select id="billing-filter" value={filter} onChange={(e) => setFilter(e.target.value)} className="modern-input">
                    <option value="all">All</option>
                    <option value="paid">Paid</option>
                    <option value="partial">Partial</option>
                    <option value="unpaid">Unpaid</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="modern-table min-w-[1020px] text-sm">
                <thead>
                  <tr className="text-left">
                    <th>Booking</th>
                    <th>Guest</th>
                    <th>Room</th>
                    <th>Room Charges</th>
                    <th>Services</th>
                    <th>Tax</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Payment Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td className="p-2" colSpan={10}>Loading...</td></tr>}
                  {!loading && bills.length === 0 && <tr><td className="p-2" colSpan={10}>No bills found</td></tr>}
                  {bills.map((booking) => (
                    <tr key={booking._id} className="border-b">
                      <td className="p-2 font-medium">{booking.bookingId}</td>
                      <td className="p-2">{booking.customer?.name}</td>
                      <td className="p-2">{booking.room?.roomNumber}</td>
                      <td className="p-2">{money(booking.bill?.roomCharges)}</td>
                      <td className="p-2">{money(booking.bill?.servicesTotal)}</td>
                      <td className="p-2">{money(booking.bill?.taxAmount)}</td>
                      <td className="p-2 font-semibold">{money(booking.bill?.totalAmount)}</td>
                      <td className="p-2">{money(booking.bill?.amountPaid)}</td>
                      <td className="p-2"><span className={`rounded px-2 py-1 text-xs font-semibold ${statusClass[booking.bill?.paymentStatus] || "bg-slate-100 text-slate-700"}`}>{booking.bill?.paymentStatus || "unpaid"}</span></td>
                      <td className="p-2">
                        <div className="flex gap-2">
                          <button className="modern-btn-secondary !px-2 !py-1 !text-xs" onClick={() => updateBill(booking._id, booking.bill?.amountPaid)}>Update</button>
                          <button className="modern-btn-primary !px-2 !py-1 !text-xs" onClick={() => downloadBillPdf(booking._id, booking.bookingId)}>PDF Bill</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
