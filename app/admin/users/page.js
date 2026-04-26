"use client";

import Sidebar from '@/components/Sidebar';
import Image from 'next/image';
import React, { useEffect, useState } from 'react';
import '../../../app/globals.css';
import Boot from '@/components/Boot';
import useAuthCheck from '@/components/useAuthCheck';


const FEATURES = [
    // Dashboard
    { key: "ViewDashboard", label: "Dashboard Access" },

    // Rooms
    { key: "ViewRooms", label: "View Rooms" },
    { key: "ManageRooms", label: "Manage Rooms" },

    // Customers 
    { key: "ViewCustomers", label: "View Customers" },
    { key: "ManageCustomers", label: "Manage Customers" },

    // Bookings
    { key: "ViewBookings", label: "View Bookings" },
    { key: "ManageBookings", label: "Manage Bookings" },

    // Billing
    { key: "ViewBilling", label: "View Billing" },
    { key: "ManageBilling", label: "Manage Billing" },

    // Availability
    { key: "ViewAvailability", label: "View Availability" },

    // Admin
    { key: "ManageUsers", label: "Manage Users" },
    { key: "ManageSettings", label: "Manage Settings" }
];



const FILTER_OPTIONS = [
    { label: "All Users", value: "all" },
    { label: "Active Users", value: "active" },
    { label: "Banned Users", value: "banned" },
];

