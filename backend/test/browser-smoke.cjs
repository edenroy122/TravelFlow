const fs=require('fs');
const path=require('path');
const {pathToFileURL}=require('url');
const crypto=require('crypto');
const assert=require('node:assert/strict');
const {chromium,expect}=require('@playwright/test');
const {MongoMemoryReplSet}=require('mongodb-memory-server');
const mongoose=require('mongoose');
<<<<<<< HEAD
process.env.NODE_ENV='test';process.env.JWT_SECRET=crypto.randomBytes(48).toString('hex');process.env.FRONTEND_URL='http://localhost:5181';process.env.DEMO_ADMIN_EMAIL='admin@demo.example';
=======
process.env.NODE_ENV='test';process.env.UPLOAD_STORAGE='local';process.env.JWT_SECRET=crypto.randomBytes(48).toString('hex');process.env.FRONTEND_URL='http://localhost:5181';process.env.DEMO_ADMIN_EMAIL='admin@demo.example';
>>>>>>> 0ff9c8a (updated)
const app=require('../src/app');const seed=require('../scripts/seed-demo');
delete process.env.SMTP_HOST;
const Trip=require('../src/models/travelRequest.model');const Booking=require('../src/models/travelBooking.model');const Expense=require('../src/models/expense.model');const Claim=require('../src/models/reimbursement.model');const Center=require('../src/models/costCenter.model');
const Notification=require('../src/models/notification.model');
const password='UI-'+crypto.randomBytes(12).toString('hex')+'9!';const pdf=Buffer.from('%PDF-1.4\ncompany test evidence\n%%EOF');
const photo=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
let replica,server,vite,browser;
const failures=[];
const field=(page,label)=>page.getByLabel(label,{exact:false}).and(page.locator('input, select, textarea'));
const open=async(page,route)=>{await page.goto('http://localhost:5181'+route);await expect(page.locator('.page-loading')).toHaveCount(0,{timeout:15000});};
const login=async email=>{
 const context=await browser.newContext();await context.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//,r=>r.abort());
 const page=await context.newPage();page.on('pageerror',e=>failures.push(e.message));page.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=500)failures.push(r.status()+' '+r.url());});
 await open(page,'/login');await field(page,'Work email').fill(email);await field(page,'Password').fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('heading',{name:/Hello,/})).toBeVisible();return page;
};
const save=async (page,label='Save')=>{await page.getByRole('dialog').getByRole('button',{name:label,exact:true}).click();try{await expect(page.getByRole('dialog')).toHaveCount(0);}catch(error){throw new Error('Form did not submit: '+(await page.locator('.form-error,.field-error').allTextContents()).join('; '),{cause:error});}};
(async()=>{
 try{
  replica=await MongoMemoryReplSet.create({replSet:{count:1},binary:{version:'8.0.17'}});await mongoose.connect(replica.getUri('company_ui_test'));
  const sample=await seed(password);assert.equal(await Claim.countDocuments(),0);assert.equal(await Trip.countDocuments({billingType:'Employee'}),0);
  server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));process.env.VITE_API_BASE_URL='http://127.0.0.1:'+server.address().port+'/api';
  const {createServer}=await import(pathToFileURL(path.resolve(__dirname,'../../frontend/node_modules/vite/dist/node/index.js')).href);
  vite=await createServer({root:path.resolve(__dirname,'../../frontend'),configFile:path.resolve(__dirname,'../../frontend/vite.config.js'),server:{port:5181,strictPort:true}});await vite.listen();
  const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';browser=await chromium.launch({headless:true,...(process.env.BROWSER_PATH?{executablePath:process.env.BROWSER_PATH}:fs.existsSync(edge)?{executablePath:edge}:{})});
  const admin=await login('admin@demo.example'),employee=await login('employee1@demo.example');
  await expect(employee.getByRole('link',{name:/reimbursement|proposal/i})).toHaveCount(0);await expect(admin.getByRole('link',{name:/reimbursement/i})).toHaveCount(0);
  await open(employee,'/requests/new');await expect(employee.locator('[name="billingType"]')).toHaveCount(0);await expect(employee.locator('[name="paymentMethod"]')).toHaveCount(0);
  await expect(employee.locator('[name="flightClass"]')).toHaveCount(0);
  await employee.getByRole('button',{name:'Submit travel request'}).click();await expect(employee.locator('[name="purpose"]')).toHaveAttribute('aria-invalid','true');
  await field(employee,'Travel Category').selectOption('Client Meeting');await field(employee,'Flight seat preference').selectOption('Window');await field(employee,'Preferred flight time').selectOption('Morning');await field(employee,'Project code').fill('UI-COMPANY');await field(employee,'Department Cost Center').selectOption(String(sample.centers[0]._id));
  const labels=await field(employee,'Department Cost Center').locator('option').allTextContents();assert.ok(labels.every(s=>!s.includes('Available')&&!s.includes('₹')));
  await field(employee,'Source airport code').fill('BLR');await field(employee,'Destination airport code').fill('DEL');await field(employee,'Start date').fill(day(4));await field(employee,'End date').fill(day(6));
  await field(employee,'Trip Title/Purpose').fill('Company-funded workshop');await field(employee,'Estimated flight cost').fill('8000');await field(employee,'Estimated hotel rate').fill('1500');await field(employee,'Food allowance').fill('500');
  await employee.getByRole('button',{name:'Submit travel request'}).click();await expect(employee.getByRole('heading',{name:'BLR → DEL'})).toBeVisible();
  const trip=await Trip.findOne({projectCode:'UI-COMPANY'});assert.equal(trip.billingType,'Company');assert.equal(trip.travelCategory,'Client Meeting');assert.equal(trip.flightSeatPreference,'Window');assert.equal(trip.preferredFlightTime,'Morning');
  await employee.getByRole('link',{name:'Edit request'}).click();await field(employee,'Trip Title/Purpose').fill('Company-funded customer workshop');await employee.getByRole('button',{name:'Save changes'}).click();await expect(employee.getByText('Company-funded customer workshop',{exact:true})).toBeVisible();
  const manager=await login('manager1@demo.example'),finance=await login('finance1@demo.example');
  for(const page of [manager,finance]){await open(page,'/requests/'+trip._id);if(page===finance){await expect(page.getByRole('button',{name:'Approve',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Claim request',exact:true}).click();await expect(page.getByText(/Being handled by/)).toBeVisible();}await page.getByRole('button',{name:'Approve',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Approve',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);}
  console.log('PASS Company-only request form, inline validation, code-only cost center, edit, Manager and Finance approvals');
  await open(employee,'/bookings');await expect(employee.getByRole('button',{name:/Record.*booking|Submit.*proposal/i})).toHaveCount(0);
  await open(finance,'/bookings?view=queue');await expect(finance).toHaveURL('http://localhost:5181/bookings');await expect(finance.getByRole('heading',{name:'Manage bookings'})).toBeVisible();await expect(finance.locator('.sidebar').getByRole('link',{name:'Booking Queue',exact:true})).toHaveCount(0);
  const budgetBeforeBooking=(await Center.findById(sample.centers[0]._id)).availableBudget;
  await finance.getByRole('button',{name:'Record bookings',exact:true}).click();await field(finance,'Approved trip').selectOption(String(trip._id));
<<<<<<< HEAD
=======
  await expect(field(finance,'Flight route')).toHaveValue('outbound');
  await expect(field(finance,'Flight route').locator('option[value="outbound"]')).toContainText(trip.source);
  await expect(field(finance,'Flight route').locator('option[value="return"]')).toContainText(trip.destination);
  await expect(finance.locator('input[name="source"],input[name="destination"]')).toHaveCount(0);
>>>>>>> 0ff9c8a (updated)
  await field(finance,'Booking date').fill(day(1));await finance.getByRole('button',{name:'Save',exact:true}).click();
  await expect(finance.locator('[name="bookingDate"]')).toHaveAttribute('aria-invalid','true');await field(finance,'Booking date').fill(day(0));
  await finance.getByRole('button',{name:'Save',exact:true}).click();await expect(finance.locator('[name="confirmationDocument"]')).toHaveAttribute('aria-invalid','true');
  await field(finance,'Airline name').fill('UI Company Airline');await field(finance,'Booking reference').fill('UI-FLIGHT-PNR');await field(finance,'Flight number').fill('UI101');
  await field(finance,'Departure date and time').fill(day(4)+'T08:00');await field(finance,'Arrival date and time').fill(day(4)+'T10:00');await field(finance,'Actual booking amount').fill('9000');await field(finance,'Payment method').selectOption('Corporate Card');
<<<<<<< HEAD
  await field(finance,'Payment reference').fill('UI-FLIGHT-PAY');await field(finance,'Actual payment date').fill(day(0));
=======
  await field(finance,'Payment reference').fill('UI-FLIGHT-PAY');await expect(finance.locator('[name="paymentDate"]')).toHaveCount(0);
>>>>>>> 0ff9c8a (updated)
  await field(finance,'Ticket or hotel confirmation').setInputFiles({name:'ticket.exe',mimeType:'application/octet-stream',buffer:pdf});await finance.getByRole('button',{name:'Save',exact:true}).click();await expect(finance.locator('.field-error').filter({hasText:'allowed PDF'})).toBeVisible();
  await field(finance,'Ticket or hotel confirmation').setInputFiles({name:'ticket.png',mimeType:'image/png',buffer:photo});
  await field(finance,'Payment receipt PDF').setInputFiles({name:'receipt.pdf',mimeType:'application/pdf',buffer:pdf});await save(finance);
  assert.equal((await Booking.findOne({bookingReference:'UI-FLIGHT-PNR'})).bookingAmount,9000);
  assert.equal((await Trip.findById(trip._id)).estimatedCost,12500);assert.equal((await Trip.findById(trip._id)).reservedAmount,13500);
  assert.equal((await Center.findById(sample.centers[0]._id)).availableBudget,budgetBeforeBooking-1000);
  await finance.getByRole('button',{name:'Record bookings',exact:true}).click();await field(finance,'Approved trip').selectOption(String(trip._id));await field(finance,'Booking type').selectOption('Hotel');await field(finance,'Hotel name').fill('UI Company Hotel');await field(finance,'Booking reference').fill('UI-HOTEL-CONF');
  await field(finance,'Hotel check-in').fill(day(4));await field(finance,'Hotel check-out').fill(day(6));await field(finance,'Actual booking amount').fill('2000');await field(finance,'Payment method').selectOption('Central Billing');
<<<<<<< HEAD
  await field(finance,'Payment reference').fill('UI-HOTEL-PAY');await field(finance,'Actual payment date').fill(day(0));await field(finance,'Ticket or hotel confirmation').setInputFiles({name:'hotel.pdf',mimeType:'application/pdf',buffer:pdf});await save(finance);
=======
  await field(finance,'Payment reference').fill('UI-HOTEL-PAY');await expect(finance.locator('[name="paymentDate"]')).toHaveCount(0);await field(finance,'Ticket or hotel confirmation').setInputFiles({name:'hotel.pdf',mimeType:'application/pdf',buffer:pdf});await save(finance);
>>>>>>> 0ff9c8a (updated)
  await open(finance,'/bookings');
  for(const ref of ['UI-FLIGHT-PNR','UI-HOTEL-CONF']){
   const row=finance.getByRole('row').filter({hasText:ref});await expect(row).toContainText('Paid');await expect(row.getByRole('button',{name:'Verify payment'})).toHaveCount(0);
  }
  await expect(finance.getByRole('row').filter({hasText:'UI-FLIGHT-PNR'}).getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);
  await finance.getByRole('row').filter({hasText:'UI-FLIGHT-PNR'}).getByRole('button',{name:'Details',exact:true}).click();await finance.getByRole('dialog').getByRole('button',{name:'Cancel booking',exact:true}).click();await expect(finance.getByRole('heading',{name:'Cancel booking record',exact:true})).toBeVisible();await finance.getByRole('dialog').getByRole('button',{name:'Cancel',exact:true}).click();
  await finance.getByRole('row').filter({hasText:'UI-FLIGHT-PNR'}).getByRole('button',{name:'Details',exact:true}).click();await finance.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();
  await expect(field(finance,'Actual booking amount')).toBeDisabled();await expect(field(finance,'Payment reference')).toBeDisabled();
  await field(finance,'Booking remarks').fill('Ticket and payment recorded together');await save(finance);
  await finance.getByRole('button',{name:'Record bookings',exact:true}).click();
  await field(finance,'Approved trip').selectOption(String(trip._id));await field(finance,'Booking type').selectOption('Hotel');
  await field(finance,'Hotel name').fill('UI Day-use Hotel '+ 'X'.repeat(100));await field(finance,'Booking reference').fill('UI-DAY-USE');
  await field(finance,'Hotel check-in').fill(day(6));await field(finance,'Hotel check-out').fill(day(6));
  await field(finance,'Actual booking amount').fill('1000');await field(finance,'Payment method').selectOption('Corporate Card');await field(finance,'Payment reference').fill('UI-DAY-PAY');
  await field(finance,'Ticket or hotel confirmation').setInputFiles({name:'hotel.png',mimeType:'image/png',buffer:photo});await save(finance);
  assert.equal((await Booking.findOne({bookingReference:'UI-DAY-USE'})).paymentStatus,'Paid');
  await open(finance,'/bookings');await expect(finance.getByRole('row').filter({hasText:'UI-DAY-USE'})).toBeVisible();
  assert.equal((await Center.findById(sample.centers[0]._id)).availableBudget,budgetBeforeBooking-1000);
  assert.equal(await Claim.countDocuments(),0);
  console.log('PASS Higher/lower prices, extra reservation once, combined booking/payment with ticket photo or PDF, receipt upload, no separate payment step');
  await open(employee,'/bookings');
  for(const ref of ['UI-FLIGHT-PNR','UI-HOTEL-CONF']){
   const row=employee.getByRole('row').filter({hasText:ref});await expect(row.getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);await expect(row.getByRole('button',{name:'Cancel',exact:true})).toHaveCount(0);
   await row.getByRole('button',{name:'Details'}).click();await expect(employee.getByText(String(trip._id),{exact:true})).toBeVisible();
   const labels=await employee.getByRole('dialog').locator('dt').allTextContents();
   if(ref==='UI-FLIGHT-PNR'){
    for(const label of ['Airline name','Flight number','Flight class','Source airport','Destination airport','Departure','Arrival'])assert.ok(labels.includes(label),label);
    for(const label of ['Hotel name','Hotel location','Check-in','Check-out'])assert.equal(labels.includes(label),false,label);
    await expect(employee.getByRole('dialog').getByRole('heading',{name:'UI Company Airline',exact:true})).toBeVisible();
   }else{
    for(const label of ['Hotel name','Hotel location','Check-in','Check-out'])assert.ok(labels.includes(label),label);
    for(const label of ['Airline name','Flight number','Flight class','Source airport','Destination airport','Departure','Arrival'])assert.equal(labels.includes(label),false,label);
    await expect(employee.getByRole('dialog').getByRole('heading',{name:'UI Company Hotel',exact:true})).toBeVisible();
   }
   const download=employee.waitForEvent('download');await employee.getByRole('button',{name:'Download confirmation',exact:true}).click();assert.ok((await download).suggestedFilename().endsWith(ref==='UI-FLIGHT-PNR'?'.png':'.pdf'));await employee.getByRole('button',{name:'Close dialog'}).click();
  }
  await open(admin,'/bookings');
  for(const ref of ['UI-FLIGHT-PNR','UI-HOTEL-CONF']){
   await admin.getByRole('row').filter({hasText:ref}).getByRole('button',{name:'Details',exact:true}).click();
   const dialog=admin.getByRole('dialog');
   await expect(dialog.getByRole('heading',{name:'Payment details',exact:true})).toBeVisible();
   await expect(dialog.locator('.booking-payment')).toContainText(ref==='UI-FLIGHT-PNR'?'UI-FLIGHT-PAY':'UI-HOTEL-PAY');
   await expect(dialog.locator('pre')).toHaveCount(0);await expect(dialog.getByText('No document',{exact:true})).toHaveCount(0);
   await expect(dialog.getByRole('heading',{name:ref==='UI-FLIGHT-PNR'?'Flight details':'Hotel details',exact:true})).toBeVisible();
   await expect(dialog.getByRole('heading',{name:'Cancellation & refund',exact:true})).toHaveCount(0);
   await dialog.locator('.booking-history-entry').filter({hasText:'Payment verified'}).locator('summary').click();
   await expect(dialog.locator('.booking-history-fields').filter({hasText:'Payment reference'})).toContainText(ref==='UI-FLIGHT-PNR'?'UI-FLIGHT-PAY':'UI-HOTEL-PAY');
   for(const width of [1440,768,390]){
    await admin.setViewportSize({width,height:844});
    assert.ok(await dialog.evaluate(el=>el.scrollHeight<=el.clientHeight+1),'Dialog shell must not have a second scrollbar');
    assert.ok(await dialog.locator('.booking-detail-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Payment details must not overflow horizontally');
    await dialog.locator('.booking-detail-content').evaluate(el=>el.scrollTop=el.scrollHeight);
    await expect(dialog.getByRole('heading',{name:new RegExp('booking - '+ref)})).toBeInViewport();await expect(dialog.getByRole('button',{name:'Close dialog'})).toBeInViewport();
   }
   const shotDir=path.resolve(__dirname,'../node_modules/.cache/dashboard-previews');fs.mkdirSync(shotDir,{recursive:true});
   await admin.screenshot({path:path.join(shotDir,'BookingPayment-'+ref+'-390.png'),animations:'disabled'});
   await admin.setViewportSize({width:1440,height:1000});await dialog.locator('.booking-detail-content').evaluate(el=>el.scrollTop=0);
   await admin.screenshot({path:path.join(shotDir,'BookingPayment-'+ref+'-1440.png'),animations:'disabled'});
   await dialog.getByRole('button',{name:'Close dialog'}).click();
  }
  console.log('PASS Admin booking payment summary, readable history, separate documents, fixed header and single-scroll responsive dialog');
  await open(employee,'/reimbursements');await expect(employee).toHaveURL(/\/bookings$/);
  await open(finance,'/payments');await expect(finance.getByRole('cell',{name:'UI-FLIGHT-PAY',exact:true})).toBeVisible();await expect(finance.getByRole('columnheader',{name:'Refunded',exact:true})).toHaveCount(0);await expect(finance.getByRole('link',{name:'Company expenses',exact:true})).toHaveCount(0);await open(finance,'/expenses');
  await finance.getByRole('button',{name:'Record company expense'}).click();await field(finance,'Approved company trip').selectOption(String(trip._id));await field(finance,'Category').selectOption('Other');await field(finance,'Expense date').fill(day(0));await field(finance,'Actual company cost').fill('200');
  await field(finance,'Company payment method').selectOption('Other');await field(finance,'Authorized company payment arrangement').fill('Corporate travel advance');await field(finance,'Company funding type').selectOption('Company Advance');await field(finance,'Company funding reference').fill('UI-ADVANCE-001');await field(finance,'Description').fill('Actual receipted company-funded parking');await field(finance,'Company expense receipt').setInputFiles({name:'parking.pdf',mimeType:'application/pdf',buffer:Buffer.concat([pdf,Buffer.from('parking')])});await save(finance);
  const expenseRow=finance.getByRole('row').filter({hasText:'Actual receipted company-funded parking'});await expenseRow.getByRole('button',{name:'Verify expense'}).click();await save(finance);await expect(expenseRow).toContainText('Approved');
  assert.equal((await Expense.findOne({fundingReference:'UI-ADVANCE-001'})).paymentMethod,'Company Paid');
  console.log('PASS Employee read-only tickets/downloads, retired reimbursement URL, company-funded actual costs and payment records');
  const historicalTrip=await Trip.findById(sample.trips[10]._id);
  await open(finance,'/requests/'+sample.trips[10]._id);await expect(finance.getByRole('button',{name:/Reconcile budget|Settle and release unused budget/})).toHaveCount(0);
  assert.equal((await Trip.findById(sample.trips[10]._id)).reconciled,historicalTrip.reconciled);
  await open(admin,'/reports');await expect(admin).toHaveURL('http://localhost:5181/');await expect(admin.locator('.sidebar').getByRole('link',{name:'Reports',exact:true})).toHaveCount(0);
  await open(admin,'/audit-logs');await expect(admin.getByRole('cell',{name:'COMPANY PAYMENT VERIFIED',exact:true}).first()).toBeVisible();
  for(const [search,summary] of [['USER_LOGIN','User login'],['COMPANY_PAYMENT_VERIFIED','Company payment verified']]){
   await admin.getByRole('textbox',{name:'Search records'}).fill(search);
   const auditRow=admin.getByRole('row').filter({hasText:search.replaceAll('_',' ')}).filter({hasText:search==='USER_LOGIN'?'Arjun Patel':'Finance Reviewer 1'}).first();
   await auditRow.getByRole('button',{name:'Details',exact:true}).click();
   const dialog=admin.getByRole('dialog');await expect(dialog.getByRole('heading',{name:summary,exact:true})).toBeVisible();
   await expect(dialog.getByRole('heading',{name:'Event information',exact:true})).toBeVisible();await expect(dialog.getByRole('heading',{name:'Activity details',exact:true})).toHaveCount(0);
   await expect(dialog.locator('pre')).toHaveCount(0);await expect(dialog.getByText('IP address',{exact:true})).toHaveCount(0);await expect(dialog.getByText('Actor',{exact:true})).toBeVisible();
   for(const width of [1440,768,390]){
    await admin.setViewportSize({width,height:650});
    assert.ok(await dialog.evaluate(el=>el.scrollHeight<=el.clientHeight+1),'Audit dialog must have one scroll area');
    assert.ok(await dialog.locator('.audit-event-content').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Audit details must not overflow');
    await dialog.locator('.audit-event-content').evaluate(el=>el.scrollTop=el.scrollHeight);
    await expect(dialog.getByRole('heading',{name:'Audit event',exact:true})).toBeInViewport();await expect(dialog.getByRole('button',{name:'Close dialog'})).toBeInViewport();
   }
   const auditShots=path.resolve(__dirname,'../node_modules/.cache/dashboard-previews');fs.mkdirSync(auditShots,{recursive:true});await admin.screenshot({path:path.join(auditShots,'AuditEvent-'+search+'-390.png'),animations:'disabled'});
   await admin.setViewportSize({width:1440,height:1000});await dialog.locator('.audit-event-content').evaluate(el=>el.scrollTop=0);await admin.screenshot({path:path.join(auditShots,'AuditEvent-'+search+'-1440.png'),animations:'disabled'});
   await dialog.getByRole('button',{name:'Close dialog'}).click();
  }
  await admin.getByRole('textbox',{name:'Search records'}).fill('');
  console.log('PASS Readable login/payment audit events, actor information, no Activity details or IP address and responsive single-scroll popup');
  // Simulate pre-transition records in this temporary database, never through a new-trip API.
  const oldValues=(await Trip.findById(sample.trips[0]._id)).toObject();delete oldValues._id;delete oldValues.__v;
  const legacy=await Trip.create({...oldValues,billingType:'Employee',projectCode:'HISTORICAL-PERSONAL',reconciled:false});
  const currentBooking=(await Booking.findOne({bookingReference:'UI-FLIGHT-PNR'})).toObject();delete currentBooking._id;delete currentBooking.__v;
  const legacyBooking=await Booking.create({...currentBooking,travelRequest:legacy._id,bookedBy:sample.employees[0]._id,bookingReference:'HISTORICAL-PNR',paymentMethod:'Personal Card'});
  const oldExpense=await Expense.create({travelRequest:legacy._id,booking:legacyBooking._id,submittedBy:sample.employees[0]._id,expenseCategory:'Flight',expenseDate:new Date(day(-1)),amount:6000,description:'Archived airfare',paymentMethod:'Employee Paid',status:'Approved',reimbursed:true});
  await Claim.create({employee:sample.employees[0]._id,travelRequest:legacy._id,expenses:[oldExpense._id],claimedAmount:6000,approvedAmount:5500,status:'Paid',paymentReference:'ARCHIVED-TRANSFER',paymentDate:new Date(day(-1)),paidBy:sample.finance[0]._id});
  await open(employee,'/requests/'+legacy._id);await expect(employee.getByRole('link',{name:'View bookings',exact:true})).toHaveCount(0);await expect(employee.getByText(/Historical Employee Paid request/)).toBeVisible();await expect(employee.getByRole('button',{name:'Cancel request'})).toHaveCount(0);await expect(employee.getByRole('link',{name:'Edit request'})).toHaveCount(0);
  await open(finance,'/bookings');const historicalRow=finance.getByRole('row').filter({hasText:'HISTORICAL-PNR'});await expect(historicalRow).toContainText('read-only');await expect(historicalRow.getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);
  await open(finance,'/payments');await expect(finance.getByRole('button',{name:/historical payments/i})).toHaveCount(0);await expect(finance.locator('.payment-note')).toHaveCount(0);assert.equal(await Claim.countDocuments({paymentReference:'ARCHIVED-TRANSFER'}),1);
  assert.equal((await Trip.findById(legacy._id)).billingType,'Employee');
  for(const page of [employee,finance]){
   await open(page,'/bookings');
   for(const width of [1440,1024,768,390]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const fits=await page.evaluate(()=>({page:document.documentElement.scrollWidth<=window.innerWidth,
     tables:[...document.querySelectorAll('.bookings-table,.bookings-table .table-scroll')].every(el=>el.scrollWidth<=el.clientWidth+1)}));
    assert.ok(fits.page&&fits.tables,'Booking list horizontal overflow at '+width+'px: '+JSON.stringify(fits));
    await expect(page.getByRole('button',{name:'Details',exact:true}).first()).toBeVisible();
   }
  }
  console.log('PASS Employee and Finance booking lists fit desktop, tablet and mobile without horizontal scrolling, including long hotel names');
  const secondFinance=await login(sample.finance[1].email);
  await open(secondFinance,'/bookings');
  await expect(secondFinance.getByRole('row').filter({hasText:'UI-HOTEL-CONF'}).getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);
  await open(admin,'/requests/'+trip._id);
  for(const target of [sample.finance[1],sample.finance[0]]){
   await admin.getByRole('button',{name:'Reassign Finance',exact:true}).click();
   await field(admin,'Finance user').selectOption(String(target._id));await field(admin,'Reassignment reason').fill('Travel desk coverage');await save(admin,'Reassign');
   await expect(admin.locator('.finance-assignment-panel')).toContainText('Being handled by '+target.name);
   if(String(target._id)===String(sample.finance[1]._id)){
    await open(finance,'/bookings');await expect(finance.getByRole('row').filter({hasText:'UI-HOTEL-CONF'}).getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);
    await open(secondFinance,'/bookings');await secondFinance.getByRole('row').filter({hasText:'UI-HOTEL-CONF'}).getByRole('button',{name:'Details',exact:true}).click();await expect(secondFinance.getByRole('dialog').getByRole('button',{name:'Edit',exact:true})).toBeVisible();await secondFinance.getByRole('button',{name:'Close dialog'}).click();
   }
  }
  console.log('PASS Finance claim before approval, owner-only booking actions and Admin reassignment without changing paid amounts');
  const dashboardTitles={Admin:'Latest travel requests',Employee:'Your travel requests',Manager:'Requests to review',Finance:'Budget approvals'};
  const previewDir=path.resolve(__dirname,'../node_modules/.cache/dashboard-previews');fs.mkdirSync(previewDir,{recursive:true});
  for(const [role,page] of [['Admin',admin],['Employee',employee],['Manager',manager],['Finance',finance]]){
   await open(page,'/');await expect(page.getByRole('heading',{name:dashboardTitles[role],exact:true})).toBeVisible();
   await expect(page.locator('.kpi-card')).toHaveCount(5);await expect(page.locator('.dash-shortcuts>a')).toHaveCount(3);
   await expect(page.locator('.dash-workspace-tag')).toHaveCount(0);
   await expect(page.getByRole('heading',{name:'Upcoming travel',exact:true})).toBeVisible();
   const upcoming=page.getByRole('region',{name:'Upcoming travel',exact:true});
   await expect(upcoming.locator('.dash-upcoming-trip').first()).toBeVisible();
   await expect(upcoming.locator('time').first()).toBeVisible();
   await expect(page.getByRole('heading',{name:'Review checklist',exact:true})).toHaveCount(0);
   await expect(page.getByRole('heading',{name:'Stay connected to team travel',exact:true})).toHaveCount(0);
   if(role==='Employee'||role==='Manager')await expect(upcoming).toContainText('Arjun Patel');
   await expect(page.getByText('A clear view of every travel decision.',{exact:true})).toHaveCount(0);
   await expect(page.getByText('Review requests, keep budgets on track, and follow every approval.',{exact:true})).toHaveCount(0);
   for(const width of [1440,1024,768,390]){
    await page.setViewportSize({width,height:1000});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if(width<=760)await expect.poll(()=>page.locator('.sidebar').evaluate(el=>el.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),role+' dashboard overflow at '+width+'px');
    const alignment=await page.locator('.dash-workspace-grid').evaluate(el=>{
     const a=el.querySelector('.dash-requests').getBoundingClientRect(),b=(el.querySelector('.dash-upcoming')||el.parentElement.querySelector('.dash-upcoming')).getBoundingClientRect();
     return {height:Math.abs(a.height-b.height),sameRow:Math.abs(a.top-b.top)<1};
    });
    if(role!=='Admin')assert.ok(alignment.height<1,role+' dashboard panels have unequal heights at '+width);
    const scrollable=await upcoming.locator('.dash-upcoming-list').evaluate(el=>{
     const original=el.children.length;for(let n=0;n<12;n++)el.appendChild(el.firstElementChild.cloneNode(true));
     const panel=el.closest('.dash-panel'),head=panel.querySelector('.dash-section-head');const top=head.getBoundingClientRect().top;
     el.scrollTop=el.scrollHeight;const works=el.scrollTop>0&&el.scrollWidth<=el.clientWidth+1&&Math.abs(head.getBoundingClientRect().top-top)<1;
     while(el.children.length>original)el.lastElementChild.remove();el.scrollTop=0;return works;
    });
    assert.ok(scrollable,role+' upcoming list does not scroll within its panel at '+width);
    const fixedLists=await page.evaluate(()=>[...document.querySelectorAll('.dash-request-list,.dash-insight-body,.dash-departments,.dash-budget-grid')].every(el=>{
     if(!el.firstElementChild)return true;
     const panel=el.closest('.dash-panel'),heading=panel.querySelector('.dash-section-head');
     const panelHeight=panel.getBoundingClientRect().height,headingTop=heading.getBoundingClientRect().top;
     const original=el.children.length;for(let n=0;n<24;n++)el.appendChild(el.firstElementChild.cloneNode(true));
     el.scrollTop=el.scrollHeight;
     const works=el.scrollTop>0&&Math.abs(panel.getBoundingClientRect().height-panelHeight)<1&&Math.abs(heading.getBoundingClientRect().top-headingTop)<1&&el.scrollWidth<=el.clientWidth+1;
     while(el.children.length>original)el.lastElementChild.remove();el.scrollTop=0;return works;
    }));
    assert.ok(fixedLists,role+' dashboard list growth changes panel size or does not scroll at '+width);
    const twoRows=await page.evaluate(()=>[...document.querySelectorAll('[data-dashboard-list]')].every(el=>{
     const rows=[...el.querySelectorAll('[data-dashboard-row]')];if(!rows.length)return true;
     const added=[];while(el.querySelectorAll('[data-dashboard-row]').length<3){const node=rows[0].cloneNode(true);rows[0].parentElement.appendChild(node);added.push(node);}
     el.scrollTop=0;const box=el.getBoundingClientRect();const all=[...el.querySelectorAll('[data-dashboard-row]')];
     const visible=all.filter(row=>{const rect=row.getBoundingClientRect();return rect.top>=box.top-1&&rect.bottom<=box.bottom+1;}).length;
     const third=all[2].getBoundingClientRect();const works=visible===2&&third.top>=box.bottom-1&&el.scrollHeight>el.clientHeight;
     added.forEach(node=>node.remove());return works;
    }));
    assert.ok(twoRows,role+' dashboard must show two rows with the third below the scroll viewport at '+width);
    if(width===1440||width===390)await page.screenshot({path:path.join(previewDir,role+'-'+width+'.png'),fullPage:true,animations:'disabled'});
   }
  }
  for(const [role,page] of [['Admin',admin],['Finance',finance]]){
   await open(page,'/cost-centers');await page.setViewportSize({width:1440,height:1000});
   await expect(page.locator('.centers-summary')).toBeVisible();
   const centerCard=page.getByRole('row',{name:'Department Cost Center '+sample.centers[0].code,exact:true});
   await expect(centerCard).toBeVisible();await expect(page.getByRole('columnheader',{name:'Available budget',exact:true})).toHaveCount(1);
   await expect(centerCard.getByText('Company reserved',{exact:true})).toHaveCount(0);await expect(centerCard.getByRole('button')).toHaveCount(1);
   await expect(page.getByRole('combobox',{name:'Filter Department Cost Center status'}).locator('option')).toHaveCount(3);
   await page.getByRole('searchbox',{name:'Search Department Cost Centers'}).fill('no-matching-center');await expect(page.getByText('No matching cost centers',{exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Clear filters',exact:true}).click();await expect(centerCard).toBeVisible();
   await centerCard.getByRole('button',{name:'Details',exact:true}).click();await expect(page.getByRole('dialog').getByText('Spent amount',{exact:true})).toBeVisible();for(const label of ['Committed budget','Company reserved','Company funds released'])await expect(page.getByRole('dialog').getByText(label,{exact:true})).toHaveCount(0);await page.getByRole('dialog').getByRole('button',{name:'History',exact:true}).click();await expect(page.getByRole('dialog').getByRole('heading',{name:/Budget history/})).toBeVisible();await page.getByRole('button',{name:'Close dialog'}).click();
   if(role==='Admin'){
    await centerCard.focus();await centerCard.press('Enter');await page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true}).click();await expect(field(page,'Code')).toHaveValue(sample.centers[0].code);await page.getByRole('button',{name:'Close dialog'}).click();
    await centerCard.click();await page.getByRole('dialog').getByRole('button',{name:'Adjust budget',exact:true}).click();await expect(page.getByRole('dialog').getByRole('heading',{name:/Adjust budget/})).toBeVisible();await page.getByRole('button',{name:'Close dialog'}).click();
   }else{
    await centerCard.click();await expect(page.getByRole('dialog').getByRole('button',{name:'Edit',exact:true})).toHaveCount(0);await expect(page.getByRole('dialog').getByRole('button',{name:'Adjust budget',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Close dialog'}).click();
   }
   for(const width of [1440,1024,768,390]){
    await page.setViewportSize({width,height:1000});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if(width<=760)await expect.poll(()=>page.locator('.sidebar').evaluate(el=>el.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth&&[...document.querySelectorAll('.center-list,.center-list-table')].every(el=>el.scrollWidth<=el.clientWidth+1)),role+' cost center horizontal overflow at '+width);
    if(width===1440||width===390)await page.screenshot({path:path.join(previewDir,'CostCenters-'+role+'-'+width+'.png'),fullPage:true,animations:'disabled'});
   }
  }
  console.log('PASS Department Cost Center list, search/filter controls, History/Edit/Budget dialogs, role permissions and responsive layout');
  await open(admin,'/reports');await expect(admin).toHaveURL('http://localhost:5181/');await expect(admin.locator('.sidebar').getByRole('link',{name:'Reports',exact:true})).toHaveCount(0);
  await open(finance,'/reports');await expect(finance).toHaveURL('http://localhost:5181/');await expect(finance.locator('.sidebar').getByRole('link',{name:'Reports',exact:true})).toHaveCount(0);
  await open(manager,'/reports');await expect(manager.getByRole('heading',{name:'Travel by type',exact:true})).toBeVisible();
  console.log('PASS Admin reports removed from navigation and direct route; Finance reports removed; Manager reports retained');

  for(const [role,page,account] of [['Admin',admin,sample.admin],['Employee',employee,sample.employees[0]],['Manager',manager,sample.managers[0]],['Finance',finance,sample.finance[0]]]){
   await page.setViewportSize({width:1440,height:1000});
   if(role==='Admin'){await open(page,'/');await expect(page.locator('.notification-bell')).toHaveCount(0);await expect(page.locator('.sidebar').getByRole('link',{name:/Notifications/})).toHaveCount(0);await open(page,'/notifications');await expect(page).toHaveURL('http://localhost:5181/');continue;}
   // Notification fixtures are isolated to this temporary test database.
   const currentUser=account||await mongoose.model('User').findOne({email:role.toLowerCase()+'@demo.example'});
   await Notification.updateMany({user:currentUser._id},{$set:{read:true}});
   await Notification.create([1,2].map(i=>({user:currentUser._id,title:'Unread '+i,message:role+' notification '+i,link:'/'})));
   await open(page,'/');await expect(page.locator('.notification-bell .notification-count')).toHaveText('2');await expect(page.locator('.nav-notification-count')).toHaveText('2');
   await page.locator('.notification-bell').click();await expect(page.getByRole('heading',{name:'Notifications',exact:true})).toBeVisible();
   await page.locator('.notification-unread').first().getByRole('button',{name:'Mark read',exact:true}).click();await expect(page.locator('.notification-bell .notification-count')).toHaveText('1');await expect(page.locator('.nav-notification-count')).toHaveText('1');
   await page.locator('.notification-unread').getByRole('link',{name:'View',exact:true}).click();await expect(page).toHaveURL('http://localhost:5181/');await expect(page.locator('.notification-count')).toHaveCount(0);
   await Notification.create({user:currentUser._id,title:'New notification',message:'Arrived while working',link:'/'});
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(page.locator('.notification-bell .notification-count')).toHaveText('1');
  }
  console.log('PASS Admin notifications hidden; other roles show exact unread badges; Mark read/View clear them and focus refresh detects new updates');
  const grey=async locator=>assert.ok(await locator.evaluate(el=>['rgb(229, 231, 235)','rgb(209, 213, 219)'].includes(getComputedStyle(el).backgroundColor)),'Create action must be grey');
  await open(admin,'/users');await expect(admin.getByText('Page 1 of 1',{exact:true})).toHaveCount(0);await expect(admin.locator('.app-footer')).toHaveCount(0);await grey(admin.getByRole('button',{name:'Create user',exact:true}));await admin.getByRole('button',{name:'Create user',exact:true}).click();await grey(admin.getByRole('dialog').getByRole('button',{name:'Save',exact:true}));await admin.getByRole('button',{name:'Close dialog'}).click();
  await open(admin,'/cost-centers');await expect(admin.getByRole('columnheader',{name:'Spent amount',exact:true})).toBeVisible();await expect(admin.getByLabel('Department budget totals')).toBeVisible();await grey(admin.getByRole('button',{name:'Create Department Cost Center',exact:true}));
  await open(employee,'/requests');await grey(employee.getByRole('link',{name:'Create request',exact:true}));await open(employee,'/requests/new');await grey(employee.getByRole('button',{name:'Submit travel request',exact:true}));
  await open(finance,'/bookings');await grey(finance.getByRole('button',{name:'Record bookings',exact:true}));
  await open(finance,'/expenses');await grey(finance.getByRole('button',{name:'Record company expense',exact:true}));
  console.log('PASS Grey creation actions and creation form submit buttons');

  await open(finance,'/');await open(manager,'/');
  await finance.getByRole('navigation',{name:'Dashboard shortcuts'}).getByRole('link',{name:/Arrange bookings/}).click();await expect(finance).toHaveURL('http://localhost:5181/bookings');
  await manager.getByRole('navigation',{name:'Dashboard shortcuts'}).getByRole('link',{name:/Review requests/}).click();await expect(manager).toHaveURL(/requests\?view=pending/);
  console.log('PASS Redesigned dashboards for all four roles, unchanged KPI cards, real role-specific sections, working shortcuts and responsive layouts');
  await employee.setViewportSize({width:390,height:844});await open(employee,'/bookings');assert.ok(await employee.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Mobile overflow');
  await employee.getByRole('button',{name:'Open navigation'}).click();await expect(employee.getByRole('link',{name:/reimbursement|proposal/i})).toHaveCount(0);await employee.getByRole('link',{name:'Travel History',exact:true}).click();await expect(employee.getByRole('heading',{name:'Travel history'})).toBeVisible();
  assert.deepEqual(failures,[]);assert.equal(await Claim.countDocuments(),1);
  console.log('PASS No budget settlement action, company-only dashboards/reports, protected legacy archive, audit events and mobile history; no browser exceptions or API 5xx');
 }catch(error){console.error(error);process.exitCode=1;}
 finally{if(browser)await browser.close();if(vite)await vite.close();if(server)await new Promise(r=>server.close(r));await mongoose.disconnect();if(replica)await replica.stop();}
})();
