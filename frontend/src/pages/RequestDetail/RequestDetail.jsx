import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import useData, { DataState } from '../../hooks/useData';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Status from '../../components/Status/Status';
import Modal from '../../components/Modal/Modal';
import Form from '../../components/Form/Form';
import { formatINR, formatDate } from '../../utils/formatters';
import api from '../../api/axios';
import FinanceOwner from '../../components/FinanceOwner/FinanceOwner';
import { canAssignFinance, isFinanceOwner, financeOwnerId } from '../../utils/financeOwnership';
import './RequestDetail.css';
export default function RequestDetail(){
 const {id}=useParams();const {user}=useAuth();const {showToast}=useToast();const state=useData('/travelRequest/'+id);const r=state.data?.travelRequest;
 const [action,setAction]=useState('');
 const financeUsers=useData(user.role==='Admin'?'/user/getAllUser':null,'users');
 const editable=r&&r.billingType==='Company'&&user.role==='Employee'&&r.status==='Pending'&&r.managerStatus==='Pending'&&r.financeStatus==='Pending';
 const reviewable=r&&r.billingType==='Company'&&r.status==='Pending'&&((user.role==='Manager'&&r.managerStatus==='Pending')||(isFinanceOwner(r,user)&&r.managerStatus==='Approved'&&r.financeStatus==='Pending'));
 const submit=async v=>{
  if(action==='Cancel')await api.patch('/travelRequest/'+id+'/cancel');
  else if(action==='Reassign')await api.patch('/travelRequest/'+id+'/finance-assignment',{...v,expectedOwner:financeOwnerId(r)});
  else await api.patch('/travelRequest/'+id+'/review',{action,remarks:v.remarks});
  setAction('');await state.reload();showToast('Travel request updated','success');
 };
 return <><Link className="back-link" to="/requests">← Travel requests</Link><DataState {...state} retry={state.reload}>{r&&<>
 <div className="page-heading"><div><div className="eyebrow">{r.projectCode||'TRAVEL REQUEST'} · {r.travelType}</div><h1>{r.source} → {r.destination}</h1><p>{formatDate(r.startDate)} — {formatDate(r.endDate)} · {r.durationDays} days · {r.requestedBy?.name}</p></div><div className="heading-actions"><Status value={r.status}/>{editable&&<><Link className="btn btn-secondary" to={'/requests/'+id+'/edit'}>Edit request</Link><button className="btn btn-danger-soft" onClick={()=>setAction('Cancel')}>Cancel request</button></>}{reviewable&&<><button className="btn btn-danger-soft" onClick={()=>setAction('Reject')}>Reject</button><button className="btn btn-primary" onClick={()=>setAction('Approve')}>Approve</button></>}
 </div></div>
 {r.billingType==='Company'&&<section className="finance-assignment-panel"><div><h2>Finance owner</h2><FinanceOwner trip={r} onChanged={state.reload}/></div>{user.role==='Admin'&&canAssignFinance(r)&&<button className="btn btn-secondary" onClick={()=>setAction('Reassign')}>Reassign Finance</button>}</section>}
 {r.billingType!=="Company"&&<p className="form-note">Historical Employee Paid request. This record is read-only; existing payments and claims are preserved.</p>}<div className="approval-flow">{[['Submitted','Approved',r.requestedBy?.name],['Manager review',r.managerStatus,r.reportingManager?.name],['Finance review',r.financeStatus,r.financeReviewedBy?.name]].map(([label,status,name],i)=>{const Icon=status==='Approved'?CheckCircle2:status==='Rejected'?XCircle:Clock;return <div key={label} className={'approval-step '+status.toLowerCase()}><Icon size={23}/><div><strong>{i+1}. {label}</strong><small>{name||'Awaiting review'}</small></div><Status value={status}/></div>;})}</div>
 <div className="request-detail-grid"><section className="panel"><h2>Trip information</h2><dl className="detail-list">{[['Trip Title/Purpose',r.purpose],['Travel Category',r.travelCategory||'Not specified'],['Travel start date',formatDate(r.startDate)],['Travel end date',formatDate(r.endDate)],['Project code',r.projectCode],['Department Cost Center',r.costCenter?.code+' · '+r.costCenter?.name],['Policy tier',r.policyTier],['Payment method',r.billingType==='Employee'?'Employee Paid':'Company Paid'],['Flight class',r.flightClass],['Seat preference',r.flightSeatPreference||'No preference'],['Flight time',r.preferredFlightTime||'No preference'],['Hotel preference',r.preferredHotelChain||'No preference']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl></section>
<<<<<<< HEAD
 <section className="panel"><h2>Budget breakdown</h2><dl className="detail-list">{[['Estimated flight',formatINR(r.flightEstimate)],['Hotel · '+r.durationNights+' nights',formatINR(r.hotelNightlyRate*r.durationNights)],['Food · '+r.durationDays+' days',formatINR(r.dailyPerDiem*r.durationDays)],['Estimated total',formatINR(r.estimatedCost)],...(r.originalAvailableBudget!==null&&r.originalAvailableBudget!==undefined?[['Available before reservation',formatINR(r.originalAvailableBudget)]]:[]),['Reserved amount',formatINR(r.reservedAmount)],...(r.reconciled?[['Actual company spending',formatINR(r.actualCompanySpending||0)],['Settled expenses',formatINR(r.finalSettledAmount)],['Unused reservation released',formatINR(r.reservedAmount-r.finalSettledAmount)]]:[])].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
=======
 <section className="panel"><h2>Budget breakdown</h2><dl className="detail-list">{[['Estimated flight',formatINR(r.flightEstimate)],['Hotel · '+r.durationNights+' nights',formatINR(r.hotelNightlyRate*r.durationNights)],['Food · '+r.durationDays+' days',formatINR(r.dailyPerDiem*r.durationDays)],['Estimated total',formatINR(r.estimatedCost)],...(r.reconciled?[['Actual company spending',formatINR(r.actualCompanySpending||0)],['Settled expenses',formatINR(r.finalSettledAmount)],['Unused reservation released',formatINR(r.reservedAmount-r.finalSettledAmount)]]:[])].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
>>>>>>> 0ff9c8a (updated)
 </section>
 <section className="panel"><h2>Manager remarks</h2><p className="review-remarks">{r.managerRemarks||'No remarks recorded.'}</p><small className="muted">{formatDate(r.managerReviewedAt)}</small></section><section className="panel"><h2>Finance remarks</h2><p className="review-remarks">{r.financeRemarks||'No remarks recorded.'}</p><small className="muted">{formatDate(r.financeReviewedAt)}</small></section></div>
 {action&&<Modal title={action==='Reassign'?'Reassign Finance':action+' travel request'} onClose={()=>setAction('')}><Form fields={action==='Reassign'?[{name:'financeUserId',label:'Finance user',options:financeUsers.data.filter(u=>u.role==='Finance'&&u.status==='Active'&&u._id!==financeOwnerId(r)).map(u=>({value:u._id,label:u.name+' · '+u.email}))},{name:'reason',label:'Reassignment reason',type:'textarea'}]:['Approve','Reject'].includes(action)?[{name:'remarks',label:'Review remarks',type:'textarea',required:action==='Reject'}]:[]} onSubmit={submit} submitLabel={action} onCancel={()=>setAction('')}>
 {action==='Reassign'&&<DataState {...financeUsers} retry={financeUsers.reload}><p className="form-note">The selected Finance user becomes responsible for approval, bookings and expense changes. Existing approvals, payments and budgets remain unchanged.</p></DataState>}
 {action==='Cancel'&&<p className="form-note">Cancel this unreviewed request? A new request will be required if your plans change.</p>}</Form></Modal>}
 </>}</DataState></>;
}
