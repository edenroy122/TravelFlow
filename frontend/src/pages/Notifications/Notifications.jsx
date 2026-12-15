import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Plane, Receipt, CheckCircle2, CheckCheck, ArrowUpRight, Inbox } from 'lucide-react';
import useData, { DataState } from '../../hooks/useData';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useNotifications } from '../../context/NotificationContext';
import './Notifications.css';

function notificationType(title) {
 if (/booking|ticket|hotel|flight/i.test(title)) return { Icon:Plane, label:'Booking update', tone:'booking' };
 if (/expense|payment|refund/i.test(title)) return { Icon:Receipt, label:'Finance update', tone:'finance' };
 if (/approv|request|review/i.test(title)) return { Icon:CheckCircle2, label:'Travel update', tone:'travel' };
 return { Icon:Bell, label:'Update', tone:'general' };
}
function dateGroup(value) {
 const date = new Date(value);
 const today = new Date();
 const yesterday = new Date(); yesterday.setDate(today.getDate()-1);
 return date.toDateString()===today.toDateString() ? 'Today' : date.toDateString()===yesterday.toDateString() ? 'Yesterday' : 'Earlier';
}
export default function Notifications() {
 const state = useData('/notifications', 'notifications');
 const { showToast } = useToast();
 const {refreshUnread,unreadCount}=useNotifications();
 const [filter,setFilter] = useState('all');
 const [pending,setPending] = useState([]);
 const unread = state.data.filter(item=>!item.read);
 const visible = filter==='unread' ? unread : state.data;
 const groups = [...visible.reduce((map,item)=>{
  const label=dateGroup(item.createdAt);
  if(!map.has(label))map.set(label,[]);
  map.get(label).push(item);
  return map;
 },new Map())];
 const markRead = async item => {
  if(pending.includes(item._id))return;
  setPending(ids=>[...ids,item._id]);
  try { await api.patch('/notifications/' + item._id + '/read'); await Promise.all([state.reload(),refreshUnread()]); }
  catch { showToast('Unable to update notification', 'error'); }
  finally { setPending(ids=>ids.filter(id=>id!==item._id)); }
 };
 return <div className="notifications-page"><div className="page-heading notifications-heading"><div className="notifications-heading-main"><span className="notifications-heading-icon"><Bell size={22}/></span><div><h1>Notifications</h1><p>Travel approvals, booking confirmations, and expense updates.</p></div></div><span className={'notifications-unread-pill'+(unreadCount?' has-unread':'')}><span aria-hidden="true"/>{unreadCount} unread</span></div>
  <DataState {...state} retry={state.reload}><section className="notifications-inbox" aria-label="Notification inbox">
   <div className="notifications-toolbar"><div className="notifications-filters" role="group" aria-label="Filter notifications"><button className={filter==='all'?'is-active':''} aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All updates<span>{state.data.length}</span></button><button className={filter==='unread'?'is-active':''} aria-pressed={filter==='unread'} onClick={()=>setFilter('unread')}>Unread<span>{unread.length}</span></button></div><span className="notifications-toolbar-note">Latest activity</span></div>
   <div className="notification-list">{groups.length ? groups.map(([label,items])=><section className="notification-group" key={label} aria-label={label+' notifications'}><h2 className="notification-date-heading">{label}<span>{items.length}</span></h2>{items.map(item=>{
    const {Icon,label:category,tone}=notificationType(item.title);
    return <article className={'notification-card '+(!item.read?'notification-unread':'notification-read')} key={item._id}>
     <span className={'notification-type-icon notification-type-'+tone}><Icon size={18}/></span>
     <div className="notification-content"><div className="notification-meta"><span>{category}</span><span className="notification-read-state">{item.read?<><CheckCheck size={12}/>Read</>:<><i aria-hidden="true"/>Unread</>}</span></div><h3>{item.title}</h3><p>{item.message}</p><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</time></div>
     <div className="notification-actions"><Link className="notification-view" to={item.link || '/'} onClick={()=>{if(!item.read)markRead(item);}}>View<ArrowUpRight size={14}/></Link>{!item.read&&<button className="notification-mark-read" disabled={pending.includes(item._id)} onClick={()=>markRead(item)}><CheckCheck size={14}/>{pending.includes(item._id)?'Updating?':'Mark read'}</button>}</div>
    </article>;
   })}</section>) : <div className="notifications-empty"><span><Inbox size={30}/></span><h2>{filter==='unread'?'You?re all caught up':'No notifications yet'}</h2><p>{filter==='unread'?'You have no unread updates. Check back here for your latest travel activity.':'Your travel approvals, booking confirmations, and expense updates will appear here.'}</p>{filter==='unread'&&state.data.length>0&&<button className="btn btn-secondary" onClick={()=>setFilter('all')}>View all updates</button>}</div>}</div>
  </section></DataState>
 </div>;
}
