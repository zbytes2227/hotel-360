import connectDb from "@/middleware/mongoose";
import Booking from "@/model/Booking";
import mongoose from "mongoose";

const handler = async (req, res) => {
  if (req.method === "GET") {
    try {
      const { paymentStatus = "all", status = "all", search = "", page = 1, limit = 20 } = req.query;
      const query = {};
      if (status !== "all") query.status = status;

      const pageNumber = Math.max(1, Number(page) || 1);
      const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));
      const skip = (pageNumber - 1) * pageSize;

      let bills = await Booking.find(query)
        .populate("room", "roomNumber roomType")
        .populate("customer", "customerId name phone")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean();

      if (paymentStatus !== "all") {
        bills = bills.filter((b) => b.bill?.paymentStatus === paymentStatus);
      }

      if (search) {
        const term = String(search).toLowerCase();
        bills = bills.filter((b) =>
          b.bookingId?.toLowerCase().includes(term) ||
          b.customer?.name?.toLowerCase().includes(term) ||
          b.customer?.customerId?.toLowerCase().includes(term) ||
          b.room?.roomNumber?.toLowerCase().includes(term)
        );
      }

      const summary = bills.reduce(
        (acc, b) => {
          const total = Number(b.bill?.totalAmount || 0);
          const paid = Number(b.bill?.amountPaid || 0);
          acc.totalAmount += total;
          acc.totalCollected += paid;
          acc.totalPending += Math.max(0, total - paid);
          return acc;
        },
        { totalAmount: 0, totalCollected: 0, totalPending: 0 }
      );

      return res.status(200).json({
        success: true,
        bills,
        summary,
        page: pageNumber,
        total: bills.length,
        totalPages: Math.ceil(bills.length / pageSize),
      });
    } catch (error) {
      console.error("GET /api/billing error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  if (req.method === "PATCH") {
    try {
      const { bookingId, paymentStatus, amountPaid } = req.body;

      if (!bookingId || !mongoose.isValidObjectId(bookingId)) {
        return res.status(400).json({ success: false, msg: "Invalid booking id" });
      }

      const booking = await Booking.findById(bookingId);
      if (!booking) return res.status(404).json({ success: false, msg: "Booking not found" });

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

      return res.status(200).json({ success: true, msg: "Billing updated", bill: booking.bill });
    } catch (error) {
      console.error("PATCH /api/billing error", error);
      return res.status(500).json({ success: false, msg: "Server error" });
    }
  }

  return res.status(405).json({ success: false, msg: "Method not allowed" });
};

export default connectDb(handler);
