import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../api/axios';

const NotificationContext=createContext(null);
export function NotificationProvider({ children }) {
 const [unreadCount,setUnreadCount]=useState(0);
 const sequence=useRef(0);
 const refreshUnread=useCallback(async()=>{
  const request=++sequence.current;
  try { const {data}=await api.get('/notifications/unread-count');if(request===sequence.current)setUnreadCount(data.unreadCount); }
  catch { /* Keep the last known count during a temporary connection error. */ }
 },[]);
 useEffect(()=>{
  refreshUnread();
  const timer=setInterval(()=>{if(!document.hidden)refreshUnread();},30000);
  const onFocus=()=>refreshUnread();
  const onVisible=()=>{if(!document.hidden)refreshUnread();};
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisible);
  return()=>{clearInterval(timer);sequence.current++;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisible);};
 },[refreshUnread]);
 return <NotificationContext.Provider value={{unreadCount,refreshUnread}}>{children}</NotificationContext.Provider>;
}
export const useNotifications=()=>useContext(NotificationContext);
