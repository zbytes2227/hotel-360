import connectDb from "@/middleware/mongoose";
import Order from "@/model/Order";
import Customer from "@/model/Customer";
import Product from "@/model/Product";
import { Transaction } from "@/model/Transaction";

// Helper to generate order ID
const generateOrderId = async () => {
  const prefix = "ORD";
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${timestamp}${random}`;
};

export default async function handler(req, res) {
  await connectDb();
  if (req.method === "GET") {
    try {
      const {
        search = "",
        sort = "createdAt-desc",
        page = 1,
        limit = 10,
        orderId,
        status,
        from,
        to,
      } = req.query;

      // Handle fetching single order
      if (orderId) {
        let order = await Order.findOne({ orderId })
          .populate("customerId", "name contact")
          .populate("items.productId", "name");
        if (!order) return res.status(404).json({ success: false, msg: "Order not found" });
        const customer = await Customer.findOne({ customerId: order.customerId });
        const refund = await Transaction.find({ reference: order.orderId })
        return res.status(200).json({ success: true, data: order, customer: customer, refund: refund });
      }

      // Base query
      const query = {};

      // ✅ Status filter
      if (status && status !== "all") {
        query.status = status;
      }

      // ✅ Date range filter
      if (from || to) {
        query.createdAt = {};
        if (from) query.createdAt.$gte = new Date(from);
        if (to) query.createdAt.$lte = new Date(to);
      }

      // ✅ Enhanced search (orderId, status, customer name, customer phone)
      if (search) {
        query.$or = [
          { orderId: { $regex: search, $options: "i" } },
          { status: { $regex: search, $options: "i" } },
        ];
      }

      const [field, direction] = sort.split("-");
      const sortBy = { [field]: direction === "desc" ? -1 : 1 };

      const orders = await Order.find(query)
        .populate("customerId", "name contact")
        .sort(sortBy)
        .skip((page - 1) * limit)
        .limit(Number(limit)).lean();

      const total = await Order.countDocuments(query);

      // ⚡️ Collect all unique customerIds to query once
      const customerIds = orders.map(o => o.customerId).filter(Boolean);
      console.log(customerIds);

      const customers = await Customer.find({ customerId: { $in: customerIds } }).lean();
      console.log(customers);

      const customerMap = customers.reduce((acc, c) => ({ ...acc, [c.customerId]: c }), {});

      // ⚡️ Attach customer details to each order (maintaining immutability)
      const enrichedOrders = orders.map(order => ({
        ...order,
        // Only add customer if exists, otherwise null
        customer: customerMap[order.customerId] || null,
      }));


      return res.status(200).json({
        success: true,
        data: orders,
        total,
        enrichedOrders,
        page: Number(page),
        totalPages: Math.ceil(total / limit), // 🚨 Frontend expects `totalPages`
      });
    } catch (err) {
      return res.status(500).json({ success: false, msg: "Server error", error: err.message });
    }
  }

  // === POST: Create new order ===
  if (req.method === "POST") {
    try {
      const {
        customer,
        products,
        taxPercent,
        discountPercent,
        summary,
        status,
        notes,
        orderDate,
        transactions,
      } = req.body;
      console.log("TAUNU");
      console.log(products);

      // Validate products array
      if (!Array.isArray(products) || products.length === 0 || products[0].productId == null) {
        return res.status(400).json({ success: false, msg: "Add Atlest One Product" });
      }


      // Validate summary and total
      if (!summary || typeof summary.total !== "number") {
        return res.status(400).json({ success: false, msg: "Invalid summary details" });
      }

      let resolvedCustomerId = null;

      if (customer?.customerId) {
        // CustomerId given, find existing
        const existingCustomer = await Customer.findOne({ customerId: customer.customerId.toUpperCase() });
        if (!existingCustomer) {
          return res.status(404).json({ success: false, msg: "Customer not found with provided ID" });
        }
        resolvedCustomerId = existingCustomer.customerId;
      } else {
        console.log("yes no ");
        console.log(customer);

        // No customerId — create new customer
        if (!customer?.name || customer.name.trim() === "") {
          return res.status(400).json({ success: false, msg: "Customer name is required" });
        }

        // 2. Generate new customerId (e.g., CUST0001)
        const count = await Customer.countDocuments();
        const customerId = `CUST${(count + 1).toString().padStart(4, "0")}`;

        const newCustomer = new Customer({
          customerId: customerId,
          name: customer.name,
          contact: customer.contact || "",
          address: customer.address || "",
          remainingBalance: summary.total - (transactions?.reduce((acc, t) => acc + t.amount, 0) || 0),
        });

        const savedCustomer = await newCustomer.save();
        resolvedCustomerId = savedCustomer.customerId;
        console.log("savedCustomer");
        console.log(savedCustomer);

      }




      console.log(resolvedCustomerId);

      // Generate Order ID
      const orderId = await generateOrderId();

      // Create order with the new structure
      const newOrder = new Order({
        orderId,
        customerId: resolvedCustomerId,
        items: products,
        bill: {
          subtotal: summary.subtotal,
          taxPercent,
          discountPercent,
          tax: summary.tax,
          discount: summary.discount,
          total: summary.total,
        },
        orderDate: orderDate,
        notes: notes,
        transactions,
        status: status, // or whatever default status you want
      });
      // 1. Group product quantities by productId
      const productQuantityMap = {};
      for (const p of products) {
        if (!productQuantityMap[p.productId]) {
          productQuantityMap[p.productId] = 0;
        }
        productQuantityMap[p.productId] += p.quantity;
      }

      // 2. Update the stock of each product (skip type=='service')
      for (const productId in productQuantityMap) {
        const qty = productQuantityMap[productId];
        const productDoc = await Product.findOne({ productId });
        if (!productDoc) {
          return res.status(404).json({ success: false, msg: `Product not found: ${productId}` });
        }
        if (productDoc.type === "service") {
          continue; // don't update stock for service types
        }
        if (productDoc.stock < qty) {
          return res.status(400).json({ success: false, msg: `Insufficient stock for product: ${productDoc.name}` });
        }
        await Product.updateOne(
          { productId },
          { $inc: { stock: -qty } }
        );
      }


      await newOrder.save();

      return res.status(201).json({ success: true, msg: `Order created - ${newOrder.orderId}`, data: newOrder });

    } catch (err) {
      return res.status(500).json({ success: false, msg: "Server error", error: err.message });
    }
  }




  // === PUT: Edit order ===
  // === PUT: Edit order ===
  if (req.method === "PUT") {
    try {
      const orderId = req.query.orderId; // Or req.body._id, or req.params.id
      if (!orderId) {
        return res.status(400).json({ success: false, msg: "Order ID is required" });
      }

      // Get existing order (by orderId)
      const order = await Order.findOne({ orderId });
      if (!order) {
        return res.status(404).json({ success: false, msg: "Order not found" });
      }

      // ⚠️ NEVER TRUST CLIENT DATA FOR FIELDS LIKE `total`, `status`, or `transactions`
      // Here we reset ALL fields except `_id` and `orderId` to the new values,
      // but in production you may want more granular field control.

      // Extract fields from request
      const {
        customer,
        products,
        taxPercent,
        discountPercent,
        summary,
        transactions,
        status,
        notes,
      } = req.body;

      if (status === "refund") {
        const totalPaid = order.transactions.reduce((sum, t) => sum + t.amount, 0);
        const latest = transactions[transactions.length - 1];
        if (!latest) {
          return res.status(400).json({ success: false, msg: "Invalid refund transaction" });
        }
        if (Math.abs(latest.amount) > totalPaid) {
          return res.status(400).json({ success: false, msg: "Refund amount exceeds paid total" });
        }
      }

      // 🟢 Optional: Validate required fields
      // if (
      //   !customer ||
      //   !products?.length ||
      //   !summary ||
      //   !taxPercent ||
      //   !discountPercent
      // ) {
      //   return res.status(400).json({ success: false, msg: "Required fields missing" });
      // }

      // 🚫 Don't trust client to send correct total/subtotal! (optional)
      // You could re-calculate server-side here if you want, but we trust client for now.

      // 🟠 Optional: Update customer (by customerId)
      const existingCustomer = await Customer.findOne({ customerId: customer.customerId });
      if (!existingCustomer) {
        return res.status(404).json({ success: false, msg: "Customer not found r324" });
      }
      // (In your schema, you likely store customer._id as customerId)

      // 🟢 Optional: Validate product IDs and other fields (as in POST)
      // ... Add your validation here if needed

      // 🚀 Update the order
      order.set({
        customerId: existingCustomer.customerId,  // If you use ._id in schema, not customerId string
        items: products.map(prod => ({
          productId: prod.productId,
          name: prod.name,
          quantity: Number(prod.quantity),
          salePrice: Number(prod.salePrice),
          mrp: Number(prod.mrp)
        })),
        bill: {
          subtotal: Number(summary.subtotal),
          taxPercent: Number(taxPercent),
          discountPercent: Number(discountPercent),
          tax: Number(summary.tax),
          discount: Number(summary.discount),
          total: Number(summary.total),
        },
        // ⚠️ Transactions: Merge new with existing, but BE CAREFUL!
        // In a real app, you might want to only append new transactions, not overwrite all.
        // This overwrites ALL transactions—remove if you want smarter behavior.
        transactions: transactions.map(txn => ({
          amount: Number(txn.amount),
          method: txn.method,
          date: txn.date, // Assume client sends ISO string; parse if needed.
          _id: txn._id || undefined,
        })),
        status: status || "pending", // Default if not provided
        notes: notes || "",
        updatedAt: new Date(),
      });

      await order.save();

      return res.status(200).json({
        success: true,
        msg: "Order updated successfully",
        data: order,
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        msg: "Server error",
        error: err.message,
      });
    }
  }

  // ... (add any other methods like DELETE)

}