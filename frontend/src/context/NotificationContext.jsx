import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const NotificationContext=createContext(null);
export function NotificationProvider({ children }) {
 const { user } = useAuth();
 const enabled = user?.role !== 'Admin';
 const [unreadCount,setUnreadCount]=useState(0);
 const sequence=useRef(0);
 const refreshUnread=useCallback(async()=>{
  if (!enabled) return;
  const request=++sequence.current;
  try { const {data}=await api.get('/notifications/unread-count');if(request===sequence.current)setUnreadCount(data.unreadCount); }
  catch { /* Keep the last known count during a temporary connection error. */ }
 },[enabled]);
 useEffect(()=>{
  if (!enabled) { setUnreadCount(0); return; }
  refreshUnread();
  const timer=setInterval(()=>{if(!document.hidden)refreshUnread();},30000);
  const onFocus=()=>refreshUnread();
  const onVisible=()=>{if(!document.hidden)refreshUnread();};
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisible);
  return()=>{clearInterval(timer);sequence.current++;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisible);};
 },[refreshUnread,enabled]);
 return <NotificationContext.Provider value={{unreadCount,refreshUnread}}>{children}</NotificationContext.Provider>;
}
export const useNotifications=()=>useContext(NotificationContext);
