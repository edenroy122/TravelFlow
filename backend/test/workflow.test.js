const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const h=require('./helpers/company');
const {api,users,tokens,User,Trip,Center,Policy,Booking,Expense,Audit,Claim,day,pdf,create,approve,book,bookingData,pay}=h;
let trip,flight,hotel,foodTrip;
before(()=>h.setup('company_workflow'),{timeout:600000});
after(h.cleanup);

test('authentication, account configuration and role boundaries stay intact',async()=>{
 const login=await request(h.app).post('/api/auth/login').send({email:users.Employee.email,password:h.password});assert.equal(login.status,200);
 assert.equal((await request(h.app).get('/api/travelRequest/my')).status,401);
 assert.equal((await api('get','/user/getAllUser')).status,403);
 assert.equal((await api('get','/user/getAllUser','Admin')).status,200);
 const created=await api('post','/user/createUser','Admin').send({name:'New Employee',email:'new@company.example',department:'IT',role:'Employee',reportingManager:String(users.Manager._id),policyTier:'Tier 3',password:h.password});
 assert.equal(created.status,201,JSON.stringify(created.body));assert.equal(created.body.user.mustChangePassword,true);
 assert.equal((await api('post','/user/createUser','Admin').send({name:'No manager',email:'no-manager@company.example',department:'IT',role:'Employee'})).status,400);
 assert.equal((await api('post','/auth/change-password').send({oldPassword:h.password,newPassword:'weak'})).status,400);
});

test('new requests default to Company and enforce assignment, dates, authorization and policy',async()=>{
 const root='/travelRequest/create/'+users.Manager._id+'/'+h.center._id;
 for(const overrides of [{billingType:'Employee'},{source:'123'},{destination:'BLR'},{startDate:day(-1)},{endDate:day(1)},{flightEstimate:15001},{flightClass:'Business'},{purpose:' '},{flightSegmentsExpected:1.5},{travelCategory:'Invalid'},{travelCategory:undefined},{preferredFlightTime:'Invalid time'}]) {
  const response=await api('post',root).send(h.travelData(overrides));assert.equal(response.status,400,JSON.stringify(response.body));
 }
 assert.equal((await api('post','/travelRequest/create/'+users.OtherManager._id+'/'+h.center._id).send(h.travelData())).status,403);
 for(const role of ['Manager','Finance','Admin']) assert.equal((await api('post',root,role).send(h.travelData())).status,403);
 const unauthorized=await Center.create({code:'SALES-ONLY',name:'Sales',department:'Sales',totalBudget:20000,availableBudget:20000});
 assert.equal((await api('post','/travelRequest/create/'+users.Manager._id+'/'+unauthorized._id).send(h.travelData())).status,403);
 const response=await api('post',root).send(h.travelData({requestedBy:String(users.OtherEmployee._id),role:'Finance'}));
 assert.equal(response.status,201,JSON.stringify(response.body));trip=response.body.travelRequest;
 assert.equal(trip.billingType,'Company');assert.equal(trip.requestedBy,String(users.Employee._id));assert.equal(trip.reservedAmount,0);
 const edited=await api('put','/travelRequest/'+trip._id).send({purpose:'Updated company workshop'});assert.equal(edited.status,200);
 assert.equal((await api('put','/travelRequest/'+trip._id).send({billingType:'Employee'})).status,400);
});

test('trip title, category and dropdown preferences persist through create/edit; old preferences remain readable',async()=>{
 const pending=await create({purpose:'Customer rollout workshop',travelCategory:'Project Work',flightSeatPreference:'Middle',preferredFlightTime:'Morning'});
 assert.equal(pending.travelCategory,'Project Work');assert.equal(pending.purpose,'Customer rollout workshop');assert.equal(pending.flightSeatPreference,'Middle');assert.equal(pending.preferredFlightTime,'Morning');
 const changed=await api('put','/travelRequest/'+pending._id).send({purpose:'Updated workshop title',travelCategory:'Training',preferredFlightTime:'Afternoon'});
 assert.equal(changed.status,200,JSON.stringify(changed.body));assert.equal(changed.body.travelRequest.travelCategory,'Training');assert.equal(changed.body.travelRequest.preferredFlightTime,'Afternoon');
 // Legacy free-text preferences can be retained unchanged, not silently replaced with a default.
 await Trip.updateOne({_id:pending._id},{$set:{preferredFlightTime:'08:30–10:00'}}, {runValidators:false});
 const preserved=await api('put','/travelRequest/'+pending._id).send({purpose:'Preserve existing preference'});
 assert.equal(preserved.status,200,JSON.stringify(preserved.body));assert.equal(preserved.body.travelRequest.preferredFlightTime,'08:30–10:00');
 assert.equal((await api('put','/travelRequest/'+pending._id).send({preferredFlightTime:'Unlisted new time'})).status,400);
});

