"use client"
import React, { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import "../../../../app/globals.css"
import { ToastContainer, toast } from 'react-toastify';
import { useRouter } from 'next/navigation';
import useAuthCheck from '@/components/useAuthCheck';
import Boot from '@/components/Boot';
import Link from 'next/link';

const Page = () => {
  const router = useRouter();
  let user = useAuthCheck();
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDetails, setCustomerDetails] = useState({ name: '', contact: '', address: '' });
  const [isLoading, setIsLoading] = useState(false);

  // ------------ MAIN CHANGE: use only MRP -----------------
  const [products, setProducts] = useState([{ name: '', quantity: 1, mrp: 0 }]);
  const [productSuggestions, setProductSuggestions] = useState({}); // key = index, value = suggestions array

  const [taxPercent, setTaxPercent] = useState(0);
  const [taxValue, setTaxValue] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [discountValue, setDiscountValue] = useState(0);

  const [summary, setSummary] = useState({ subtotal: 0, total: 0 });
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [orderID, setOrderID] = useState("");

  const [status, setStatus] = useState('pending');
  const [notes, setNotes] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split('T')[0]); // YYYY-MM-DD

  // ✅ Print Popup State
  const [showPrintPopup, setShowPrintPopup] = useState(false);
  const [printOptions, setPrintOptions] = useState({
    printWithFooter: true,
    printWithLogo: true,
    printWithPaymentHistory: true,
    printWithNote: true
  });

  // ✅ Fetch customers from API
  useEffect(() => {
    const fetchCustomers = async () => {
      const name = customerDetails.name.trim();
      const contact = customerDetails.contact.trim();
      if (name.length === 0 && contact.length === 0) return;

      let query = name || contact;
      const res = await fetch(`/api/customers?search=${encodeURIComponent(query)}`);
      if (!res.ok) return;
      const data = await res.json();
      setCustomers(data.customers || []);
    };
    fetchCustomers();
  }, [customerDetails.name, customerDetails.contact]);


  // ✅ Fetch product suggestions from API
  const fetchProductSuggestions = async (query, index) => {
    if (!query || query.trim().length === 0) return;

    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(query)}`);
      const data = await res.json();
      setProductSuggestions(prev => ({ ...prev, [index]: data.products || [] }));
    } catch (error) {
      console.error('Error fetching product suggestions:', error);
    }
  };

  // ✅ Handle product input change
  const handleProductChange = (index, field, value) => {
    setProducts(products => products.map((prod, i) => {
      if (i !== index) return prod;
      const next = { ...prod, [field]: value };
      // ------ Discount logic ------
      if (field === "discountPercent" && prod.mrp != null) {
        const amt = Math.round(prod.mrp * (value / 100));
        next.discountAmount = amt;
      }
      if (field === "discountAmount" && prod.mrp != null) {
        const pc = prod.mrp
          ? Math.round((value / prod.mrp) * 100)
          : 0;
        next.discountPercent = pc;
      }
      // Keep numbers as numbers
      if (
        ["quantity", "mrp", "discountPercent", "discountAmount"].includes(field)
      ) {
        next[field] = Number(value);
      }
      return next;
    }));

    if (field === "name") fetchProductSuggestions(value, index);
  };

  // ✅ Select customer from suggestions
  const handleCustomerSelect = (customer) => {
    setCustomerDetails({
      name: customer.name,
      contact: customer.contact,
      address: customer.address,
    });
    setCustomers([]);
  };

  // ✅ Select product from suggestions
  const handleProductSelect = (product, index) => {
    const updated = [...products];
    updated[index] = {
      ...updated[index],
      name: product.name,
      mrp: product.mrp,               // ✅ Store MRP only!
      productId: product.productId,   // ✅ Store Product ID
      discountPercent: 0,
      discountAmount: 0,
    };
    setProducts(updated);
    setProductSuggestions(prev => ({ ...prev, [index]: [] }));
  };

  // ✅ Handle print option changes
  const handlePrintOptionChange = (option, value) => {
    setPrintOptions(prev => ({ ...prev, [option]: value }));
  };

  // ✅ Handle print invoice
  const handlePrintInvoice = async () => {
    printOptions.orderId = orderID;
    try {
      const response = await fetch('/api/bill', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(printOptions),
      });
      if (!response.ok) throw new Error('Failed to generate PDF');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      // Print
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = url;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        iframe.contentWindow.print();
      }
      iframe.contentWindow.onafterprint = () => {
        router.push('/admin/orders');
      };
    } catch (error) {
      toast.error('Failed to generate invoice');
    }
    setShowPrintPopup(false);
  };

  // Product Row Add/Remove
  const addProductRow = () => {
    setProducts([...products, { name: '', quantity: 1, mrp: 0 }]);
  };
  const removeProductRow = (index) => {
    const updated = products.filter((_, i) => i !== index);
    setProducts(updated);
    setProductSuggestions(prev => {
      const newSuggestions = { ...prev };
      delete newSuggestions[index];
      return newSuggestions;
    });
  };

  // 💸 Billing Summary: use MRP minus any per-unit discount for each product
  useEffect(() => {
    let subtotal = products.reduce((acc, p) => {
      const mrp = Number(p.mrp) || 0;
      const discountAmt = Number(p.discountAmount) || 0;
      const afterPerUnitDiscount = Math.max(0, mrp - discountAmt);
      const qty = Number(p.quantity) || 1;
      return acc + afterPerUnitDiscount * qty;
    }, 0);

    // Global discount and tax applied on discounted subtotal
    let discount = Math.round((discountPercent / 100) * subtotal);
    let tax = Math.round((taxPercent / 100) * subtotal);

    setDiscountValue(discount);
    setTaxValue(tax);
    setSummary({
      subtotal,
      total: subtotal + tax - discount
    });
  }, [products, taxPercent, discountPercent]);

  const remainingAmount = summary.total - amountPaid;

  const cleanContact = (contact) => {
    if (!contact) return '';
    // Remove all non-digit characters
    const digits = contact.replace(/\D/g, '');
    // Take the last 10 digits (in case country code was included)
    return digits.slice(-10);
  };

  // Save Order Handler -- POST using correct pricing...
  const handleSaveOrder = async () => {
    setIsLoading(true);

    try {
      // Build customer
      const customerPayload = selectedCustomer
        ? {
          customerId: selectedCustomer.customerId,
          name: selectedCustomer.name,
          contact: cleanContact(customerDetails.contact),
          address: selectedCustomer.address,
        }
        : {
          name: customerDetails.name,
          contact: cleanContact(customerDetails.contact),
          address: customerDetails.address,
        };

      // Product payload
      const productsPayload = products.map((p) => {
        const mrp = Number(p.mrp) || 0;
        const discountAmt = Number(p.discountAmount) || 0;
        const unitSalePrice = Math.max(0, mrp - discountAmt);

        return {
          productId: p.productId || null,
          name: p.name,
          quantity: p.quantity,
          mrp: mrp,
          salePrice: unitSalePrice,         // API expects salePrice → actual sell price
          originalMRP: mrp,                 // (optional) for auditing/debug
          discountGiven: discountAmt,       // (optional)
        };
      });

      // Payment
      const transactions = [];
      if (amountPaid > 0 && paymentMethod) {
        transactions.push({
          amount: amountPaid,
          method: paymentMethod,
          date: new Date().toISOString(),
        });
      }

      const orderPayload = {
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
        orderDate,
        notes,
        status,
        transactions,

      };

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const respData = await response.json();
      toast(respData.msg);
      if (respData.success) setShowPrintPopup(true)
      setOrderID(respData.data.orderId);
    } catch (err) {
      alert("Something went wrong while placing the order.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) { return <Sidebar />; }
  if (!user.features?.includes("CreateOrder")) return <Link href={"/"}>Unauthorized Click to GO BACK !!</Link>;
  return (
    <>
      <fieldset disabled={isLoading}>
        <div className="flex bg-gradient-to-br from-blue-50 to-indigo-50 min-h-screen overflow-y-hidden h-screen bg-slate-100 text-gray-800">
          <Sidebar user={user} />
          <ToastContainer position="top-center" />
          <div className="p-4 sm:p-6 flex-grow w-full overflow-y-auto">

            <div className="glass-card p-4 mb-4">
              <h2 className="text-xl font-bold mb-2">Customer Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                {/* Name */}
                <div className="flex flex-col">
                  <label className="text-sm text-gray-700 mb-1" htmlFor="customer-name">
                    Name <span className='text-red-500'>*</span>
                  </label>
                  <input
                    id="customer-name"
                    className="input"
                    value={customerDetails.name}
                    onChange={e =>
                      setCustomerDetails({ ...customerDetails, name: e.target.value })
                    }
                    placeholder="Enter name"
                    autoComplete="off"
                  />
                </div>

                {/* Contact */}
                <div className="flex flex-col">
                  <label className="text-sm text-gray-700 mb-1" htmlFor="customer-contact">
                    Contact
                  </label>
                  <input
                    id="customer-contact"
                    className="input"
                    value={customerDetails.contact}
                    onChange={e =>
                      setCustomerDetails({ ...customerDetails, contact: e.target.value })
                    }
                    placeholder="Enter contact"
                    autoComplete="off"
                  />
                </div>

                {/* Address */}
                <div className="flex flex-col">
                  <label className="text-sm text-gray-700 mb-1" htmlFor="customer-address">
                    Address
                  </label>
                  <input
                    id="customer-address"
                    className="input"
                    value={customerDetails.address}
                    onChange={e =>
                      setCustomerDetails({ ...customerDetails, address: e.target.value })
                    }
                    placeholder="Enter address"
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* SUGGESTIONS */}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Date */}
                <div className="flex flex-col">
                  <label className="text-sm text-gray-700 mb-1">Order Date</label>
                  <input
                    type="date"
                    className="input"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                  />
                </div>
                {/* Status */}
                <div className="flex flex-col">
                  <label className="text-sm text-gray-700 mb-1">Status</label>
                  <select
                    className="input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="refund">Refund</option>
                  </select>
                </div>
                {/* Notes */}
                <div className="flex flex-col">
                  <label className="text-sm text-gray-700 mb-1">Notes</label>
                  <textarea
                    className="input"
                    value={notes}
                    rows={1}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Order notes, remarks..."
                  />
                </div>

              </div>
            </div>

            {/* Product List */}
            {products.map((product, index) => {
              const mrp = Number(product.mrp) || 0;
              const qty = Number(product.quantity) || 1;
              const discountAmt = Number(product.discountAmount) || 0;
              const discountedUnit = Math.max(0, mrp - discountAmt);
              const total = discountedUnit * qty;
              const hasDiscount = discountAmt > 0;
              const discountPercentLabel = mrp ? Math.round((discountAmt / mrp) * 100) : 0;
              return (
                <div
                  key={index}
                  className="relative bg-white/80 border border-slate-100 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 mb-6 p-4 md:p-5 backdrop-blur-md"
                >
                  <div className="flex flex-col  lg:flex-row gap-4 lg:gap-6 items-stretch  lg:items-start">
                    {/* Left: Main Info */}
                    <div className="flex-1 flex flex-col gap-1 min-w-[190px] relative">
                      <input
                        className="w-full border border-gray-200 px-3 py-2 rounded-lg text-base font-semibold bg-white/90 placeholder:text-gray-400 shadow focus:ring-2 focus:ring-blue-100 outline-none transition"
                        value={product.name}
                        onChange={e => handleProductChange(index, "name", e.target.value)}
                        placeholder="Search product…"
                        autoComplete="off"
                      />
                      {/* SUGGESTIONS: only below name input! */}
                      {productSuggestions[index]?.length > 0 && (
                        <div className="relative left-0 right-0 z-30 top-full mt-1 bg-white/90 border border-slate-200 rounded-lg shadow-lg max-h-44 overflow-y-auto animate-fade-in">
                          {productSuggestions[index].map((prod) => (
                            <div
                              key={prod._id}
                              onClick={() => handleProductSelect(prod, index)}
                              className="p-2 transition hover:bg-blue-50 cursor-pointer rounded"
                            >
                              <div className="font-semibold text-slate-700">{prod.name} <span className="text-xs text-gray-400">[{prod.stock}]</span></div>
                              <div className="text-xs flex gap-2 items-center text-gray-500">
                                <span className="font-bold text-blue-700">₹{prod.mrp}</span>
                                <span className="ml-2 text-gray-300">#{prod.productId}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* ---- Discount Row ---- */}
                      <div className="flex justify-between gap-2 mt-2 flex-wrap items-center bg-gradient-to-tr from-blue-50/70 to-cyan-50/70 px-2 py-2 rounded-lg border border-blue-100/60 shadow-sm backdrop-blur-sm">
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs font-medium text-slate-500 items-baseline">
                          {typeof product.mrp === "number" && !!product.mrp && (
                            <span>
                              MRP: <span className="text-blue-700 font-bold">₹{product.mrp}</span>
                            </span>
                          )}
                          <span>
                            Sale:&nbsp;
                            <span className={
                              discountAmt > 0
                                ? "text-red-600 font-bold"
                                : "text-blue-700 font-bold"
                            }>
                              ₹{discountedUnit}
                            </span>
                            {/* If discounted, visually show (after discount) */}
                            {discountAmt > 0 && (
                              <span className="ml-1 text-green-700 font-semibold">
                                (After Discount)
                              </span>
                            )}
                          </span>
                          {product.productId && (
                            <span className="bg-slate-100 rounded px-1 py-0.5 text-xs font-mono text-gray-400 ml-1">
                              #{product.productId}
                            </span>
                          )}
                        </div>

                        <div className='flex items-center space-x-3'>
                          <label className="flex items-center gap-1 text-sm">
                            <span className="text-blue-700 font-bold">%</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              value={product.discountPercent === 0 ? "" : product.discountPercent ?? ""}
                              onChange={e => {
                                let val = e.target.value;
                                handleProductChange(index, "discountPercent", val === "" ? "" : Math.min(100, Math.max(0, Number(val))));
                              }}
                              className="w-18 px-2 py-1 rounded border border-gray-200 text-blue-800 bg-white/90 text-sm font-semibold focus:ring-2 focus:ring-blue-200 outline-none"
                              placeholder="%"
                              aria-label="Discount Percent"
                            />
                          </label>
                          <span className="text-gray-400">|</span>
                          <label className="flex items-center gap-1 text-sm">
                            <span className="text-blue-700 font-bold">₹</span>
                            <input
                              type="number"
                              min={0}
                              max={mrp}
                              step={1}
                              value={product.discountAmount === 0 ? "" : product.discountAmount ?? ""}
                              onChange={e => {
                                let val = e.target.value;
                                handleProductChange(index, "discountAmount", val === "" ? "" : Math.min(mrp, Math.max(0, Number(val))));
                              }}
                              className="w-18 px-2 py-1 rounded border border-gray-200 text-blue-800 bg-white/90 text-sm font-semibold focus:ring-2 focus:ring-blue-200 outline-none"
                              placeholder="₹"
                              aria-label="Discount Amount"
                            />
                          </label>
                          {hasDiscount && (
                            <span className="text-green-700 font-medium text-xs ml-2 animate-pop">
                              -{discountPercentLabel}% (₹{discountAmt}/unit)
                            </span>
                          )}
                        </div>
                        {/* Qty */}
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() =>
                              handleProductChange(
                                index, "quantity", Math.max(1, (product.quantity ?? 1) - 1)
                              )
                            }
                            className="w-8 h-8 rounded-sm bg-blue-600 hover:bg-blue-700 shadow text-white font-bold text-base transition active:scale-95"
                            aria-label="Decrease quantity"
                            type="button"
                          >−</button>
                          <input
                            type="number"
                            min={1}
                            value={product.quantity ?? 1}
                            onChange={e =>
                              handleProductChange(
                                index, "quantity", Math.max(1, Number(e.target.value))
                              )
                            }
                            className="w-18 text-center border border-gray-200 py-1 px-2 rounded-lg text-base font-bold bg-white/90 focus:ring-2 focus:ring-blue-100 outline-none shadow-inner"
                            aria-label="Quantity"
                          />
                          <button
                            onClick={() =>
                              handleProductChange(
                                index, "quantity", (product.quantity ?? 1) + 1
                              )
                            }
                            className="w-8 h-8 rounded-sm bg-blue-600 hover:bg-blue-700 shadow text-white font-bold text-base transition active:scale-95"
                            aria-label="Increase quantity"
                            type="button"
                          >+</button>
                        </div>
                      </div>
                    </div>
                    {/* Qty/Total/Remove block */}
                    <div className="flex flex-row lg:flex-col items-center justify-between lg:justify-center gap-3 lg:gap-4 flex-shrink-0 w-full lg:w-auto mt-4 lg:mt-0">
                      {/* Remove */}
                      <button
                        onClick={() => removeProductRow(index)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-500 border-none transition bg-red-50 hover:bg-red-500 hover:text-white active:scale-95"
                        type="button"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                        Remove
                      </button>
                      {/* Total */}
                      <div className="flex flex-col items-end lg:items-start">
                        {/* Show calculation detail */}
                        <span className="text-xs text-gray-500 font-medium mb-1">
                          ₹{discountedUnit} × {qty}
                        </span>
                        <span className="text-2xl text-blue-900 font-bold">₹{total.toFixed(2)}</span>
                      </div>          </div>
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
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                Add Product
              </button>
            </div>
          </div>
          {/* Bill Sidebar Section */}
          <div className="w-[320px] h-screen sticky top-0 bg-white shadow-xl border-l border-gray-100 p-6 flex flex-col justify-between">
            {/* Tax & Discount Input Section */}
            <div className="space-y-6">
              {/* Heading */}
              <div>
                <h2 className="text-xl font-semibold text-gray-800 mb-2">🧾 Tax & Discount</h2>
                <p className="text-sm text-gray-500">Adjust your billing percentages</p>
              </div>

              {/* Input Fields */}
              <div className="space-y-4">
                {/* Tax */}
                <div className="flex items-center gap-2">
                  <label className="w-16 text-sm text-gray-600 font-medium">Tax (%)</label>
                  <input
                    type="number"
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g. 18"
                    value={taxPercent || ""}
                    onChange={(e) => setTaxPercent(Number(e.target.value))}
                  />
                </div>

                {/* Discount */}
                <div className="flex items-center gap-2">
                  <label className="w-16 text-sm text-gray-600 font-medium">Discount (%)</label>
                  <input
                    type="number"
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                    placeholder="e.g. 10"
                    value={discountPercent || ""}
                    onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  />
                </div>
              </div>

              {/* Summary Section */}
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


            {/* Transaction Form */}
            <div className="mt-8">
              <h3 className="text-lg font-semibold text-gray-700 mb-3">💳 Payment</h3>

              <div className="space-y-4">
                {/* Amount Paid */}
                <div className="flex items-center gap-2">
                  <label className="w-24 text-sm text-gray-600 font-medium">Amount Paid</label>
                  <input
                    type="number"
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Enter amount"
                    value={amountPaid || ""}
                    onChange={(e) => {
                      const enteredAmount = Number(e.target.value);
                      if (enteredAmount > summary.total) {
                        setAmountPaid(summary.total); // Cap it at total
                      } else {
                        setAmountPaid(enteredAmount);
                      }
                    }}
                  />

                </div>

                {/* Payment Method */}
                <div className="flex items-center gap-2">
                  <label className="w-24 text-sm text-gray-600 font-medium">Payment Mode</label>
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

                {/* Remaining Amount */}
                <div className="flex justify-between text-sm text-gray-700 pt-1 border-t mt-4 pt-3">
                  <span>Remaining Balance:</span>
                  <span className={remainingAmount > 0 ? "text-red-600" : "text-green-600"}>
                    ₹{(summary.total - amountPaid).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>


            {/* Action Buttons */}
            <div className="mt-6 flex flex-col gap-3">
              <button
                onClick={handleSaveOrder}
                disabled={isLoading}
                className="flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition text-sm disabled:opacity-70"
              >
                {isLoading ? (
                  <span className="animate-pulse">Saving...</span>
                ) : (
                  <span>{"💾Place Order"}</span>
                )}
              </button>
            </div>
          </div>

          {/* ✅ Print Configuration Popup */}
          {showPrintPopup && (
            <div className="fixed inset-0 bg-opacity-50 backdrop-blur-md flex items-center justify-center z-50">
              <div className="bg-white rounded-lg p-6 w-96 max-w-[90vw] shadow-2xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-semibold text-gray-800">🖨️ Print Configuration</h3>
                  <button
                    onClick={() => setShowPrintPopup(false)}
                    className="text-gray-500 hover:text-gray-700 text-xl"
                  >
                    ×
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Print with Footer */}
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-gray-700 font-medium">Print with Footer?</label>
                    <button
                      onClick={() => handlePrintOptionChange('printWithFooter', !printOptions.printWithFooter)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${printOptions.printWithFooter ? 'bg-blue-600' : 'bg-gray-300'
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${printOptions.printWithFooter ? 'translate-x-6' : 'translate-x-1'
                          }`}
                      />
                    </button>
                  </div>

                  {/* Print with Logo */}
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-gray-700 font-medium">Print with Logo?</label>
                    <button
                      onClick={() => handlePrintOptionChange('printWithLogo', !printOptions.printWithLogo)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${printOptions.printWithLogo ? 'bg-blue-600' : 'bg-gray-300'
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${printOptions.printWithLogo ? 'translate-x-6' : 'translate-x-1'
                          }`}
                      />
                    </button>
                  </div>

                  {/* Print with Payment History */}
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-gray-700 font-medium">Print with Payment History?</label>
                    <button
                      onClick={() => handlePrintOptionChange('printWithPaymentHistory', !printOptions.printWithPaymentHistory)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${printOptions.printWithPaymentHistory ? 'bg-blue-600' : 'bg-gray-300'
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${printOptions.printWithPaymentHistory ? 'translate-x-6' : 'translate-x-1'
                          }`}
                      />
                    </button>
                  </div>

                  {/* Print with Note */}
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-gray-700 font-medium">Print with Note?</label>
                    <button
                      onClick={() => handlePrintOptionChange('printWithNote', !printOptions.printWithNote)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${printOptions.printWithNote ? 'bg-blue-600' : 'bg-gray-300'
                        }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${printOptions.printWithNote ? 'translate-x-6' : 'translate-x-1'
                          }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => setShowPrintPopup(false)}
                    className="flex-1 px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handlePrintInvoice}
                    className="flex-1 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Print Invoice
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </fieldset>
    </>
  );
};

export default Page;

