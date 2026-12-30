const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/company');
const { api, users, Trip, Booking, Center, Audit, day, pdf, create, approve, book, bookingData, pay } = h;
const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const payment = () => ({ paymentReference: 'CORP-COMBINED', paymentDate: day(0) });
before(() => h.setup('combined_booking'), { timeout: 600000 });
after(h.cleanup);

<<<<<<< HEAD
=======
test('flight routes normalize approved airports and accept only outbound or return segments', async () => {
 const trip = await approve(await create({ flightSegmentsExpected: 2 }));
 // Older records may predate the current uppercase/trim normalization.
 await Trip.collection.updateOne({ _id: trip._id }, { $set: { source: ' blr ', destination: ' del ' } });
 for (const [source, destination] of [['BLR', 'BOM'], ['BLR', 'BLR']]) {
  const rejected = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Flight', { source, destination, bookingAmount: 3000 })).attach('confirmationDocument', photo, 'ticket.png');
  assert.equal(rejected.status, 400, JSON.stringify(rejected.body));
  assert.match(rejected.body.message, /BLR.*DEL.*outbound.*DEL.*BLR.*return/);
 }
 for (const [source, destination, flightNumber] of [['blr', 'del', 'OUT101'], ['del', 'blr', 'RET101']]) {
  const returnDates = source === 'del' ? { departureDate: day(4) + 'T16:00:00Z', arrivalDate: day(4) + 'T18:00:00Z' } : {};
  const accepted = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Flight', { source, destination, flightNumber, bookingAmount: 3000, ...returnDates, ...payment() })).attach('confirmationDocument', photo, 'ticket.png');
  assert.equal(accepted.status, 201, JSON.stringify(accepted.body));
  assert.equal(accepted.body.booking.source, source.toUpperCase());
  assert.equal(accepted.body.booking.destination, destination.toUpperCase());
 }
});

>>>>>>> 0ff9c8a (updated)
test('request flight class defaults to the assigned policy without an employee input', async () => {
 await h.Policy.updateOne({ tier: 'Tier 3' }, { $set: { flightClass: 'Business' } });
 try {
  const trip = await create({ flightClass: undefined });
  assert.equal(trip.flightClass, 'Business');
 } finally { await h.Policy.updateOne({ tier: 'Tier 3' }, { $set: { flightClass: 'Economy' } }); }
});

test('booking dates reject invalid/future dates and dates after flight departure or hotel check-in without writes', async () => {
 const trip = await approve(await create());
 await Trip.updateOne({_id:trip._id},{$set:{startDate:new Date(day(-4)),endDate:new Date(day(-2))}});
 const past = await Trip.findById(trip._id);
 const before = await Center.findById(h.center._id); const auditCount = await Audit.countDocuments();
 for (const type of ['Flight','Hotel']) {
  const service = type === 'Flight' ? {departureDate:day(-4)+'T08:00:00Z',arrivalDate:day(-4)+'T10:00:00Z'} : {};
  for (const date of ['', 'not-a-date', '2026-02-30', day(1), day(0)]) {
   const response = await api('post','/booking/create','Finance').field(bookingData(past,type,{...service,bookingDate:date,...payment()})).attach('confirmationDocument',photo,'confirmation.png');
   assert.equal(response.status,400,JSON.stringify(response.body));
  }
 }
 assert.equal(await Booking.countDocuments({travelRequest:trip._id}),0);
 assert.equal((await Trip.findById(trip._id)).financialVersion,trip.financialVersion);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before.availableBudget);
 assert.equal(await Audit.countDocuments(),auditCount);
 const accepted = await api('post','/booking/create','Finance').field(bookingData(past,'Hotel',{bookingDate:day(-4),...payment()})).attach('confirmationDocument',photo,'confirmation.png');
 assert.equal(accepted.status,201,JSON.stringify(accepted.body));
});

test('editing only booking date cannot move it past an existing recorded payment', async () => {
 const trip = await approve(await create());
 const created = await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{bookingDate:day(-2),...payment(),paymentDate:day(-1)})).attach('confirmationDocument',photo,'ticket.png');
 assert.equal(created.status,201,JSON.stringify(created.body));
 const response = await api('put','/booking/'+created.body.booking._id,'Finance').send({bookingDate:day(0)});
 assert.equal(response.status,400); assert.match(response.body.message,/payment date/);
 assert.equal((await Booking.findById(created.body.booking._id)).bookingDate.toISOString().slice(0,10),day(-2));
});

