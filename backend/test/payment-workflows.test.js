const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const h=require('./helpers/company');
const {api,Trip,Center,Booking,Expense,Audit,pdf,day,create,approve,book,bookingData,pay}=h;
before(()=>h.setup('company_payments'),{timeout:600000});
after(h.cleanup);

test('queue supports multiple flight segments, return flights, hotel nights, and both bookings completed',async()=>{
 const trip=await approve(await create({flightEstimate:12000,flightSegmentsExpected:2}));
 const flight=await book(trip,'Flight',{bookingAmount:5000});
 let row=(await api('get','/booking/finance/queue','Finance')).body.travelRequests.find(t=>t._id===String(trip._id));
 assert.equal(row.expectedFlights,2);assert.equal(row.flightCount,1);assert.deepEqual(row.missingBookings,['Flight','Hotel']);
 const back=await book(trip,'Flight',{source:'DEL',destination:'BLR',flightNumber:'CO102',departureDate:day(4)+'T16:00:00Z',arrivalDate:day(4)+'T18:00:00Z',bookingAmount:5000});
 const hotel=await book(trip,'Hotel');
 row=(await api('get','/booking/finance/queue','Finance')).body.travelRequests.find(t=>t._id===String(trip._id));assert.deepEqual(row.missingBookings,[]);assert.equal(row.hotelNights,2);
 for(const b of [flight,back,hotel])assert.equal((await pay(b)).status,200);
 assert.equal((await api('get','/booking/finance/queue','Finance')).body.travelRequests.some(t=>t._id===String(trip._id)),false);
 const extra=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{flightNumber:'CO103',bookingAmount:5001})).attach('confirmationDocument',pdf('extra'),'ticket.pdf');assert.equal(extra.status,400);
});

<<<<<<< HEAD
=======
test('an outbound flight cannot be added after an already-booked return flight',async()=>{
 const sameDay=day(2);
 const trip=await approve(await create({startDate:sameDay,endDate:sameDay}));
 await book(trip,'Flight',{flightNumber:'CO101',departureDate:sameDay+'T08:00:00Z',arrivalDate:sameDay+'T10:00:00Z',bookingAmount:5000});
 const earlyReturn=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{source:'DEL',destination:'BLR',flightNumber:'CO102',departureDate:sameDay+'T09:00:00Z',arrivalDate:sameDay+'T11:00:00Z',bookingAmount:5000})).attach('confirmationDocument',pdf('early return'),'ticket.pdf');
 assert.equal(earlyReturn.status,400);assert.match(earlyReturn.body.message,/Return flight must depart after the outbound flight arrives/);
 await book(trip,'Flight',{source:'DEL',destination:'BLR',flightNumber:'CO102',departureDate:sameDay+'T16:00:00Z',arrivalDate:sameDay+'T18:00:00Z',bookingAmount:5000});
 const returnOnlyTrip=await approve(await create({startDate:sameDay,endDate:sameDay}));
 await book(returnOnlyTrip,'Flight',{source:'DEL',destination:'BLR',flightNumber:'CO104',departureDate:sameDay+'T10:00:00Z',arrivalDate:sameDay+'T11:00:00Z',bookingAmount:5000});
 const lateOutbound=await api('post','/booking/create','Finance').field(bookingData(returnOnlyTrip,'Flight',{flightNumber:'CO105',departureDate:sameDay+'T10:30:00Z',arrivalDate:sameDay+'T11:30:00Z',bookingAmount:5000})).attach('confirmationDocument',pdf('late outbound'),'ticket.pdf');
 assert.equal(lateOutbound.status,400);assert.match(lateOutbound.body.message,/Outbound flight must arrive before the return flight departs/);
});

