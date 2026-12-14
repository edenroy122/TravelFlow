import { useState } from 'react';
import { Link } from 'react-router-dom';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import { formatINR, formatDate } from '../../utils/formatters';
import './Payments.css';
export default function Payments() {
 const bookings=useData('/booking/all','bookings');
 const expenses=useData('/expense/all','expenses');
 const [showHistory,setShowHistory]=useState(false);
 const archive=useData(showHistory?'/archive/reimbursements':null,'records');
 const rows=[
  ...bookings.data.filter(b=>b.travelRequest?.billingType==='Company'&&b.paymentStatus!=='Pending').map(b=>({_id:b._id,type:'Company booking',employee:b.travelRequest?.requestedBy?.name,reference:b.paymentReference,paymentDate:b.paymentDate,amount:b.bookingAmount,refund:b.refundAmount||0,status:b.paymentStatus})),
  ...expenses.data.filter(e=>e.status==='Approved'&&!e.booking).map(e=>({_id:e._id,type:'Company expense',employee:e.submittedBy?.name,reference:e.fundingReference||'Receipt verified',paymentDate:e.expenseDate,amount:e.amount,refund:0,status:'Verified'}))
 ];
 return <><div className="page-heading"><div><h1>Payment records</h1><p>Verified company payments and recorded refunds. Employees do not pay for business travel.</p></div><Link to="/expenses" className="btn btn-secondary">Company expenses</Link></div>
  <DataState loading={bookings.loading||expenses.loading} error={bookings.error||expenses.error} retry={()=>{bookings.reload();expenses.reload();}}><DataTable rows={rows} searchKeys={['employee','reference','type']} columns={[
   {key:'type',label:'Type'},{key:'employee',label:'Employee'},{key:'reference',label:'Payment reference'},{key:'paymentDate',label:'Paid on',render:r=>formatDate(r.paymentDate)},
   {key:'amount',label:'Paid',render:r=>formatINR(r.amount)},{key:'refund',label:'Refunded',render:r=>formatINR(r.refund)},{key:'status',label:'Status'}
  ]}/><p className="payment-note">These records verify payments completed outside TravelFlow. No payment gateway is used.</p></DataState>
  <button className="btn btn-secondary" onClick={()=>setShowHistory(v=>!v)}>{showHistory?'Hide historical payments':'View historical payments (read-only)'}</button>
  {showHistory&&<section className="panel"><h2>Historical Employee Paid records</h2><p className="form-note">Archived records are preserved without conversion. No approval or payment actions are available.</p><DataState {...archive} retry={archive.reload}><DataTable rows={archive.data} searchKeys={['employee.name','paymentReference']} columns={[
   {key:'employee',label:'Employee',render:r=>r.employee?.name},{key:'status',label:'Historical status'},{key:'claimedAmount',label:'Claimed',render:r=>formatINR(r.claimedAmount)},
   {key:'approvedAmount',label:'Approved',render:r=>formatINR(r.approvedAmount)},{key:'paymentReference',label:'Original payment reference'},{key:'paymentDate',label:'Payment date',render:r=>formatDate(r.paymentDate)}
  ]}/></DataState></section>}
 </>;
}