test('only assigned Manager reviews; Finance approval is separate and reserves the estimate once under concurrency',async()=>{
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','Finance').send({action:'Approve'})).status,409);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','OtherManager').send({action:'Approve'})).status,400);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review').send({action:'Approve'})).status,403);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','Manager').send({action:'Reject'})).status,400);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','Manager').send({action:'Approve',remarks:'Required for customer visit'})).status,200);
 const before=(await Center.findById(h.center._id)).availableBudget;
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/claim','Finance')).status,200);
 const results=await Promise.all(['Finance','OtherFinance'].map(role=>api('patch','/travelRequest/'+trip._id+'/review',role).send({action:'Approve'})));
 assert.deepEqual(results.map(r=>r.status).sort(),[200,403]);
 trip=(await Trip.findById(trip._id)).toObject();assert.equal(trip.reservedAmount,16500);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before-16500);
 assert.equal((await api('get','/booking/finance/queue','Finance')).body.travelRequests[0]._id,String(trip._id));
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/review','Finance').send({action:'Approve'})).status,409);
});

test('employee and Admin cannot create or modify bookings; Finance cannot book a pending or inactive-employee request',async()=>{
 for(const role of ['Employee','OtherEmployee','Admin','Manager']) assert.equal((await api('post','/booking/create',role).send(bookingData(trip))).status,403);
 const pending=await create();assert.equal((await api('post','/booking/create','Finance').send(bookingData(pending))).status,400);
 await User.updateOne({_id:users.Employee._id},{$set:{status:'Inactive'}});
 assert.equal((await api('post','/booking/create','Finance').send(bookingData(trip))).status,400);
 await User.updateOne({_id:users.Employee._id},{$set:{status:'Active'}});
});

test('Finance records flight and hotel confirmations; the queue tracks partial completion and does not deduct again',async()=>{
 const before=(await Center.findById(h.center._id)).availableBudget;
 flight=await book(trip);
 assert.equal(flight.bookedBy,String(users.Finance._id));assert.equal(flight.paymentStatus,'Pending');assert.equal(flight.bookingStatus,'Confirmed');
 let queue=await api('get','/booking/finance/queue','Finance');assert.deepEqual(queue.body.travelRequests.find(t=>t._id===String(trip._id)).missingBookings,['Hotel']);
 hotel=await book(trip,'Hotel',{paymentMethod:'Central Billing'});
 queue=await api('get','/booking/finance/queue','Finance');const progress=queue.body.travelRequests.find(t=>t._id===String(trip._id));assert.deepEqual(progress.missingBookings,[]);assert.equal(progress.pendingPayments,2);
 assert.equal((await Center.findById(h.center._id)).availableBudget,before);
 assert.equal(await Claim.countDocuments(),0);
});

test('booking dates, classes, category totals, duplicate records, required tickets and payment instruments are enforced',async()=>{
 const other=await approve(await create());
 for(const values of [{flightClass:'Business'},{bookingAmount:15001},{departureDate:day(1)+'T08:00:00Z'},{arrivalDate:day(2)+'T07:00:00Z'},{paymentMethod:'Personal Card'},{paymentMethod:'Other'},{paymentStatus:'Paid'},{cardNumber:'4111111111111111'}]) {
  const response=await api('post','/booking/create','Finance').field(bookingData(other,'Flight',values)).attach('confirmationDocument',pdf('invalid'),'ticket.pdf');assert.equal(response.status,400,JSON.stringify(response.body));
 }
 assert.equal((await api('post','/booking/create','Finance').send(bookingData(other))).status,400);
 assert.equal((await api('post','/booking/create','Finance').field(bookingData(other)).attach('confirmationDocument',pdf('disguised photo'),'ticket.png')).status,400);
 assert.equal((await api('post','/booking/create','Finance').field(bookingData(trip)).attach('confirmationDocument',pdf('duplicate'),'ticket.pdf')).status,409);
 const allowed=await book(other,'Flight',{paymentMethod:'Other',paymentArrangement:'Authorized travel agency corporate invoice'});assert.equal(allowed.paymentMethod,'Other');
});

