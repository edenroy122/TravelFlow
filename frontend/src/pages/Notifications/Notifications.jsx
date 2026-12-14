import { Link } from 'react-router-dom';
import useData, { DataState } from '../../hooks/useData';
import api from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useNotifications } from '../../context/NotificationContext';
import './Notifications.css';
export default function Notifications() {
 const state = useData('/notifications', 'notifications');
 const { showToast } = useToast();
 const {refreshUnread,unreadCount}=useNotifications();
 const markRead = async item => {
  try { await api.patch('/notifications/' + item._id + '/read'); await Promise.all([state.reload(),refreshUnread()]); }
  catch { showToast('Unable to update notification', 'error'); }
 };
 return <><div className="page-heading"><div><h1>Notifications</h1><p>{unreadCount} unread · Travel approvals, booking confirmations, and expense updates.</p></div></div>
  <DataState {...state} retry={state.reload}><div className="notification-list">{state.data.length ? state.data.map(item =>
   <article className={'panel notification-card ' + (!item.read ? 'notification-unread' : '')} key={item._id}>
    <div><h2>{item.title}</h2><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
    <div className="table-actions"><Link className="btn btn-secondary btn-small" to={item.link} onClick={()=>{if(!item.read)markRead(item);}}>View</Link>{!item.read && <button className="btn btn-ghost btn-small" onClick={() => markRead(item)}>Mark read</button>}</div>
   </article>) : <div className="empty-state">No notifications yet.</div>}</div></DataState></>;
}
