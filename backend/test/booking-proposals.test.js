// Regression coverage for retiring the old proposal / reimbursement workflow.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const h=require('./helpers/company');
const {api,users,Trip,Booking,Expense,Claim,Proposal,Center,create,approve,book,day}=h;
let legacy,booking,claim,proposal,original;
before(async()=>{
 await h.setup('legacy_archive');
 const company=await approve(await create());const confirmed=await book(company);
 const source=await Trip.findById(company._id);const values=source.toObject();delete values._id;delete values.__v;
 legacy=await Trip.create({...values,billingType:'Employee',projectCode:'HISTORICAL-EMPLOYEE'});
 booking=await Booking.create({...confirmed,_id:undefined,travelRequest:legacy._id,bookedBy:users.Employee._id,paymentMethod:'Personal Card',bookingReference:'LEGACY-BOOKING',proposal:null,workflowVersion:undefined,paymentStatus:'Paid',paymentReference:'HISTORICAL-PAYMENT',paymentDate:new Date(day(-1))});
 const expense=await Expense.create({travelRequest:legacy._id,booking:booking._id,submittedBy:users.Employee._id,expenseCategory:'Flight',expenseDate:new Date(day(0)),amount:8000,description:'Historical personally funded flight',paymentMethod:'Employee Paid',status:'Approved',reimbursed:true,receipt:'receipts/historical.pdf'});
 claim=await Claim.create({employee:users.Employee._id,travelRequest:legacy._id,expenses:[expense._id],claimedAmount:8000,approvedAmount:7500,status:'Paid',paymentReference:'HISTORICAL-TRANSFER',paymentDate:new Date(day(-1)),paidBy:users.Finance._id});
 proposal=await Proposal.create({travelRequest:legacy._id,submittedBy:users.Employee._id,totalAmount:8000,status:'Approved',flight:{provider:'Historical airline'},reviewedBy:users.Finance._id,reviewedAt:new Date()});
 original={trip:JSON.stringify((await Trip.findById(legacy._id)).toObject()),booking:JSON.stringify((await Booking.findById(booking._id)).toObject()),claim:JSON.stringify((await Claim.findById(claim._id)).toObject()),proposal:JSON.stringify((await Proposal.findById(proposal._id)).toObject()),budget:(await Center.findById(h.center._id)).availableBudget};
},{timeout:600000});
after(h.cleanup);

test('old proposals and reimbursement APIs return Gone rather than approving, paying or deleting historical records',async()=>{
 for(const [method,path,role] of [['get','/booking/proposals','Finance'],['post','/booking/proposals','Employee'],['patch','/booking/proposals/'+proposal._id+'/review','Finance'],
  ['get','/reimbursement/my','Employee'],['get','/reimbursement/all','Admin'],['post','/reimbursement/create','Employee'],['post','/reimbursement/submit','Employee'],
  ['patch','/reimbursement/'+claim._id+'/approve','Finance'],['patch','/reimbursement/'+claim._id+'/reject','Finance'],['patch','/reimbursement/'+claim._id+'/pay','Finance'],['delete','/reimbursement/'+claim._id,'Admin']]){
  assert.equal((await api(method,path,role).send({})).status,410,path);
 }
});

test('historical Employee Paid requests and bookings stay read-only for every role',async()=>{
 assert.equal((await api('put','/travelRequest/'+legacy._id).send({purpose:'Convert',billingType:'Company'})).status,404);
 assert.equal((await api('patch','/travelRequest/'+legacy._id+'/cancel')).status,400);
 assert.equal((await api('patch','/travelRequest/'+legacy._id+'/review','Finance').send({action:'Approve'})).status,409);
 assert.equal((await api('patch','/travelRequest/'+legacy._id+'/reconcile','Finance')).status,410);
 for(const role of ['Finance','Employee']) {
  const result=await api('put','/booking/'+booking._id,role).send({remarks:'Tamper'});assert.equal(result.status,role==='Finance'?409:403);
  assert.equal((await api('patch','/booking/'+booking._id+'/cancel',role).send({reason:'Tamper'})).status,role==='Finance'?409:403);
 }
 assert.equal((await api('patch','/booking/'+booking._id+'/payment','Finance').send({paymentDate:day(0),paymentReference:'REPAY'})).status,409);
});

test('archive exposes preserved claims and decisions only to Admin and Finance, without mutation endpoints',async()=>{
 for(const role of ['Admin','Finance']) {
  const result=await api('get','/archive/reimbursements',role);assert.equal(result.status,200);assert.equal(result.body.readOnly,true);assert.equal(result.body.records[0].paymentReference,'HISTORICAL-TRANSFER');
  assert.equal((await api('get','/archive/proposals',role)).body.records[0].status,'Approved');
  assert.equal((await api('patch','/archive/reimbursements/'+claim._id,role).send({status:'Paid'})).status,405);
 }
 for(const role of ['Employee','Manager'])assert.equal((await api('get','/archive/reimbursements',role)).status,403);
 assert.equal((await api('get','/booking/my')).body.bookings.some(b=>b._id===String(booking._id)),true);
 assert.equal((await api('get','/travelRequest/'+legacy._id)).body.travelRequest.billingType,'Employee');
});

test('legacy records do not enter active booking queues, spend metrics or reports and no live record is converted',async()=>{
 const queue=(await api('get','/booking/finance/queue','Finance')).body.travelRequests;assert.equal(queue.some(t=>t._id===String(legacy._id)),false);
 for(const role of ['Admin','Finance','Employee']) {
  const response=(await api('get','/dashboard',role)).body;assert.equal(JSON.stringify(response).includes('pendingReimbursements'),false);
  if(role==='Admin')assert.equal(response.kpis.totalTravelSpending,0);
 }
 assert.equal((await api('get','/dashboard/reports','Admin')).body.travelByStatus.reduce((sum,row)=>sum+row.count,0),1);
 assert.equal(JSON.stringify((await Trip.findById(legacy._id)).toObject()),original.trip);
 assert.equal(JSON.stringify((await Booking.findById(booking._id)).toObject()),original.booking);
 assert.equal(JSON.stringify((await Claim.findById(claim._id)).toObject()),original.claim);
 assert.equal(JSON.stringify((await Proposal.findById(proposal._id)).toObject()),original.proposal);
 assert.equal((await Center.findById(h.center._id)).availableBudget,original.budget);
});

test('changing a Reporting Manager reroutes only active Company requests, not historical Employee Paid requests',async()=>{
 const values=legacy.toObject();delete values._id;delete values.__v;
 const oldPending=await Trip.create({...values,status:'Pending',managerStatus:'Pending',financeStatus:'Pending',reservedAmount:0});
 const active=await create();
 const result=await api('patch','/user/updateuser/'+users.Employee._id,'Admin').send({reportingManager:String(users.OtherManager._id)});
 assert.equal(result.status,200,JSON.stringify(result.body));
 assert.equal(String((await Trip.findById(active._id)).reportingManager),String(users.OtherManager._id));
 assert.equal(String((await Trip.findById(oldPending._id)).reportingManager),String(users.Manager._id));
});
