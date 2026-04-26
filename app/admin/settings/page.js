"use client";
import Boot from "@/components/Boot";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";
import Link from "next/link";
import React, { useEffect, useState } from "react";

// ---- Modern Floating Label Input ----
function FloatInput({ label, value, onChange, id, disabled = false, ...rest }) {
  const hasValue = value && value.length > 0;
  return (
    <div className="relative mb-6">
      <input
        type="text"
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={` peer w-full rounded-lg border px-4 py-3.5 text-base font-medium bg-white placeholder-transparent outline-none transition-all duration-200 ${disabled
          ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
          : "border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          }`}
        placeholder={label}
        {...rest}
      />
      <label
        htmlFor={id}
        className={`absolute left-3 px-1 bg-white text-sm transition-all duration-200 pointer-events-none ${hasValue || disabled
          ? "-top-2 text-blue-600 font-medium"
          : "top-3.5 text-gray-500 peer-focus:-top-2 peer-focus:text-blue-600 peer-focus:font-medium"
          }`}
      >
        {label}
      </label>
    </div>
  );
}

// ---- Modern Floating Label Textarea ----
function FloatTextarea({ label, value, onChange, id, disabled = false, ...rest }) {
  const hasValue = value && value.length > 0;
  return (
    <div className="relative mb-6">
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={4}
        className={`peer w-full rounded-lg border px-4 py-3.5 text-base font-medium resize-none bg-white placeholder-transparent outline-none transition-all duration-200 ${disabled
          ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
          : "border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          }`}
        placeholder={label}
        {...rest}
      />
      <label
        htmlFor={id}
        className={`absolute left-3 px-1 bg-white text-sm transition-all duration-200 pointer-events-none ${hasValue || disabled
          ? "-top-2 text-blue-600 font-medium"
          : "top-3.5 text-gray-500 peer-focus:-top-2 peer-focus:text-blue-600 peer-focus:font-medium"
          }`}
      >
        {label}
      </label>
    </div>
  );
}

// ---- Clean Modern Switch ----
function Switch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${checked ? "bg-blue-600" : "bg-gray-300"
        }`}
      onClick={() => onChange(!checked)}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-lg transform transition-transform duration-200 ${checked ? "translate-x-6" : "translate-x-1"
          }`}
      />
    </button>
  );
}

// ---- Loading Skeleton ----
function LoadingSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
      <div className="h-10 bg-gray-200 rounded mb-6"></div>
      <div className="h-4 bg-gray-200 rounded w-1/2 mb-4"></div>
      <div className="h-20 bg-gray-200 rounded"></div>
    </div>
  );
}

