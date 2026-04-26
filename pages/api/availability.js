import connectDb from "@/middleware/mongoose";
import Room from "@/model/Room";
import Booking from "@/model/Booking";
import { ACTIVE_BOOKING_STATUSES, isDateRangeOverlap, toDateOnlyStart } from "@/utils/hotel";

function listDates(from, to) {
  const dates = [];
  const cursor = new Date(from);
  while (cursor <= to) {
    dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

const handler = async (req, res) => {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, msg: "Method not allowed" });
  }

  try {
    const today = toDateOnlyStart(new Date());
    const from = req.query.from ? toDateOnlyStart(req.query.from) : today;
    const to = req.query.to ? toDateOnlyStart(req.query.to) : new Date(today.getFullYear(), today.getMonth(), today.getDate() + 6);

    if (to < from) {
      return res.status(400).json({ success: false, msg: "Invalid date range" });
    }

    const rooms = await Room.find({ isActive: true }).sort({ roomNumber: 1 }).lean();
    const bookings = await Booking.find({
      status: { $in: ACTIVE_BOOKING_STATUSES },
      checkInDate: { $lt: new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1) },
      checkOutDate: { $gt: from },
    })
      .populate("customer", "name customerId")
      .lean();

    const dates = listDates(from, to);

    const grid = rooms.map((room) => {
      const roomBookings = bookings.filter((b) => String(b.room) === String(room._id));
      const slots = dates.map((day) => {
        const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
        const dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);

        const matched = roomBookings.find((booking) =>
          isDateRangeOverlap(dayStart, dayEnd, booking.checkInDate, booking.checkOutDate)
        );

        if (!matched) return { date: dayStart, status: "vacant" };

        return {
          date: dayStart,
          status: matched.status === "checked_in" ? "occupied" : "reserved",
          bookingId: matched.bookingId,
          customerName: matched.customer?.name || "",
        };
      });

      return {
        roomId: room._id,
        roomNumber: room.roomNumber,
        roomType: room.roomType,
        slots,
      };
    });

    return res.status(200).json({ success: true, dates, grid });
  } catch (error) {
    console.error("GET /api/availability error", error);
    return res.status(500).json({ success: false, msg: "Server error" });
  }
};

export default connectDb(handler);
