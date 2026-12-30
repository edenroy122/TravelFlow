import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Plus, ClipboardList, CheckCircle2, Wallet, Users, Plane, CalendarDays, Building2, ShieldCheck, History, FileCheck2, Hotel, Receipt } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useData, { DataState } from '../../hooks/useData';
import Status from '../../components/Status/Status';
import { formatINR, formatDate } from '../../utils/formatters';
import useTwoRecordPanels from './useTwoRecordPanels';
import KpiValue from './KpiValue';
import './Dashboard.css';

const labels = {
 totalUsers:'Total users',totalTravelRequests:'Travel requests',approvedTravelRequests:'Approved requests',totalTravelBudget:'Travel budget',totalTravelSpending:'Travel spending',
 myTotalRequests:'My travel requests',pendingRequests:'Pending requests',approvedRequests:'Approved requests',myBookings:'Confirmed bookings',upcomingTrips:'Upcoming trips',
 totalTeamRequests:'Team requests',pendingApprovals:'Pending approvals',rejectedRequests:'Rejected requests',upcomingTeamTrips:'Upcoming team trips',
 pendingFinanceApprovals:'Finance approvals',approvedRequestsAwaitingBooking:'Awaiting booking',confirmedBookings:'Confirmed bookings',totalCompanyTravelSpending:'Company travel spending',availableTravelBudget:'Available travel budget'
};
const amountKeys = ['totalTravelBudget','totalTravelSpending','totalCompanyTravelSpending','availableTravelBudget'];
const icons = [ClipboardList,Users,CheckCircle2,Wallet,Plane];
const adminIcons = { totalUsers:Users, totalTravelRequests:Plane, approvedTravelRequests:CheckCircle2, totalTravelBudget:Wallet, totalTravelSpending:Receipt };
const workspaces = {
 Admin: { description: 'Your organization, at a glance.', title: 'Latest travel requests', subtitle: 'Recent activity across your organization.', actions: [
  ['Manage people','Assignments and access','/users',Users], ['Department budgets','Manage cost centers','/cost-centers',Building2], ['Travel policies','Maintain travel limits','/policies',ShieldCheck]
 ] },
 Employee: { description: 'Your trips, approvals and booking details in one place.', title: 'Your travel requests', subtitle: 'Follow your latest requests from submission to booking.', actions: [
  ['Plan a trip','Create a travel request','/requests/new',Plus], ['My bookings','Tickets and hotel confirmations','/bookings',Plane], ['Travel history','Look back at your journeys','/requests?view=history',History]
 ] },
 Manager: { description: 'Your team’s travel, ready for review.', title: 'Requests to review', subtitle: 'Travel requests awaiting your decision.', actions: [
  ['Review requests','Open your approval queue','/requests?view=pending',FileCheck2], ['Team travel','View assigned team requests','/requests',Users], ['Approval history','See previous decisions','/requests?view=history',History]
 ] },
 Finance: { description: 'Budgets, bookings and company payments in focus.', title: 'Budget approvals', subtitle: 'Manager-approved requests awaiting Finance review.', actions: [
  ['Travel approvals','Review requested budgets','/requests',FileCheck2], ['Arrange bookings','Manage company travel bookings','/bookings',Hotel], ['Payment records','View recorded company payments','/payments',Receipt]
 ] }
};

function SectionHeader({ title, subtitle, to, linkLabel = 'View all' }) {
 return <div className="dash-section-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{to && <Link to={to}>{linkLabel}<ArrowUpRight size={15}/></Link>}</div>;
}