test('outbound and return flight departure and arrival dates match their approved trip leg',async()=>{
 const trip=await approve(await create());
 const attempts=[
  [{departureDate:day(3)+'T10:00:00Z',arrivalDate:day(3)+'T12:00:00Z'},/Outbound flight departure and arrival/],
  [{departureDate:day(2)+'T10:00:00Z',arrivalDate:day(3)+'T12:00:00Z'},/Outbound flight departure and arrival/],
  [{source:'DEL',destination:'BLR',departureDate:day(3)+'T10:00:00Z',arrivalDate:day(3)+'T12:00:00Z'},/Return flight departure and arrival/],
  [{source:'DEL',destination:'BLR',departureDate:day(4)+'T10:00:00Z',arrivalDate:day(5)+'T12:00:00Z'},/Return flight departure and arrival/]
 ];
 for(const [overrides,message] of attempts){
  const response=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',overrides)).attach('confirmationDocument',pdf('wrong leg date'),'ticket.pdf');
  assert.equal(response.status,400,JSON.stringify(response.body));assert.match(response.body.message,message);
 }
 const departure=new Date(day(2)+'T00:30:00+05:30').toISOString();
 const arrival=new Date(day(2)+'T01:30:00+05:30').toISOString();
 const valid=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{departureDate:departure,arrivalDate:arrival})).attach('confirmationDocument',pdf('outbound local midnight'),'ticket.pdf');
 assert.equal(valid.status,201,JSON.stringify(valid.body));
});

>>>>>>> 0ff9c8a (updated)
test('overlapping hotel dates, duplicate references and amounts above nightly or aggregate limits are rejected',async()=>{
 const trip=await approve(await create());await book(trip,'Hotel');
 const duplicate=await api('post','/booking/create','Finance').field(bookingData(trip,'Hotel',{bookingAmount:1000})).attach('confirmationDocument',pdf('overlap'),'hotel.pdf');assert.equal(duplicate.status,409);
 const another=await approve(await create());
 const high=await api('post','/booking/create','Finance').field(bookingData(another,'Hotel',{bookingAmount:6001})).attach('confirmationDocument',pdf('high'),'hotel.pdf');assert.equal(high.status,400);
});

test('actual flight and hotel costs may exceed estimates; only extra funds are reserved and no automatic release occurs',async()=>{
 const trip=await approve(await create());
 const before=(await Center.findById(h.center._id)).availableBudget;
 const result=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{bookingAmount:12000})).attach('confirmationDocument',pdf('higher fare'),'flight.pdf');
 assert.equal(result.status,201,JSON.stringify(result.body));assert.equal(result.body.additionalReservedAmount,2000);
 const flight=result.body.booking;
 // Keep hotel and food estimates reserved while the flight is being arranged.
 assert.equal((await Trip.findById(trip._id)).reservedAmount,18500);
 const hotel=await book(trip,'Hotel',{bookingAmount:5600});
 assert.equal((await Trip.findById(trip._id)).reservedAmount,19100);
 let update=await api('put','/booking/'+flight._id,'Finance').send({bookingAmount:14000});
 assert.equal(update.status,200,JSON.stringify(update.body));assert.equal(update.body.additionalReservedAmount,2000);
 update=await api('put','/booking/'+flight._id,'Finance').send({bookingAmount:14000});
 assert.equal(update.status,200);assert.equal(update.body.additionalReservedAmount,0);
 update=await api('put','/booking/'+flight._id,'Finance').send({bookingAmount:9000});
 assert.equal(update.status,200);assert.equal(update.body.additionalReservedAmount,0);
 const current=await Trip.findById(trip._id);
 assert.equal(current.flightEstimate,10000);assert.equal(current.hotelNightlyRate,2500);assert.equal(current.estimatedCost,16500);assert.equal(current.reservedAmount,21100);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before-4600);
 for(const booking of [flight,hotel])assert.equal((await pay(booking)).status,200);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before-4600);
 await Trip.updateOne({_id:trip._id},{$set:{startDate:new Date(day(-4)),endDate:new Date(day(-2))}});
 const settled=await api('patch','/travelRequest/'+trip._id+'/reconcile','Finance');
 assert.equal(settled.status,410);assert.equal((await Trip.findById(trip._id)).reconciled,false);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before-4600);
});

test('a cheaper hotel can cover airfare above its estimate without an additional deduction',async()=>{
 const trip=await approve(await create());const before=(await Center.findById(h.center._id)).availableBudget;
 await book(trip,'Hotel',{bookingAmount:2000});await book(trip,'Flight',{bookingAmount:12000});
 assert.equal((await Trip.findById(trip._id)).reservedAmount,16500);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before);
});

