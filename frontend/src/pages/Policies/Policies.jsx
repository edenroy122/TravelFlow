import { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useData, { DataState } from '../../hooks/useData';
import Form from '../../components/Form/Form';
import Modal from '../../components/Modal/Modal';
import Status from '../../components/Status/Status';
import { tiers, flightClasses } from '../../utils/options';
import { formatINR, getApiErrorMessage } from '../../utils/formatters';
import api from '../../api/axios';
import './Policies.css';
export default function Policies(){
 const {user}=useAuth();const {showToast}=useToast();const state=useData('/travelPolicy','policies');
 const [editing,setEditing]=useState(null);const [busy,setBusy]=useState(false);
 const missingTiers=tiers.filter(tier=>!state.data.some(policy=>policy.tier===tier));
 const toggle=async p=>{if(busy)return;setBusy(true);try{await api.patch('/travelPolicy/'+p._id+'/status',{status:p.status==='Active'?'Inactive':'Active'});await state.reload();}catch(e){showToast(getApiErrorMessage(e),'error');}finally{setBusy(false);}};
 return <><div className="page-heading"><div><h1>Travel policies</h1><p>Clear travel limits for every policy tier. All allowances are in INR.</p></div>{user.role==='Admin'&&<button className="btn btn-create" disabled={state.loading||!!state.error||!missingTiers.length} onClick={()=>setEditing({tier:missingTiers[0],flightClass:'Economy'})}><Plus size={16}/>Create policy</button>}</div>
 <DataState {...state} retry={state.reload}>{missingTiers.length>0&&<p className="policy-setup-notice" role="status">Missing travel policies: {missingTiers.join(', ')}. Employees assigned to these tiers cannot submit travel requests. {user.role==='Admin'?'Create a policy for each required tier using your company’s approved limits.':'Ask your administrator to configure these tiers.'}</p>}<div className="policy-grid">{state.data.map(p=><section className="panel policy-card" key={p._id}><div className="policy-header"><div className="policy-icon"><ShieldCheck size={23}/></div><Status value={p.status}/></div><h2>{p.tier}</h2><p>{p.flightClass} class entitlement</p><dl className="detail-list">{[['Flight allowance',formatINR(p.maxFlightAmount)],['Hotel per night',formatINR(p.maxHotelPerNight)],['Food per day',formatINR(p.maxFoodPerDay)]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
 {user.role==='Admin'&&<div className="policy-actions"><button className="btn btn-secondary" onClick={()=>setEditing(p)}>Edit policy</button><button className="btn btn-ghost" disabled={busy} onClick={()=>toggle(p)}>{p.status==='Active'?'Deactivate':'Activate'}</button></div>}</section>)}</div>{!state.data.length&&<div className="empty-state">No travel policies configured.</div>}</DataState>
 {editing&&<Modal title={editing._id?'Edit travel policy':'Create travel policy'} onClose={()=>setEditing(null)}><Form submitClassName={editing._id?'btn-primary':'btn-create'} initial={editing} fields={[{name:'tier',label:'Tier',options:editing._id?tiers:missingTiers,disabled:!!editing._id},{name:'flightClass',label:'Flight class',options:flightClasses},{name:'maxFlightAmount',label:'Maximum flight amount',type:'number'},{name:'maxHotelPerNight',label:'Maximum hotel rate / night',type:'number'},{name:'maxFoodPerDay',label:'Maximum food / day',type:'number'}]}
 onSubmit={async v=>{if(editing._id)await api.put('/travelPolicy/'+editing._id,v);else await api.post('/travelPolicy/create',v);setEditing(null);await state.reload();showToast('Policy saved','success');}} onCancel={()=>setEditing(null)}/></Modal>}
 </>;
}
