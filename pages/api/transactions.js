import connectDb from "@/middleware/mongoose";
import { Transaction } from "@/model/Transaction";
import Order from "@/model/Order";
import { isValidObjectId } from "mongoose";

const generateTxnId = () => {
  const prefix = "TXN";
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${timestamp}${random}`;
};

export default async function handler(req, res) {
  await connectDb();

  // -- Utility: Parse and validate query params --
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 10);
  const skip = (page - 1) * limit;

  // -- GET: Fetch merged transactions (custom + order-payments) --
  if (req.method === "GET") {
    try {
      const { search, from, to, method, status, transactionId } = req.query;

      // -- 1. Fetch custom transactions --
      let txnQuery = {};
      if (search) {
        const regex = new RegExp(search, "i");
        txnQuery.$or = [
          { transactionId: regex },
          { orderId: regex },
          { reference: regex },
        ];
      }
      if (method && method !== "all") txnQuery.method = method;
      if (status && status !== "all") txnQuery.status = status;
      if (from || to) {
        txnQuery.createdAt = {};
        if (from) txnQuery.createdAt.$gte = new Date(from);
        if (to) txnQuery.createdAt.$lte = new Date(to);
      }

      const txnsPromise = Transaction.find(txnQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      // -- 2. Fetch order-payments (for reporting) --
      let orderQuery = {};
      if (search) {
        const regex = new RegExp(search, "i");
        orderQuery.$or = [{ orderId: regex }, { customerName: regex }];
      }
      if (method && method !== "all")
        orderQuery["transactions.method"] = method;
      if (from || to) {
        orderQuery["transactions.date"] = {};
        if (from) orderQuery["transactions.date"].$gte = new Date(from);
        if (to) orderQuery["transactions.date"].$lte = new Date(to);
      }

      const orderPaymentsPromise = Order.aggregate([
        { $match: orderQuery },
        { $unwind: "$transactions" },
        {
          $project: {
            _id: "$transactions._id",
            orderId: "$orderId",
            amount: "$transactions.amount",
            method: "$transactions.method",
            createdAt: "$transactions.date",
            customerId: "$customerId",
            customerName: "$customerName",
            customerPhone: "$customerPhone",
            status: "$status",
            reference: { $ifNull: ["$transactions.reference", "$orderId"] },
            source: "order",
          },
        },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
      ]);

      // -- 3. Handle single transaction fetch --
      if (transactionId) {
        let txn = await Transaction.findOne({ transactionId }).lean();
        if (!txn) {
          txn = (
            await Order.aggregate([
              { $unwind: "$transactions" },
              { $match: { "transactions._id": transactionId } },
              {
                $project: {
                  _id: "$transactions._id",
                  orderId: "$orderId",
                  amount: "$transactions.amount",
                  method: "$transactions.method",
                  createdAt: "$transactions.date",
                  customerId: "$customerId",
                  customerName: "$customerName",
                  customerPhone: "$customerPhone",
                  status: "$status",
                  reference: { $ifNull: ["$transactions.reference", "$orderId"] },
                  source: "order",
                },
              },
            ])
          )[0];
        }
        if (!txn) {
          return res.status(404).json({ success: false, msg: "Transaction not found" });
        }
        return res.status(200).json({ success: true, data: txn });
      }

      // -- 4. Execute both queries in parallel --
      const [txns, orderPayments] = await Promise.all([
        txnsPromise,
        orderPaymentsPromise,
      ]);

      // -- 5. Merge, paginate, and count --
      const merged = [
        ...orderPayments.map((t) => ({ ...t, source: "order" })),
        ...txns.map((t) => ({ ...t, source: "transaction" })),
      ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      const [txnCount, orderCount] = await Promise.all([
        Transaction.countDocuments(txnQuery),
        Order.aggregate([
          { $match: orderQuery },
          { $project: { count: { $size: "$transactions" } } },
          { $group: { _id: null, total: { $sum: "$count" } } },
        ]).then((r) => r[0]?.total || 0),
      ]);
      const total = txnCount + orderCount;

      // -- 6. Return --
      res.status(200).json({
        success: true,
        data: merged.slice(0, limit),
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    } catch (err) {
      console.error("GET /api/transactions error:", err);
      res.status(500).json({ success: false, msg: "Server error", error: err.message });
    }
    return;
  }

  // -- POST: Create custom transaction (DO NOT create order-payments here!) --
  if (req.method === "POST") {
    try {
      const { transactionId, amount, type, method, reference, status } = req.body;
      if (!amount || typeof amount !== "number" || amount <= 0) {
        return res.status(400).json({ success: false, msg: "A positive amount is required." });
      }
      if (!type || !["credit", "debit"].includes(type)) {
        return res.status(400).json({ success: false, msg: "Type is required (credit/debit)." });
      }
      if (!method || !["cash", "online"].includes(method)) {
        return res.status(400).json({ success: false, msg: "Payment method must be 'cash' or 'online'." });
      }

      const transactionData = {
        transactionId: transactionId || generateTxnId(),
        amount: type === "debit" ? -amount : amount,
        type,
        method,
        reference: reference || undefined,
        status: status || "completed",
      };

      // Sanity check: Ignore any other fields
      const allowedFields = ["transactionId", "amount", "type", "method", "reference", "status"];
      Object.keys(transactionData).forEach((k) => {
        if (!allowedFields.includes(k)) delete transactionData[k];
      });

      const txn = await Transaction.create(transactionData);
      res.status(201).json({ success: true, data: txn });
    } catch (err) {
      console.error("POST /api/transactions error:", err);
      res.status(500).json({ success: false, msg: "Server error", error: err.message });
    }
    return;
  }

  // -- PUT/PATCH: Update transaction --
  if (req.method === "PUT" || req.method === "PATCH") {
    try {
      const { id } = req.query;
      if (!id || !isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Valid transaction ID required." });
      }

      // --- Check if this is a custom transaction ---
      const transaction = await Transaction.findById(id).lean();
      if (transaction) {
        // --- CUSTOM TRANSACTION ---
        const allowedFields = ["amount", "type", "method", "reference", "status"];
        let update = { updatedAt: new Date() };
        if (req.body.amount !== undefined) {
          const amount = Number(req.body.amount);
          if (isNaN(amount))
            return res.status(400).json({ success: false, msg: "Invalid amount." });
          const type = req.body.type || transaction.type === "credit" ? "credit" : "debit";
          update.amount = type === "credit" ? Math.abs(amount) : -Math.abs(amount);
        }
        if (req.body.type !== undefined) {
          if (!["credit", "debit"].includes(req.body.type)) {
            return res.status(400).json({ success: false, msg: "Invalid type." });
          }
          update.type = req.body.type;
        }
        if (req.body.method !== undefined) {
          if (!["cash", "online"].includes(req.body.method)) {
            return res.status(400).json({ success: false, msg: "Method must be 'cash' or 'online'." });
          }
          update.method = req.body.method;
        }
        if (req.body.reference !== undefined) update.reference = req.body.reference;
        if (req.body.status !== undefined) {
          if (!["completed", "pending", "failed"].includes(req.body.status)) {
            return res.status(400).json({ success: false, msg: "Invalid status." });
          }
          update.status = req.body.status;
        }

        const updated = await Transaction.findByIdAndUpdate(id, update, { new: true });
        return res.status(200).json({ success: true, data: updated });
      } else {
        // --- ORDER-PAYMENT (embedded in Order) ---
        const order = await Order.findOne({ "transactions._id": id });
        if (!order) {
          return res.status(404).json({ success: false, msg: "Order payment not found." });
        }

        let update = {};
        if (req.body.amount !== undefined) {
          const amount = Number(req.body.amount);
          if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ success: false, msg: "Amount must be a positive number." });
          }
          update["transactions.$.amount"] = amount;
        }
        if (req.body.method !== undefined) {
          if (!["cash", "online"].includes(req.body.method)) {
            return res.status(400).json({ success: false, msg: "Method must be 'cash' or 'online'." });
          }
          update["transactions.$.method"] = req.body.method;
        }

        if (Object.keys(update).length === 0) {
          return res.status(400).json({ success: false, msg: "No valid fields to update." });
        }

        const result = await Order.updateOne(
          { "transactions._id": id },
          { $set: update }
        );

        if (result.modifiedCount === 1) {
          const updatedOrder = await Order.findOne({ "transactions._id": id });
          const updatedPayment = updatedOrder?.transactions?.find(
            (t) => String(t._id) === String(id)
          );
          if (updatedPayment) {
            const response = {
              _id: updatedPayment._id,
              orderId: updatedOrder.orderId,
              amount: updatedPayment.amount,
              method: updatedPayment.method,
              createdAt: updatedPayment.date,
              customerId: updatedOrder.customerId,
              customerName: updatedOrder.customerName,
              customerPhone: updatedOrder.customerPhone,
              status: updatedOrder.status,
              reference: updatedPayment.reference || updatedOrder.orderId,
              source: "order",
            };
            return res.status(200).json({ success: true, data: response });
          }
        }
        return res.status(500).json({ success: false, msg: "Failed to update order payment." });
      }
    } catch (err) {
      console.error("PUT /api/transactions error:", err);
      res.status(500).json({ success: false, msg: "Server error", error: err.message });
    }
    return;
  }

  // -- DELETE: Delete custom transaction (not order-payments) --
  if (req.method === "DELETE") {
    try {
      const { id } = req.query;
      if (!id || !isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Valid transaction ID required." });
      }
      const existing = await Transaction.findById(id);
      if (!existing) {
        return res.status(404).json({ success: false, msg: "Transaction not found." });
      }
      await Transaction.findByIdAndDelete(id);
      res.status(200).json({ success: true, msg: "Transaction deleted." });
    } catch (err) {
      console.error("DELETE /api/transactions error:", err);
      res.status(500).json({ success: false, msg: "Server error", error: err.message });
    }
    return;
  }

  // Unsupported method
  res.status(405).json({ success: false, msg: "Method not allowed." });
}
