import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { Plane, LayoutDashboard, Users, Wallet, ShieldCheck, ClipboardList, Ticket, Receipt, Banknote, BarChart3, History, UserCircle, LogOut, Menu, PlusCircle, X, Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import './Layout.css';
const icons = { dashboard: LayoutDashboard, users: Users, centers: Wallet, policies: ShieldCheck, requests: ClipboardList,
  bookings: Ticket, expenses: Receipt, payments: Banknote, reports: BarChart3, logs: History, profile: UserCircle, create: PlusCircle, notifications: Bell };
const menus = {
  Admin: [['Dashboard','/','dashboard'],['User Management','/users','users'],['Travel Policies','/policies','policies'],['Department Cost Centers','/cost-centers','centers'],['Travel Requests','/requests','requests'],['All Bookings','/bookings','bookings'],['Audit Logs','/audit-logs','logs']],
  Employee: [['Dashboard','/','dashboard'],['My Travel Requests','/requests','requests'],['Create Travel Request','/requests/new','create'],['My Bookings','/bookings','bookings'],['Travel History','/requests?view=history','logs']],
  Manager: [['Dashboard','/','dashboard'],['Team Travel Requests','/requests','requests'],['Pending Approvals','/requests?view=pending','policies'],['Approval History','/requests?view=history','logs']],
  Finance: [['Dashboard','/','dashboard'],['Travel Approvals','/requests','requests'],['Booking Queue','/bookings?view=queue','bookings'],['Manage Bookings','/bookings','bookings'],['Department Cost Centers','/cost-centers','centers'],['Payment Records','/payments','payments'],['Reports','/reports','reports']]
};
export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const {unreadCount,refreshUnread}=useNotifications();
  useEffect(()=>{refreshUnread();},[location.pathname,location.search,refreshUnread]);
  const menu = [...(menus[user.role] || []), ['Notifications','/notifications','notifications']];
  const title = [...menu, ['Profile','/profile']].find(item => item[1] === location.pathname + location.search)?.[0] || 'Travel workspace';
  return <div className="app-shell">
    {open && <button className="sidebar-overlay" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={'sidebar ' + (open ? 'sidebar-open' : '')}>
      <Link to="/" className="brand"><span className="brand-symbol"><Plane size={22} /></span><span>Travel<span className="brand-accent">Flow</span><small>CORPORATE TRAVEL</small></span></Link>
      <div className="workspace-label">{user.role} workspace <button className="mobile-close" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
      <nav aria-label="Main navigation">{menu.map(([label, url, key]) => {
        const Icon = icons[key];
        const active = url === '/' ? location.pathname === '/' : location.pathname + location.search === url ||
          (url === '/requests' && /^\/requests\/[a-f0-9]{24}/.test(location.pathname));
        return <NavLink key={url} to={url} className={'nav-item ' + (active ? 'selected' : '')} onClick={() => setOpen(false)} aria-label={key==='notifications'&&unreadCount?'Notifications ('+unreadCount+' unread)':undefined}><Icon size={18} /><span>{label}</span>{key==='notifications'&&unreadCount>0&&<span className="notification-count nav-notification-count" aria-hidden="true">{unreadCount}</span>}</NavLink>;
      })}</nav>
      <div className="sidebar-footer"><NavLink to="/profile" className="nav-item"><UserCircle size={18} />Profile</NavLink><button onClick={logout} className="nav-item logout"><LogOut size={18} />Logout</button><p>Travel with purpose.</p></div>
    </aside>
    <div className="main-shell"><header className="topbar"><div className="topbar-title"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu size={22} /></button><span>Workspace <span className="breadcrumb-divider">/</span> <strong>{title}</strong></span></div>
      <div className="topbar-actions"><Link to="/notifications" className="notification-bell" aria-label={'Notifications'+(unreadCount?' ('+unreadCount+' unread)':'')}><Bell size={20}/>{unreadCount>0&&<span className="notification-count" aria-hidden="true">{unreadCount}</span>}</Link><Link to="/profile" className="account"><span className="avatar">{user.name?.slice(0,2).toUpperCase()}</span><span><strong>{user.name}</strong><small>{user.role} · {user.department}</small></span></Link></div>
    </header><main className="page-content"><Outlet key={location.pathname + location.search} /></main><footer className="app-footer">TravelFlow · Corporate Travel Management<span>All amounts in INR</span></footer></div>
  </div>;
}
