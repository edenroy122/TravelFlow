require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const User = require('../src/models/user.model');
const Policy = require('../src/models/policyTier.model');
const Center = require('../src/models/costCenter.model');
const Trip = require('../src/models/travelRequest.model');
const Booking = require('../src/models/travelBooking.model');
const Expense = require('../src/models/expense.model');
const Reimbursement = require('../src/models/reimbursement.model');
const Proposal = require('../src/models/bookingProposal.model');
const Audit = require('../src/models/auditLog.model');

const day = offset => new Date(new Date().toISOString().slice(0,10) + 'T00:00:00Z').getTime() + offset*86400000;
const seedDemo = async (password, adminPassword = password) => {
 if (process.env.NODE_ENV === 'production' || !/_(demo|test)$/.test(mongoose.connection.name)) {
  throw new Error('Seed only an empty database whose name ends in _demo or _test, outside production');
 }
 if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/.test(password||'') || Buffer.byteLength(password)>72) throw new Error('Set a strong DEMO_PASSWORD (8–72 bytes)');
 if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/.test(adminPassword||'')) throw new Error('Set a strong ADMIN_PASSWORD');
 const models=[User,Policy,Center,Trip,Booking,Expense,Reimbursement,Proposal,Audit];
 if ((await Promise.all(models.map(m=>m.countDocuments()))).some(Boolean)) throw new Error('Demo seeding requires an empty database; existing records are preserved');
 await Promise.all(models.map(m=>m.init()));
 const hash=await bcrypt.hash(password,10);
 const session=await mongoose.startSession();
 const createdFiles=[];
 let output;
 try {
  await session.withTransaction(async()=>{
   const [admin]=await User.create([{name:'Demo Admin',email:process.env.DEMO_ADMIN_EMAIL||'admin@demo.example',password:await bcrypt.hash(adminPassword,10),role:'Admin',department:'Other'}],{session});
   const managers=await User.insertMany(Array.from({length:3},(_,i)=>({name:['Ananya Rao','Vikram Shah','Meera Iyer'][i],email:'manager'+(i+1)+'@demo.example',password:hash,role:'Manager',department:i===2?'Sales':'IT',policyTier:'Tier 1'})),{session});
   const employees=await User.insertMany(Array.from({length:10},(_,i)=>({name:['Arjun Patel','Priya Sharma','Rahul Nair','Sneha Gupta','Aditya Joshi','Neha Verma','Karan Mehta','Divya Menon','Rohan Das','Ishita Roy'][i],email:'employee'+(i+1)+'@demo.example',password:hash,role:'Employee',department:i%3===2?'Sales':'IT',reportingManager:managers[i%3]._id,policyTier:'Tier '+(i%3+1)})),{session});
   const finance=await User.insertMany(Array.from({length:5},(_,i)=>({name:'Finance Reviewer '+(i+1),email:'finance'+(i+1)+'@demo.example',password:hash,role:'Finance',department:'Finance'})),{session});
   await Policy.insertMany([1,2,3].map((n,i)=>({tier:'Tier '+n,flightClass:['Business','Premium Economy','Economy'][i],maxFlightAmount:[40000,25000,15000][i],maxHotelPerNight:[5000,3000,2000][i],maxFoodPerDay:[2000,1500,1000][i]})),{session});
   const centers=await Center.insertMany(['IT','Sales','HR'].map((department,i)=>({code:['ENG-2026','SALES-2026','HR-2026'][i],name:department+' travel',department,totalBudget:[500000,300000,100000][i],availableBudget:[500000,300000,100000][i],budgetHistory:[{type:'Increase',amount:[500000,300000,100000][i],reason:'Demo allocation',updatedBy:admin._id}]})),{session});
   const trips=[];
   for(let i=0;i<20;i++){
    const employee=employees[i%10];const center=centers[employee.department==='Sales'?1:0];
    const phase=i%5;const approved=phase===0;const status=['Approved','Pending','Pending','Rejected','Cancelled'][phase];
    const startDate=new Date(day(approved?-12:i+2));const endDate=new Date(+startDate+2*86400000);
    const [trip]=await Trip.create([{requestedBy:employee._id,reportingManager:employee.reportingManager,costCenter:center._id,policyTier:employee.policyTier,
     projectCode:'TF-'+String(1001+i),travelType:'Domestic',source:['BLR','BOM','HYD'][i%3],destination:['DEL','MAA','CCU'][i%3],startDate,endDate,durationDays:3,durationNights:2,
     purpose:['Client project workshop','Quarterly planning meeting','Customer site visit'][i%3],flightClass:'Economy',flightEstimate:10000,hotelNightlyRate:1500,dailyPerDiem:500,estimatedCost:14500,
     billingType:'Company',status,managerStatus:approved||phase===1?'Approved':phase===3?'Rejected':'Pending',financeStatus:approved?'Approved':'Pending',
     financeReviewedBy:approved?finance[0]._id:null,managerReviewedAt:approved||phase===1?new Date():null,financeReviewedAt:approved?new Date():null,
     managerRemarks:phase===3?'Project timing needs revision':approved||phase===1?'Business purpose confirmed':'',financeRemarks:approved?'Budget verified':'',reservedAmount:approved?14500:0}],{session});
    trips.push(trip);
    if(!approved)continue;
    await Center.updateOne({_id:center._id},{$inc:{availableBudget:-14500},$push:{budgetHistory:{type:'Reservation',amount:14500,reason:'Reserved for '+trip.projectCode,updatedBy:finance[0]._id}}},{session});
    const paymentMethod='Company Paid';
    const receiptName='demo-'+crypto.randomUUID()+'.pdf';
    const confirmationName='demo-'+crypto.randomUUID()+'.pdf';
    const uploadRoot=process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve(__dirname,'../uploads');
    for(const [folder,name] of [['receipts',receiptName],['confirmations',confirmationName]]){
     const file=path.join(uploadRoot,folder,name);await fs.mkdir(path.dirname(file),{recursive:true});
     await fs.writeFile(file,'%PDF-1.4\n% TravelFlow demo document\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF');createdFiles.push(file);
    }
    const bookings=await Booking.insertMany([{travelRequest:trip._id,bookedBy:finance[0]._id,bookingType:'Flight',bookingReference:'DEMO-F-'+i,provider:'Demo Airline',bookingDate:new Date(+startDate-86400000),travelDate:startDate,flightNumber:'DM-'+i,flightClass:'Economy',departureDate:new Date(+startDate+3600000),arrivalDate:new Date(+startDate+7200000),bookingAmount:6000,paymentMethod:'Corporate Card',paymentStatus:'Paid',paymentDate:new Date(+startDate-86400000),paymentReference:'DEMO-FLIGHT-'+i,paymentVerifiedBy:finance[0]._id,confirmationDocument:'confirmations/'+confirmationName},
     {travelRequest:trip._id,bookedBy:finance[0]._id,bookingType:'Hotel',bookingReference:'DEMO-H-'+i,provider:'Demo Business Hotel',bookingDate:new Date(+startDate-86400000),checkInDate:startDate,checkOutDate:endDate,bookingAmount:2000,paymentMethod:'Central Billing',paymentStatus:'Paid',paymentDate:new Date(+startDate-86400000),paymentReference:'DEMO-HOTEL-'+i,paymentVerifiedBy:finance[0]._id,confirmationDocument:'confirmations/'+confirmationName}],{session});
    const expenses=await Expense.insertMany(bookings.map((booking,j)=>({travelRequest:trip._id,booking:booking._id,submittedBy:employee._id,expenseCategory:booking.bookingType,expenseDate:startDate,amount:booking.bookingAmount,description:j?'Business hotel stay':'Return airfare',receipt:'receipts/'+receiptName,paymentMethod,status:'Approved',reviewedBy:finance[0]._id,reviewedAt:new Date(),reimbursed:false,paymentInstrument:booking.paymentMethod,recordedBy:finance[0]._id})),{session});
    if(i===0){
     await Trip.updateOne({_id:trip._id},{$set:{reconciled:true,reconciledAt:new Date(),finalSettledAmount:8000,actualCompanySpending:8000,releasedAmount:6500}},{session});
     await Center.updateOne({_id:center._id},{$inc:{availableBudget:6500},$push:{budgetHistory:{$each:[{type:'Release',amount:6500,reason:'Unused demo reservation',updatedBy:finance[0]._id},{type:'Settlement',amount:8000,reason:'Demo settlement',updatedBy:finance[0]._id}]}}},{session});
    }
   }
   await Audit.create([{actor:admin._id,action:'DEMO_DATA_INITIALIZED',entityType:'User',entityId:admin._id,details:{users:19,travelRequests:20}}],{session});
   output={admin,managers,employees,finance,centers,trips};
  });
  return output;
 }catch(error){await Promise.all(createdFiles.map(file=>fs.unlink(file).catch(()=>{})));throw error;}
 finally{await session.endSession();}
};

if(require.main===module){
 (async()=>{try{
  if(!process.env.MONGO_URI)throw new Error('Set MONGO_URI to an empty _demo database');
  await mongoose.connect(process.env.MONGO_URI);
  await seedDemo(process.env.DEMO_PASSWORD,process.env.ADMIN_PASSWORD||process.env.DEMO_PASSWORD);
  console.log('Demo initialized: 1 Admin, 3 Managers, 10 Employees, 5 Finance, 3 policies, 3 cost centers, 20 requests, 8 company bookings and 8 company expense records; no personal-payment claims. Passwords are not printed.');
 }catch(error){console.error(error.message);process.exitCode=1;}finally{await mongoose.disconnect();}})();
}
module.exports=seedDemo;
