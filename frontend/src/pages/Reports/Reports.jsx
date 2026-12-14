import { Download } from 'lucide-react';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import { formatINR } from '../../utils/formatters';
import './Reports.css';
const reportSections=[
 ['travelByStatus','Travel by status',[['count','Requests'],['totalEstimated','Estimated amount'],['totalReserved','Reserved amount']]],
 ['travelByType','Travel by type',[['count','Requests'],['totalEstimated','Estimated amount']]],
 ['expensesByCategory','Company spending by category',[['count','Payments / costs'],['totalAmount','Verified amount']]]
];
export default function Reports(){
 const state=useData('/dashboard/reports');const data=state.data;
 const exportCsv=()=>{const rows=[['Report','Group','Count','Amount (INR)']];reportSections.forEach(([key,label])=>(data[key]||[]).forEach(r=>rows.push([label,r._id,r.count,r.totalEstimated??r.totalAmount??0])));const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';const csv='\uFEFF'+rows.map(r=>r.map(quote).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='travelflow-reports.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return <><div className="page-heading"><div><h1>Travel reports</h1><p>Live travel and financial totals from your authorized records.</p></div><button className="btn btn-secondary" disabled={!data} onClick={exportCsv}><Download size={16}/>Export CSV</button></div>
 <DataState {...state} retry={state.reload}>{data&&<><div className="report-grid">{reportSections.map(([key,title,metrics])=>(data[key]?.length>0)&&<section className="panel" key={key}><h2>{title}</h2><DataTable rows={data[key]} searchKeys={['_id']} filterField="none" columns={[{key:'_id',label:'Group'},...metrics.map(([field,label])=>({key:field,label,render:r=>field==='count'?r[field]:formatINR(r[field])}))]}/></section>)}</div>
 {data.costCenterUtilization?.length>0&&<section className="panel report-centers"><h2>Department Cost Center utilization</h2><DataTable rows={data.costCenterUtilization} searchKeys={['code','name','department']} columns={[{key:'code',label:'Code'},{key:'name',label:'Name'},{key:'department',label:'Department'},{key:'totalBudget',label:'Budget',render:r=>formatINR(r.totalBudget)},{key:'availableBudget',label:'Available',render:r=>formatINR(r.availableBudget)},{key:'committed',label:'Committed',render:r=>formatINR(r.totalBudget-r.availableBudget)},{key:'reservedTravelBudget',label:'Company reserved',render:r=>formatINR(r.reservedTravelBudget||0)},{key:'actualTravelSpending',label:'Company spending',render:r=>formatINR(r.actualTravelSpending||0)},{key:'releasedUnusedBudget',label:'Company funds released',render:r=>formatINR(r.releasedUnusedBudget||0)}]}/></section>}
 {!reportSections.some(([key])=>data[key]?.length)&&<div className="empty-state">Reports will appear once travel activity is recorded.</div>}</>}</DataState></>;
}