test('insufficient additional funds reject the booking without changing records, reservation or audit',async()=>{
 const trip=await approve(await create());const before=await Center.findById(h.center._id);
 await Center.updateOne({_id:before._id},{$set:{availableBudget:100}});
 const auditCount=await Audit.countDocuments();
 try{
  const result=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{bookingAmount:12000})).attach('confirmationDocument',pdf('insufficient funds'),'ticket.pdf');
  assert.equal(result.status,400,JSON.stringify(result.body));assert.match(result.body.message,/Insufficient available Department Cost Center budget/);
  assert.equal(await Booking.countDocuments({travelRequest:trip._id}),0);
  const current=await Trip.findById(trip._id);assert.equal(current.reservedAmount,16500);assert.equal(current.financialVersion,trip.financialVersion);
  const center=await Center.findById(before._id);assert.equal(center.availableBudget,100);assert.equal(center.budgetHistory.length,before.budgetHistory.length);
  assert.equal(await Audit.countDocuments(),auditCount);
 }finally{await Center.updateOne({_id:before._id},{$set:{availableBudget:before.availableBudget}});}
});

test('booking audit failure rolls back an additional reservation together with the booking',async()=>{
 const trip=await approve(await create());const before=await Center.findById(h.center._id);const auditCount=await Audit.countDocuments();const original=Audit.create;
 Audit.create=async function(docs,...args){if(docs.some(d=>d.action==='BOOKING_CREATED'))throw new Error('Audit unavailable');return original.call(this,docs,...args);};
 try{
  const result=await api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{bookingAmount:12000})).attach('confirmationDocument',pdf('audit rollback'),'ticket.pdf');
  assert.equal(result.status,500);
 }finally{Audit.create=original;}
 assert.equal(await Booking.countDocuments({travelRequest:trip._id}),0);
 const current=await Trip.findById(trip._id);assert.equal(current.reservedAmount,16500);assert.equal(current.financialVersion,trip.financialVersion);
 const center=await Center.findById(before._id);assert.equal(center.availableBudget,before.availableBudget);assert.equal(center.budgetHistory.length,before.budgetHistory.length);
 assert.equal(await Audit.countDocuments(),auditCount);
});

test('concurrent Finance price updates reserve the additional amount only once',async()=>{
 const trip=await approve(await create());const booking=await book(trip);const before=await Center.findById(h.center._id);
 const results=await Promise.all(['Finance','Finance'].map(role=>api('put','/booking/'+booking._id,role).send({bookingAmount:12000})));
 assert.deepEqual(results.map(r=>r.status),[200,200],JSON.stringify(results.map(r=>r.body)));
 assert.deepEqual(results.map(r=>r.body.additionalReservedAmount).sort((a,b)=>a-b),[0,2000]);
 assert.equal((await Booking.findById(booking._id)).bookingAmount,12000);assert.equal((await Trip.findById(trip._id)).reservedAmount,18500);
 const center=await Center.findById(before._id);assert.equal(center.availableBudget,before.availableBudget-2000);assert.equal(center.budgetHistory.length,before.budgetHistory.length+1);
});

test('concurrent additional reservations on different trips cannot overdraw their shared department budget',async()=>{
 const trips=[await approve(await create()),await approve(await create())];const before=await Center.findById(h.center._id);
 await Center.updateOne({_id:before._id},{$set:{availableBudget:2500}});
 try{
  const results=await Promise.all(trips.map((trip,i)=>api('post','/booking/create','Finance').field(bookingData(trip,'Flight',{bookingAmount:12000})).attach('confirmationDocument',pdf('concurrent '+i),'ticket.pdf')));
  assert.deepEqual(results.map(r=>r.status).sort(),[201,400],JSON.stringify(results.map(r=>r.body)));
  const center=await Center.findById(before._id);assert.equal(center.availableBudget,500);assert.equal(center.budgetHistory.length,before.budgetHistory.length+1);
  const stored=await Trip.find({_id:{$in:trips.map(t=>t._id)}});assert.deepEqual(stored.map(t=>t.reservedAmount).sort((a,b)=>a-b),[16500,18500]);
  assert.equal(await Booking.countDocuments({travelRequest:{$in:trips.map(t=>t._id)}}),1);
 }finally{await Center.updateOne({_id:before._id},{$set:{availableBudget:before.availableBudget-2000}});}
});