test('employees see only their own confirmations and cannot alter company bookings or payments',async()=>{
 const mine=await api('get','/booking/my');assert.ok(mine.body.bookings.some(b=>b._id===flight._id));
 assert.equal((await api('get','/files/'+flight.confirmationDocument)).status,200);
 assert.equal((await api('get','/booking/'+flight._id,'OtherEmployee')).status,403);
 assert.equal((await api('get','/files/'+flight.confirmationDocument,'OtherEmployee')).status,403);
 for(const method of ['put','delete']) assert.ok([403,404].includes((await api(method,'/booking/'+flight._id).send({bookingAmount:1})).status));
 assert.equal((await api('patch','/booking/'+flight._id+'/cancel').send({reason:'Employee cannot cancel'})).status,403);
 assert.equal((await api('patch','/booking/'+flight._id+'/payment').send({paymentDate:day(0),paymentReference:'FORGED'})).status,403);
 assert.equal((await api('get','/booking/all','Admin')).status,200);
});

test('Finance alone verifies actual payment; missing references fail and concurrent payment records succeed once',async()=>{
 assert.equal((await api('patch','/booking/'+flight._id+'/payment','Finance').send({paymentDate:day(0)})).status,400);
 const results=await Promise.all(['Finance','Finance'].map(role=>pay(flight,role)));assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 assert.equal((await pay(hotel)).status,200);
 assert.equal((await api('put','/booking/'+flight._id,'Finance').send({bookingAmount:1})).status,400);
 const progress=(await api('get','/booking/finance/queue','Finance')).body.travelRequests.find(t=>t._id===String(trip._id));assert.equal(progress,undefined);
});

test('Finance records actual food and advance/prepaid-funded transport with receipts; employees cannot submit expenses',async()=>{
 foodTrip=await approve(await create({flightEstimate:0,hotelNightlyRate:0,dailyPerDiem:500}));
 await Trip.updateOne({_id:foodTrip._id},{$set:{startDate:new Date(day(-1)),endDate:new Date(day(1))}});
 for(const [category,amount,fundingType,reference] of [['Food',500,'Prepaid Arrangement','MEAL-VOUCHERS'],['Local Transport',500,'Company Advance','ADVANCE-ISSUED-001']]) {
  const values={travelRequest:String(foodTrip._id),expenseCategory:category,expenseDate:day(0),amount,description:'Actual '+category,paymentMethod:'Other',paymentArrangement:'Authorized company-funded arrangement',fundingType,fundingReference:reference};
  assert.equal((await api('post','/expense/create').field(values).attach('receipt',pdf(category),'receipt.pdf')).status,403);
  const created=await api('post','/expense/create','Finance').field(values).attach('receipt',pdf(category),'receipt.pdf');assert.equal(created.status,201,JSON.stringify(created.body));
  const e=created.body.expense;assert.equal(e.paymentMethod,'Company Paid');assert.equal(e.recordedBy,String(users.Finance._id));
  assert.equal((await api('patch','/expense/'+e._id+'/approve','Finance').send({})).status,200);
  assert.equal((await api('post','/expense/create','Finance').field(values).attach('receipt',pdf(category),'receipt.pdf')).status,409);
 }
 const created=await api('post','/expense/create','Finance').field({travelRequest:String(foodTrip._id),expenseCategory:'Food',expenseDate:day(0),amount:1,description:'Above daily limit',paymentMethod:'Corporate Card'}).attach('receipt',pdf('extra food'),'receipt.pdf');
 assert.equal(created.status,201);
 assert.equal((await api('patch','/expense/'+created.body.expense._id+'/approve','Finance').send({})).status,400);
 assert.equal((await api('patch','/expense/'+created.body.expense._id+'/reject','Finance').send({remarks:'Daily allowance already used'})).status,200);
 assert.equal(await Claim.countDocuments(),0);
});

test('spending totals count paid bookings and verified unlinked costs once; retired metrics are absent',async()=>{
 const data={travelRequest:String(trip._id),booking:flight._id,expenseCategory:'Flight',expenseDate:day(0),amount:8000,description:'Company flight invoice evidence',paymentMethod:'Corporate Card'};
 const created=await api('post','/expense/create','Finance').field(data).attach('receipt',pdf('linked evidence'),'receipt.pdf');assert.equal(created.status,201);
 assert.equal((await api('patch','/expense/'+created.body.expense._id+'/approve','Finance').send({})).status,200);
 const admin=(await api('get','/dashboard','Admin')).body;assert.equal(admin.kpis.totalTravelSpending,14000);
 const finance=(await api('get','/dashboard','Finance')).body;assert.equal(finance.kpis.totalCompanyTravelSpending,14000);assert.equal('pendingReimbursements' in finance.kpis,false);
 const employee=(await api('get','/dashboard')).body;assert.equal('pendingReimbursements' in employee.kpis,false);assert.ok('upcomingTrips' in employee.kpis);
 const report=(await api('get','/dashboard/reports','Admin')).body;assert.equal('reimbursementsSummary' in report,false);assert.equal(report.expensesByCategory.reduce((sum,row)=>sum+row.totalAmount,0),14000);
});