function RequestList({ rows, role }) {
 const reviewer = role === 'Manager' || role === 'Finance';
 if (!rows.length) return <div className="dash-empty"><ClipboardList size={30}/><h3>{reviewer ? 'No requests waiting' : 'No travel requests yet'}</h3><p>{reviewer ? 'New requests will appear here when they are ready for your review.' : 'Your latest requests and approval updates will appear here.'}</p>{role === 'Employee' && <Link to="/requests/new" className="btn btn-create">Create your first request <ArrowRight size={14}/></Link>}</div>;
 return <div data-dashboard-list className="dash-request-list" tabIndex={0} role="region" aria-label="Travel request list">{rows.map(r => <article data-dashboard-row className="dash-request" key={r._id}>
  <div className="dash-request-main"><div className="dash-route"><span className="dash-route-icon"><Plane size={17}/></span><Link to={'/requests/'+r._id}>{r.source}<ArrowRight size={14}/>{r.destination}</Link><Status value={r.status}/></div>
   <h3>{r.purpose || 'Business travel'}</h3>
   <div className="dash-trip-meta"><span><CalendarDays size={13}/>{formatDate(r.startDate)} &ndash; {formatDate(r.endDate)}</span>{role !== 'Employee' && <span><Users size={13}/>{r.requestedBy?.name || 'Employee'}</span>}{r.costCenter?.code && <span><Building2 size={13}/>{r.costCenter.code}</span>}</div>
   {role==='Finance'&&<p className="dash-finance-owner">{r.financeOwner ? 'Being handled by '+r.financeOwner.name : 'Unassigned ? open to claim'}</p>}
   <div className="dash-approval"><span className={r.managerStatus === 'Approved' ? 'is-complete' : ''}><CheckCircle2 size={12}/>Manager: {r.managerStatus}</span><span className={r.financeStatus === 'Approved' ? 'is-complete' : ''}><CheckCircle2 size={12}/>Finance: {r.financeStatus}</span></div>
  </div>
  <div className="dash-request-end"><span>Estimated cost</span><strong>{formatINR(r.estimatedCost)}</strong><Link to={'/requests/'+r._id}>{reviewer ? 'Review request' : 'View request'}<ArrowUpRight size={14}/></Link></div>
 </article>)}</div>;
}

function UpcomingTravel({ trips, role }) {
 const scope = role === 'Employee' ? 'Your next approved trips' : role === 'Manager' ? 'Approved trips for your assigned team' : 'Approved employee trips across the organization';
 return <section className="dash-panel dash-upcoming" aria-label="Upcoming travel"><SectionHeader title="Upcoming travel" subtitle={scope}/>
  {trips.length ? <div data-dashboard-list className="dash-upcoming-list" tabIndex={0} role="region" aria-label="Upcoming travel list">{trips.map(trip => <Link to={'/requests/'+trip._id} key={trip._id} data-dashboard-row className="dash-upcoming-trip">
   <span className="dash-upcoming-icon"><CalendarDays size={18}/></span><div><strong>{trip.requestedBy?.name || 'Employee'}</strong><span className="dash-upcoming-route">{trip.source}<ArrowRight size={12}/>{trip.destination}</span><p>{trip.purpose || 'Business travel'}</p><time dateTime={trip.startDate?.slice(0,10)}>{formatDate(trip.startDate)} &ndash; {formatDate(trip.endDate)}</time></div><ArrowUpRight size={14}/>
  </Link>)}</div> : <div className="dash-upcoming-empty"><CalendarDays size={23}/><p>No upcoming approved travel.</p></div>}
 </section>;
}

