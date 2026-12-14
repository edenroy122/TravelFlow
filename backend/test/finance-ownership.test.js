const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/company');
const { api, users, Trip, Center, Booking, Expense, User, Audit, create, approve, book, bookingData, pay, pdf, day } = h;
before(() => h.setup('finance_ownership'), { timeout: 600000 });
after(h.cleanup);
const claim = (trip, role = 'Finance') => api('patch', '/travelRequest/' + trip._id + '/claim', role);
const transfer = (trip, target = 'OtherFinance', previous = 'Finance', extra = {}) =>
 api('patch', '/travelRequest/' + trip._id + '/finance-assignment', 'Admin').send({ financeUserId: String(users[target]._id), expectedOwner: previous ? String(users[previous]._id) : '', reason: 'Covering the travel queue', ...extra });
const ready = async () => {
 const trip = await create();
 assert.equal((await api('patch', '/travelRequest/' + trip._id + '/review', 'Manager').send({ action: 'Approve' })).status, 200);
 return trip;
};

test('frontend owner checks support both login and refreshed profile identifiers', async () => {
 const { isFinanceOwner }=await import('../../frontend/src/utils/financeOwnership.js');
 const id=String(users.Finance._id);const trip={financeOwner:{_id:id,name:'Finance'}};
 assert.equal(isFinanceOwner(trip,{id,role:'Finance'}),true);assert.equal(isFinanceOwner(trip,{_id:id,role:'Finance'}),true);
 assert.equal(isFinanceOwner(trip,{id:String(users.OtherFinance._id),role:'Finance'}),false);
 assert.equal(isFinanceOwner(trip,{id,role:'Employee'}),false);assert.equal(isFinanceOwner({}, {id,role:'Finance'}),false);
});

test('only Finance can claim; simultaneous claims have one owner and no financial effects', async () => {
 const trip = await ready(); const center = await Center.findById(h.center._id);
 for (const role of ['Employee','Manager','Admin']) assert.equal((await claim(trip,role)).status,403);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','Finance').send({action:'Approve'})).status,409);
 const results = await Promise.all(['Finance','OtherFinance'].map(role=>claim(trip,role)));
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const winner = results[0].status===200 ? 'Finance' : 'OtherFinance'; const loser = winner==='Finance'?'OtherFinance':'Finance';
 const owned = await Trip.findById(trip._id); assert.equal(String(owned.financeOwner),String(users[winner]._id));
 assert.equal(await Audit.countDocuments({entityId:trip._id,action:'FINANCE_REQUEST_CLAIMED'}),1);
 assert.equal((await claim(trip,winner)).status,200);
 assert.equal(await Audit.countDocuments({entityId:trip._id,action:'FINANCE_REQUEST_CLAIMED'}),1);
 assert.deepEqual((await Center.findById(h.center._id)).toObject(),center.toObject());
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review',loser).send({action:'Reject',remarks:'Not my request'})).status,403);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review',winner).send({action:'Approve'})).status,200);
 assert.equal((await Center.findById(h.center._id)).availableBudget,center.availableBudget-16500);
});

test('non-owners cannot change bookings, payment, cancellation, refunds or company expenses', async () => {
 const trip = await approve(await create()); const booking = await book(trip);
 const expense = await api('post','/expense/create','Finance').field({travelRequest:String(trip._id),expenseCategory:'Other',expenseDate:day(0),amount:100,description:'Company conference fee',paymentMethod:'Corporate Card'}).attach('receipt',pdf('fee'),'fee.pdf');
 assert.equal(expense.status,201,JSON.stringify(expense.body));
 const beforeTrip = await Trip.findById(trip._id); const center = await Center.findById(h.center._id); const auditCount = await Audit.countDocuments();
 const attempts = [
  api('post','/booking/create','OtherFinance').field(bookingData(trip)).attach('confirmationDocument',pdf('other'),'other.pdf'),
  api('put','/booking/'+booking._id,'OtherFinance').send({remarks:'Wrong owner'}),
  pay(booking,'OtherFinance'),
  api('patch','/booking/'+booking._id+'/cancel','OtherFinance').send({reason:'Wrong owner'}),
  api('patch','/booking/'+booking._id+'/cancellation-reconcile','OtherFinance').send({remarks:'Wrong owner',retainedAmount:0}),
  api('post','/expense/create','OtherFinance').field({travelRequest:String(trip._id),expenseCategory:'Other',expenseDate:day(0),amount:100,description:'Wrong owner',paymentMethod:'Corporate Card'}).attach('receipt',pdf('other fee'),'other.pdf'),
  api('patch','/expense/'+expense.body.expense._id+'/approve','OtherFinance').send({}),
  api('patch','/expense/'+expense.body.expense._id+'/reject','OtherFinance').send({remarks:'Wrong owner'})
 ];
 for (const attempt of attempts) { const result=await attempt; assert.equal(result.status,403,JSON.stringify(result.body)); }
 assert.deepEqual((await Trip.findById(trip._id)).toObject(),beforeTrip.toObject());
 assert.deepEqual((await Center.findById(h.center._id)).toObject(),center.toObject());
 assert.equal(await Audit.countDocuments(),auditCount); assert.equal((await Booking.findById(booking._id)).paymentStatus,'Pending');
 assert.equal((await Expense.findById(expense.body.expense._id)).status,'Submitted');
});