test('removed budget settlement returns Gone without closing trips, releasing funds or changing audit history',async()=>{
 const before=await Center.findById(h.center._id);const original=await Trip.findById(trip._id);const audits=await Audit.countDocuments();
 const results=await Promise.all(['Finance','OtherFinance'].map(role=>api('patch','/travelRequest/'+trip._id+'/reconcile',role)));
 assert.deepEqual(results.map(r=>r.status),[410,410]);
 assert.deepEqual((await Trip.findById(trip._id)).toObject(),original.toObject());
 assert.deepEqual((await Center.findById(h.center._id)).toObject(),before.toObject());assert.equal(await Audit.countDocuments(),audits);
 assert.equal((await api('patch','/travelRequest/'+trip._id+'/reconcile')).status,403);
 assert.equal((await api('put','/booking/'+hotel._id,'Finance').send({remarks:'Booking remains editable'})).status,200);
 const centers=(await api('get','/costCenter/getallCostCenter','Finance')).body.costCenters;assert.ok(centers.some(c=>c.actualTravelSpending===14000));
});

test('historical closed trips remain closed and immutable after removing settlement',async()=>{
 const past=await approve(await create());const booking=await book(past);
 await Trip.updateOne({_id:past._id},{$set:{reconciled:true,reconciledAt:new Date(),finalSettledAmount:8000,releasedAmount:8500}});
 const original=await Trip.findById(past._id);const center=await Center.findById(h.center._id);
 assert.equal((await api('patch','/travelRequest/'+past._id+'/reconcile','Finance')).status,410);
 assert.equal((await api('put','/booking/'+booking._id,'Finance').send({remarks:'Do not reopen'})).status,409);
 assert.deepEqual((await Trip.findById(past._id)).toObject(),original.toObject());
 assert.deepEqual((await Center.findById(h.center._id)).toObject(),center.toObject());
});

test('financial audit failure rolls back reservation, and insufficient cost-center funds cannot go negative',async()=>{
 const pending=await create();await api('patch','/travelRequest/'+pending._id+'/review','Manager').send({action:'Approve'});
 await api('patch','/travelRequest/'+pending._id+'/claim','Finance');
 const before=(await Center.findById(h.center._id)).availableBudget;const original=Audit.create;
 Audit.create=async function(docs,...args){if(docs.some(d=>d.action==='TRAVEL_REQUEST_FINANCE_APPROVED'))throw new Error('Audit unavailable');return original.call(this,docs,...args);};
 try{assert.equal((await api('patch','/travelRequest/'+pending._id+'/review','Finance').send({action:'Approve'})).status,500);}finally{Audit.create=original;}
 assert.equal((await Trip.findById(pending._id)).financeStatus,'Pending');assert.equal((await Center.findById(h.center._id)).availableBudget,before);
 await Center.updateOne({_id:h.center._id},{$set:{availableBudget:1}});
 assert.equal((await api('patch','/travelRequest/'+pending._id+'/review','Finance').send({action:'Approve'})).status,400);
 assert.equal((await Center.findById(h.center._id)).availableBudget,1);await Center.updateOne({_id:h.center._id},{$set:{availableBudget:before}});
});

test('invalid form requests leave users, requests, financial records and balances unchanged',async()=>{
 const before=[await User.countDocuments(),await Trip.countDocuments(),await Booking.countDocuments(),await Expense.countDocuments(),(await Center.findById(h.center._id)).availableBudget];
 for(const [method,path,role,data] of [
  ['post','/user/createUser','Admin',{name:'x'.repeat(101),email:'bad@company.example',role:'Finance',department:'IT'}],
  ['patch','/costCenter/updateCostCenterBudget/'+h.center._id,'Admin',{type:'Increase',amount:'0x10',reason:'Bad number'}],
  ['post','/travelPolicy/create','Admin',{tier:'Tier 4'}],
  ['post','/expense/create','Finance',{amount:'1e2'}],
  ['post','/booking/create','Finance',{bookingAmount:' '}]
 ])assert.equal((await api(method,path,role).send(data)).status,400);
 assert.deepEqual([await User.countDocuments(),await Trip.countDocuments(),await Booking.countDocuments(),await Expense.countDocuments(),(await Center.findById(h.center._id)).availableBudget],before);
});
