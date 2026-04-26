import connectDb from "@/middleware/mongoose";
import Booking from "@/model/Booking";
import Room from "@/model/Room";
import Customer from "@/model/Customer";
import mongoose from "mongoose";
import { ACTIVE_BOOKING_STATUSES, calculateBill } from "@/utils/hotel";

async function generateBookingId() {
  const count = await Booking.countDocuments();
  return `BKG${String(count + 1).padStart(5, "0")}`;
}

async function hasRoomConflict({ roomId, checkInDate, checkOutDate, excludeBookingId = null }) {
  const query = {
    room: roomId,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    checkInDate: { $lt: new Date(checkOutDate) },
    checkOutDate: { $gt: new Date(checkInDate) },
  };
  if (excludeBookingId) query._id = { $ne: excludeBookingId };

  const conflict = await Booking.findOne(query).select("bookingId checkInDate checkOutDate").lean();
  return conflict;
}

const handler = async (req, res) => {
  if (req.method === "GET") {
    try {
      const {
        search = "",
        status = "all",
        paymentStatus = "all",
        roomId = "all",
        from,
        to,
        page = 1,
        limit = 20,
      } = req.query;

      const query = {};

      if (status !== "all") query.status = status;
      if (roomId !== "all" && mongoose.isValidObjectId(roomId)) query.room = roomId;

      if (from || to) {
        query.checkInDate = {};
        if (from) query.checkInDate.$gte = new Date(from);
        if (to) query.checkInDate.$lte = new Date(to);
      }

      const pageNumber = Math.max(1, Number(page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
      const skip = (pageNumber - 1) * pageSize;

      let bookings = await Booking.find(query)
        .populate("room", "roomNumber roomType pricePerNight")
        .populate("customer", "customerId name phone email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean();

      if (paymentStatus !== "all") {
        bookings = bookings.filter((b) => b.bill?.paymentStatus === paymentStatus);
      }

      if (search) {
        const term = String(search).toLowerCase();
        bookings = bookings.filter((b) =>
          b.bookingId?.toLowerCase().includes(term) ||
          b.room?.roomNumber?.toLowerCase().includes(term) ||
          b.customer?.name?.toLowerCase().includes(term) ||
          b.customer?.customerId?.toLowerCase().includes(term)
        );
      }

      const total = await Booking.countDocuments(query);

      return res.status(200).json({
        success: true,
        bookings,
        total,
        page: pageNumber,
        totalPages: Math.ceil(total / pageSize),
      });
    } catch (error) {
      console.error("GET /api/bookings error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "POST") {
    try {
      const {
        roomId,
        customerId,
        checkInDate,
        checkOutDate,
        status = "reserved",
        adults = 1,
        children = 0,
        services = [],
        taxPercent = 0,
        amountPaid = 0,
        notes = "",
      } = req.body;

      if (!mongoose.isValidObjectId(roomId) || !mongoose.isValidObjectId(customerId)) {
        return res.status(400).json({ success: false, msg: "Invalid room or customer" });
      }
      if (!checkInDate || !checkOutDate || new Date(checkOutDate) <= new Date(checkInDate)) {
        return res.status(400).json({ success: false, msg: "Check-out must be after check-in" });
      }

      const [room, customer] = await Promise.all([
        Room.findById(roomId).lean(),
        Customer.findById(customerId).lean(),
      ]);

      if (!room || !room.isActive) return res.status(404).json({ success: false, msg: "Room not found or inactive" });
      if (!customer || !customer.isActive) return res.status(404).json({ success: false, msg: "Customer not found or inactive" });

      const conflict = await hasRoomConflict({ roomId, checkInDate, checkOutDate });
      if (conflict) {
        return res.status(409).json({
          success: false,
          msg: `Room already booked in this date range (conflict: ${conflict.bookingId})`,
        });
      }

      const bookingId = await generateBookingId();
      const normalizedServices = Array.isArray(services)
        ? services
            .map((svc) => ({ name: String(svc.name || "").trim(), amount: Number(svc.amount) || 0 }))
            .filter((svc) => svc.name && svc.amount >= 0)
        : [];

      const bill = calculateBill({
        checkInDate,
        checkOutDate,
        roomRate: room.pricePerNight,
        taxPercent,
        services: normalizedServices,
        amountPaid,
      });

      const booking = await Booking.create({
        bookingId,
        room: roomId,
        customer: customerId,
        checkInDate: new Date(checkInDate),
        checkOutDate: new Date(checkOutDate),
        status,
        adults: Math.max(1, Number(adults) || 1),
        children: Math.max(0, Number(children) || 0),
        services: normalizedServices,
        notes: String(notes || "").trim(),
        bill,
      });

      const populated = await Booking.findById(booking._id)
        .populate("room", "roomNumber roomType pricePerNight")
        .populate("customer", "customerId name phone email")
        .lean();

      return res.status(201).json({ success: true, booking: populated, msg: "Booking created" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, msg: "Booking id conflict, retry" });
      }
      console.error("POST /api/bookings error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "PUT") {
    try {
      const {
        id,
        roomId,
        customerId,
        checkInDate,
        checkOutDate,
        status,
        adults,
        children,
        services,
        taxPercent,
        amountPaid,
        notes,
      } = req.body;

      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid booking id" });
      }

      const existing = await Booking.findById(id).populate("room", "pricePerNight");
      if (!existing) return res.status(404).json({ success: false, msg: "Booking not found" });

      const targetRoomId = roomId && mongoose.isValidObjectId(roomId) ? roomId : String(existing.room._id);
      const nextCheckIn = checkInDate ? new Date(checkInDate) : existing.checkInDate;
      const nextCheckOut = checkOutDate ? new Date(checkOutDate) : existing.checkOutDate;

      if (nextCheckOut <= nextCheckIn) {
        return res.status(400).json({ success: false, msg: "Check-out must be after check-in" });
      }

      const conflict = await hasRoomConflict({
        roomId: targetRoomId,
        checkInDate: nextCheckIn,
        checkOutDate: nextCheckOut,
        excludeBookingId: id,
      });

      if (conflict) {
        return res.status(409).json({ success: false, msg: `Room conflict with ${conflict.bookingId}` });
      }

      let room = existing.room;
      if (roomId && mongoose.isValidObjectId(roomId)) {
        const foundRoom = await Room.findById(roomId).lean();
        if (!foundRoom || !foundRoom.isActive) return res.status(404).json({ success: false, msg: "Room not found or inactive" });
        room = foundRoom;
      }

      if (customerId && mongoose.isValidObjectId(customerId)) {
        const foundCustomer = await Customer.findById(customerId).lean();
        if (!foundCustomer || !foundCustomer.isActive) return res.status(404).json({ success: false, msg: "Customer not found or inactive" });
        existing.customer = customerId;
      }

      const normalizedServices = services
        ? Array.isArray(services)
          ? services
              .map((svc) => ({ name: String(svc.name || "").trim(), amount: Number(svc.amount) || 0 }))
              .filter((svc) => svc.name && svc.amount >= 0)
          : []
        : existing.services;

      const nextTaxPercent = taxPercent !== undefined ? Number(taxPercent) || 0 : existing.bill?.taxPercent || 0;
      const nextAmountPaid = amountPaid !== undefined ? Number(amountPaid) || 0 : existing.bill?.amountPaid || 0;

      const bill = calculateBill({
        checkInDate: nextCheckIn,
        checkOutDate: nextCheckOut,
        roomRate: room.pricePerNight,
        taxPercent: nextTaxPercent,
        services: normalizedServices,
        amountPaid: nextAmountPaid,
      });

      existing.room = targetRoomId;
      existing.checkInDate = nextCheckIn;
      existing.checkOutDate = nextCheckOut;
      if (status !== undefined) existing.status = status;
      if (adults !== undefined) existing.adults = Math.max(1, Number(adults) || 1);
      if (children !== undefined) existing.children = Math.max(0, Number(children) || 0);
      if (services !== undefined) existing.services = normalizedServices;
      if (notes !== undefined) existing.notes = String(notes || "").trim();
      existing.bill = bill;

      await existing.save();

      const populated = await Booking.findById(existing._id)
        .populate("room", "roomNumber roomType pricePerNight")
        .populate("customer", "customerId name phone email")
        .lean();

      return res.status(200).json({ success: true, booking: populated, msg: "Booking updated" });
    } catch (error) {
      console.error("PUT /api/bookings error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "PATCH") {
    try {
      const { id, status, paymentStatus, amountPaid } = req.body;
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid booking id" });
      }

      const booking = await Booking.findById(id);
      if (!booking) return res.status(404).json({ success: false, msg: "Booking not found" });

      if (status !== undefined) booking.status = status;
      if (amountPaid !== undefined) {
        booking.bill.amountPaid = Math.max(0, Number(amountPaid) || 0);
      }
      if (paymentStatus !== undefined) {
        booking.bill.paymentStatus = paymentStatus;
      }

      if (amountPaid !== undefined && paymentStatus === undefined) {
        if (booking.bill.amountPaid >= booking.bill.totalAmount && booking.bill.totalAmount > 0) booking.bill.paymentStatus = "paid";
        else if (booking.bill.amountPaid > 0) booking.bill.paymentStatus = "partial";
        else booking.bill.paymentStatus = "unpaid";
      }

      await booking.save();

      const populated = await Booking.findById(booking._id)
        .populate("room", "roomNumber roomType pricePerNight")
        .populate("customer", "customerId name phone email")
        .lean();

      return res.status(200).json({ success: true, booking: populated, msg: "Booking updated" });
    } catch (error) {
      console.error("PATCH /api/bookings error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "DELETE") {
    try {
      const { id } = req.query;
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid booking id" });
      }
      const booking = await Booking.findByIdAndDelete(id);
      if (!booking) return res.status(404).json({ success: false, msg: "Booking not found" });

      return res.status(200).json({ success: true, msg: "Booking deleted" });
    } catch (error) {
      console.error("DELETE /api/bookings error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  return res.status(405).json({ success: false, msg: "Method not allowed" });
};

export default connectDb(handler);
