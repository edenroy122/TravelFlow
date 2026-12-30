const {test}=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
process.env.NODE_ENV='production';
process.env.FRONTEND_URL='https://travel-flow-frontend-blue.vercel.app/login, https://second.example.com/';
const app=require('../src/app');

test('production CORS uses origins and accepts the deployed frontend preflight',async()=>{
 for(const origin of ['https://travel-flow-frontend-blue.vercel.app','https://second.example.com']){
  const result=await request(app).options('/api/auth/login').set('Origin',origin).set('Access-Control-Request-Method','POST').set('Access-Control-Request-Headers','content-type');
  assert.equal(result.status,204);assert.equal(result.headers['access-control-allow-origin'],origin);
 }
});
test('production CORS still rejects unrelated sites',async()=>{
 for(const origin of ['https://unrelated.example.com','https://travel-flow-frontend-blue.vercel.app.evil.example','http://travel-flow-frontend-blue.vercel.app']){
  const result=await request(app).options('/api/auth/login').set('Origin',origin).set('Access-Control-Request-Method','POST');
  assert.equal(result.status,403);assert.equal(result.headers['access-control-allow-origin'],undefined);
 }
});
test('frontend API URL includes /api when a Render root URL is supplied',async()=>{
 const {normalizeApiBaseUrl}=await import('../../frontend/src/utils/apiBaseUrl.js');
 for(const input of ['https://travelflow-server.onrender.com','https://travelflow-server.onrender.com/',' https://travelflow-server.onrender.com/api/ ']){
  assert.equal(normalizeApiBaseUrl(input),'https://travelflow-server.onrender.com/api');
 }
 assert.equal(normalizeApiBaseUrl('http://localhost:3000/api'),'http://localhost:3000/api');
 assert.throws(()=>normalizeApiBaseUrl('file:///api'));
});
<<<<<<< HEAD
=======
test('frontend gives actionable guidance when the API cannot be reached',async()=>{
 const {getApiErrorMessage}=await import('../../frontend/src/utils/formatters.js');
 assert.match(getApiErrorMessage({code:'ERR_NETWORK',message:'Network Error'}),/VITE_API_BASE_URL.*\/api/);
 assert.equal(getApiErrorMessage({response:{data:{message:'Invalid email or password'}}}),'Invalid email or password');
});
>>>>>>> 0ff9c8a (updated)
