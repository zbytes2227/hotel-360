"use client";

import React, { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";

const emptyForm = {
  roomNumber: "",
  roomType: "single",
  pricePerNight: 0,
  capacity: 1,
  floor: "",
  amenities: "",
};

export default function RoomsPage() {
  const user = useAuthCheck();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");

  const loadRooms = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/rooms?search=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data.success) setRooms(data.rooms || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadRooms();
  }, [user, search]);

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      pricePerNight: Number(form.pricePerNight),
      capacity: Number(form.capacity),
      amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
    };

    const endpoint = "/api/rooms";
    const method = editingId ? "PUT" : "POST";
    const body = editingId ? { id: editingId, ...payload } : payload;

    const res = await fetch(endpoint, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const json = await res.json();
    if (!json.success) return alert(json.msg || "Action failed");

    setForm(emptyForm);
    setEditingId(null);
    loadRooms();
  };

  const onEdit = (room) => {
    setEditingId(room._id);
    setForm({
      roomNumber: room.roomNumber,
      roomType: room.roomType,
      pricePerNight: room.pricePerNight,
      capacity: room.capacity,
      floor: room.floor || "",
      amenities: (room.amenities || []).join(", "),
    });
  };

  const onDelete = async (id) => {
    if (!confirm("Delete this room?")) return;
    const res = await fetch(`/api/rooms?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!json.success) return alert(json.msg || "Delete failed");
    loadRooms();
  };

  if (!user) return <Sidebar />;

  return (
    <div className="modern-page">
      <div className="flex">
        <Sidebar user={user} />
        <main className="w-full p-4 md:p-6">
          <h1 className="modern-title">Room Management</h1>
          <p className="modern-subtitle">Add, edit, delete rooms and track live availability.</p>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <form onSubmit={submit} className="modern-panel p-4 lg:col-span-1">
              <h2 className="text-lg font-semibold">{editingId ? "Edit Room" : "Add Room"}</h2>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <label htmlFor="room-number" className="modern-label">Room Number</label>
                  <input id="room-number" className="modern-input" placeholder="e.g. 101" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} required />
                </div>
                <div>
                  <label htmlFor="room-type" className="modern-label">Room Type</label>
                  <select id="room-type" className="modern-input" value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })}>
                    <option value="single">Single</option>
                    <option value="double">Double</option>
                    <option value="deluxe">Deluxe</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="room-price" className="modern-label">Price Per Night</label>
                  <input id="room-price" className="modern-input" type="number" min="0" placeholder="e.g. 2500" value={form.pricePerNight} onChange={(e) => setForm({ ...form, pricePerNight: e.target.value })} required />
                </div>
                <div>
                  <label htmlFor="room-capacity" className="modern-label">Capacity</label>
                  <input id="room-capacity" className="modern-input" type="number" min="1" placeholder="e.g. 2" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} required />
                </div>
                <div>
                  <label htmlFor="room-floor" className="modern-label">Floor (Optional)</label>
                  <input id="room-floor" className="modern-input" placeholder="e.g. 1st Floor" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="room-amenities" className="modern-label">Amenities</label>
                  <input id="room-amenities" className="modern-input" placeholder="AC, WiFi, TV" value={form.amenities} onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <button className="modern-btn-primary" type="submit">{editingId ? "Update" : "Add"}</button>
                {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="modern-btn-secondary">Cancel</button>}
              </div>
            </form>

            <section className="modern-panel p-4 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">All Rooms</h2>
                <div>
                  <label htmlFor="room-search" className="modern-label">Search Rooms</label>
                  <input id="room-search" value={search} onChange={(e) => setSearch(e.target.value)} className="modern-input" placeholder="Search by room number" />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="modern-table min-w-[720px] text-sm">
                  <thead>
                    <tr className="text-left">
                      <th>Room</th>
                      <th>Type</th>
                      <th>Price</th>
                      <th>Capacity</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && <tr><td className="p-2" colSpan={6}>Loading...</td></tr>}
                    {!loading && rooms.length === 0 && <tr><td className="p-2" colSpan={6}>No rooms found</td></tr>}
                    {rooms.map((room) => (
                      <tr key={room._id} className="border-b">
                        <td className="p-2 font-medium">{room.roomNumber}</td>
                        <td className="p-2 capitalize">{room.roomType}</td>
                        <td className="p-2">₹{room.pricePerNight}</td>
                        <td className="p-2">{room.capacity}</td>
                        <td className="p-2">
                          <span className={`rounded px-2 py-1 text-xs font-semibold ${room.availabilityStatus === "vacant" ? "bg-emerald-100 text-emerald-700" : room.availabilityStatus === "occupied" ? "bg-rose-100 text-rose-700" : room.availabilityStatus === "reserved" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-700"}`}>
                            {room.availabilityStatus}
                          </span>
                        </td>
                        <td className="p-2">
                          <div className="flex gap-2">
                            <button onClick={() => onEdit(room)} className="modern-btn-secondary !px-2 !py-1 !text-xs">Edit</button>
                            <button onClick={() => onDelete(room._id)} className="rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700">Delete</button>
                          </div>
                        </td>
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
