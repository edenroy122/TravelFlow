import { useState } from 'react';
import { Plus, Search, Building2, Wallet, History, Pencil, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import Form from '../../components/Form/Form';
import Modal from '../../components/Modal/Modal';
import Status from '../../components/Status/Status';
import { formatINR, formatDate } from '../../utils/formatters';
import { departments } from '../../utils/options';
import api from '../../api/axios';
import './CostCenters.css';
export default function CostCenters(){
 const {user}=useAuth();const {showToast}=useToast();
 const state=useData('/costCenter/getallCostCenter','costCenters');
 const [editing,setEditing]=useState(null);const [budget,setBudget]=useState(null);const [history,setHistory]=useState(null);const [detail,setDetail]=useState(null);
 const admin=user.role==='Admin';
 const [search,setSearch]=useState('');const [status,setStatus]=useState('');const [page,setPage]=useState(1);
 const filtered=state.data.filter(c=>(!status||c.status===status)&&[c.code,c.name,c.department].some(value=>String(value||'').toLowerCase().includes(search.trim().toLowerCase())));
 const totals=filtered.reduce((sum,c)=>({total:sum.total+Number(c.totalBudget||0),available:sum.available+Number(c.availableBudget||0),spent:sum.spent+Number(c.actualTravelSpending||0)}),{total:0,available:0,spent:0});
 const pages=Math.max(1,Math.ceil(filtered.length/6));const current=Math.min(page,pages);
 const save=async v=>{
  const payload={...v};
  if(editing._id)await api.patch('/costCenter/updateCostCenter/'+editing._id,payload);
  else await api.post('/costCenter/createCostCenter',payload);
  setEditing(null);await state.reload();showToast('Department Cost Center saved','success');
 };
 return <div className="cost-center-page"><div className="page-heading"><div><div className="eyebrow">TRAVEL BUDGETS</div><h1>Department Cost Centers</h1><p>Track available funds and manage each department's travel allocation.</p></div>{admin&&<button className="btn btn-create" onClick={()=>setEditing({status:'Active',department:'IT',totalBudget:0})}><Plus size={16}/>Create Department Cost Center</button>}</div>
 <DataState {...state} retry={state.reload}>
  <div className="centers-toolbar"><label className="centers-search"><Search size={17}/><input type="search" aria-label="Search Department Cost Centers" placeholder="Search code, name or department" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></label><select aria-label="Filter Department Cost Center status" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}><option value="">All statuses</option><option>Active</option><option>Inactive</option></select></div>
  <div className="centers-summary" aria-label="Department budget totals">{[['Total budget',totals.total],['Available budget',totals.available],['Spent amount',totals.spent]].map(([label,value])=><div key={label}><span>{label}</span><strong>{formatINR(value)}</strong></div>)}</div>
  <div className="center-list"><table className="center-list-table"><thead><tr><th scope="col">Department Cost Center</th><th scope="col">Department</th><th scope="col">Total budget</th><th scope="col">Available budget</th><th scope="col">Spent amount</th><th scope="col">Status</th><th scope="col">Details</th></tr></thead><tbody>{filtered.slice((current-1)*6,current*6).map(c=><tr key={c._id} aria-label={'Department Cost Center '+c.code} tabIndex={0} onClick={()=>setDetail(c)} onKeyDown={e=>{if(e.target===e.currentTarget&&['Enter',' '].includes(e.key)){e.preventDefault();setDetail(c);}}}>
    <td data-label="Department Cost Center"><strong className="center-list-code">{c.code}</strong><small>{c.name}</small></td>
    <td data-label="Department"><span className="center-department">{c.department||'Unassigned'}</span></td>
    <td data-label="Total budget">{formatINR(c.totalBudget)}</td>
    <td data-label="Available budget"><strong className="center-list-available">{formatINR(c.availableBudget)}</strong></td>
    <td data-label="Spent amount">{formatINR(c.actualTravelSpending)}</td>
    <td data-label="Status"><Status value={c.status}/></td>
    <td data-label="Details"><button className="btn btn-small btn-secondary" onClick={e=>{e.stopPropagation();setDetail(c);}}>Details</button></td>
  </tr>)}</tbody></table></div>
  {!filtered.length&&<div className="centers-empty"><Building2 size={30}/><h2>{state.data.length?'No matching cost centers':'No Department Cost Centers yet'}</h2><p>{state.data.length?'Try a different search or status filter.':'Department budgets will appear here once a cost center is created.'}</p>{(search||status)&&<button className="btn btn-secondary" onClick={()=>{setSearch('');setStatus('');setPage(1);}}>Clear filters</button>}</div>}
  <div className="centers-pagination"><span>{filtered.length} Department Cost Center{filtered.length===1?'':'s'}</span><div><button className="icon-button" aria-label="Previous page" disabled={current<=1} onClick={()=>setPage(current-1)}><ChevronLeft size={16}/></button><span>Page {current} of {pages}</span><button className="icon-button" aria-label="Next page" disabled={current>=pages} onClick={()=>setPage(current+1)}><ChevronRight size={16}/></button></div></div>
 </DataState>
 {detail&&<Modal title={'Department Cost Center - '+detail.code} onClose={()=>setDetail(null)}><div className="modal-body"><dl className="detail-list">{[
  ['Code',detail.code],['Name',detail.name],['Department',detail.department||'Unassigned'],['Status',<Status value={detail.status}/>],
  ['Total budget',formatINR(detail.totalBudget)],['Available budget',formatINR(detail.availableBudget)],
  ['Spent amount',formatINR(detail.actualTravelSpending||0)]
 ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className="center-detail-actions"><button className="btn btn-secondary" onClick={()=>{setHistory(detail);setDetail(null);}}><History size={15}/>History</button>{admin&&<><button className="btn btn-secondary" onClick={()=>{setEditing(detail);setDetail(null);}}><Pencil size={15}/>Edit</button><button className="btn btn-secondary" onClick={()=>{setBudget(detail);setDetail(null);}}><Wallet size={15}/>Adjust budget</button></>}</div></div></Modal>}
 {editing&&<Modal title={editing._id?'Edit Department Cost Center':'Create Department Cost Center'} onClose={()=>setEditing(null)}><Form submitClassName={editing._id?'btn-primary':'btn-create'} initial={editing} fields={[
 {name:'code',label:'Code'},{name:'name',label:'Name'},{name:'department',label:'Department',options:editing._id&&editing.authorizedEmployees?.length?[...departments,'All']:departments},
 ...(!editing._id?[{name:'totalBudget',label:'Initial budget (INR)',type:'number'}]:[]),{name:'status',label:'Status',options:['Active','Inactive']}
 ]} onSubmit={save} onCancel={()=>setEditing(null)}><p className="form-note">{editing._id ? 'Existing access permissions are preserved when you edit this Department Cost Center.' : 'Employees in the selected department can access this Department Cost Center.'}</p></Form></Modal>}
 {budget&&<Modal title={'Adjust budget · '+budget.code} onClose={()=>setBudget(null)}><Form fields={[{name:'type',label:'Adjustment',options:['Increase','Decrease']},{name:'amount',label:'Amount (INR)',type:'number',min:0.01,max:v=>v.type==='Decrease'?Math.min(budget.availableBudget,budget.totalBudget):Math.max(0,1e12-budget.totalBudget)},{name:'reason',label:'Reason',type:'textarea'}]} initial={{type:'Increase'}} onSubmit={async v=>{await api.patch('/costCenter/updateCostCenterBudget/'+budget._id,v);setBudget(null);await state.reload();showToast('Budget updated','success');}} onCancel={()=>setBudget(null)}/></Modal>}
 {history&&<Modal title={'Budget history · '+history.code} onClose={()=>setHistory(null)}><div className="modal-body"><DataTable rows={[...history.budgetHistory].reverse()} searchKeys={['reason','type']} columns={[{key:'type',label:'Type'},{key:'amount',label:'Amount',render:h=>formatINR(h.amount)},{key:'reason',label:'Reason'},{key:'updatedAt',label:'Date',render:h=>formatDate(h.updatedAt)},{key:'actor',label:'By',render:h=>h.updatedBy?.name||'—'}]}/></div></Modal>}
 </div>;
}
