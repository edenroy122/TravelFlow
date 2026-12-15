import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import { formatINR, formatDate } from '../../utils/formatters';
import './Payments.css';
export default function Payments() {
 const bookings=useData('/booking/all','bookings');
 const expenses=useData('/expense/all','expenses');
 const rows=[
  ...bookings.data.filter(b=>b.travelRequest?.billingType==='Company'&&b.paymentStatus!=='Pending').map(b=>({_id:b._id,type:'Company booking',employee:b.travelRequest?.requestedBy?.name,reference:b.paymentReference,paymentDate:b.paymentDate,amount:b.bookingAmount,refund:b.refundAmount||0,status:b.paymentStatus})),
  ...expenses.data.filter(e=>e.status==='Approved'&&!e.booking).map(e=>({_id:e._id,type:'Company expense',employee:e.submittedBy?.name,reference:e.fundingReference||'Receipt verified',paymentDate:e.expenseDate,amount:e.amount,refund:0,status:'Verified'}))
 ];
 return <><div className="page-heading"><div><h1>Payment records</h1><p>Verified company payments for business travel. Employees do not pay for business travel.</p></div></div>
  <DataState loading={bookings.loading||expenses.loading} error={bookings.error||expenses.error} retry={()=>{bookings.reload();expenses.reload();}}><DataTable rows={rows} searchKeys={['employee','reference','type']} columns={[
   {key:'type',label:'Type'},{key:'employee',label:'Employee'},{key:'reference',label:'Payment reference'},{key:'paymentDate',label:'Paid on',render:r=>formatDate(r.paymentDate)},
   {key:'amount',label:'Paid',render:r=>formatINR(r.amount)},{key:'status',label:'Status'}
  ]}/></DataState>

 </>;
}