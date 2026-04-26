import connectDb from "@/middleware/mongoose";
import Room from "@/model/Room";
import Booking from "@/model/Booking";
import { ACTIVE_BOOKING_STATUSES, toDateOnlyStart, toDateOnlyEnd } from "@/utils/hotel";
import mongoose from "mongoose";

const handler = async (req, res) => {
  if (req.method === "GET") {
    try {
      const { search = "", roomType = "all", isActive = "all", page = 1, limit = 20 } = req.query;
      const query = {};

      if (search) {
        query.$or = [
          { roomNumber: { $regex: search, $options: "i" } },
          { floor: { $regex: search, $options: "i" } },
        ];
      }
      if (roomType !== "all") query.roomType = roomType;
      if (isActive !== "all") query.isActive = isActive === "true";

      const pageNumber = Math.max(1, Number(page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
      const skip = (pageNumber - 1) * pageSize;

      const [rooms, total] = await Promise.all([
        Room.find(query).sort({ roomNumber: 1 }).skip(skip).limit(pageSize).lean(),
        Room.countDocuments(query),
      ]);

      const todayStart = toDateOnlyStart(new Date());
      const todayEnd = toDateOnlyEnd(new Date());
      const roomIds = rooms.map((r) => r._id);

      const activeBookings = await Booking.find({
        room: { $in: roomIds },
        status: { $in: ACTIVE_BOOKING_STATUSES },
        checkInDate: { $lte: todayEnd },
        checkOutDate: { $gt: todayStart },
      })
        .select("room status bookingId checkInDate checkOutDate")
        .lean();

      const statusMap = new Map();
      for (const booking of activeBookings) {
        const roomId = String(booking.room);
        const current = statusMap.get(roomId);
        const derived = booking.status === "checked_in" ? "occupied" : "reserved";
        if (!current || (current === "reserved" && derived === "occupied")) {
          statusMap.set(roomId, derived);
        }
      }

      const data = rooms.map((room) => ({
        ...room,
        availabilityStatus: room.isActive ? statusMap.get(String(room._id)) || "vacant" : "inactive",
      }));

      return res.status(200).json({
        success: true,
        rooms: data,
        page: pageNumber,
        total,
        totalPages: Math.ceil(total / pageSize),
      });
    } catch (error) {
      console.error("GET /api/rooms error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "POST") {
    try {
      const { roomNumber, roomType, pricePerNight, capacity, floor = "", amenities = [] } = req.body;

      if (!roomNumber || !roomType || Number(pricePerNight) < 0 || Number(capacity) < 1) {
        return res.status(400).json({ success: false, msg: "Invalid room details" });
      }

      const room = await Room.create({
        roomNumber: String(roomNumber).trim().toUpperCase(),
        roomType,
        pricePerNight: Number(pricePerNight),
        capacity: Number(capacity),
        floor: String(floor || "").trim(),
        amenities: Array.isArray(amenities) ? amenities.map((a) => String(a).trim()).filter(Boolean) : [],
      });

      return res.status(201).json({ success: true, room, msg: "Room created" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, msg: "Room number already exists" });
      }
      console.error("POST /api/rooms error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "PUT") {
    try {
      const { id, roomNumber, roomType, pricePerNight, capacity, floor = "", amenities = [], isActive } = req.body;
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid room id" });
      }

      const update = {};
      if (roomNumber !== undefined) update.roomNumber = String(roomNumber).trim().toUpperCase();
      if (roomType !== undefined) update.roomType = roomType;
      if (pricePerNight !== undefined) update.pricePerNight = Number(pricePerNight);
      if (capacity !== undefined) update.capacity = Number(capacity);
      if (floor !== undefined) update.floor = String(floor || "").trim();
      if (amenities !== undefined) update.amenities = Array.isArray(amenities) ? amenities.map((a) => String(a).trim()).filter(Boolean) : [];
      if (isActive !== undefined) update.isActive = Boolean(isActive);

      const room = await Room.findByIdAndUpdate(id, update, { new: true, runValidators: true });
      if (!room) return res.status(404).json({ success: false, msg: "Room not found" });

      return res.status(200).json({ success: true, room, msg: "Room updated" });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, msg: "Room number already exists" });
      }
      console.error("PUT /api/rooms error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "DELETE") {
    try {
      const { id } = req.query;
      if (!id || !mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, msg: "Invalid room id" });
      }

      const activeBooking = await Booking.findOne({
        room: id,
        status: { $in: ACTIVE_BOOKING_STATUSES },
        checkOutDate: { $gt: new Date() },
      }).lean();

      if (activeBooking) {
        return res.status(409).json({ success: false, msg: "Room has active bookings and cannot be deleted" });
      }

      const room = await Room.findByIdAndDelete(id);
      if (!room) return res.status(404).json({ success: false, msg: "Room not found" });

      return res.status(200).json({ success: true, msg: "Room deleted" });
    } catch (error) {
      console.error("DELETE /api/rooms error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  return res.status(405).json({ success: false, msg: "Method not allowed" });
};

export default connectDb(handler);
