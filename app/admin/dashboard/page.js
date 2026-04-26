"use client";

import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";

const cardStyle = "modern-panel p-5";

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
}

export default function DashboardPage() {
  const user = useAuthCheck();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const fetchDashboard = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard");
      const json = await res.json();
      if (json.success) setData(json);
    } catch (error) {
      console.error("Failed to load dashboard", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) fetchDashboard();
  }, [user]);

  const stats = useMemo(() => data?.stats || {}, [data]);

  if (!user) return <Sidebar />;

  return (
    <div className="modern-page text-slate-900">
      <div className="flex">
        <Sidebar user={user} />
        <main className="w-full p-4 md:p-6 lg:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="modern-title">Hotel 360 Dashboard</h1>
              <p className="modern-subtitle">Live hotel occupancy, bookings, and billing summary.</p>
            </div>
            <button onClick={fetchDashboard} className="modern-btn-primary">
              Refresh
            </button>
          </div>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className={cardStyle}><p className="text-sm text-slate-500">Total Rooms</p><p className="mt-2 text-3xl font-bold">{loading ? "..." : stats.totalRooms || 0}</p></div>
            <div className={cardStyle}><p className="text-sm text-slate-500">Occupied Rooms</p><p className="mt-2 text-3xl font-bold text-rose-600">{loading ? "..." : stats.occupiedRooms || 0}</p></div>
            <div className={cardStyle}><p className="text-sm text-slate-500">Reserved Rooms</p><p className="mt-2 text-3xl font-bold text-amber-600">{loading ? "..." : stats.reservedRooms || 0}</p></div>
            <div className={cardStyle}><p className="text-sm text-slate-500">Vacant Rooms</p><p className="mt-2 text-3xl font-bold text-emerald-600">{loading ? "..." : stats.vacantRooms || 0}</p></div>
          </section>

          <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className={cardStyle}><p className="text-sm text-slate-500">Occupancy Rate</p><p className="mt-2 text-3xl font-bold">{loading ? "..." : `${stats.occupancyRate || 0}%`}</p></div>
            <div className={cardStyle}><p className="text-sm text-slate-500">Revenue</p><p className="mt-2 text-3xl font-bold">{loading ? "..." : money(stats.revenue)}</p></div>
            <div className={cardStyle}><p className="text-sm text-slate-500">Pending Collection</p><p className="mt-2 text-3xl font-bold text-amber-700">{loading ? "..." : money(stats.pendingCollection)}</p></div>
          </section>

          <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className={cardStyle}>
              <h2 className="text-lg font-semibold">Upcoming Check-outs (Next 2 Days)</h2>
              <div className="mt-3 space-y-2">
                {loading && <p className="text-sm text-slate-500">Loading...</p>}
                {!loading && !data?.upcomingCheckouts?.length && <p className="text-sm text-slate-500">No upcoming check-outs.</p>}
                {!loading && data?.upcomingCheckouts?.map((item) => (
                  <div key={item.bookingId} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <p className="font-medium">{item.bookingId} - Room {item.roomNumber}</p>
                    <p className="text-slate-600">{item.customerName}</p>
                    <p className="text-slate-500">{new Date(item.checkOutDate).toLocaleDateString()}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className={cardStyle}>
              <h2 className="text-lg font-semibold">Recent Bookings</h2>
              <div className="mt-3 space-y-2">
                {loading && <p className="text-sm text-slate-500">Loading...</p>}
                {!loading && !data?.recentBookings?.length && <p className="text-sm text-slate-500">No bookings found.</p>}
                {!loading && data?.recentBookings?.map((item) => (
                  <div key={item.bookingId} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium">{item.bookingId} - Room {item.roomNumber}</p>
                      <span className="rounded bg-slate-100 px-2 py-1 text-xs uppercase tracking-wide">{item.status}</span>
                    </div>
                    <p className="text-slate-600">{item.customerName}</p>
                    <p className="text-slate-500">{new Date(item.checkInDate).toLocaleDateString()} to {new Date(item.checkOutDate).toLocaleDateString()}</p>
                    <p className="font-semibold">{money(item.totalAmount)} ({item.paymentStatus})</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
