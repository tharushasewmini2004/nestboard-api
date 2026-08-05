import { isSeatUnavailable, windowsOverlap, getAvailableSeats, addMonths, parseStartMonth } from '../services/availability.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) { passed++; console.log(`  ✓ ${msg}`); }
  else { failed++; console.error(`  ✗ ${msg}`); }
}

console.log('Availability tests\n');

const window = { start: new Date('2026-03-01'), end: new Date('2026-06-01') };

assert(windowsOverlap(
  { start: new Date('2026-03-01'), end: new Date('2026-06-01') },
  { start: new Date('2026-05-01'), end: new Date('2026-08-01') }
), 'Overlapping windows detected');

assert(!windowsOverlap(
  { start: new Date('2026-03-01'), end: new Date('2026-06-01') },
  { start: new Date('2026-06-01'), end: new Date('2026-09-01') }
), 'Non-overlapping windows');

const confirmedBooking = {
  seatNumber: 1,
  leaseStart: new Date('2026-04-01'),
  leaseEnd: new Date('2026-07-01'),
  status: 'CONFIRMED',
  paymentExpiresAt: new Date('2099-01-01'),
};

assert(
  isSeatUnavailable(1, window, [confirmedBooking]),
  'Confirmed overlapping booking blocks seat'
);

const pendingBooking = {
  seatNumber: 2,
  leaseStart: new Date('2026-04-01'),
  leaseEnd: new Date('2026-07-01'),
  status: 'PENDING',
  paymentExpiresAt: new Date('2099-01-01'),
};

assert(
  isSeatUnavailable(2, window, [pendingBooking]),
  'Pending booking within payment window blocks seat'
);

const expiredPending = {
  ...pendingBooking,
  seatNumber: 3,
  paymentExpiresAt: new Date('2020-01-01'),
};

assert(
  !isSeatUnavailable(3, window, [expiredPending], new Date('2026-01-01')),
  'Expired pending booking does not block seat'
);

const available = getAvailableSeats(4, window, [confirmedBooking, pendingBooking]);
assert(available.includes(3) && available.includes(4) && !available.includes(1), 'Available seats computed correctly');

const start = parseStartMonth('2026-03');
const end = addMonths(start, 3);
assert(end.getMonth() === 5, 'addMonths works correctly');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