export default function Dashboard() {
 const { user } = useAuth();
 const state = useData('/dashboard');
 const data = state.data;
 const dashboardRef = useTwoRecordPanels(data);
 const config = workspaces[user.role];
 const rows = data?.recentRequests || data?.awaitingReview || data?.pendingApprovalsList || [];
 return <div className={'travel-dashboard'+(user.role==='Admin'?' admin-dashboard':'')} ref={dashboardRef}><div className="page-heading dash-heading"><div><div className="eyebrow">{user.role} WORKSPACE</div><h1>Hello, {user.name.split(' ')[0]}.</h1><p>{config.description}</p></div>{user.role==='Admin'&&<div className="admin-heading-actions"><span className="admin-date"><CalendarDays size={15}/>{new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span><Link to="/requests" className="btn btn-secondary">Travel requests<ArrowUpRight size={15}/></Link></div>}</div>
 <DataState {...state} retry={state.reload}>{data && <>
  <div className="kpi-grid">{Object.entries(data.kpis).map(([key,value],i) => {
   const Icon = user.role==='Admin' ? adminIcons[key] || Wallet : icons[i % icons.length]; return <div className="kpi-card" data-metric={key} key={key}><div className="kpi-top"><span>{labels[key] || key}</span><Icon size={17} /></div><KpiValue>{amountKeys.includes(key) ? formatINR(value) : value.toLocaleString('en-IN')}</KpiValue><small>{user.role==='Admin' ? ({totalUsers:'Accounts across the organization',totalTravelRequests:'Company-funded journeys',approvedTravelRequests:'Approved travel requests',totalTravelBudget:'Allocated across departments',totalTravelSpending:'Recorded company payments'}[key]) : <>Across your {user.role === 'Manager' ? 'assigned team' : user.role === 'Employee' ? 'account' : 'organization'}</>}</small></div>;
  })}</div>
  <nav className="dash-shortcuts" aria-label="Dashboard shortcuts">{config.actions.map(([title, subtitle, to, Icon]) => <Link to={to} key={to}><span className="dash-shortcut-icon"><Icon size={20}/></span><div><strong>{title}</strong><small>{subtitle}</small></div><ArrowUpRight size={17}/></Link>)}</nav>
  <div className="dash-workspace-grid" data-dashboard-group><section className="dash-panel dash-requests"><SectionHeader title={config.title} subtitle={config.subtitle} to={user.role === 'Manager' ? '/requests?view=pending' : '/requests'}/><RequestList rows={rows} role={user.role}/></section>
   <aside className="dash-side-stack"><UpcomingTravel trips={data.upcomingTravel || []} role={user.role}/></aside>
  </div>
  {user.role === 'Admin' && <section data-dashboard-group className="dash-panel dash-budget-panel"><SectionHeader title="Department budgets" subtitle="Travel allocations and available funds, by cost center" to="/cost-centers" linkLabel="Manage budgets"/>{data.charts?.budgetUsage?.length ? <div data-dashboard-list className="dash-budget-grid" tabIndex={0} role="region" aria-label="Department budget list">{data.charts.budgetUsage.map(b => {
   const used = b.totalBudget > 0 ? Math.max(0, Math.min(100,b.usedBudget/b.totalBudget*100)) : 0;
   const level = used >= 95 ? 'high' : used >= 80 ? 'moderate' : 'normal';
   return <article data-dashboard-row className="dash-budget-item" data-budget-level={level} key={b.code}>
    <div className="dash-budget-summary"><div className="dash-budget-identity"><span className="dash-budget-icon"><Building2 size={19}/></span><div><h3>{b.name}</h3><span className="dash-budget-code">{b.code}</span></div></div>
     <dl className="dash-budget-amounts"><div><dt>Available budget</dt><dd className="dash-budget-available"><KpiValue>{formatINR(b.availableBudget)}</KpiValue></dd></div><div><dt>Total budget</dt><dd><KpiValue>{formatINR(b.totalBudget)}</KpiValue></dd></div></dl>
    </div>
    <div className="dash-budget-progress-label"><span>Budget committed</span><strong>{Math.round(used)}%</strong></div><div className="dash-budget-track" role="progressbar" aria-label={b.code+' budget committed'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used)}><span style={{width:used+'%'}}/></div>
   </article>;
  })}</div> : <div className="dash-budget-empty"><Wallet size={28}/><h3>No department budgets yet</h3><p>Create a Department Cost Center to track its allocation and available funds here.</p><Link to="/cost-centers" className="btn btn-secondary">Manage budgets<ArrowUpRight size={14}/></Link></div>}</section>}
 </>}</DataState></div>;
}
