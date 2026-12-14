import { useState } from 'react';
import { Download } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../utils/formatters';
import api from '../../api/axios';
import './FileLink.css';
export default function FileLink({ path, label = 'Download document' }) {
 const [busy,setBusy]=useState(false);const {showToast}=useToast();
 if(!path)return <span className="muted">No document</span>;
 const download=async()=>{if(busy)return;setBusy(true);try{const response=await api.get('/files/'+path,{responseType:'blob'});const url=URL.createObjectURL(response.data);const link=document.createElement('a');link.href=url;link.download=path.split('/').at(-1);link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){showToast(e.response?.status===403?'You do not have access to this file':getApiErrorMessage(e),'error');}finally{setBusy(false);}};
 return <button type="button" className="file-link" disabled={busy} onClick={download}><Download size={13}/>{busy?'Downloading…':label}</button>;
}
