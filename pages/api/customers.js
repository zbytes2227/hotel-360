import connectDb from "@/middleware/mongoose";
import Customer from "@/model/Customer";
import Booking from "@/model/Booking";
import mongoose from "mongoose";

async function generateCustomerId() {
  const count = await Customer.countDocuments();
  return `CUST${String(count + 1).padStart(4, "0")}`;
}

const handler = async (req, res) => {
  if (req.method === "GET") {
    try {
      const { search = "", page = 1, limit = 20 } = req.query;
      const query = {};

      if (search) {
        query.$or = [
          { customerId: { $regex: search, $options: "i" } },
          { name: { $regex: search, $options: "i" } },
          { phone: { $regex: search, $options: "i" } },
          { email: { $regex: search, $options: "i" } },
          { idProofNumber: { $regex: search, $options: "i" } },
        ];
      }

      const pageNumber = Math.max(1, Number(page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
      const skip = (pageNumber - 1) * pageSize;

      const [customers, total] = await Promise.all([
        Customer.find(query).sort({ createdAt: -1 }).skip(skip).limit(pageSize).lean(),
        Customer.countDocuments(query),
      ]);

      const customerIds = customers.map((c) => c._id);
      const history = await Booking.find({ customer: { $in: customerIds } })
        .populate("room", "roomNumber roomType")
        .sort({ createdAt: -1 })
        .lean();

      const historyMap = new Map();
      for (const booking of history) {
        const key = String(booking.customer);
        if (!historyMap.has(key)) historyMap.set(key, []);
        historyMap.get(key).push({
          bookingId: booking.bookingId,
          roomNumber: booking.room?.roomNumber || "N/A",
          status: booking.status,
          checkInDate: booking.checkInDate,
          checkOutDate: booking.checkOutDate,
          totalAmount: booking.bill?.totalAmount || 0,
          paymentStatus: booking.bill?.paymentStatus || "unpaid",
        });
      }

      const data = customers.map((customer) => ({
        ...customer,
        stayHistory: historyMap.get(String(customer._id)) || [],
      }));

      return res.status(200).json({
        success: true,
        customers: data,
        total,
        page: pageNumber,
        totalPages: Math.ceil(total / pageSize),
      });
    } catch (error) {
      console.error("GET /api/customers error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "POST") {
    try {
      const { name, phone = "", email = "", address = "", idProofType = "", idProofNumber = "", notes = "" } = req.body;

      if (!name || String(name).trim().length < 2) {
        return res.status(400).json({ success: false, msg: "Customer name is required" });
      }

      let customerId = await generateCustomerId();
      let attempts = 0;
      while (attempts < 5) {
        const exists = await Customer.findOne({ customerId }).lean();
        if (!exists) break;
        attempts += 1;
        customerId = await generateCustomerId();
      }

      const customer = await Customer.create({
        customerId,
        name: String(name).trim(),
        phone: String(phone || "").trim(),
        email: String(email || "").trim().toLowerCase(),
        address: String(address || "").trim(),
        idProofType: String(idProofType || "").trim(),
        idProofNumber: String(idProofNumber || "").trim(),
        notes: String(notes || "").trim(),
      });

      return res.status(201).json({ success: true, customer, msg: "Customer added" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, msg: "Customer ID conflict, retry" });
      }
      console.error("POST /api/customers error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "PUT") {
    try {
      const { id, name, phone, email, address, idProofType, idProofNumber, notes, isActive } = req.body;
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid customer id" });
      }

      const update = {};
      if (name !== undefined) update.name = String(name).trim();
      if (phone !== undefined) update.phone = String(phone || "").trim();
      if (email !== undefined) update.email = String(email || "").trim().toLowerCase();
      if (address !== undefined) update.address = String(address || "").trim();
      if (idProofType !== undefined) update.idProofType = String(idProofType || "").trim();
      if (idProofNumber !== undefined) update.idProofNumber = String(idProofNumber || "").trim();
      if (notes !== undefined) update.notes = String(notes || "").trim();
      if (isActive !== undefined) update.isActive = Boolean(isActive);

      const customer = await Customer.findByIdAndUpdate(id, update, { new: true, runValidators: true });
      if (!customer) return res.status(404).json({ success: false, msg: "Customer not found" });

      return res.status(200).json({ success: true, customer, msg: "Customer updated" });
    } catch (error) {
      console.error("PUT /api/customers error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "DELETE") {
    try {
      const { id } = req.query;
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid customer id" });
      }

      const activeBooking = await Booking.findOne({ customer: id, status: { $in: ["reserved", "checked_in"] } }).lean();
      if (activeBooking) {
        return res.status(409).json({ success: false, msg: "Customer has active booking" });
      }

      const customer = await Customer.findByIdAndDelete(id);
      if (!customer) return res.status(404).json({ success: false, msg: "Customer not found" });

      return res.status(200).json({ success: true, msg: "Customer deleted" });
    } catch (error) {
      console.error("DELETE /api/customers error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  return res.status(405).json({ success: false, msg: "Method not allowed" });
};

export default connectDb(handler);
