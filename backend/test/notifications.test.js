const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const fixture = require('./helpers/company');
const { api, users, Notification, app } = fixture;

before(() => fixture.setup('notifications'));
after(fixture.cleanup);
beforeEach(() => Notification.deleteMany({}));

test('all four roles see only their own unread count and notification records', async () => {
 for (const role of ['Admin', 'Employee', 'Manager', 'Finance']) {
  await Notification.create([
   { user: users[role]._id, title: role+' one', message: 'First update' },
   { user: users[role]._id, title: role+' two', message: 'Second update' },
   { user: users[role]._id, title: role+' read', message: 'Already seen', read: true }
  ]);
 }
 for (const role of ['Admin', 'Employee', 'Manager', 'Finance']) {
  const count = await api('get', '/notifications/unread-count', role);
  assert.equal(count.status, 200);assert.equal(count.body.unreadCount, 2);
  const list = await api('get', '/notifications', role);
  assert.equal(list.status, 200);assert.equal(list.body.notifications.length, 3);
  assert.ok(list.body.notifications.every(item => item.user === String(users[role]._id)));
 }
});

test('marking read is owner-only, idempotent, and immediately reduces the count', async () => {
 const item = await Notification.create({ user: users.Employee._id, title: 'Approved', message: 'Travel approved' });
 assert.equal((await api('patch', '/notifications/'+item._id+'/read', 'Finance')).status, 404);
 assert.equal((await api('get', '/notifications/unread-count')).body.unreadCount, 1);
 assert.equal((await api('patch', '/notifications/not-an-id/read')).status, 400);
 for (let i=0;i<2;i++) assert.equal((await api('patch', '/notifications/'+item._id+'/read')).status, 200);
 assert.equal((await api('get', '/notifications/unread-count')).body.unreadCount, 0);
 assert.equal((await Notification.findById(item._id)).read, true);
});

test('unread count includes records beyond the hundred-item notification list', async () => {
 await Notification.insertMany(Array.from({length:105}, (_,i) => ({user:users.Finance._id,title:'Update '+i,message:'Booking update'})));
 assert.equal((await api('get', '/notifications', 'Finance')).body.notifications.length, 100);
 assert.equal((await api('get', '/notifications/unread-count', 'Finance')).body.unreadCount, 105);
});

test('notifications and counts require authentication', async () => {
 for (const path of ['/notifications', '/notifications/unread-count']) {
  assert.equal((await request(app).get('/api'+path)).status, 401);
 }
});

test('request submission notifies only its Manager; approvals notify the Employee and Finance', async () => {
 const trip = await fixture.create();
 const managerItems = (await api('get', '/notifications', 'Manager')).body.notifications;
 assert.equal(managerItems.length, 1);
 assert.equal(managerItems[0].link, '/requests/'+trip._id);
 assert.equal((await api('get', '/notifications/unread-count', 'OtherManager')).body.unreadCount, 0);
 await fixture.approve(trip);
 assert.equal((await api('get', '/notifications/unread-count', 'Employee')).body.unreadCount, 2);
 assert.equal((await api('get', '/notifications/unread-count', 'OtherEmployee')).body.unreadCount, 0);
 assert.equal((await api('get', '/notifications/unread-count', 'Finance')).body.unreadCount, 2);
});

test('notification failure rolls back the submitted request instead of saving an invisible pending request', async () => {
 const original = Notification.create;
 const count = await fixture.Trip.countDocuments();
 Notification.create = async () => { throw new Error('Notification write failed'); };
 try {
  const response = await api('post', '/travelRequest/create/'+users.Manager._id+'/'+fixture.center._id).send(fixture.travelData());
  assert.equal(response.status, 500);
  assert.equal(await fixture.Trip.countDocuments(), count);
 } finally { Notification.create = original; }
});
