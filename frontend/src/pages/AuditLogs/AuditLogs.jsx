import { useState } from 'react';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import AuditEvent from './AuditEvent';
import { formatDateTime } from '../../utils/formatters';
import './AuditLogs.css';
export default function AuditLogs(){
 const [page,setPage]=useState(1);const [detail,setDetail]=useState(null);
 const state=useData('/audit-logs?page='+page+'&limit=100');
 const displayLogs=(state.data?.logs||[]).map(log=>({...log,entityType:log.entityType==='CostCenter'?'Department Cost Center':log.entityType}));
 return <><div className="page-heading"><div><h1>Audit logs</h1><p>Account activity, approvals, and financial decisions.</p></div></div>
 <DataState {...state} retry={state.reload}><DataTable rows={displayLogs} searchKeys={['action','actor.name','entityType']} filterField="entityType" columns={[
 {key:'createdAt',label:'Time',render:r=>formatDateTime(r.createdAt)},{key:'actor',label:'Actor',render:r=><><strong>{r.actor?.name||'System'}</strong><small>{r.actor?.role}</small></>},
 {key:'action',label:'Action',render:r=>r.action.replaceAll('_',' ').replaceAll('COST CENTER','DEPARTMENT COST CENTER')},{key:'entityType',label:'Entity'},
 {key:'details',label:'',render:r=><button className="btn btn-small btn-secondary" onClick={()=>setDetail(r)}>Details</button>}
 ]}/><div className="audit-pages"><button className="btn btn-secondary" disabled={page===1} onClick={()=>setPage(page-1)}>Previous batch</button><span>Batch {page} · {state.data?.total||0} total events</span><button className="btn btn-secondary" disabled={page>=(state.data?.pages||1)} onClick={()=>setPage(page+1)}>Next batch</button></div></DataState>
 {detail&&<AuditEvent event={detail} onClose={()=>setDetail(null)}/>}
 </>;
}
