import connectDb from "@/middleware/mongoose";
import Booking from "@/model/Booking";
import PDFDocument from "pdfkit";
import mongoose from "mongoose";

function money(value = 0) {
  return Number(value || 0).toFixed(2);
}

const handler = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, msg: "Method not allowed" });
  }

  try {
    const { bookingId } = req.body;

    if (!bookingId || !mongoose.isValidObjectId(bookingId)) {
      return res.status(400).json({ success: false, msg: "Valid bookingId is required" });
    }

    const booking = await Booking.findById(bookingId)
      .populate("customer", "name customerId phone email address idProofType idProofNumber")
      .populate("room", "roomNumber roomType pricePerNight capacity")
      .lean();

    if (!booking) {
      return res.status(404).json({ success: false, msg: "Booking not found" });
    }

    const doc = new PDFDocument({ size: "A4", margin: 48 });

    const fileName = `hotel-bill-${booking.bookingId}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename=\"${fileName}\"`);

    doc.pipe(res);

    const hotelName = process.env.NEXT_PUBLIC_COMPANY_NAME || "Hotel 360";
    const hotelBrand = process.env.NEXT_PUBLIC_BRAND_NAME || "Hotel360";
    const now = new Date();

    // Header
    doc.font("Helvetica-Bold").fontSize(20).text(hotelName, 48, 44);
    doc.font("Helvetica").fontSize(11).fillColor("#475569").text(`${hotelBrand} | Booking Invoice`, 48, 68);
    doc.text(`Generated: ${now.toLocaleString("en-IN")}`, 48, 84);

    doc.moveTo(48, 110).lineTo(547, 110).strokeColor("#cbd5e1").stroke();

    // Booking + customer summary
    doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(12).text("Invoice Details", 48, 124);
    doc.font("Helvetica").fontSize(10);
    doc.text(`Booking ID: ${booking.bookingId}`, 48, 144);
    doc.text(`Status: ${booking.status}`, 48, 160);
    doc.text(`Payment Status: ${booking.bill?.paymentStatus || "unpaid"}`, 48, 176);

    doc.text(`Customer: ${booking.customer?.name || "N/A"}`, 290, 144);
    doc.text(`Customer ID: ${booking.customer?.customerId || "N/A"}`, 290, 160);
    doc.text(`Phone: ${booking.customer?.phone || "N/A"}`, 290, 176);

    doc.text(`Room: ${booking.room?.roomNumber || "N/A"} (${booking.room?.roomType || "N/A"})`, 48, 198);
    doc.text(`Check-in: ${new Date(booking.checkInDate).toLocaleDateString("en-IN")}`, 48, 214);
    doc.text(`Check-out: ${new Date(booking.checkOutDate).toLocaleDateString("en-IN")}`, 48, 230);
    doc.text(`Nights: ${booking.bill?.nights || 1}`, 290, 214);
    doc.text(`Room Rate/Night: INR ${money(booking.bill?.roomRate)}`, 290, 230);

    doc.moveTo(48, 252).lineTo(547, 252).strokeColor("#cbd5e1").stroke();

    // Charges section
    doc.font("Helvetica-Bold").fontSize(12).fillColor("#0f172a").text("Charges", 48, 268);

    let y = 290;
    const lineItem = (label, amount) => {
      doc.font("Helvetica").fontSize(10).fillColor("#0f172a").text(label, 52, y);
      doc.text(`INR ${money(amount)}`, 430, y, { width: 110, align: "right" });
      y += 18;
    };

    lineItem("Room Charges", booking.bill?.roomCharges || 0);

    const services = Array.isArray(booking.services) ? booking.services : [];
    if (services.length) {
      doc.font("Helvetica-Bold").text("Additional Services", 52, y + 2);
      y += 18;
      for (const svc of services) {
        lineItem(`- ${svc.name}`, svc.amount || 0);
      }
    } else {
      lineItem("Additional Services", 0);
    }

    lineItem(`Tax (${booking.bill?.taxPercent || 0}%)`, booking.bill?.taxAmount || 0);

    doc.moveTo(48, y + 2).lineTo(547, y + 2).strokeColor("#e2e8f0").stroke();
    y += 12;

    doc.font("Helvetica-Bold").fontSize(11).text("Total Amount", 52, y);
    doc.text(`INR ${money(booking.bill?.totalAmount || 0)}`, 430, y, { width: 110, align: "right" });
    y += 20;

    doc.font("Helvetica").fontSize(10).text("Amount Paid", 52, y);
    doc.text(`INR ${money(booking.bill?.amountPaid || 0)}`, 430, y, { width: 110, align: "right" });
    y += 16;

    const due = Math.max(0, Number(booking.bill?.totalAmount || 0) - Number(booking.bill?.amountPaid || 0));
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#b45309").text("Balance Due", 52, y);
    doc.text(`INR ${money(due)}`, 430, y, { width: 110, align: "right" });

    // Footer
    doc.fillColor("#64748b").font("Helvetica").fontSize(9);
    doc.text("Thank you for staying with us.", 48, 760, { align: "center", width: 499 });

    doc.end();
  } catch (error) {
    console.error("POST /api/bill error", error);
    return res.status(500).json({ success: false, msg: "Server error" });
  }
};

export default connectDb(handler);