test('Finance can book a paid day-use hotel on a same-day trip and complete its queue', async () => {
 const trip = await approve(await create({ flightClass: undefined, flightEstimate: 0, startDate: day(2), endDate: day(2) }));
 assert.equal(trip.estimatedCost, 3000); assert.equal(trip.durationNights, 0);
 const before = (await Center.findById(h.center._id)).availableBudget;
 let queue = (await api('get', '/booking/finance/queue', 'Finance')).body.travelRequests;
 assert.deepEqual(queue.find(t => t._id === String(trip._id)).missingBookings, ['Hotel']);
 const invalid = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', { bookingAmount: 3001, ...payment() })).attach('confirmationDocument', photo, 'hotel.png');
 assert.equal(invalid.status, 400); assert.equal(await Booking.countDocuments({ travelRequest: trip._id }), 0);
 const result = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', { bookingAmount: 2500, ...payment() })).attach('confirmationDocument', photo, 'hotel.png');
 assert.equal(result.status, 201, JSON.stringify(result.body)); assert.equal(result.body.booking.paymentStatus, 'Paid');
 assert.equal(result.body.booking.checkInDate, result.body.booking.checkOutDate);
 queue = (await api('get', '/booking/finance/queue', 'Finance')).body.travelRequests;
 assert.equal(queue.some(t => t._id === String(trip._id)), false);
 assert.equal((await Center.findById(h.center._id)).availableBudget, before);
 const duplicate = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', { bookingAmount: 1000, ...payment() })).attach('confirmationDocument', photo, 'hotel.png');
 assert.equal(duplicate.status, 409);
});

test('day-use hotels reject reversed or out-of-trip dates and overlapping overnight bookings', async () => {
 const trip = await approve(await create());
 for (const dates of [{checkInDate:day(3),checkOutDate:day(2)}, {checkInDate:day(5),checkOutDate:day(5)}]) {
  const result = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', { bookingAmount: 1000, ...dates, ...payment() })).attach('confirmationDocument', photo, 'hotel.png');
  assert.equal(result.status, 400, JSON.stringify(result.body));
 }
 await book(trip, 'Hotel');
 const overlap = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', { checkInDate:day(3),checkOutDate:day(3),bookingAmount:1000,...payment() })).attach('confirmationDocument', photo, 'hotel.png');
 assert.equal(overlap.status, 409);
 // A day-use stay on checkout day does not overlap the previous overnight stay.
 const checkout = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', { checkInDate:day(4),checkOutDate:day(4),bookingAmount:1000,...payment() })).attach('confirmationDocument', photo, 'hotel.png');
 assert.equal(checkout.status, 201, JSON.stringify(checkout.body));
});

<<<<<<< HEAD
=======
test('hotel dates are bounded by confirmed outbound arrival and return departure dates', async () => {
 const trip = await approve(await create());
 await book(trip, 'Flight', { bookingAmount: 5000 });
 const returning = await api('post', '/booking/create', 'Finance')
  .field(bookingData(trip, 'Flight', { source: 'DEL', destination: 'BLR', flightNumber: 'CO102', departureDate: day(4) + 'T16:00:00Z', arrivalDate: day(4) + 'T18:00:00Z', bookingAmount: 5000 }))
  .attach('confirmationDocument', photo, 'return.png');
 assert.equal(returning.status, 201, JSON.stringify(returning.body));
 await Trip.updateOne({ _id: trip._id }, { $set: { startDate: new Date(day(1)), endDate: new Date(day(5)) } });
 const beforeOutbound = await api('post', '/booking/create', 'Finance')
  .field(bookingData(trip, 'Hotel', { checkInDate: day(1), checkOutDate: day(4) }))
  .attach('confirmationDocument', photo, 'early-checkin.png');
 assert.equal(beforeOutbound.status, 400);
 assert.match(beforeOutbound.body.message, /Hotel check-in.*outbound flight arrival date/);
 const afterReturn = await api('post', '/booking/create', 'Finance')
  .field(bookingData(trip, 'Hotel', { checkInDate: day(2), checkOutDate: day(5) }))
  .attach('confirmationDocument', photo, 'late-checkout.png');
 assert.equal(afterReturn.status, 400);
 assert.match(afterReturn.body.message, /Hotel check-out.*return flight departure date/);
 const validStay = await api('post', '/booking/create', 'Finance')
  .field(bookingData(trip, 'Hotel', { checkInDate: day(2), checkOutDate: day(4) }))
  .attach('confirmationDocument', photo, 'valid-stay.png');
 assert.equal(validStay.status, 201, JSON.stringify(validStay.body));
});

