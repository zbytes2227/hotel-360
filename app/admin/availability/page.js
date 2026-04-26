"use client";

import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";

const statusColor = {
  vacant: "bg-emerald-100 text-emerald-700",
  reserved: "bg-amber-100 text-amber-700",
  occupied: "bg-rose-100 text-rose-700",
};

function toYMD(date) {
  const d = new Date(date);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function AvailabilityPage() {
  const user = useAuthCheck();
  const [loading, setLoading] = useState(true);

  const today = useMemo(() => new Date(), []);
  const defaultFrom = toYMD(today);
  const defaultTo = toYMD(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 6));

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [dates, setDates] = useState([]);
  const [grid, setGrid] = useState([]);

  const loadGrid = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/availability?from=${from}&to=${to}`);
      const json = await res.json();
      if (json.success) {
        setDates(json.dates || []);
        setGrid(json.grid || []);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadGrid();
  }, [user]);

  if (!user) return <Sidebar />;

  return (
    <div className="modern-page">
      <div className="flex">
        <Sidebar user={user} />
        <main className="w-full p-4 md:p-6">
          <h1 className="modern-title">Visual Room Availability Dashboard</h1>
          <p className="modern-subtitle">Date-wise color coded room occupancy map. Green = vacant, Red = occupied, Yellow = reserved.</p>

          <div className="modern-panel mt-4 flex flex-wrap items-end gap-2 p-4">
            <div>
              <label htmlFor="availability-from" className="modern-label">From Date</label>
              <input id="availability-from" className="modern-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <label htmlFor="availability-to" className="modern-label">To Date</label>
              <input id="availability-to" className="modern-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <button className="modern-btn-primary" onClick={loadGrid}>Apply</button>
          </div>

          <section className="modern-panel mt-4 p-4">
            <div className="mb-3 flex gap-2 text-xs">
              <span className="rounded bg-emerald-100 px-2 py-1 font-semibold text-emerald-700">Vacant</span>
              <span className="rounded bg-amber-100 px-2 py-1 font-semibold text-amber-700">Reserved</span>
              <span className="rounded bg-rose-100 px-2 py-1 font-semibold text-rose-700">Occupied</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 border bg-slate-50 p-2 text-left">Room</th>
                    {dates.map((date) => (
                      <th key={date} className="border bg-slate-50 p-2 text-center">{new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading && <tr><td className="p-3" colSpan={dates.length + 1}>Loading...</td></tr>}
                  {!loading && grid.length === 0 && <tr><td className="p-3" colSpan={dates.length + 1}>No rooms found.</td></tr>}
                  {grid.map((row) => (
                    <tr key={row.roomId}>
                      <td className="sticky left-0 z-10 border bg-white p-2 font-medium">{row.roomNumber}<p className="text-xs text-slate-500 capitalize">{row.roomType}</p></td>
                      {row.slots.map((slot) => (
                        <td key={`${row.roomId}-${slot.date}`} className="border p-1 text-center">
                          <div className={`rounded px-2 py-1 text-xs font-semibold ${statusColor[slot.status] || "bg-slate-100 text-slate-700"}`} title={slot.bookingId ? `${slot.bookingId} ${slot.customerName}` : "Vacant"}>
                            {slot.status}
                          </div>
                        </td>
                      ))}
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