test('Admin reassignment changes responsibility, not approvals/payments/balances; stale transfers fail', async () => {
 const trip = await approve(await create()); const booking = await book(trip); assert.equal((await pay(booking)).status,200);
 const center = await Center.findById(h.center._id); const paid = await Booking.findById(booking._id);
 for (const role of ['Finance','OtherFinance','Manager','Employee']) {
  assert.equal((await api('patch','/travelRequest/'+trip._id+'/finance-assignment',role).send({financeUserId:String(users.OtherFinance._id),expectedOwner:String(users.Finance._id),reason:'Unauthorized'})).status,403);
 }
 assert.equal((await transfer(trip,'Employee')).status,400);
 assert.equal((await transfer(trip,'OtherFinance','Finance',{reason:''})).status,400);
 await User.updateOne({_id:users.OtherFinance._id},{$set:{status:'Inactive'}});
 assert.equal((await transfer(trip)).status,400);
 await User.updateOne({_id:users.OtherFinance._id},{$set:{status:'Active'}});
 const assigned = await transfer(trip); assert.equal(assigned.status,200,JSON.stringify(assigned.body));
 assert.equal(assigned.body.travelRequest.financeOwner.name,'OtherFinance');
 assert.equal(assigned.body.travelRequest.financeReviewedBy,String(users.Finance._id));
 assert.equal(assigned.body.travelRequest.reservedAmount,trip.reservedAmount);
 assert.deepEqual((await Center.findById(h.center._id)).toObject(),center.toObject());
 assert.deepEqual((await Booking.findById(booking._id)).toObject(),paid.toObject());
 assert.equal((await transfer(trip,'Finance','Finance')).status,409);
 assert.equal((await api('put','/booking/'+booking._id,'Finance').send({remarks:'Former owner'})).status,403);
 assert.equal((await api('put','/booking/'+booking._id,'OtherFinance').send({remarks:'New owner'})).status,200);
 assert.equal((await api('put','/booking/'+booking._id,'OtherFinance').send({bookingAmount:1})).status,400);
 assert.equal(await Audit.countDocuments({entityId:trip._id,action:'FINANCE_REQUEST_REASSIGNED'}),1);
});

test('claim and reassignment audit failures roll back ownership and financial version', async () => {
 const trip = await ready(); const original = Audit.create;
 for (const action of ['FINANCE_REQUEST_CLAIMED','FINANCE_REQUEST_REASSIGNED']) {
  if(action==='FINANCE_REQUEST_REASSIGNED')assert.equal((await claim(trip)).status,200);
  const beforeTrip=await Trip.findById(trip._id); const audits=await Audit.countDocuments();
  Audit.create=async function(docs,...args){if(docs.some(d=>d.action===action))throw new Error('Audit unavailable');return original.call(this,docs,...args);};
  try { assert.equal((await (action==='FINANCE_REQUEST_CLAIMED'?claim(trip):transfer(trip))).status,500); }
  finally { Audit.create=original; }
  assert.deepEqual((await Trip.findById(trip._id)).toObject(),beforeTrip.toObject()); assert.equal(await Audit.countDocuments(),audits);
 }
});

test('claiming or reassigning historical, closed, unapproved or rejected trips is blocked', async () => {
 const pending=await create(); assert.equal((await claim(pending)).status,409);
 const trip=await approve(await create());
 for(const values of [{billingType:'Employee'},{reconciled:true},{status:'Rejected',financeStatus:'Rejected'},{status:'Cancelled'}]){
  const fixture=await Trip.create({...trip,_id:undefined,__v:undefined,financeOwner:null,...values});
  assert.equal((await claim(fixture)).status,409); assert.equal((await transfer(fixture,'OtherFinance','')).status,409);
  assert.equal((await Trip.findById(fixture._id)).financeOwner,null);
 }
});

test('only the owner can reject and an audit failure leaves the approval stage unchanged', async () => {
 const trip=await ready();assert.equal((await claim(trip)).status,200);
 const center=await Center.findById(h.center._id);const original=Audit.create;
 Audit.create=async function(docs,...args){if(docs.some(d=>d.action==='TRAVEL_REQUEST_FINANCE_REJECTED'))throw new Error('Audit unavailable');return original.call(this,docs,...args);};
 try{assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','Finance').send({action:'Reject',remarks:'Budget not justified'})).status,500);}
 finally{Audit.create=original;}
 assert.equal((await Trip.findById(trip._id)).status,'Pending');assert.equal((await Trip.findById(trip._id)).financeStatus,'Pending');
 const rejected=await api('patch','/travelRequest/'+trip._id+'/review','Finance').send({action:'Reject',remarks:'Budget not justified'});
 assert.equal(rejected.status,200,JSON.stringify(rejected.body));assert.equal(rejected.body.travelRequest.financeStatus,'Rejected');
 assert.deepEqual((await Center.findById(h.center._id)).toObject(),center.toObject());
 assert.equal(await Audit.countDocuments({entityId:trip._id,action:'TRAVEL_REQUEST_FINANCE_REJECTED'}),1);
});

test('reassignment racing a booking is serialized and former owner cannot continue afterward', async () => {
 const trip=await approve(await create()); const center=await Center.findById(h.center._id);
 const [booking,assignment]=await Promise.all([
  api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{bookingAmount:12000})).attach('confirmationDocument',pdf('racing booking'),'ticket.pdf'), transfer(trip)
 ]);
 assert.equal(assignment.status,200,JSON.stringify(assignment.body)); assert.ok([201,403].includes(booking.status),JSON.stringify(booking.body));
 assert.equal(String((await Trip.findById(trip._id)).financeOwner),String(users.OtherFinance._id));
 assert.equal((await Center.findById(h.center._id)).availableBudget,center.availableBudget-(booking.status===201?2000:0));
 assert.equal(await Booking.countDocuments({travelRequest:trip._id}),booking.status===201?1:0);
 assert.equal((await api('post','/booking/create','Finance').field(bookingData(trip)).attach('confirmationDocument',pdf('after transfer'),'ticket.pdf')).status,403);
});
