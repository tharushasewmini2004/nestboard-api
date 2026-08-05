/** Lease-window availability: a seat is unavailable if a CONFIRMED booking overlaps,
 *  or a PENDING booking is still within its payment window and overlaps. */

export interface LeaseWindow {
  start: Date;
  end: Date;
}

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

export function parseStartMonth(startMonth: string): Date {
  // Accept YYYY-MM format
  const [year, month] = startMonth.split('-').map(Number);
  return new Date(year, month - 1, 1);
}

export function windowsOverlap(a: LeaseWindow, b: LeaseWindow): boolean {
  return a.start < b.end && b.start < a.end;
}

export interface BookingLike {
  seatNumber: number;
  leaseStart: Date;
  leaseEnd: Date;
  status: string;
  paymentExpiresAt: Date;
}

export function isSeatUnavailable(
  seatNumber: number,
  window: LeaseWindow,
  bookings: BookingLike[],
  now = new Date()
): boolean {
  return bookings.some((b) => {
    if (b.seatNumber !== seatNumber) return false;
    const bookingWindow = { start: b.leaseStart, end: b.leaseEnd };
    if (!windowsOverlap(window, bookingWindow)) return false;
    if (b.status === 'CONFIRMED') return true;
    if (b.status === 'PENDING' && b.paymentExpiresAt > now) return true;
    return false;
  });
}

export function getAvailableSeats(
  seatCapacity: number,
  window: LeaseWindow,
  bookings: BookingLike[],
  now = new Date()
): number[] {
  const available: number[] = [];
  for (let seat = 1; seat <= seatCapacity; seat++) {
    if (!isSeatUnavailable(seat, window, bookings, now)) {
      available.push(seat);
    }
  }
  return available;
}