>>>>>>> 0ff9c8a (updated)
test('Finance saves flight photo, receipt and payment atomically, with only the extra reservation', async () => {
 const trip = await approve(await create());
 const before = (await Center.findById(h.center._id)).availableBudget;
 const result = await api('post', '/booking/create', 'Finance')
  .field(bookingData(trip, 'Flight', { bookingAmount: 12000, ...payment() }))
  .attach('confirmationDocument', photo, 'ticket.png').attach('paymentReceipt', pdf('paid'), 'receipt.pdf');
 assert.equal(result.status, 201, JSON.stringify(result.body));
 const booking = result.body.booking;
 assert.equal(booking.paymentStatus, 'Paid'); assert.equal(booking.status, 'Confirmed');
 assert.equal(booking.paymentVerifiedBy, String(users.Finance._id)); assert.equal(booking.paymentReference, 'CORP-COMBINED');
 assert.equal(booking.history.filter(e => e.action === 'Payment verified').length, 1);
 assert.ok(booking.confirmationDocument.endsWith('.png')); assert.ok(booking.paymentReceipt.endsWith('.pdf'));
 assert.equal(result.body.additionalReservedAmount, 2000);
 assert.equal((await Center.findById(h.center._id)).availableBudget, before - 2000);
 assert.equal(await Audit.countDocuments({ entityId: booking._id, action: 'COMPANY_PAYMENT_VERIFIED' }), 1);
 assert.equal((await Booking.findById(booking._id)).history.filter(e => e.action === 'Payment verified').length, 1);
 assert.equal((await api('get', '/files/' + booking.confirmationDocument)).status, 200);
 assert.equal((await api('get', '/files/' + booking.confirmationDocument, 'OtherEmployee')).status, 403);
 assert.equal((await pay(booking)).status, 409);
 const hotel = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Hotel', payment())).attach('confirmationDocument', pdf('hotel'), 'hotel.pdf');
 assert.equal(hotel.status, 201, JSON.stringify(hotel.body)); assert.equal(hotel.body.booking.paymentStatus, 'Paid');
 assert.equal((await api('get', '/booking/finance/queue', 'Finance')).body.travelRequests.some(t => t._id === String(trip._id)), false);
 assert.equal((await Center.findById(h.center._id)).availableBudget, before - 2000);
});

test('partial or invalid payment details cannot create bookings or alter budgets', async () => {
 const trip = await approve(await create()); const before = await Center.findById(h.center._id);
 const auditCount = await Audit.countDocuments();
 for (const details of [{ paymentReference: 'ONLY-REF' }, { paymentDate: day(0) }, { ...payment(), paymentReference: ' ' },
  { ...payment(), paymentDate: day(1) }, { ...payment(), paymentDate: day(-1) }, { ...payment(), paymentStatus: 'Paid' }]) {
  const result = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Flight', { bookingAmount: 12000, ...details })).attach('confirmationDocument', photo, 'ticket.png');
  assert.equal(result.status, 400, JSON.stringify(result.body));
 }
 assert.equal(await Booking.countDocuments({ travelRequest: trip._id }), 0);
 assert.equal((await Trip.findById(trip._id)).reservedAmount, trip.reservedAmount);
 assert.equal((await Center.findById(h.center._id)).availableBudget, before.availableBudget);
 assert.equal(await Audit.countDocuments(), auditCount);
});

test('existing unpaid booking completes through edit; repeated saves do not record payment twice', async () => {
 const trip = await approve(await create()); const booking = await book(trip);
 const result = await api('put', '/booking/' + booking._id, 'Finance').field({ ...payment(), bookingAmount: 12000 }).attach('confirmationDocument', photo, 'ticket.png');
 assert.equal(result.status, 200, JSON.stringify(result.body)); assert.equal(result.body.booking.paymentStatus, 'Paid');
 const repeat = await api('put', '/booking/' + booking._id, 'Finance').send(payment()); assert.equal(repeat.status, 200);
 assert.equal(await Audit.countDocuments({ entityId: booking._id, action: 'COMPANY_PAYMENT_VERIFIED' }), 1);
 for (const changes of [{ paymentReference: 'CHANGED', paymentDate: day(0) }, { ...payment(), paymentDate: day(-1) }, { bookingAmount: 11000 }]) {
  assert.equal((await api('put', '/booking/' + booking._id, 'Finance').send(changes)).status, 400);
 }
 assert.equal((await Booking.findById(booking._id)).bookingAmount, 12000);
});

test('payment audit failure rolls back the booking and additional reservation together', async () => {
 const trip = await approve(await create()); const before = await Center.findById(h.center._id); const auditCount = await Audit.countDocuments();
 const original = Audit.create;
 Audit.create = async function(docs, ...args) { if (docs.some(d => d.action === 'COMPANY_PAYMENT_VERIFIED')) throw new Error('Audit unavailable'); return original.call(this, docs, ...args); };
 try {
  const result = await api('post', '/booking/create', 'Finance').field(bookingData(trip, 'Flight', { bookingAmount: 12000, ...payment() })).attach('confirmationDocument', photo, 'ticket.png');
  assert.equal(result.status, 500);
 } finally { Audit.create = original; }
 assert.equal(await Booking.countDocuments({ travelRequest: trip._id }), 0);
 assert.equal((await Trip.findById(trip._id)).reservedAmount, trip.reservedAmount);
 const center = await Center.findById(h.center._id); assert.equal(center.availableBudget, before.availableBudget); assert.equal(center.budgetHistory.length, before.budgetHistory.length);
 assert.equal(await Audit.countDocuments(), auditCount);
});
