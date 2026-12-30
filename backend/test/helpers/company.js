const assert = require('node:assert/strict');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
process.env.NODE_ENV = 'test';
<<<<<<< HEAD
=======
process.env.UPLOAD_STORAGE = 'local'; // Never write workflow test documents to a live bucket.
>>>>>>> 0ff9c8a (updated)
process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
delete process.env.SMTP_HOST;
const app = require('../../src/app');
const User = require('../../src/models/user.model');
const Trip = require('../../src/models/travelRequest.model');
const Center = require('../../src/models/costCenter.model');
const Policy = require('../../src/models/policyTier.model');
const Booking = require('../../src/models/travelBooking.model');
const Expense = require('../../src/models/expense.model');
const Claim = require('../../src/models/reimbursement.model');
const Proposal = require('../../src/models/bookingProposal.model');
const Audit = require('../../src/models/auditLog.model');
const Notification = require('../../src/models/notification.model');
const day = n => new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const pdf = label => Buffer.from('%PDF-1.4\n'+label+'\n%%EOF');
const tokens = {};
const users = {};
let replica, center;
const password = 'Test-'+crypto.randomBytes(12).toString('hex')+'9!';
const api = (method,path,role='Employee') => request(app)[method]('/api'+path).set('Authorization','Bearer '+tokens[role]);
async function setup(name) {
 replica=await MongoMemoryReplSet.create({replSet:{count:1},binary:{version:'8.0.17'}});
 await mongoose.connect(replica.getUri(name+'_test'));
 await Promise.all([User,Trip,Center,Policy,Booking,Expense,Claim,Proposal,Audit,Notification].map(m=>m.init()));
 const hash=await bcrypt.hash(password,4);
 for(const role of ['Manager','OtherManager','Employee','OtherEmployee','Finance','OtherFinance','Admin']) {
  users[role]=await User.create({name:role,email:role.toLowerCase()+'@company.example',password:hash,role:role.replace('Other',''),department:'IT',
   ...(role.includes('Employee')?{reportingManager:users.Manager._id,policyTier:'Tier 3'}:{})});
  tokens[role]=jwt.sign({id:String(users[role]._id)},process.env.JWT_SECRET,{expiresIn:'1h'});
 }
 await Policy.create({tier:'Tier 3',flightClass:'Economy',maxFlightAmount:15000,maxHotelPerNight:3000,maxFoodPerDay:1000});
 center=await Center.create({code:'COMPANY-QA',name:'Travel',department:'IT',totalBudget:1000000,availableBudget:1000000});
}
async function cleanup(){await mongoose.disconnect();if(replica)await replica.stop();}
const travelData = overrides => ({travelType:'Domestic',travelCategory:'Client Meeting',source:'BLR',destination:'DEL',startDate:day(2),endDate:day(4),purpose:'Client meeting',
 flightClass:'Economy',flightEstimate:10000,hotelNightlyRate:2500,dailyPerDiem:500,...overrides});
const create = async overrides => {
 const result=await api('post','/travelRequest/create/'+users.Manager._id+'/'+center._id).send(travelData(overrides));
 assert.equal(result.status,201,JSON.stringify(result.body));return result.body.travelRequest;
};
const approve = async trip => {
 for(const role of ['Manager','Finance']){
  if(role==='Finance'){const claimed=await api('patch','/travelRequest/'+trip._id+'/claim',role);assert.equal(claimed.status,200,JSON.stringify(claimed.body));}
  const result=await api('patch','/travelRequest/'+trip._id+'/review',role).send({action:'Approve'});
  assert.equal(result.status,200,JSON.stringify(result.body));
 }
 return (await Trip.findById(trip._id)).toObject();
};
const bookingData=(trip,type='Flight',overrides={})=>({travelRequest:String(trip._id),bookingType:type,provider:type==='Flight'?'Company Airline':'Company Hotel',bookingReference:crypto.randomUUID(),
 bookingDate:day(0),paymentMethod:'Corporate Card',bookingAmount:type==='Flight'?8000:5000,
 ...(type==='Flight'?{flightNumber:'CO101',flightClass:'Economy',source:trip.source,destination:trip.destination,departureDate:new Date(trip.startDate).toISOString().slice(0,10)+'T08:00:00Z',arrivalDate:new Date(trip.startDate).toISOString().slice(0,10)+'T10:00:00Z'}:
 {checkInDate:new Date(trip.startDate).toISOString().slice(0,10),checkOutDate:new Date(trip.endDate).toISOString().slice(0,10),location:trip.destination}),...overrides});
const book=async(trip,type='Flight',overrides={})=>{
 const result=await api('post','/booking/create','Finance').field(bookingData(trip,type,overrides)).attach('confirmationDocument',pdf(crypto.randomUUID()),'confirmation.pdf');
 assert.equal(result.status,201,JSON.stringify(result.body));return result.body.booking;
};
const pay=(booking,role='Finance',overrides={})=>api('patch','/booking/'+booking._id+'/payment',role).send({paymentDate:day(0),paymentReference:'CORP-'+booking._id,...overrides});
module.exports={setup,cleanup,api,users,tokens,password,app,User,Trip,Center,Policy,Booking,Expense,Claim,Proposal,Audit,Notification,day,pdf,travelData,create,approve,bookingData,book,pay,get center(){return center;}};
