const { test } = require('node:test');
const assert = require('node:assert/strict');
const validateBody = require('../src/middlewares/input.middleware');
const { isStrongPassword } = require('../src/utils/passwordRules');
const { dateOnly, money } = require('../src/utils/validation');
const nodemailer = require('nodemailer');
const sendCredentials = require('../src/utils/credentialEmail');

test('passwords require an uppercase letter, number, symbol and fit bcrypt byte limit', () => {
    assert.ok(isStrongPassword('Welcome1!'));
    for (const password of ['welcome1!', 'WELCOME1!', 'Welcome!!', 'Welcome12', 'A1!', 'A1!' + 'é'.repeat(35), null, {}]) assert.equal(isStrongPassword(password), false);
});

test('calendar dates and monetary inputs reject invalid or coerced values', () => {
    assert.equal(dateOnly('2028-02-29').toISOString().slice(0, 10), '2028-02-29');
    for (const date of ['2026-02-29', '2026-04-31', '0000-01-01', '2026-13-01', '12/08/2026']) assert.throws(() => dateOnly(date));
    for (const amount of [true, null, ' ', [], {}, -1, 1.234]) assert.throws(() => money(amount));
    assert.equal(money('123.45'), 123.45);
});

test('shared frontend validation rejects whitespace, weak passwords and invalid date ranges', async () => {
    const { validateValues, today } = await import('../../frontend/src/utils/validation.js');
    assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
    assert.throws(() => validateValues([{name:'name',label:'Name'}], {name:'   '}), /required/);
    const passwordField = [{name:'password',label:'Password',type:'password',autoComplete:'new-password'}];
    assert.throws(() => validateValues(passwordField,{password:'lowercase1!'}), /upper character/);
    assert.doesNotThrow(() => validateValues(passwordField,{password:'Welcome1!'}));
    assert.throws(() => validateValues(passwordField,{password:'WELCOME1!'}), /lower character/);
    assert.doesNotThrow(() => validateValues([{name:'checkInDate',label:'Check-in',type:'date'}, {name:'checkOutDate',label:'Checkout',type:'date'}], {checkInDate:'2026-12-10',checkOutDate:'2026-12-10'}));
    assert.throws(() => validateValues([{name:'amount',label:'Amount',type:'number'}],{amount:1.234}), /decimal/);
});

const check = body => {
    let status = 200;
    const req = { body };
    validateBody(req, { status(code) { status = code; return this; }, json() {} }, () => {});
    return { status, body: req.body };
};

test('JSON and multipart body validation rejects blank amounts and reversed dates', () => {
    for (const body of [{amount:''}, {amount:' '}, {startDate:'2026-02-30'}, {startDate:'2026-12-10',endDate:'2026-12-09'}, {checkInDate:'2026-12-10',checkOutDate:'2026-12-09'}, {email:'bad'}, {name:{'$gt':''}}]) assert.equal(check(body).status, 400);
    assert.equal(check({checkInDate:'2026-12-10',checkOutDate:'2026-12-10'}).status, 200);
    const valid = check({name:'  User  ',email:' user@example.com ',oldPassword:' Keep1! '});
    assert.equal(valid.status, 200);
    assert.equal(valid.body.name, 'User');
    assert.equal(valid.body.oldPassword, ' Keep1! ');
});

test('credential email contains sign-in credentials and reports missing configuration or rejection', async t => {
    const previous = { ...process.env };
    t.after(() => { for (const key of ['SMTP_HOST', 'SMTP_FROM', 'FRONTEND_URL']) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; } });
    delete process.env.SMTP_HOST;
    await assert.rejects(sendCredentials({email:'user@example.com'}, 'Welcome1!'), /not configured/);
    process.env.SMTP_HOST = 'smtp.example.com'; process.env.SMTP_FROM = 'admin@example.com'; process.env.FRONTEND_URL = 'https://travel.example.com';
    let message;
    const send = t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: async mail => { message = mail; return { accepted: [mail.to] }; } }));
    await sendCredentials({name:'User',email:'user@example.com',role:'Employee'}, 'Welcome1!');
    assert.equal(message.to, 'user@example.com');
    assert.equal(message.subject, 'Welcome to TravelFlow \u2013 Your Login Credentials');
    assert.match(message.text, /Dear User,/);
    assert.match(message.text, /Role: Employee/);
    assert.match(message.text, /Welcome1!/);
    assert.match(message.text, /change your password immediately after your first login/);
    assert.match(message.html, /<strong>Temporary Password:<\/strong>/);
    assert.match(message.html, /<em>This is an automated email\. Please do not reply\.<\/em>/);
    await sendCredentials({name:'A <B>',email:'user@example.com',role:'Finance'}, 'A<&9!');
    assert.ok(message.html.includes('Dear A &lt;B&gt;,'));
    assert.ok(message.html.includes('A&lt;&amp;9!'));
    assert.ok(!message.html.includes('A <B>'));
    assert.ok(message.text.includes('Temporary Password: A<&9!'));
    send.mock.mockImplementation(() => ({sendMail:async () => ({accepted:[]})}));
    await assert.rejects(sendCredentials({email:'user@example.com'}, 'Welcome1!'), /not accepted/);
});