export default function Page() {
    let user = useAuthCheck();
    const [searchQuery, setSearchQuery] = useState("");
    const [filter, setFilter] = useState("all");
    const [users, setUsers] = useState([]);
    const [filteredUsers, setFilteredUsers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [PrimaryLoading, setPrimaryLoading] = useState(true);

    // Modal & Form state
    const [editUser, setEditUser] = useState(null);
    const [addUserOpen, setAddUserOpen] = useState(false);
    const [formLoading, setFormLoading] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const [pagination, setPagination] = useState({
        currentPage: 1,
        totalPages: 1,
        totalUsers: 0,
        pageSize: 10,
    });

    const formDataSet = {
        name: "",
        designation: "",
        phone: "",
        password: "",
        isActive: true,
        isBanned: false,
        features: [],
        role: "staff"
    };

    // The form state
    const [formData, setFormData] = useState(formDataSet);

    useAuthCheck();

    // ---- USER FETCHING ----
    const fetchUsers = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/staffusers?search=${searchQuery}&type=${filter}&page=${pagination.currentPage}`);
            const data = await res.json();

            if (data.success) {
                setUsers(data.users);
                setFilteredUsers(data.users);
                setPagination(prev => ({
                    ...prev,
                    totalPages: data.pagination.totalPages,
                    totalUsers: data.pagination.totalUsers,
                    pageSize: data.pagination.pageSize,
                }));
            }
            setPrimaryLoading(false);
        } catch (err) {
            console.error("Failed to fetch users:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, [searchQuery, filter, pagination.currentPage]);

    // ---- FORM MODAL HANDLING ----

    useEffect(() => {
        if (editUser) {
            setFormData({
                name: editUser.name,
                designation: editUser.designation,
                phone: editUser.phone,
                password: "",
                features: editUser.features || [],
                role: editUser.role,
                isActive: !!editUser.isActive,
                isBanned: !!editUser.isBanned,
            });
        }
    }, [editUser]);

    // ---- CHANGE HANDLERS ----
    function handleFormChange(e) {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    }

    // Permission/features toggle
    function handleFeatureToggle(feature) {
        setFormData(prev => ({
            ...prev,
            features: prev.features.includes(feature)
                ? prev.features.filter(f => f !== feature)
                : [...prev.features, feature],
        }));
    }

    // ---- SERVER INTERACTIONS ----
    const handleDeleteUser = async () => {
        if (!editUser?._id) return;
        try {
            const res = await fetch(`/api/staffusers?id=${editUser._id}`, { method: "DELETE" });
            const data = await res.json();
            if (data.success) {
                setEditUser(null);
                setShowDeleteConfirm(false);
                fetchUsers();
            }
        } catch (err) {
            console.error("Error deleting user:", err);
        }
    };

    const updateUser = async (userId, data) => {
        try {
            const response = await fetch(`/api/staffusers`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: userId,
                    ...data
                }),
            });
            if (!response.ok) throw new Error(`Failed to update user: ${response.statusText}`);
            return await response.json();
        } catch (error) {
            console.error("Error updating user:", error);
            throw error;
        }
    };

    const createUser = async () => {
        setFormLoading(true);
        try {
            const res = await fetch("/api/staffusers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });
            if (!res.ok) throw new Error("Failed to add user");
            await res.json();
            setAddUserOpen(false);
            fetchUsers();
            setFormData(formDataSet);
        } catch (err) {
            alert(err.message);
        } finally {
            setFormLoading(false);
        }
    };

    const handleSaveUser = async () => {
        setFormLoading(true);
        try {
            if (editUser) {
                await updateUser(editUser._id, formData);
                setEditUser(null);
            } else {
                await createUser();
                setAddUserOpen(false);
            }
            fetchUsers();
        } catch (error) {
            // Error notification here if needed
        } finally {
            setFormLoading(false);
        }
    };

    const handleCancelEdit = () => {
        setEditUser(null);
        setFormData(formDataSet);
    };

    function formatUserDate(date) {
  if (!date) return 'Never';
  return new Date(date).toLocaleString();
}

    if (!user) { return <Sidebar/>; }

    return (
        <div className="flex min-h-screen bg-gradient-to-br from-gray-50 to-blue-100">
            <Sidebar user={user} />

            <main className="flex-1 p-6 max-w-full overflow-x-auto">

                {/* Header & Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6 gap-4">
                    <h1 className="text-3xl font-bold text-indigo-700 tracking-tight">Users</h1>
                    <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto items-center">
                        <input
                            type="search"
                            placeholder="Search by name, email or phone"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="flex-grow w-full sm:w-72 px-5 py-3 rounded-full bg-white border border-gray-300 shadow-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 transition placeholder-gray-400 text-gray-700"
                        />

                        <select
                            value={filter}
                            onChange={e => setFilter(e.target.value)}
                            disabled={loading}
                            className="px-5 py-3 rounded-full bg-white border border-gray-300 shadow-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 text-gray-700"
                        >
                            {FILTER_OPTIONS.map(({ label, value }) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>

                        <button
                            onClick={() => { setAddUserOpen(true); setFormData(formDataSet); }}
                            disabled={loading}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-full shadow-md font-medium tracking-wide transition"
                        >
                            Add User
                        </button>
                    </div>
                </div>

                {/* User Table */}
                <div className="rounded-2xl shadow-lg bg-white overflow-x-auto max-h-[75vh] border border-gray-200">
                    <table className="w-full min-w-[700px] border-collapse text-[15px]">
                        <thead className="bg-indigo-50 text-xs uppercase sticky top-0 z-10">
                            <tr>
                                <th className="text-left py-3 px-6 font-semibold text-indigo-700">User</th>
                                <th className="text-left py-3 px-6 font-semibold text-indigo-700">Designation</th>
                                <th className="text-left py-3 px-6 font-semibold text-indigo-700">Phone</th>
                                <th className="text-left py-3 px-6 font-semibold text-indigo-700">Role</th>
                                <th className="text-center py-3 px-6 font-semibold text-indigo-700">Status</th> 
                                <th className="text-center py-3 px-6 font-semibold text-indigo-700">Login</th> 
                                <th className="text-center py-3 px-6 font-semibold text-indigo-700">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="p-5 text-center text-gray-400">
                                        Loading users...
                                    </td>
                                </tr>
                            ) : filteredUsers.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="p-5 text-center text-gray-400">
                                        No users found.
                                    </td>
                                </tr>
                            ) : (
                                filteredUsers.map(user => (
                                    <tr key={user._id}
                                        className="border-t border-gray-100 hover:bg-indigo-50/50 transition">
                                        <td className="flex items-center gap-3 p-3">
                                            <Image
                                                src={user.profilePic || '/images/default-user.svg'}
                                                alt={user.name}
                                                width={40}
                                                height={40}
                                                className="rounded-full object-cover border"
                                            />
                                            <span className="font-semibold text-indigo-800">{user.name}</span>
                                        </td>
                                        <td className="p-3">{user.designation}</td>
                                        <td className="p-3">{user.phone}</td>
                                        <td className="p-3 capitalize">{user.role}</td>
                                        <td className="p-3 text-center">
                                            {/* Modern Status Toggle */}
                                            <label className="inline-flex items-center cursor-pointer group">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={user.isActive && !user.isBanned}
                                                    onChange={async () => {
                                                        setFormLoading(true);
                                                        await updateUser(user._id, {
                                                            ...user,
                                                            isActive: !(user.isActive && !user.isBanned),
                                                            isBanned: false
                                                        });
                                                        fetchUsers();
                                                        setFormLoading(false);
                                                    }}
                                                    disabled={formLoading}
                                                />
                                                <div className="w-10 h-5 bg-gray-200 rounded-full peer peer-checked:bg-green-500 transition duration-200 relative after:content-[''] after:absolute after:left-1 after:top-1 after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:after:translate-x-5" />
                                                <span className="ml-2 text-xs font-medium">
                                                    {user.isBanned
                                                        ? <span className="text-red-600">Banned</span>
                                                        : user.isActive ? <span className="text-green-600">Active</span>
                                                            : <span className="text-gray-500">Inactive</span>}
                                                </span>
                                            </label>
                                            <label className="inline-flex items-center ml-3 cursor-pointer group">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={user.isBanned}
                                                    onChange={async () => {
                                                        setFormLoading(true);
                                                        await updateUser(user._id, {
                                                            ...user,
                                                            isBanned: !user.isBanned,
                                                            isActive: user.isBanned // If banning, set isActive false (optional)
                                                        });
                                                        fetchUsers();
                                                        setFormLoading(false);
                                                    }}
                                                    disabled={formLoading}
                                                />
                                                <div className="w-10 h-5 bg-gray-200 rounded-full peer peer-checked:bg-red-500 transition duration-200 relative after:content-[''] after:absolute after:left-1 after:top-1 after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:after:translate-x-5" />
                                                <span className="ml-2 text-xs font-medium">Ban</span>
                                            </label>
                                        </td>
                                        <td className="p-3 text-center">
  <span className="text-xs md:text-sm text-gray-600">
    {formatUserDate(user.lastLogin)}
  </span>
</td>

                                        <td className="p-3 text-center">
                                            <button
                                                onClick={() => setEditUser(user)}
                                                className="bg-indigo-500 text-white px-4 py-2 rounded-full hover:bg-indigo-600 transition shadow"
                                            >
                                                Edit
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                    <div className="flex justify-center items-center gap-4 p-4 border-t border-gray-100 bg-white mt-2 rounded-b-2xl">
                        <button
                            onClick={() => setPagination(prev => ({ ...prev, currentPage: Math.max(1, prev.currentPage - 1) }))}
                            disabled={pagination.currentPage === 1}
                            className="px-3 py-1 bg-gray-200 rounded-full"
                        >Previous</button>
                        <span className="text-gray-700 text-sm">
                            Page {pagination.currentPage} of {pagination.totalPages}
                        </span>
                        <button
                            onClick={() => setPagination(prev => ({ ...prev, currentPage: Math.min(prev.totalPages, prev.currentPage + 1) }))}
                            disabled={pagination.currentPage === pagination.totalPages}
                            className="px-3 py-1 bg-gray-200 rounded-full"
                        >Next</button>
                    </div>
                )}

                {/* MODAL: EDIT USER */}
                {(editUser || addUserOpen) && (
                    <div className="fixed inset-0 bg-black/30 backdrop-blur z-40 flex items-center justify-center">
                        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-8 relative">
                            <h2 className="text-2xl font-bold mb-6 text-indigo-700">{editUser ? "Edit User" : "Add New User"}</h2>
                            {showDeleteConfirm && (
                                <div className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center rounded-2xl">
                                    <div className="bg-white p-6 rounded-2xl shadow-lg w-full max-w-xs text-center">
                                        <h3 className="text-lg font-semibold mb-3">Delete user?</h3>
                                        <p className="mb-4 text-gray-600 text-sm">This action cannot be undone.</p>
                                        <div className="flex gap-3 justify-center">
                                            <button
                                                onClick={() => setShowDeleteConfirm(false)}
                                                className="btn-secondary"
                                            >Cancel</button>
                                            <button
                                                onClick={handleDeleteUser}
                                                className="bg-red-600 text-white px-4 py-2 rounded-full shadow hover:bg-red-700"
                                            >Delete</button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <form
                                onSubmit={e => { e.preventDefault(); handleSaveUser(); }}
                                className="flex flex-col gap-6"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold mb-1 text-gray-700">Full Name</label>
                                        <input
                                            name="name"
                                            type="text"
                                            value={formData.name}
                                            onChange={handleFormChange}
                                            disabled={formLoading}
                                            required
                                            className="input-field w-full"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-1 text-gray-700">Designation</label>
                                        <input
                                            name="designation"
                                            type="text"
                                            value={formData.designation}
                                            onChange={handleFormChange}
                                            disabled={formLoading}
                                            required
                                            className="input-field w-full"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-1 text-gray-700">Phone</label>
                                        <input
                                            name="phone"
                                            type="tel"
                                            value={formData.phone}
                                            onChange={handleFormChange}
                                            disabled={formLoading}
                                            required
                                            className="input-field w-full"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold mb-1 text-gray-700">Password {editUser ? <span className="text-xs text-gray-400">(change to reset)</span> : ''}</label>
                                        <input
                                            name="password"
                                            type="password"
                                            value={formData.password || ""}
                                            onChange={handleFormChange}
                                            disabled={formLoading}
                                            placeholder={editUser ? 'Leave blank to keep unchanged' : 'Required'}
                                            required={!editUser}
                                            className="input-field w-full"
                                        />
                                    </div>
                                </div>
                                {/* Features */}
                                <div>
                                    <label className="block text-sm font-semibold mb-2 text-gray-700">Access Features</label>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                        {FEATURES.map(f => (
                                            <button
                                                type="button"
                                                key={f.key}
                                                onClick={() => handleFeatureToggle(f.key)}
                                                className={`flex items-center justify-start gap-2 px-3 py-2 rounded-lg shadow-sm 
                          transition ${formData.features.includes(f.key)
                                                        ? 'bg-indigo-100 border border-indigo-300'
                                                        : 'bg-gray-50 hover:bg-indigo-50 border border-transparent'
                                                    }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={formData.features.includes(f.key)}
                                                    onChange={() => handleFeatureToggle(f.key)}
                                                    className="accent-indigo-600 w-4 h-4"
                                                    readOnly
                                                />
                                                <span className="truncate">{f.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex justify-between items-center gap-4 mt-6">
                                    {editUser && (
                                        <button
                                            type="button"
                                            onClick={() => setShowDeleteConfirm(true)}
                                            className="text-red-600 px-3 py-2 rounded-lg border border-red-300 hover:bg-red-50 transition"
                                            disabled={formLoading}
                                        >
                                            Delete User
                                        </button>
                                    )}
                                    <div className="flex gap-3 justify-end flex-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAddUserOpen(false);
                                                setEditUser(null);
                                                setFormData(formDataSet);
                                            }}
                                            className="btn-secondary"
                                            disabled={formLoading}
                                        >Cancel</button>
                                        <button
                                            type="submit"
                                            className="btn-primary"
                                            disabled={formLoading}
                                        >
                                            {formLoading ? (editUser ? "Saving..." : "Adding...") : (editUser ? "Save Changes" : "Add User")}
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

            </main>
        </div>
    );
}

// Tailwind classes for stylized buttons, you can extract/add in your global css for 'btn-primary' and 'btn-secondary'

/*
.btn-primary {
  @apply bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-full shadow font-semibold transition;
}
.btn-secondary {
  @apply border border-indigo-400 text-indigo-600 px-6 py-2 rounded-full hover:bg-indigo-50 font-semibold transition;
}
.input-field {
  @apply border border-gray-200 bg-gray-50 rounded-lg px-4 py-2 shadow-inner focus:border-indigo-300 focus:ring-2 focus:ring-indigo-50 outline-none;
}
*/