test('cancellation preserves the payment until Finance reconciles refund evidence; retained cost remains reported',async()=>{
 const trip=await approve(await create({hotelNightlyRate:0,dailyPerDiem:0}));const b=await book(trip);assert.equal((await pay(b)).status,200);
 const before=(await Center.findById(h.center._id)).availableBudget;
 const result=await api('patch','/booking/'+b._id+'/cancel','Finance').field('reason','Meeting cancelled').attach('cancellationDocument',pdf('provider cancellation'),'cancellation.pdf');
 assert.equal(result.status,200);assert.equal(result.body.booking.paymentStatus,'Paid');assert.equal((await Center.findById(h.center._id)).availableBudget,before);
 assert.equal((await api('patch','/booking/'+b._id+'/cancellation-reconcile').send({retainedAmount:1500,remarks:'Not authorized'})).status,403);
 assert.equal((await api('patch','/booking/'+b._id+'/cancellation-reconcile','Finance').send({retainedAmount:1500,remarks:'Provider verified'})).status,400);
 const reconciled=await api('patch','/booking/'+b._id+'/cancellation-reconcile','Finance').send({retainedAmount:1500,remarks:'Refund received',refundDate:day(0),refundReference:'REFUND-6500'});
 assert.equal(reconciled.status,200,JSON.stringify(reconciled.body));assert.equal(reconciled.body.booking.refundAmount,6500);assert.equal(reconciled.body.booking.paymentStatus,'Refunded');
 assert.equal((await api('patch','/booking/'+b._id+'/cancellation-reconcile','Finance').send({retainedAmount:0,remarks:'Again'})).status,409);
 await Trip.updateOne({_id:trip._id},{$set:{startDate:new Date(day(-4)),endDate:new Date(day(-2))}});
 const closed=await api('patch','/travelRequest/'+trip._id+'/reconcile','Finance');assert.equal(closed.status,410);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before);
 assert.equal((await api('get','/dashboard/reports','Finance')).status,403);
 const report=(await api('get','/dashboard/reports','Admin')).body;
 assert.ok(report.expensesByCategory.some(row=>row._id==='Flight'&&row.totalAmount>=1500));
});

test('unpaid cancellations cannot invent retained costs or refunds',async()=>{
 const trip=await approve(await create({hotelNightlyRate:0,dailyPerDiem:0}));const b=await book(trip);
 await api('patch','/booking/'+b._id+'/cancel','Finance').field('reason','No charge').attach('cancellationDocument',pdf('no-charge'),'cancel.pdf');
 assert.equal((await api('patch','/booking/'+b._id+'/payment','Finance').send({paymentDate:day(0),paymentReference:'LATE'})).status,409);
 assert.equal((await api('patch','/booking/'+b._id+'/cancellation-reconcile','Finance').send({retainedAmount:1,remarks:'Unverified charge'})).status,400);
 const ok=await api('patch','/booking/'+b._id+'/cancellation-reconcile','Finance').send({retainedAmount:0,remarks:'No company funds were charged'});assert.equal(ok.status,200);assert.equal(ok.body.booking.refundAmount,0);
});

test('audit failure rolls back a company payment and leaves the booking pending',async()=>{
 const trip=await approve(await create({hotelNightlyRate:0,dailyPerDiem:0}));const b=await book(trip);const original=Audit.create;
 Audit.create=async function(docs,...args){if(docs.some(d=>d.action==='COMPANY_PAYMENT_VERIFIED'))throw new Error('Audit unavailable');return original.call(this,docs,...args);};
 try{assert.equal((await pay(b)).status,500);}finally{Audit.create=original;}
 assert.equal((await Booking.findById(b._id)).paymentStatus,'Pending');
 assert.equal((await pay(b)).status,200);
});

test('company expense approval is serialized against other costs and cannot overspend a reservation',async()=>{
 const trip=await approve(await create({flightEstimate:0,hotelNightlyRate:0,dailyPerDiem:500}));
 const created=[];
 for(let i=0;i<2;i++){
  const result=await api('post','/expense/create','Finance').field({travelRequest:String(trip._id),expenseCategory:'Other',expenseDate:day(0),amount:1000,description:'Company conference cost '+i,paymentMethod:'Central Billing'}).attach('receipt',pdf('cost-'+i),'cost.pdf');
  assert.equal(result.status,201,JSON.stringify(result.body));created.push(result.body.expense);
 }
 const reviewed=await Promise.all(created.map((e,i)=>api('patch','/expense/'+e._id+'/approve','Finance').send({})));
 assert.equal(reviewed.filter(r=>r.status===200).length,1,JSON.stringify(reviewed.map(r=>r.body)));
 assert.equal(await Expense.countDocuments({travelRequest:trip._id,status:'Approved'}),1);
});
