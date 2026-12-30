const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/company');
const { api, users, User, Trip, day, create, approve, travelData } = h;
let soon, later, other;
before(() => h.setup('upcoming_travel'), { timeout: 600000 });
after(h.cleanup);

test('upcoming travel is approved, chronological and scoped to employee/team or organization', async () => {
 later = await approve(await create({ startDate: day(5), endDate: day(6) }));
 soon = await approve(await create({ startDate: day(2), endDate: day(3) }));
 await User.updateOne({ _id: users.OtherEmployee._id }, { $set: { reportingManager: users.OtherManager._id } });
 const result = await api('post', '/travelRequest/create/' + users.OtherManager._id + '/' + h.center._id, 'OtherEmployee')
  .send(travelData({ startDate: day(3), endDate: day(4) }));
 assert.equal(result.status, 201, JSON.stringify(result.body)); other = result.body.travelRequest;
 for (const role of ['OtherManager', 'Finance']) {
  if(role==='Finance')assert.equal((await api('patch','/travelRequest/'+other._id+'/claim',role)).status,200);
  assert.equal((await api('patch', '/travelRequest/' + other._id + '/review', role).send({ action: 'Approve' })).status, 200);
 }
 await create({ startDate: day(1), endDate: day(2) }); // Pending, not eligible.
 // Simulate existing historical/inconsistent records without changing live data.
 const base = { ...later, _id: undefined, __v: undefined };
 await Trip.create({ ...base, billingType: 'Employee' });
 await Trip.create({ ...base, status: 'Cancelled' });
 await Trip.create({ ...base, status: 'Rejected' });
 await Trip.create({ ...base, managerStatus: 'Pending' });
 await Trip.create({ ...base, financeStatus: 'Pending' });
 await Trip.create({ ...base, startDate: new Date(day(-4)), endDate: new Date(day(-2)) });
 for (const role of ['Employee', 'Manager', 'OtherEmployee', 'OtherManager', 'Admin', 'Finance']) {
  const response = await api('get', '/dashboard', role);
  assert.equal(response.status, 200, JSON.stringify(response.body));
  const expected = ['Admin', 'Finance'].includes(role) ? [soon._id, other._id, later._id] :
   role.startsWith('Other') ? [other._id] : [soon._id, later._id];
  assert.deepEqual(response.body.upcomingTravel.map(t => t._id), expected.map(String), role);
  for (const trip of response.body.upcomingTravel) {
   assert.ok(trip.requestedBy.name); assert.ok(trip.purpose); assert.ok(trip.startDate); assert.ok(trip.endDate);
   assert.equal(trip.status, 'Approved'); assert.equal(trip.managerStatus, 'Approved'); assert.equal(trip.financeStatus, 'Approved');
  }
  assert.equal(Object.keys(response.body.kpis).length, 5);
 }
});

test('upcoming travel is limited to the next five departures and keeps today eligible', async () => {
 const { today } = require('../src/utils/validation');
 const todayTrip = await approve(await create({ startDate: today(), endDate: day(2) }));
 const extra = [];
 for (let n = 10; n < 15; n++) extra.push(await approve(await create({ startDate: day(n), endDate: day(n + 1) })));
 const result = await api('get', '/dashboard');
 assert.equal(result.status, 200);
 assert.deepEqual(result.body.upcomingTravel.map(t => t._id), [todayTrip._id, soon._id, later._id, extra[0]._id, extra[1]._id].map(String));
 assert.equal(result.body.kpis.upcomingTrips, 8);
});

test('employees and managers with no upcoming assigned travel receive an empty list', async () => {
 await Trip.updateOne({ _id: other._id }, { $set: { startDate: new Date(day(-4)), endDate: new Date(day(-2)) } });
 for (const role of ['OtherEmployee', 'OtherManager']) {
  const response = await api('get', '/dashboard', role);
  assert.equal(response.status, 200); assert.deepEqual(response.body.upcomingTravel, []);
 }
});
