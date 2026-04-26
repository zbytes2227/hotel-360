"use client";

import React, { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";

const defaultBooking = {
  roomId: "",
  customerId: "",
  checkInDate: "",
  checkOutDate: "",
  status: "reserved",
  adults: 1,
  children: 0,
  taxPercent: 0,
  amountPaid: 0,
  services: [{ name: "", amount: 0 }],
  notes: "",
};

function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
}

export default function BookingsPage() {
  const user = useAuthCheck();
  const [rooms, setRooms] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(defaultBooking);

  const fetchMeta = async () => {
    const [roomsRes, customersRes] = await Promise.all([
      fetch("/api/rooms?limit=200"),
      fetch("/api/customers?limit=200"),
    ]);
    const roomsJson = await roomsRes.json();
    const customersJson = await customersRes.json();

    if (roomsJson.success) {
      setRooms((roomsJson.rooms || []).filter((room) => room.availabilityStatus === "vacant" || room.availabilityStatus === "reserved" || room.availabilityStatus === "occupied"));
    }
    if (customersJson.success) setCustomers(customersJson.customers || []);
  };

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings?search=${encodeURIComponent(search)}&limit=100`);
      const json = await res.json();
      if (json.success) setBookings(json.bookings || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchMeta();
      fetchBookings();
    }
  }, [user]);

  useEffect(() => {
    if (user) fetchBookings();
  }, [search]);

  const submitBooking = async (e) => {
    e.preventDefault();

    const payload = {
      ...form,
      adults: Number(form.adults),
      children: Number(form.children),
      taxPercent: Number(form.taxPercent),
      amountPaid: Number(form.amountPaid),
      services: form.services.filter((svc) => svc.name?.trim()).map((svc) => ({ name: svc.name.trim(), amount: Number(svc.amount) || 0 })),
    };

    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const json = await res.json();
    if (!json.success) return alert(json.msg || "Failed to create booking");

    setForm(defaultBooking);
    fetchBookings();
    fetchMeta();
  };

  const updateBookingStatus = async (id, status) => {
    const res = await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const json = await res.json();
    if (!json.success) return alert(json.msg || "Status update failed");
    fetchBookings();
    fetchMeta();
  };

  const quickPay = async (booking) => {
    const amount = prompt("Enter received amount", booking.bill?.amountPaid || 0);
    if (amount === null) return;
    const res = await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: booking._id, amountPaid: Number(amount) || 0 }),
    });
    const json = await res.json();
    if (!json.success) return alert(json.msg || "Payment update failed");
    fetchBookings();
  };

  const roomOptions = useMemo(() => rooms.filter((room) => room.availabilityStatus !== "occupied"), [rooms]);

  if (!user) return <Sidebar />;

  return (
    <div className="modern-page">
      <div className="flex">
        <Sidebar user={user} />
        <main className="w-full p-4 md:p-6">
          <h1 className="modern-title">Booking / Order System</h1>
          <p className="modern-subtitle">Assign guests to rooms with date-wise conflict prevention and instant bill generation.</p>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <form onSubmit={submitBooking} className="modern-panel p-4 xl:col-span-1">
              <h2 className="text-lg font-semibold">New Booking</h2>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <label htmlFor="booking-room" className="modern-label">Room</label>
                  <select id="booking-room" className="modern-input" value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} required>
                    <option value="">Select Room</option>
                    {roomOptions.map((room) => <option key={room._id} value={room._id}>{room.roomNumber} ({room.roomType})</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="booking-customer" className="modern-label">Customer</label>
                  <select id="booking-customer" className="modern-input" value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} required>
                    <option value="">Select Customer</option>
                    {customers.map((customer) => <option key={customer._id} value={customer._id}>{customer.name} ({customer.customerId})</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="booking-checkin" className="modern-label">Check-in Date</label>
                    <input id="booking-checkin" className="modern-input" type="date" value={form.checkInDate} onChange={(e) => setForm({ ...form, checkInDate: e.target.value })} required />
                  </div>
                  <div>
                    <label htmlFor="booking-checkout" className="modern-label">Check-out Date</label>
                    <input id="booking-checkout" className="modern-input" type="date" value={form.checkOutDate} onChange={(e) => setForm({ ...form, checkOutDate: e.target.value })} required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="booking-adults" className="modern-label">Adults</label>
                    <input id="booking-adults" className="modern-input" type="number" min="1" placeholder="e.g. 2" value={form.adults} onChange={(e) => setForm({ ...form, adults: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="booking-children" className="modern-label">Children</label>
                    <input id="booking-children" className="modern-input" type="number" min="0" placeholder="e.g. 1" value={form.children} onChange={(e) => setForm({ ...form, children: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="booking-tax" className="modern-label">Tax %</label>
                    <input id="booking-tax" className="modern-input" type="number" min="0" placeholder="e.g. 12" value={form.taxPercent} onChange={(e) => setForm({ ...form, taxPercent: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="booking-paid" className="modern-label">Amount Paid</label>
                    <input id="booking-paid" className="modern-input" type="number" min="0" placeholder="e.g. 5000" value={form.amountPaid} onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} />
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border p-2">
                  <p className="modern-label mb-0">Additional Services</p>
                  <div className="grid grid-cols-[1fr_120px_auto] gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <p>Service Name</p>
                    <p>Amount</p>
                    <p>Action</p>
                  </div>
                  {form.services.map((svc, idx) => (
                    <div key={idx} className="grid grid-cols-[1fr_120px_auto] gap-2">
                      <input aria-label={`Service name ${idx + 1}`} className="modern-input" placeholder="Service Name" value={svc.name} onChange={(e) => {
                        const copy = [...form.services];
                        copy[idx].name = e.target.value;
                        setForm({ ...form, services: copy });
                      }} />
                      <input aria-label={`Service amount ${idx + 1}`} className="modern-input" type="number" min="0" placeholder="Amount" value={svc.amount} onChange={(e) => {
                        const copy = [...form.services];
                        copy[idx].amount = e.target.value;
                        setForm({ ...form, services: copy });
                      }} />
                      <button type="button" aria-label={`Remove service ${idx + 1}`} className="rounded border px-2" onClick={() => {
                        const copy = form.services.filter((_, i) => i !== idx);
                        setForm({ ...form, services: copy.length ? copy : [{ name: "", amount: 0 }] });
                      }}>X</button>
                    </div>
                  ))}
                  <button type="button" className="modern-btn-secondary !px-2 !py-1 !text-xs" onClick={() => setForm({ ...form, services: [...form.services, { name: "", amount: 0 }] })}>Add Service</button>
                </div>

                <div>
                  <label htmlFor="booking-notes" className="modern-label">Notes</label>
                  <textarea id="booking-notes" className="modern-input" placeholder="Special requests or booking notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="modern-btn-primary mt-3">Create Booking</button>
            </form>

            <section className="modern-panel p-4 xl:col-span-2">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Bookings</h2>
                <div>
                  <label htmlFor="booking-search" className="modern-label">Search Bookings</label>
                  <input id="booking-search" value={search} onChange={(e) => setSearch(e.target.value)} className="modern-input" placeholder="Booking ID, guest, or room" />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="modern-table min-w-[1000px] text-sm">
                  <thead>
                    <tr className="text-left">
                      <th>Booking</th>
                      <th>Guest</th>
                      <th>Room</th>
                      <th>Stay</th>
                      <th>Bill</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && <tr><td className="p-2" colSpan={7}>Loading...</td></tr>}
                    {!loading && bookings.length === 0 && <tr><td className="p-2" colSpan={7}>No bookings found</td></tr>}
                    {bookings.map((booking) => (
                      <tr key={booking._id} className="border-b align-top">
                        <td className="p-2 font-medium">{booking.bookingId}</td>
                        <td className="p-2">{booking.customer?.name}<p className="text-xs text-slate-500">{booking.customer?.customerId}</p></td>
                        <td className="p-2">{booking.room?.roomNumber}<p className="text-xs text-slate-500">{booking.room?.roomType}</p></td>
                        <td className="p-2">{new Date(booking.checkInDate).toLocaleDateString()} - {new Date(booking.checkOutDate).toLocaleDateString()}<p className="text-xs text-slate-500">{booking.bill?.nights || 0} nights</p></td>
                        <td className="p-2">{money(booking.bill?.totalAmount)}<p className="text-xs text-slate-500">Paid: {money(booking.bill?.amountPaid)}</p></td>
                        <td className="p-2">
                          <select className="modern-input !p-1 !text-xs" value={booking.status} onChange={(e) => updateBookingStatus(booking._id, e.target.value)}>
                            <option value="reserved">reserved</option>
                            <option value="checked_in">checked_in</option>
                            <option value="checked_out">checked_out</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                          <p className="mt-1 text-xs uppercase text-slate-500">{booking.bill?.paymentStatus}</p>
                        </td>
                        <td className="p-2"><button className="modern-btn-secondary !px-2 !py-1 !text-xs" onClick={() => quickPay(booking)}>Update Payment</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
