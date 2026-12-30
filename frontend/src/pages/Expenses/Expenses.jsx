import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import Form, { toMultipart } from '../../components/Form/Form';
import Modal from '../../components/Modal/Modal';
import Status from '../../components/Status/Status';
import FileLink from '../../components/FileLink/FileLink';
import { categories, tripLabel } from '../../utils/options';
import { formatINR, formatDate } from '../../utils/formatters';
import api from '../../api/axios';
import { isFinanceOwner } from '../../utils/financeOwnership';
import './Expenses.css';
export default function Expenses() {
 const {user}=useAuth(), {showToast}=useToast();
 const state=useData('/expense/all','expenses');
 const trips=useData('/travelRequest/'+(user.role==='Finance'?'finance/all':'all'),'travelRequests');
 const bookings=useData('/booking/all','bookings');
 const [create,setCreate]=useState(false),[review,setReview]=useState(null),[detail,setDetail]=useState(null);
 const eligible=trips.data.filter(t=>t.billingType==='Company'&&t.status==='Approved'&&t.managerStatus==='Approved'&&t.financeStatus==='Approved'&&!t.reconciled&&isFinanceOwner(t,user));
 const fields=[
  {name:'travelRequest',label:'Approved company trip',options:eligible.map(t=>({value:t._id,label:tripLabel(t)}))},
  {name:'expenseCategory',label:'Category',options:categories},
  {name:'booking',label:'Linked company booking',show:v=>['Flight','Hotel'].includes(v.expenseCategory),options:v=>bookings.data.filter(b=>b.status==='Confirmed'&&b.travelRequest?._id===v.travelRequest&&b.bookingType===v.expenseCategory).map(b=>({value:b._id,label:b.bookingReference+' · '+b.provider}))},
  {name:'expenseDate',label:'Expense date',type:'date'},
  {name:'amount',label:'Actual company cost (INR)',type:'number',min:0.01,max:v=>bookings.data.find(b=>b._id===v.booking)?.bookingAmount??eligible.find(t=>t._id===v.travelRequest)?.reservedAmount??1e12},
  {name:'paymentMethod',label:'Company payment method',options:['Corporate Card','Central Billing','Other']},
  {name:'paymentArrangement',label:'Authorized company payment arrangement',show:v=>v.paymentMethod==='Other',maxLength:200},
  {name:'fundingType',label:'Company funding type',options:['Direct Company Payment','Prepaid Arrangement','Company Advance']},
  {name:'fundingReference',label:'Company funding reference',required:v=>v.fundingType!=='Direct Company Payment',maxLength:100},
  {name:'description',label:'Description',type:'textarea'},
  {name:'receipt',label:'Company expense receipt (PDF or image, max 5MB)',type:'file'}
 ];
 return <>
  <div className="page-heading"><div><h1>Company expenses</h1><p>Record and verify actual company-funded food, transport and other travel costs.</p></div>{user.role==='Finance'&&<button className="btn btn-create" onClick={()=>setCreate(true)}><Plus size={16}/>Record company expense</button>}</div>
  <DataState {...state} retry={state.reload}><DataTable rows={state.data} searchKeys={['description','expenseCategory','submittedBy.name','fundingReference']} columns={[
   {key:'description',label:'Expense',render:e=><><strong>{e.expenseCategory}</strong><small>{e.description}</small></>},
   {key:'trip',label:'Trip',render:e=>tripLabel(e.travelRequest)},{key:'employee',label:'Employee',render:e=>e.submittedBy?.name},
   {key:'amount',label:'Actual cost',render:e=>formatINR(e.amount)},{key:'fundingType',label:'Company funding'},
   {key:'status',label:'Status',render:e=><Status value={e.status}/>},
   {key:'actions',label:'Actions',render:e=><div className="table-actions"><button className="btn btn-small btn-secondary" onClick={()=>setDetail(e)}>Details</button>{isFinanceOwner(e.travelRequest,user)&&!e.travelRequest?.reconciled&&['Draft','Submitted'].includes(e.status)&&<><button className="btn btn-small btn-ghost" onClick={()=>setReview({item:e,action:'approve'})}>Verify expense</button><button className="btn btn-small btn-ghost" onClick={()=>setReview({item:e,action:'reject'})}>Reject</button></>}</div>}
  ]}/></DataState>
  {create&&<Modal title="Record company expense" onClose={()=>setCreate(false)}><Form submitClassName="btn-create" fields={fields} initial={{expenseCategory:'Food',fundingType:'Direct Company Payment'}} onSubmit={async v=>{await api.post('/expense/create',toMultipart(v),{headers:{'Content-Type':'multipart/form-data'}});setCreate(false);await state.reload();showToast('Company expense recorded','success');}} onCancel={()=>setCreate(false)}><p className="form-note">Record actual receipted costs paid with company funds. An advance-funded cost must reference a company-issued advance; this does not issue an advance or create an employee claim.</p></Form></Modal>}
  {review&&<Modal title={review.action==='approve'?'Verify company expense':'Reject company expense'} onClose={()=>setReview(null)}><Form fields={[{name:'remarks',label:'Review remarks',type:'textarea',required:review.action==='reject'}]} onSubmit={async v=>{await api.patch('/expense/'+review.item._id+'/'+review.action,v);setReview(null);await state.reload();showToast('Company expense updated','success');}} onCancel={()=>setReview(null)}><p className="form-note">Verify the actual company-funded cost and receipt. This action does not make a payment.</p><FileLink path={review.item.receipt}/></Form></Modal>}
  {detail&&<Modal title="Company expense details" onClose={()=>setDetail(null)}><div className="modal-body"><dl className="detail-list">{[['Description',detail.description],['Amount',formatINR(detail.amount)],['Date',formatDate(detail.expenseDate)],['Company instrument',detail.paymentInstrument],['Funding type',detail.fundingType],['Funding reference',detail.fundingReference],['Recorded by',detail.recordedBy?.name],['Verified by',detail.reviewedBy?.name],['Remarks',detail.remarks]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl><FileLink path={detail.receipt}/></div></Modal>}
 </>;
}
