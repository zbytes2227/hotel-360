export const ACTIVE_BOOKING_STATUSES = ["reserved", "checked_in"];

export function toDateOnlyStart(input) {
  const date = new Date(input);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function toDateOnlyEnd(input) {
  const date = new Date(input);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export function nightsBetween(checkInDate, checkOutDate) {
  const start = toDateOnlyStart(checkInDate);
  const end = toDateOnlyStart(checkOutDate);
  const ms = end.getTime() - start.getTime();
  const nights = Math.ceil(ms / (1000 * 60 * 60 * 24));
  return Math.max(1, nights);
}

export function calculateBill({ checkInDate, checkOutDate, roomRate, taxPercent = 0, services = [], amountPaid = 0 }) {
  const nights = nightsBetween(checkInDate, checkOutDate);
  const safeRoomRate = Number(roomRate) || 0;
  const servicesTotal = services.reduce((sum, svc) => sum + (Number(svc.amount) || 0), 0);
  const roomCharges = safeRoomRate * nights;
  const subtotal = roomCharges + servicesTotal;
  const safeTaxPercent = Math.max(0, Number(taxPercent) || 0);
  const taxAmount = (subtotal * safeTaxPercent) / 100;
  const totalAmount = subtotal + taxAmount;
  const safeAmountPaid = Math.max(0, Number(amountPaid) || 0);

  let paymentStatus = "unpaid";
  if (safeAmountPaid >= totalAmount && totalAmount > 0) paymentStatus = "paid";
  else if (safeAmountPaid > 0) paymentStatus = "partial";

  return {
    nights,
    roomRate: safeRoomRate,
    roomCharges,
    servicesTotal,
    taxPercent: safeTaxPercent,
    taxAmount,
    totalAmount,
    amountPaid: safeAmountPaid,
    paymentStatus,
  };
}

export function isDateRangeOverlap(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart) < new Date(bEnd) && new Date(aEnd) > new Date(bStart);
}
