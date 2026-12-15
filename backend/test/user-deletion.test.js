const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/company');
const { api, users, User, Trip, Audit } = h;
before(() => h.setup('user_deletion'), { timeout: 600000 });
after(h.cleanup);

test('only Admin can delete; administrator accounts and assigned managers are protected', async () => {
 for (const role of ['Employee','Manager','Finance']) {
  assert.equal((await api('patch','/user/deleteUser/'+users.OtherEmployee._id,role)).status,403);
 }
 assert.equal((await api('patch','/user/deleteUser/bad-id','Admin')).status,400);
 assert.equal((await api('patch','/user/deleteUser/'+users.Admin._id,'Admin')).status,403);
 const blocked=await api('patch','/user/deleteUser/'+users.Manager._id,'Admin');
 assert.equal(blocked.status,409);assert.match(blocked.body.message,/Reassign/);
 assert.equal((await User.findById(users.Manager._id)).deletedAt,null);
});

test('audit failure rolls back deletion and preserves account access', async () => {
 const original=Audit.create;
 Audit.create=async function(docs,...args){if(docs.some(d=>d.action==='USER_DELETED'))throw new Error('Audit unavailable');return original.call(this,docs,...args);};
 try { assert.equal((await api('patch','/user/deleteUser/'+users.OtherFinance._id,'Admin')).status,500); }
 finally { Audit.create=original; }
 const user=await User.findById(users.OtherFinance._id);
 assert.equal(user.status,'Active');assert.equal(user.deletedAt,null);
 assert.equal((await api('get','/user/profile','OtherFinance')).status,200);
});

test('deleted employee disappears from management, loses access, and retains travel history', async () => {
 const trip=await h.create();
 const response=await api('patch','/user/deleteUser/'+users.Employee._id,'Admin');
 assert.equal(response.status,200,JSON.stringify(response.body));
 const archived=await User.findById(users.Employee._id).select('+tokenVersion');
 assert.ok(archived.deletedAt);assert.equal(archived.status,'Inactive');assert.equal(archived.tokenVersion,1);
 const list=await api('get','/user/getAllUser','Admin');
 assert.ok(!list.body.users.some(u=>u._id===String(users.Employee._id)));
 assert.equal((await api('get','/user/profile','Employee')).status,401);
 assert.equal((await api('patch','/user/status/'+users.Employee._id,'Admin').send({status:'Active'})).status,404);
 assert.equal((await api('patch','/user/updateuser/'+users.Employee._id,'Admin').send({name:'Changed'})).status,404);
 assert.equal((await api('patch','/user/deleteUser/'+users.Employee._id,'Admin')).status,404);
 const retained=await Trip.findById(trip._id).populate('requestedBy','name email');
 assert.equal(retained.requestedBy.email,users.Employee.email);
 assert.equal(await Audit.countDocuments({action:'USER_DELETED',entityId:users.Employee._id}),1);
 const dashboard=await api('get','/dashboard','Admin');
 assert.equal(dashboard.body.kpis.totalUsers,6);
});

test('manager without assigned employees can be removed from available managers', async () => {
 const result=await api('patch','/user/deleteUser/'+users.OtherManager._id,'Admin');
 assert.equal(result.status,200,JSON.stringify(result.body));
 const managers=await api('get','/user/managers','Admin');
 assert.ok(!managers.body.managers.some(u=>u._id===String(users.OtherManager._id)));
});


test('legacy email index migration is repeatable and permits email reuse for a deleted account', async () => {
 // Reproduce the global unique index from databases created before deletion support.
 await User.collection.createIndex({email:1},{unique:true,name:'email_1'});
 const migrate=require('../src/utils/userEmailIndex');
 await migrate();await migrate();
 const indexes=await User.collection.indexes();
 assert.ok(indexes.some(i=>i.name==='unique_live_user_email'&&i.unique&&i.partialFilterExpression));
 assert.ok(!indexes.some(i=>i.name==='email_1'));
 const password='Replacement9!';
 const payload={name:'Replacement Employee',email:users.Employee.email,role:'Employee',department:'IT',
  reportingManager:String(users.Manager._id),policyTier:'Tier 3',password};
 const created=await api('post','/user/createUser','Admin').send(payload);
 assert.equal(created.status,201,JSON.stringify(created.body));
 const replacement=created.body.user._id;
 assert.notEqual(replacement,String(users.Employee._id));
 const login=await api('post','/auth/login','Admin').send({email:users.Employee.email,password});
 assert.equal(login.status,200,JSON.stringify(login.body));assert.equal(login.body.user.id,replacement);
 assert.equal((await api('post','/user/createUser','Admin').send(payload)).status,409);
 const oldAccount=await User.findById(users.Employee._id);
 assert.ok(oldAccount.deletedAt);assert.equal(oldAccount.email,users.Employee.email);
 assert.equal((await api('get','/user/profile','Employee')).status,401);
 const historic=await Trip.findOne({requestedBy:users.Employee._id}).populate('requestedBy','name email');
 assert.equal(historic.requestedBy.name,users.Employee.name);
 const list=(await api('get','/user/getAllUser','Admin')).body.users;
 assert.equal(list.filter(u=>u.email===users.Employee.email).length,1);
 const reset=await api('post','/auth/forgot-password','Admin').send({email:users.Employee.email});
 assert.equal(reset.status,200);assert.ok(reset.body.resetToken);
 const replacementWithReset=await User.findById(replacement).select('+resetPasswordToken');
 assert.ok(replacementWithReset.resetPasswordToken);
 assert.equal((await User.findById(users.Employee._id).select('+resetPasswordToken')).resetPasswordToken,null);
 // A second deletion and recreation must not collide with either retained identity.
 assert.equal((await api('patch','/user/deleteUser/'+replacement,'Admin')).status,200);
 const recreated=await api('post','/user/createUser','Admin').send(payload);
 assert.equal(recreated.status,201,JSON.stringify(recreated.body));
 assert.notEqual(recreated.body.user._id,replacement);
 assert.equal(await User.countDocuments({email:users.Employee.email}),3);

 // Inactive accounts still reserve their email: they have not been deleted.
 await User.updateOne({_id:users.OtherFinance._id},{$set:{status:'Inactive'}});
 const duplicate=await api('post','/user/createUser','Admin').send({...payload,email:users.OtherFinance.email});
 assert.equal(duplicate.status,409);
});


test('concurrent registrations cannot create two non-deleted accounts with one email', async () => {
 const payload={name:'Concurrent User',email:'concurrent@company.example',role:'Finance',department:'Finance',password:'Concurrent9!'};
 const responses=await Promise.all([1,2].map(()=>api('post','/user/createUser','Admin').send(payload)));
 assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);
 assert.equal(await User.countDocuments({email:payload.email,deletedAt:null}),1);
});
