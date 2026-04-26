import connectDb from "@/middleware/mongoose";
import Room from "@/model/Room";
import Customer from "@/model/Customer";
import Booking from "@/model/Booking";
import { toDateOnlyStart, toDateOnlyEnd } from "@/utils/hotel";

const handler = async (req, res) => {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, msg: "Method not allowed" });
  }

  try {
    const now = new Date();
    const todayStart = toDateOnlyStart(now);
    const todayEnd = toDateOnlyEnd(now);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalRooms, totalCustomers, totalBookings, thisMonthBookings, allBookings] = await Promise.all([
      Room.countDocuments({ isActive: true }),
      Customer.countDocuments({ isActive: true }),
      Booking.countDocuments(),
      Booking.countDocuments({ createdAt: { $gte: monthStart } }),
      Booking.find({})
        .populate("room", "roomNumber")
        .populate("customer", "name customerId")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    let occupiedRooms = 0;
    let reservedRooms = 0;
    const roomState = new Map();

    for (const booking of allBookings) {
      const inToday = booking.checkInDate <= todayEnd && booking.checkOutDate > todayStart;
      if (!inToday) continue;

      const key = String(booking.room?._id || booking.room);
      if (booking.status === "checked_in") {
        roomState.set(key, "occupied");
      } else if (booking.status === "reserved" && !roomState.has(key)) {
        roomState.set(key, "reserved");
      }
    }

    for (const state of roomState.values()) {
      if (state === "occupied") occupiedRooms += 1;
      if (state === "reserved") reservedRooms += 1;
    }

    const vacantRooms = Math.max(0, totalRooms - occupiedRooms - reservedRooms);
    const occupancyRate = totalRooms ? ((occupiedRooms / totalRooms) * 100).toFixed(2) : "0.00";

    const revenue = allBookings
      .filter((b) => b.status !== "cancelled")
      .reduce((sum, b) => sum + Number(b.bill?.totalAmount || 0), 0);

    const collected = allBookings
      .filter((b) => b.status !== "cancelled")
      .reduce((sum, b) => sum + Number(b.bill?.amountPaid || 0), 0);

    const upcomingCheckouts = allBookings
      .filter((b) =>
        ["reserved", "checked_in"].includes(b.status) &&
        b.checkOutDate >= todayStart &&
        b.checkOutDate <= new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() + 2, 23, 59, 59, 999)
      )
      .slice(0, 10)
      .map((b) => ({
        bookingId: b.bookingId,
        roomNumber: b.room?.roomNumber || "N/A",
        customerName: b.customer?.name || "N/A",
        checkOutDate: b.checkOutDate,
        status: b.status,
      }));

    const recentBookings = allBookings.slice(0, 10).map((b) => ({
      bookingId: b.bookingId,
      roomNumber: b.room?.roomNumber || "N/A",
      customerName: b.customer?.name || "N/A",
      checkInDate: b.checkInDate,
      checkOutDate: b.checkOutDate,
      totalAmount: b.bill?.totalAmount || 0,
      paymentStatus: b.bill?.paymentStatus || "unpaid",
      status: b.status,
    }));

    return res.status(200).json({
      success: true,
      stats: {
        totalRooms,
        occupiedRooms,
        reservedRooms,
        vacantRooms,
        occupancyRate: Number(occupancyRate),
        totalCustomers,
        totalBookings,
        thisMonthBookings,
        revenue,
        collected,
        pendingCollection: Math.max(0, revenue - collected),
      },
      upcomingCheckouts,
      recentBookings,
    });
  } catch (error) {
    console.error("GET /api/dashboard error", error);
    return res.status(500).json({ success: false, msg: "Server error" });
  }
};

export default connectDb(handler);