test('all standard forms enforce dropdown membership, lengths, patterns and conditional requirements', async () => {
    const { validateValues, getValidationErrors } = await import('../../frontend/src/utils/validation.js');
    const fields = [{name:'name',label:'Name'}, {name:'role',label:'Role',options:['Employee','Finance']},
        {name:'reportingManager',label:'Reporting manager',required:v=>v.role==='Employee',show:v=>v.role==='Employee',options:[{value:'manager-id',label:'Manager'}]},
        {name:'source',label:'Source'}, {name:'destination',label:'Destination'}, {name:'remarks',label:'Remarks',required:false,type:'textarea'}];
    const values = {name:'Valid User',role:'Finance',source:'BLR',destination:'DEL'};
    assert.doesNotThrow(()=>validateValues(fields,values));
    for(const change of [{name:'a'.repeat(101)},{role:'Coordinator'},{source:'123'},{source:'BLRR'},{destination:'blr'},{remarks:'x'.repeat(4001)},{role:'Employee',reportingManager:'stale-id'}]) assert.throws(()=>validateValues(fields,{...values,...change}));
    const errors=getValidationErrors(fields,{...values,name:' ',role:'Employee',reportingManager:''});
    assert.ok(errors.name); assert.ok(errors.reportingManager);
    assert.doesNotThrow(()=>validateValues([{name:'token',label:'Token',disabled:true,options:[]}],{token:'historical-read-only-value'}));
});

test('form amounts reject coercion and obey current dynamic limits; hidden fields do not block submission', async () => {
    const { validateValues }=await import('../../frontend/src/utils/validation.js');
    const fields=[{name:'amount',label:'Amount',type:'number',min:0.01,max:v=>v.limit}];
    for(const amount of [true,[],{},'0x10','1e2',' ','12.345',0,-1,101]) assert.throws(()=>validateValues(fields,{amount,limit:100}));
    assert.doesNotThrow(()=>validateValues(fields,{amount:'12.34',limit:100}));
    assert.throws(()=>validateValues(fields,{amount:'12.34',limit:10}));
    const hidden=[{name:'checkInDate',label:'Check-in',type:'date',show:()=>false},{name:'checkOutDate',label:'Checkout',type:'date',show:()=>false}];
    assert.doesNotThrow(()=>validateValues(hidden,{checkInDate:'bad',checkOutDate:'also bad'}));
});

test('form date bounds, input normalization and password preservation stay consistent', async () => {
    const { validateValues, normalizeValues, today }=await import('../../frontend/src/utils/validation.js');
    const fields=[{name:'checkInDate',label:'Check-in',type:'date',min:'2030-01-01',max:'2030-01-10'},{name:'checkOutDate',label:'Checkout',type:'date',min:'2030-01-01',max:'2030-01-10'}];
    for(const dates of [{checkInDate:'2029-12-31',checkOutDate:'2030-01-02'},{checkInDate:'2030-01-03',checkOutDate:'2030-01-02'},{checkInDate:'2030-01-01',checkOutDate:'2030-01-11'}]) assert.throws(()=>validateValues(fields,dates));
    assert.doesNotThrow(()=>validateValues([{name:'paymentDate',label:'Payment date',type:'date'}],{paymentDate:today()}));
    const normalized=normalizeValues([{name:'name',label:'Name'},{name:'password',label:'Password',type:'password'},{name:'hidden',label:'Hidden',show:()=>false}],{name:'  User  ',password:' Keep1! ',hidden:'private'});
    assert.deepEqual(normalized,{name:'User',password:' Keep1! '});
});

test('file fields reject empty, oversized, disguised and wrong-format documents', async () => {
    const { validateValues }=await import('../../frontend/src/utils/validation.js');
    const fields=[{name:'confirmationDocument',label:'Ticket',type:'file',accept:'.pdf'}];
    for(const file of [{name:'ticket.pdf',size:0,type:'application/pdf'},{name:'ticket.pdf',size:5*1024*1024+1,type:'application/pdf'},
        {name:'ticket.exe',size:10,type:'application/pdf'},{name:'ticket.pdf',size:10,type:'image/png'},{name:'ticket.png',size:10,type:'image/png'}]) assert.throws(()=>validateValues(fields,{confirmationDocument:file}));
    assert.doesNotThrow(()=>validateValues(fields,{confirmationDocument:{name:'ticket.PDF',size:100,type:'application/pdf'}}));
});

test('API input rejects blank identity fields, invalid enums/IDs, duplicates and overlong values', () => {
    const id='a'.repeat(24);
    for(const body of [{name:' '},{code:' '},{role:'Coordinator'},{tier:'Tier 4'},{billingType:'Cash'},{name:'a'.repeat(101)},
        {email:'a'.repeat(250)+'@example.com'},{source:'123'},{travelRequest:'not-an-id'},{authorizedEmployees:[id,id]},
        {expenses:[id,id.toUpperCase()]},{revision:'0'},{amount:'0x10'},{amount:'1e2'},{bookingReference:'x'.repeat(101)}]) assert.equal(check(body).status,400,JSON.stringify(body));
    assert.equal(check({name:'Zoë Kumar',role:'Finance',authorizedEmployees:[id],amount:'12.34'}).status,200);
});
