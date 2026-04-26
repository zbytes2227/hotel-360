"use client";
import React, { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import "../../../../app/globals.css";
import { ToastContainer, toast } from "react-toastify";
import { useSearchParams } from "next/navigation";
import useAuthCheck from "@/components/useAuthCheck";
import Boot from "@/components/Boot";
import Link from "next/link";

const Page = () => {
    let user = useAuthCheck();
    // --- States ---
    const [customers, setCustomers] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [customerSearch, setCustomerSearch] = useState("");
    const [customerDetails, setCustomerDetails] = useState({
        name: "",
        contact: "",
        address: "",
    });
    const [refundTransactions, setRefundTransactions] = useState([]);
    const [products, setProducts] = useState([
        { name: "", quantity: 1, salePrice: 0, mrp: 0 },
    ]);
    const [productSuggestions, setProductSuggestions] = useState({});
    const [taxPercent, setTaxPercent] = useState(0);
    const [taxValue, setTaxValue] = useState(0);
    const [discountPercent, setDiscountPercent] = useState(0);
    const [discountValue, setDiscountValue] = useState(0);
    const [summary, setSummary] = useState({ subtotal: 0, total: 0 });
    const [amountPaid, setAmountPaid] = useState(0);
    const [paymentMethod, setPaymentMethod] = useState("Cash");
    const [status, setStatus] = useState("pending");
    const [notes, setNotes] = useState("");
    const [transactions, setTransactions] = useState([]);
    const [refundAmount, setRefundAmount] = useState(0);
    const [refundMethod, setRefundMethod] = useState("");
    const [order, setOrder] = useState(null);
    const [customer, setCustomer] = useState(null);
    const [isLoading, setIsLoading] = useState(false);

    // --- Fetch Order (edit) ---
    const searchParams = useSearchParams();
    const orderId = searchParams.get("orderId");
    const isEditPage = !!orderId;

    useEffect(() => {
        if (!isEditPage) return;
        setIsLoading(true);
        const fetchOrder = async () => {
            try {
                const res = await fetch(`/api/orders?orderId=${orderId}`);
                if (!res.ok) throw new Error("Failed to load order");
                const data = await res.json();
                setOrder(data.data);
                setCustomer(data.customer);
                setRefundTransactions(data.refund || []);
            } catch (err) {
                toast.error("Failed to load order: " + err.message);
            } finally {
                setIsLoading(false);
            }
        };
        fetchOrder();
    }, [isEditPage, orderId]);

    // --- Populate fields after order load ---
    useEffect(() => {
        if (!order) return;
        setCustomerDetails({
            name: customer.name,
            contact: customer.contact,
            address: customer.address || "",
        });
        setSelectedCustomer(customer);

        setProducts(
            order.items.map((item) => ({
                productId: item.productId,
                name: item.name,
                quantity: item.quantity,
                salePrice: item.salePrice,
                mrp: item.mrp,
            }))
        );
        setTaxPercent(order.bill.taxPercent);
        setDiscountPercent(order.bill.discountPercent);
        setStatus(order.status);
        setNotes(order.notes || "");
        setTransactions(order.transactions || []);
    }, [order, customer]);

    // --- Fetch customers for autosuggest ---
    useEffect(() => {
        // Don't fetch unless search filter is typed
        if (customerSearch.trim().length === 0) return;
        let ignore = false;
        const fetchCustomers = async () => {
            try {
                const res = await fetch(
                    `/api/customers?search=${encodeURIComponent(customerSearch)}&sort=name&page=1`
                );
                if (!res.ok) return;
                const data = await res.json();
                if (!ignore) setCustomers(data.customers || []);
            } catch (err) {
                // do nothing
            }
        };
        fetchCustomers();
        return () => { ignore = true; };
    }, [customerSearch]);

    // --- Product search suggestion ---
    const fetchProductSuggestions = async (query, index) => {
        if (!query || query.trim().length === 0) return;
        try {
            const res = await fetch(`/api/products?search=${encodeURIComponent(query)}`);
            const data = await res.json();
            setProductSuggestions((prev) => ({
                ...prev,
                [index]: data.products || [],
            }));
        } catch (error) { }
    };

    // --- Handle product field ---
    const handleProductChange = (index, field, value) => {
        const updated = [...products];
        updated[index][field] =
            ["quantity", "salePrice", "mrp"].includes(field) ? Number(value) : value;
        setProducts(updated);
        if (field === "name") fetchProductSuggestions(value, index);
    };

    // --- Select customer/product from suggestion ---
    const handleCustomerSelect = (customer) => {
        setSelectedCustomer(customer);
        setCustomerDetails(customer);
        setCustomerSearch(`${customer.name} - ${customer.contact}`);
        setCustomers([]);
    };

    const handleProductSelect = (suggestion, idx) => {
        // Use only name, productId, mrp, salePrice!
        const updated = [...products];
        updated[idx] = {
            ...updated[idx],
            name: suggestion.name,
            salePrice: suggestion.salePrice,
            mrp: suggestion.mrp,
            productId: suggestion.productId,
        };
        setProducts(updated);
        setProductSuggestions((prev) => ({
            ...prev,
            [idx]: [],
        }));
    };

    const addProductRow = () => {
        setProducts([
            ...products,
            { name: "", quantity: 1, salePrice: 0, mrp: 0, productId: "" },
        ]);
    };

    const removeProductRow = (idx) => {
        setProducts(products.filter((_, i) => i !== idx));
        setProductSuggestions((prev) => {
            const clone = { ...prev };
            delete clone[idx];
            return clone;
        });
    };

    // --- Compute Bill Summary ---
    useEffect(() => {
        let subtotal = products.reduce(
            (acc, prod) => acc + (prod.quantity || 1) * Number(prod.salePrice || 0),
            0
        );
        let discount = Math.round((discountPercent / 100) * subtotal);
        let tax = Math.round((taxPercent / 100) * subtotal);
        setDiscountValue(discount);
        setTaxValue(tax);
        setSummary({
            subtotal,
            total: subtotal + tax - discount,
        });
    }, [products, taxPercent, discountPercent]);

    // --- Save/Update Order ---
    const totalPaidSoFar = transactions.reduce(
        (sum, t) => sum + Number(t.amount || 0),
        0
    );
    const maxRefundAmount = transactions.reduce(
        (sum, txn) => sum + (txn.amount || 0),
        0
    );
    useEffect(() => {
        if (status !== "refund") {
            setRefundAmount(0);
            setRefundMethod("");
        }
    }, [status]);

    const handleSaveOrder = async () => {
        setIsLoading(true);
        try {
            const customerPayload = selectedCustomer
                ? {
                    customerId: selectedCustomer.customerId,
                    name: selectedCustomer.name,
                    contact: selectedCustomer.contact,
                    address: customerDetails.address,
                }
                : {
                    name: customerDetails.name,
                    contact: customerDetails.contact,
                    address: customerDetails.address,
                };
            const productsPayload = products.map((p) => ({
                productId: p.productId || null,
                name: p.name,
                quantity: p.quantity,
                salePrice: p.salePrice,
                mrp: p.mrp,
            }));
            let updatedTransactions = [...transactions];
            // only add if not refund
            if (
                status !== "refund" &&
                amountPaid > 0 &&
                paymentMethod &&
                (updatedTransactions.length === 0 ||
                    updatedTransactions[updatedTransactions.length - 1].amount !==
                    amountPaid)
            ) {
                updatedTransactions.push({
                    amount: amountPaid,
                    method: paymentMethod,
                    date: new Date().toISOString(),
                });
            }
            const payload = {
                customer: customerPayload,
                products: productsPayload,
                taxPercent,
                discountPercent,
                summary: {
                    subtotal: summary.subtotal,
                    tax: taxValue,
                    discount: discountValue,
                    total: summary.total,
                },
                transactions: updatedTransactions,
                status,
                notes: notes.trim(),
            };

            let url = "/api/orders";
            let method = "POST";
            if (isEditPage && order) {
                url = `/api/orders?orderId=${orderId}`;
                method = "PUT";
            }
            // Refund block
            if (status === "refund") {
                // 1. update order status
                const orderResp = await fetch(url, {
                    method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                const orderData = await orderResp.json();
                if (!orderResp.ok)
                    throw new Error(orderData.msg || "Failed to update order");
                // 2. post refund txn
                const txnPayload = {
                    amount: Math.abs(refundAmount), // Refund amount as negative
                    type: "debit",
                    status: "completed",
                    method: refundMethod,
                    reference: orderId,
                };
                const txnResp = await fetch("/api/transactions", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(txnPayload),
                });
                const txnData = await txnResp.json();
                if (!txnResp.ok)
                    throw new Error(txnData.msg || "Failed to record refund transaction");
                toast.success("Order updated and refund issued!");
            } else {
                const orderResp = await fetch(url, {
                    method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                const orderData = await orderResp.json();
                if (!orderResp.ok)
                    throw new Error(orderData.msg || "Failed to save order");
                toast.success(orderData.msg || "Order saved!");
            }
        } catch (err) {
            toast.error(err.message);
        } finally {
            setIsLoading(false);
        }
    };

if (!user) { return <Sidebar/>; }
    if (!user.features?.includes("EditOrder")) return <Link href={"/admin/dashboard"}>Unauthorized Click to here to go Back !!</Link>;

    return (
        <>
            <div className="flex min-h-screen overflow-y-hidden h-screen bg-slate-100 text-gray-800">
                <Sidebar user={user} />
                <ToastContainer position="top-center" />
                <div className="p-4 sm:p-6 flex-grow w-full overflow-y-auto mt-12 md:mt-0">
                    {/* Customer Section */}
                    <div className="glass-card p-4 mb-4">
                        <h2 className="text-xl font-bold mb-2">Customer Details</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                            <div className="flex flex-col">
                                <label className="text-sm text-gray-700 mb-1" htmlFor="customer-name">
                                    Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="customer-name"
                                    className="input"
                                    value={customerDetails.name}
                                    onChange={(e) =>
                                        setCustomerDetails({ ...customerDetails, name: e.target.value })
                                    }
                                    placeholder="Enter name"
                                />
                            </div>
                            <div className="flex flex-col">
                                <label className="text-sm text-gray-700 mb-1" htmlFor="customer-contact">
                                    Contact
                                </label>
                                <input
                                    id="customer-contact"
                                    className="input"
                                    value={customerDetails.contact}
                                    onChange={(e) =>
                                        setCustomerDetails({ ...customerDetails, contact: e.target.value })
                                    }
                                    placeholder="Enter contact"
                                />
                            </div>
                            <div className="flex flex-col">
                                <label className="text-sm text-gray-700 mb-1" htmlFor="customer-address">
                                    Address
                                </label>
                                <input
                                    id="customer-address"
                                    className="input"
                                    value={customerDetails.address}
                                    onChange={(e) =>
                                        setCustomerDetails({ ...customerDetails, address: e.target.value })
                                    }
                                    placeholder="Enter address"
                                />
                            </div>
                        </div>
                        <input
                            type="text"
                            placeholder="Search by name/contact"
                            className="input w-full"
                            value={customerSearch}
                            onChange={(e) => setCustomerSearch(e.target.value)}
                        />
                        {customers.length > 0 && (
                            <div className="modern-suggestions mt-2">
                                {customers.map((cust) => (
                                    <div
                                        key={cust.customerId}
                                        className="modern-suggestion-item"
                                        onClick={() => handleCustomerSelect(cust)}
                                    >
                                        {cust.name} - {cust.contact}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {products.map((product, idx) => {
                        const mrp = Number(product.mrp) || 0;
                        const sale = Number(product.salePrice) || 0;
                        const qty = Number(product.quantity) || 1;
                        const discountAmt = Math.max(0, mrp - sale);
                        const discountPercent = mrp ? Math.round((discountAmt / mrp) * 100) : 0;
                        const discountedUnit = sale;
                        const total = discountedUnit * qty;
                        const hasDiscount = discountAmt > 0;
                        const discountPercentLabel = discountPercent;

                        // ---- Mutate product on edit (keeps all calculations in sync) -----
                        const handleFieldChange = (field, value) => {
                            if (field === "mrp") {
                                const newMrp = Number(value) || 0;
                                // If lowered below sale, bring sale down too.
                                if (newMrp < sale) {
                                    handleProductChange(idx, "salePrice", newMrp);
                                }
                                handleProductChange(idx, "mrp", newMrp);
                            } else if (field === "salePrice") {
                                let newSale = Math.max(0, Math.min(Number(value) || 0, mrp));
                                handleProductChange(idx, "salePrice", newSale);
                            } else if (field === "discountPercent") {
                                let percent = Math.min(100, Math.max(0, Number(value) || 0));
                                let newSalePrice = Math.round(mrp - (mrp * percent / 100));
                                handleProductChange(idx, "salePrice", newSalePrice);
                            } else if (field === "discountAmount") {
                                let amt = Math.max(0, Math.min(Number(value) || 0, mrp));
                                let newSalePrice = mrp - amt;
                                handleProductChange(idx, "salePrice", newSalePrice);
                            } else if (field === "quantity") {
                                handleProductChange(idx, "quantity", Math.max(1, Number(value)));
                            } else if (field === "name") {
                                handleProductChange(idx, "name", value);
                            }
                        };

                        return (
                            <div
                                key={idx}
                                className="rounded-2xl border border-slate-100 bg-white/80 p-5 mb-6 shadow group hover:shadow-xl transition-all duration-300"
                            >
                                <div className="flex flex-col md:flex-row md:items-center gap-8">
                                    {/* ========== PRODUCT INFO/INPUTS ========== */}
                                    <div className="flex-1 flex flex-col gap-2 min-w-[230px]">
                                        {/* Product Name */}
                                        <input
                                            className="w-full border border-gray-200 px-3 py-2 rounded-xl text-base font-semibold bg-gray-50 placeholder:text-gray-400 shadow-sm focus:ring-2 focus:ring-blue-100 focus:border-blue-300 outline-none transition"
                                            value={product.name}
                                            onChange={e => handleFieldChange("name", e.target.value)}
                                            placeholder="Search or enter product…"
                                            autoComplete="off"
                                        />
                                        {/* SUGGESTIONS */}
                                        {productSuggestions[idx]?.length > 0 && (
                                            <div className="absolute left-0 right-0 z-30 mt-1 bg-white/90 border border-slate-200 rounded-lg shadow-lg max-h-44 overflow-y-auto animate-fade-in">
                                                {productSuggestions[idx].map((prod) => (
                                                    <div
                                                        key={prod._id}
                                                        onClick={() => handleProductSelect(prod, idx)}
                                                        className="p-2 transition hover:bg-blue-50 cursor-pointer rounded"
                                                    >
                                                        <div className="font-medium text-slate-700">{prod.name} <span className="text-xs text-gray-400">[{prod.stock}]</span></div>
                                                        <div className="text-xs flex gap-2 items-center text-gray-500">
                                                            <span className="line-through text-gray-400">₹{prod.mrp}</span>
                                                            <span className="font-bold text-blue-700">₹{prod.salePrice}</span>
                                                            <span className="ml-2 text-gray-300">#{prod.productId}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* --- Discount & Pricing Row --- */}
                                        <div className="flex flex-wrap items-center gap-4 px-4 py-2 bg-slate-50 border border-blue-100 rounded-xl mt-3">
                                            {/* MRP */}
                                            <label className="flex flex-col">
                                                <span className="text-xs text-slate-500 font-medium">MRP</span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={mrp || ''}
                                                    onChange={e => handleFieldChange("mrp", e.target.value)}
                                                    className="w-20 px-2 py-1 border border-gray-200 rounded-lg bg-white/90 focus:ring-1 focus:ring-blue-300 outline-none text-right"
                                                    placeholder="MRP"
                                                />
                                            </label>
                                            {/* Sale Price */}
                                            <label className="flex flex-col">
                                                <span className="text-xs text-slate-500 font-medium">Sale</span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={mrp}
                                                    value={sale || ''}
                                                    onChange={e => handleFieldChange("salePrice", e.target.value)}
                                                    className="w-20 px-2 py-1 border border-gray-200 rounded-lg bg-white/90 focus:ring-1 focus:ring-blue-300 outline-none text-right"
                                                    placeholder="Sale"
                                                />
                                            </label>
                                            {/* Discount % */}
                                            <label className="flex flex-col min-w-[68px]">
                                                <span className="text-xs text-slate-500 font-medium">Discount %</span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    value={discountPercent || ""}
                                                    onChange={e => handleFieldChange("discountPercent", e.target.value)}
                                                    className="w-16 px-2 py-1 border border-gray-200 rounded-lg bg-white/90 focus:ring-1 focus:ring-blue-300 outline-none text-right"
                                                    placeholder="%"
                                                />
                                            </label>
                                            {/* Discount ₹ */}
                                            <label className="flex flex-col min-w-[72px]">
                                                <span className="text-xs text-slate-500 font-medium">Discount ₹</span>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={mrp}
                                                    value={discountAmt || ""}
                                                    onChange={e => handleFieldChange("discountAmount", e.target.value)}
                                                    className="w-20 px-2 py-1 border border-gray-200 rounded-lg bg-white/90 focus:ring-1 focus:ring-blue-300 outline-none text-right"
                                                    placeholder="₹"
                                                />
                                            </label>
                                            {/* Save percent indicator */}
                                            <span className="inline-flex items-center px-2 rounded text-green-700 bg-green-50 text-xs font-semibold tracking-wider">
                                                {hasDiscount && (
                                                    <>
                                                        -{discountPercentLabel}% <span className="text-green-500 ml-1">(₹{discountAmt}/unit)</span>
                                                    </>
                                                )}
                                            </span>
                                            {/* ProductId */}
                                            {product.productId && (
                                                <span className="text-xs px-2 py-1 bg-slate-200/70 rounded font-mono text-slate-400 tracking-widest ml-2">{`#${product.productId}`}</span>
                                            )}
                                        </div>
                                    </div>

                                    {/* ========== Quantity, Remove & Total ========== */}
                                    <div className="flex flex-col gap-3 items-end md:items-center md:min-w-[190px]">
                                        {/* Quantity controls */}
                                        <div className="flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg shadow-inner">
                                            <button
                                                onClick={() => handleFieldChange("quantity", Math.max(1, qty - 1))}
                                                className="w-8 h-8 rounded-sm bg-blue-600 hover:bg-blue-800 transition text-white font-bold text-xl flex items-center justify-center active:scale-95"
                                                aria-label="Decrease quantity"
                                                type="button"
                                            >−</button>
                                            <input
                                                type="number"
                                                min={1}
                                                value={qty}
                                                onChange={e => handleFieldChange("quantity", e.target.value)}
                                                className="w-12 text-center border-none !bg-transparent outline-none text-base font-bold"
                                                aria-label="Quantity"
                                            />
                                            <button
                                                onClick={() => handleFieldChange("quantity", qty + 1)}
                                                className="w-8 h-8 rounded-sm bg-blue-600 hover:bg-blue-800 transition text-white font-bold text-xl flex items-center justify-center active:scale-95"
                                                aria-label="Increase quantity"
                                                type="button"
                                            >+</button>
                                        </div>
                                        {/* Remove button */}
                                        <button
                                            onClick={() => removeProductRow(idx)}
                                            className="mt-1 text-red-600 bg-red-50 hover:bg-red-600 hover:text-white transition px-4 py-1 rounded-lg shadow ring-1 ring-red-200 text-xs font-medium flex items-center gap-1"
                                            type="button"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                            Remove
                                        </button>
                                        {/* Total */}
                                        <div className="text-end mt-2">
                                            <span className="block text-xs text-gray-500 font-medium">{`Sale: ₹${discountedUnit} × ${qty}`}</span>
                                            <span className="block text-2xl text-blue-900 font-bold tracking-tight">
                                                ₹{total.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}




                    {/* Add Product Button */}
                    <div className="flex justify-start my-6 ps-2">
                        <button
                            onClick={addProductRow}
                            className="bg-green-500 hover:bg-green-600 text-white font-semibold px-5 py-2 rounded-lg flex items-center gap-2 shadow"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                            </svg>
                            Add Product
                        </button>
                    </div>

                    {/* Order Meta */}
                    <div className="glass-card p-4 mb-4">
                        <h2 className="text-xl font-bold mb-2">Order Status & Notes</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex flex-col">
                                <label className="text-sm text-gray-700 mb-1">Status</label>
                                <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                                    <option value="pending">Pending</option>
                                    <option value="completed">Completed</option>
                                    <option value="cancelled">Cancelled</option>
                                    <option value="refund">Refund</option>
                                </select>
                            </div>
                            <div className="flex flex-col">
                                <label className="text-sm text-gray-700 mb-1">Notes</label>
                                <textarea
                                    className="input"
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Order notes, remarks..."
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bill/Sidebar */}
                <div className="max-w-full h-screen sticky top-0 bg-white shadow-xl border-l border-gray-100 p-6 flex flex-col justify-between overflow-y-auto overflow-x-hidden">
                    {/* Tax & Discount */}
                    <div className="space-y-6">
                        <div>
                            <h2 className="text-xl font-semibold text-gray-800 mb-2">🧾 Tax & Discount</h2>
                            <p className="text-sm text-gray-500">Adjust your billing percentages</p>
                        </div>
                        <div className="flex gap-4">
                            {/* Tax */}
                            <div className="flex-1">
                                <label className="block text-sm text-gray-600 font-medium mb-1">Tax (%)</label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="e.g. 18"
                                    value={taxPercent || ""}
                                    onChange={(e) => setTaxPercent(Number(e.target.value))}
                                />
                            </div>
                            {/* Discount */}
                            <div className="flex-1">
                                <label className="block text-sm text-gray-600 font-medium mb-1">
                                    Discount (%)
                                </label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                                    placeholder="e.g. 10"
                                    value={discountPercent || ""}
                                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                                />
                            </div>
                        </div>
                        {/* Summary */}
                        <div className="mt-8 space-y-3">
                            <h3 className="text-lg font-semibold text-gray-700 border-b pb-1">Bill Summary</h3>
                            <div className="text-sm text-gray-700 space-y-2">
                                <div className="flex justify-between">
                                    <span>Subtotal:</span>
                                    <span>₹{summary.subtotal.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Tax ({taxPercent || 0}%):</span>
                                    <span>₹{taxValue.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Discount ({discountPercent || 0}%):</span>
                                    <span className="text-red-600">- ₹{discountValue.toFixed(2)}</span>
                                </div>
                                <div className="border-t border-gray-200 pt-3 mt-3 flex justify-between text-base font-semibold text-gray-900">
                                    <span>Total:</span>
                                    <span>₹{summary.total.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Transaction History */}
                    <div className="mt-6">
                        <h3 className="text-lg font-semibold text-gray-700 mb-2">
                            Transaction History
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="min-w-full text-xs">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-2 py-1 text-left">Amount (₹)</th>
                                        <th className="px-2 py-1 text-left">Method</th>
                                        <th className="px-2 py-1 text-left">Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[...transactions, ...refundTransactions].map((txn, idx) => (
                                        <tr
                                            key={txn._id || idx}
                                            className={`border-b border-gray-200 ${txn.type === "debit" ? "bg-orange-50" : ""
                                                }`}
                                        >
                                            <td className="px-2 py-1">
                                                {txn.amount.toFixed(2)}
                                                {txn.type === "debit" && (
                                                    <span className="ml-1 text-red-600 font-semibold">
                                                        (REFUND)
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-2 py-1">{txn.method}</td>
                                            <td className="px-2 py-1 text-xs">
                                                {new Date(txn.date || txn.createdAt).toLocaleString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    {/* Payment/Refund Form */}
                    <div className="mt-8">
                        <h3 className="text-lg font-semibold text-gray-700 mb-3">
                            {status === "refund" ? "↩️ Refund" : "💳 Payment"}
                        </h3>
                        <div className="space-y-4">
                            {status === "refund" ? (
                                <>
                                    {/* Refund Amount */}
                                    <div className="flex items-center gap-2">
                                        <label className="w-24 text-sm text-gray-600 font-medium">
                                            Refund(Return) Amount
                                        </label>
                                        <input
                                            type="number"
                                            className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                                            placeholder={`Max ₹${maxRefundAmount}`}
                                            value={refundAmount || ""}
                                            onChange={(e) => {
                                                let val = Number(e.target.value);
                                                if (val > maxRefundAmount) val = maxRefundAmount;
                                                if (val < 0) val = 0;
                                                setRefundAmount(val);
                                            }}
                                            max={maxRefundAmount}
                                        />
                                    </div>
                                    {/* Refund Method */}
                                    <div className="flex items-center gap-2">
                                        <label className="w-24 text-sm text-gray-600 font-medium">
                                            Refund Method
                                        </label>
                                        <select
                                            className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                                            value={refundMethod}
                                            onChange={(e) => setRefundMethod(e.target.value)}
                                        >
                                            <option value="">Select</option>
                                            <option value="cash">Cash</option>
                                            <option value="online">Online</option>
                                        </select>
                                    </div>
                                    <div className="text-xs text-gray-400">
                                        Max refundable: ₹{maxRefundAmount}
                                    </div>
                                </>
                            ) : (
                                <>
                                    {/* Payment entry */}
                                    <div className="flex items-center gap-2">
                                        <label className="w-24 text-sm text-gray-600 font-medium">
                                            Amount Paid
                                        </label>
                                        <input
                                            type="number"
                                            className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            placeholder="Enter amount"
                                            value={amountPaid || ""}
                                            onChange={(e) => {
                                                const entered = Number(e.target.value);
                                                const maxAllowed = summary.total - totalPaidSoFar;
                                                if (entered > maxAllowed) setAmountPaid(maxAllowed);
                                                else if (entered < 0) setAmountPaid(0);
                                                else setAmountPaid(entered);
                                            }}
                                            max={summary.total - totalPaidSoFar}
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <label className="w-24 text-sm text-gray-600 font-medium">
                                            Payment Method
                                        </label>
                                        <select
                                            className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            value={paymentMethod}
                                            onChange={(e) => setPaymentMethod(e.target.value)}
                                        >
                                            <option value="">Select</option>
                                            <option value="Cash">Cash</option>
                                            <option value="Online">Online</option>
                                        </select>
                                    </div>
                                    <div className="flex justify-between text-sm text-gray-700 pt-1 border-t mt-4 pt-3">
                                        <span>Remaining Balance:</span>
                                        <span
                                            className={
                                                summary.total - totalPaidSoFar - (amountPaid || 0) > 0
                                                    ? "text-red-600"
                                                    : "text-green-600"
                                            }
                                        >
                                            ₹
                                            {(
                                                summary.total -
                                                totalPaidSoFar -
                                                (amountPaid || 0)
                                            ).toFixed(2)}
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>
                        {/* Save/Update Button */}
                        <div className="mt-6 flex flex-col gap-3">
                            <button
                                onClick={handleSaveOrder}
                                disabled={isLoading || (status === "refund" && (!refundAmount || !refundMethod))}
                                className="flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition text-sm disabled:opacity-70"
                            >
                                {isLoading ? (
                                    <span className="animate-pulse">Saving...</span>
                                ) : (
                                    <span>{isEditPage ? "💾 Update Order" : "🖨️ Place Order"}</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Page;
