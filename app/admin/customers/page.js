"use client";

import React, { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";

const emptyCustomer = {
  name: "",
  phone: "",
  email: "",
  address: "",
  idProofType: "",
  idProofNumber: "",
  notes: "",
};

export default function CustomersPage() {
  const user = useAuthCheck();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyCustomer);
  const [editingId, setEditingId] = useState(null);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers?search=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (data.success) setCustomers(data.customers || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadCustomers();
  }, [user, search]);

  const submit = async (e) => {
    e.preventDefault();
    const method = editingId ? "PUT" : "POST";
    const payload = editingId ? { id: editingId, ...form } : form;

    const res = await fetch("/api/customers", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!json.success) return alert(json.msg || "Action failed");

    setForm(emptyCustomer);
    setEditingId(null);
    loadCustomers();
  };

  const onEdit = (customer) => {
    setEditingId(customer._id);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      address: customer.address || "",
      idProofType: customer.idProofType || "",
      idProofNumber: customer.idProofNumber || "",
      notes: customer.notes || "",
    });
  };

  const onDelete = async (id) => {
    if (!confirm("Delete this customer?")) return;
    const res = await fetch(`/api/customers?id=${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!json.success) return alert(json.msg || "Delete failed");
    loadCustomers();
  };

  if (!user) return <Sidebar />;

  return (
    <div className="modern-page">
      <div className="flex">
        <Sidebar user={user} />
        <main className="w-full p-4 md:p-6">
          <h1 className="modern-title">Customer Management</h1>
          <p className="modern-subtitle">Manage guest profiles and check-in/check-out history.</p>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <form onSubmit={submit} className="modern-panel p-4 lg:col-span-1">
              <h2 className="text-lg font-semibold">{editingId ? "Edit Customer" : "Add Customer"}</h2>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <label htmlFor="customer-name" className="modern-label">Full Name</label>
                  <input id="customer-name" className="modern-input" placeholder="e.g. Rahul Sharma" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div>
                  <label htmlFor="customer-phone" className="modern-label">Phone Number</label>
                  <input id="customer-phone" className="modern-input" placeholder="e.g. 9876543210" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="customer-email" className="modern-label">Email Address</label>
                  <input id="customer-email" className="modern-input" placeholder="e.g. guest@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="customer-address" className="modern-label">Address</label>
                  <textarea id="customer-address" className="modern-input" placeholder="Enter guest address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="customer-id-proof-type" className="modern-label">ID Proof Type</label>
                  <input id="customer-id-proof-type" className="modern-input" placeholder="Aadhar / Passport / Driving License" value={form.idProofType} onChange={(e) => setForm({ ...form, idProofType: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="customer-id-proof-number" className="modern-label">ID Proof Number</label>
                  <input id="customer-id-proof-number" className="modern-input" placeholder="Enter ID number" value={form.idProofNumber} onChange={(e) => setForm({ ...form, idProofNumber: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="customer-notes" className="modern-label">Notes</label>
                  <textarea id="customer-notes" className="modern-input" placeholder="Special preferences or remarks" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <button className="modern-btn-primary" type="submit">{editingId ? "Update" : "Add"}</button>
                {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(emptyCustomer); }} className="modern-btn-secondary">Cancel</button>}
              </div>
            </form>

            <section className="modern-panel p-4 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Guest Directory</h2>
                <div>
                  <label htmlFor="customer-search" className="modern-label">Search Guests</label>
                  <input id="customer-search" value={search} onChange={(e) => setSearch(e.target.value)} className="modern-input" placeholder="Search by name, ID, or phone" />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="modern-table min-w-[860px] text-sm">
                  <thead>
                    <tr className="text-left">
                      <th>Customer</th>
                      <th>Contact</th>
                      <th>ID Proof</th>
                      <th>Stay History</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading && <tr><td className="p-2" colSpan={5}>Loading...</td></tr>}
                    {!loading && customers.length === 0 && <tr><td className="p-2" colSpan={5}>No customers found</td></tr>}
                    {customers.map((customer) => (
                      <tr key={customer._id} className="border-b align-top">
                        <td className="p-2">
                          <p className="font-medium">{customer.name}</p>
                          <p className="text-xs text-slate-500">{customer.customerId}</p>
                        </td>
                        <td className="p-2">
                          <p>{customer.phone || "-"}</p>
                          <p className="text-xs text-slate-500">{customer.email || "-"}</p>
                        </td>
                        <td className="p-2">{customer.idProofType || "-"} {customer.idProofNumber ? `(${customer.idProofNumber})` : ""}</td>
                        <td className="p-2">
                          <div className="max-h-24 space-y-1 overflow-auto pr-1">
                            {!customer.stayHistory?.length && <p className="text-xs text-slate-500">No stays yet</p>}
                            {customer.stayHistory?.slice(0, 4).map((stay) => (
                              <p key={stay.bookingId} className="text-xs text-slate-700">{stay.bookingId} • Room {stay.roomNumber} • {new Date(stay.checkInDate).toLocaleDateString()} - {new Date(stay.checkOutDate).toLocaleDateString()}</p>
                            ))}
                          </div>
                        </td>
                        <td className="p-2">
                          <div className="flex gap-2">
                            <button onClick={() => onEdit(customer)} className="modern-btn-secondary !px-2 !py-1 !text-xs">Edit</button>
                            <button onClick={() => onDelete(customer._id)} className="rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700">Delete</button>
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