// ---- MAIN PAGE ----
export default function Page() {
  const user = useAuthCheck();

  // STATES
  const [business, setBusiness] = useState({ name: "", address: "" });
  const [meta, setMeta] = useState({
    title: "",
    author: "",
    subject: "",
    keywords: "",
  });
  const [printOptions, setPrintOptions] = useState({
    printWithFooter: true,
    printWithLogo: true,
    printWithPaymentHistory: true,
    printWithNote: true,
  });
  const [categories, setCategories] = useState([]); // NEW
  const [newCategory, setNewCategory] = useState(""); // NEW
  const [editIndex, setEditIndex] = useState(-1); // NEW
  const [editValue, setEditValue] = useState(""); // NEW
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState("idle");

  // LOAD SETTINGS
  useEffect(() => {
    setLoading(true);
    fetch("/api/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data) {
          setBusiness({
            name: json.data.businessName || "",
            address: json.data.businessAddress || "",
          });
          setMeta(
            json.data.invoiceMeta || {
              title: "",
              author: "",
              subject: "",
              keywords: "",
            }
          );
          setPrintOptions(
            json.data.printOptions || {
              printWithFooter: true,
              printWithLogo: true,
              printWithPaymentHistory: true,
              printWithNote: true,
            }
          );
          setCategories(json.data.productCategories || []); // NEW
        }
      })
      .catch((error) => console.error("Error loading settings:", error))
      .finally(() => setLoading(false));
  }, []);

  // HANDLERS
  const updateBusinessField = (field, value) => {
    setBusiness((prev) => ({ ...prev, [field]: value }));
    setSaveState("idle");
  };
  const updateMetaField = (field, value) => {
    setMeta((prev) => ({ ...prev, [field]: value }));
    setSaveState("idle");
  };
  const updatePrintField = (field, value) => {
    setPrintOptions((prev) => ({ ...prev, [field]: value }));
    setSaveState("idle");
  };

  // --- CATEGORY HANDLERS ---
  const addCategory = () => {
    if (newCategory.trim() && !categories.includes(newCategory.trim())) {
      setCategories([...categories, newCategory.trim()]);
      setNewCategory("");
      setSaveState("idle");
    }
  };
  const startEdit = (index) => {
    setEditIndex(index);
    setEditValue(categories[index]);
  };
  const saveEdit = (index) => {
    const updated = [...categories];
    updated[index] = editValue.trim();
    setCategories(updated);
    setEditIndex(-1);
    setEditValue("");
    setSaveState("idle");
  };
  const cancelEdit = () => {
    setEditIndex(-1);
    setEditValue("");
  };
  const deleteCategory = (index) => {
    const updated = [...categories];
    updated.splice(index, 1);
    setCategories(updated);
    setSaveState("idle");
  };

  // SAVE SETTINGS
  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveState("idle");
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: business.name,
          businessAddress: business.address,
          invoiceMeta: meta,
          printOptions,
          productCategories: categories, // NEW
        }),
      });
      const result = await res.json();
      setSaveState(result.success ? "success" : "error");
      if (result.success) {
        setTimeout(() => setSaveState("idle"), 3000);
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      setSaveState("error");
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return <Sidebar />;
  }
  if (!user.features?.includes("ManageSettings"))
    return (
      <div className="flex-1 flex items-center justify-center h-full">
        <Link href={"/admin/dashboard"} className="text-lg font-medium text-red-600">
          🚨 Unauthorized. Click here to go back.
        </Link>
      </div>
    );

  return (
    <div className="min-h-screen my-5 flex bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="fixed left-0 top-0 h-full z-10">
        <Sidebar user={user} />
      </div>
      <main className="flex-1 ml-64 pl-14 mt-3 overflow-y-none h-screen bg-gradient-to-br from-slate-50 to-blue-50">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-10">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">⚙️ Settings</h1>
            <p className="text-gray-600">
              Manage your business information and preferences
            </p>
          </div>
          <form onSubmit={handleSave} className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* LEFT COLUMN */}
              <div className="space-y-8">
                {/* Business Info Card */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                      <span className="text-xl">🏢</span>
                    </div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      Business Information
                    </h2>
                  </div>
                  {loading ? (
                    <LoadingSkeleton />
                  ) : (
                    <>
                      <FloatInput
                        id="business-name"
                        label="Business Name"
                        value={business.name}
                        disabled={loading}
                        onChange={(v) => updateBusinessField("name", v)}
                      />
                      <FloatTextarea
                        id="business-address"
                        label="Business Address"
                        value={business.address}
                        disabled={loading}
                        onChange={(v) => updateBusinessField("address", v)}
                      />
                    </>
                  )}
                </div>

                {/* Print Configuration Card */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                      <span className="text-xl">🖨️</span>
                    </div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      Print Configuration
                    </h2>
                  </div>
                  <div className="space-y-4">
                    {[
                      { label: "Include Footer", field: "printWithFooter" },
                      { label: "Include Logo", field: "printWithLogo" },
                      {
                        label: "Include Payment History",
                        field: "printWithPaymentHistory",
                      },
                      { label: "Include Notes", field: "printWithNote" },
                    ].map((option) => (
                      <div
                        key={option.field}
                        className="flex items-center justify-between py-2"
                      >
                        <span className="text-base font-medium text-gray-700">
                          {option.label}
                        </span>
                        <Switch
                          checked={!!printOptions[option.field]}
                          onChange={(v) => updatePrintField(option.field, v)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN */}
              <div className="space-y-8">
                {/* Invoice Meta Card */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                      <span className="text-xl">📄</span>
                    </div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      Invoice Metadata
                    </h2>
                  </div>
                  {loading ? (
                    <LoadingSkeleton />
                  ) : (
                    <>
                      <FloatInput
                        id="invoice-title"
                        label="Invoice Title"
                        value={meta.title}
                        disabled={loading}
                        onChange={(v) => updateMetaField("title", v)}
                      />
                      <FloatInput
                        id="meta-author"
                        label="Author"
                        value={meta.author}
                        disabled={loading}
                        onChange={(v) => updateMetaField("author", v)}
                      />
                      <FloatInput
                        id="meta-subject"
                        label="Subject"
                        value={meta.subject}
                        disabled={loading}
                        onChange={(v) => updateMetaField("subject", v)}
                      />
                      <FloatInput
                        id="meta-keywords"
                        label="Keywords"
                        value={meta.keywords}
                        disabled={loading}
                        onChange={(v) => updateMetaField("keywords", v)}
                      />
                    </>
                  )}
                </div>

                {/* Product Categories Card */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-6 w-6 text-indigo-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      Product Categories
                    </h2>
                  </div>
                  {loading ? (
                    <LoadingSkeleton />
                  ) : (
                    <div className="space-y-3">
                      {/* Add New Category */}
                      <div className="flex gap-2 mb-3">
                        <input
                          type="text"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          placeholder="Enter a new category"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none transition text-sm"
                          onKeyDown={(e) => e.key === "Enter" && addCategory()}
                        />
                        <button
                          type="button"
                          onClick={addCategory}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition flex items-center gap-1"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M12 4v16m8-8H4"
                            />
                          </svg>
                          <span>Add</span>
                        </button>
                      </div>
                      {/* Categories List */}
                      <div className="space-y-1">
                        {categories.map((category, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-2 transition-all hover:bg-gray-50 px-2 py-1 rounded-xl"
                          >
                            {editIndex === index ? (
                              // Edit Mode — Modern, aligned input with action buttons
                              <div className="flex items-center gap-2 w-full">
                                <input
                                  type="text"
                                  value={editValue}
                                  onChange={(e) => setEditValue(e.target.value)}
                                  className="flex-1 px-3 py-1.5 border border-indigo-300 rounded-lg focus:ring-2 focus:ring-indigo-400 focus:border-indigo-400 outline-none transition text-sm"
                                  autoFocus
                                />
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => saveEdit(index)}
                                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium flex items-center gap-1 transition"
                                  >
                                    <svg
                                      xmlns="http://www.w3.org/2000/svg"
                                      className="h-3 w-3"
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M5 13l4 4L19 7"
                                      />
                                    </svg>
                                    Save
                                  </button>
                                  <button
                                    onClick={cancelEdit}
                                    className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-medium text-gray-700 transition"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              // View Mode — Modern Chip + Aligned Action Buttons
                              <div className="flex items-center gap-2 w-full">
                                <span className="px-3 py-1.5 bg-indigo-100 text-indigo-700 rounded-lg text-sm font-medium grow flex items-center">
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-3 w-3 mr-1.5 inline-block"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14"
                                    />
                                  </svg>
                                  <div className="truncate">{category}</div>
                                </span>
                                <button
                                  onClick={() => startEdit(index)}
                                  className="px-2.5 py-1.5 bg-blue-100 hover:bg-blue-200 rounded-lg text-xs font-medium text-blue-700 transition flex items-center gap-1"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-3 w-3"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                                    />
                                  </svg>
                                  <span>Edit</span>
                                </button>
                                <button
                                  onClick={() => deleteCategory(index)}
                                  className="px-2.5 py-1.5 bg-red-100 hover:bg-red-200 rounded-lg text-xs font-medium text-red-700 transition flex items-center gap-1"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-3 w-3"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                    />
                                  </svg>
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
            {/* Save Button & Status */}
            <div className="flex flex-col my-8 py-9 sm:flex-row items-center  gap-4 pt-6 border-t border-gray-200">
              <div className="flex items-center gap-2">
                {saveState === "success" && (
                  <div className="flex items-center gap-2 text-green-600 font-medium">
                    <svg
                      className="w-5 h-5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Settings saved successfully!
                  </div>
                )}
                {saveState === "error" && (
                  <div className="flex items-center gap-2 text-red-600 font-medium">
                    <svg
                      className="w-5 h-5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                        clipRule="evenodd"
                      />
                    </svg>
                    Failed to save settings. Please try again.
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={saving || loading}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 shadow-sm hover:shadow-md ${saving || loading
                  ? "opacity-50 cursor-not-allowed"
                  : "hover:scale-105"
                  }`}
              >
                {saving ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                        fill="none"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    Saving...
                  </>
                ) : (
                  <>
                    <span>💾</span> Save Changes
                  </>
                )}
              </button>
            </div>

          </form>
        </div>
      </main>
    </div>
  );
}
