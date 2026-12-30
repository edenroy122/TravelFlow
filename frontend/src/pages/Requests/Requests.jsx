import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import Status from '../../components/Status/Status';
import { formatINR, formatDate } from '../../utils/formatters';
import FinanceOwner from '../../components/FinanceOwner/FinanceOwner';
import './Requests.css';

export default function Requests(){
 const {user}=useAuth();const [params]=useSearchParams();const view=params.get('view');
 const endpoint={Admin:'/all',Employee:'/my',Manager:'/team',Finance:'/finance/all'}[user.role];
 const state=useData('/travelRequest'+endpoint,'travelRequests');
 const rows=state.data.filter(r=>view==='pending'?r.billingType==='Company'&&r.status==='Pending'&&r.managerStatus==='Pending':view==='history'?r.billingType!=='Company'||(user.role==='Manager'?r.managerStatus!=='Pending':new Date(r.endDate)<new Date()):true);
 return <><div className="page-heading"><div><h1>{view==='history'?'Travel history':view==='pending'?'Pending approvals':user.role==='Manager'?'Team travel requests':user.role==='Finance'?'Travel approvals':user.role==='Employee'?'My travel requests':'Travel requests'}</h1><p>Follow each journey from request through approval and booking.</p></div>{user.role==='Employee'&&<Link className="btn btn-create" to="/requests/new"><Plus size={16}/>Create request</Link>}</div>
 <div className="request-tabs"><Link to="/requests" className={!view?'selected':''}>All requests</Link>{user.role==='Manager'&&<Link to="/requests?view=pending" className={view==='pending'?'selected':''}>Awaiting review</Link>}<Link to="/requests?view=history" className={view==='history'?'selected':''}>History</Link></div>
 <DataState {...state} retry={state.reload}><DataTable className="requests-table" statusOptions={['Pending','Approved','Rejected']} rows={rows} searchKeys={['source','destination','projectCode','requestedBy.name','costCenter.code','purpose','travelCategory']} columns={[
 {key:'trip',label:'Travel request',render:r=><Link className="table-link" to={'/requests/'+r._id}><strong>{r.source} → {r.destination}</strong><small>{r.projectCode||'Business travel'} · {r.travelType}</small></Link>},
 {key:'employee',label:'Employee',render:r=>r.requestedBy?.name||user.name},
 {key:'dates',label:'Dates',render:r=><>{formatDate(r.startDate)}<small>{r.durationDays} days · {r.durationNights} nights</small></>},
 {key:'costCenter',label:'Department Cost Center',render:r=>r.costCenter?.code||'—'},
 ...(['Admin','Finance'].includes(user.role)?[{key:'financeOwner',label:'Finance owner',render:r=><FinanceOwner trip={r} onChanged={state.reload}/>}]:[]),
 {key:'estimatedCost',label:'Estimate',render:r=>formatINR(r.estimatedCost)},
 {key:'status',label:'Status',render:r=><><Status value={r.status}/>{r.billingType!=='Company'&&<small>Historical · read-only</small>}</>},{key:'view',label:'',render:r=><Link className="text-link" to={'/requests/'+r._id}>View →</Link>}
 ]}/></DataState></>;
}
