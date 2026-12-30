import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { canAssignFinance, financeOwnerId } from '../../utils/financeOwnership';
import { getApiErrorMessage } from '../../utils/formatters';
import api from '../../api/axios';
import './FinanceOwner.css';

export default function FinanceOwner({ trip, onChanged }) {
 const { user } = useAuth(); const { showToast } = useToast(); const [busy, setBusy] = useState(false);
 const owner = financeOwnerId(trip);
 const claim = async () => {
  setBusy(true);
  try { await api.patch('/travelRequest/'+trip._id+'/claim'); showToast('Request claimed','success'); }
  catch(error) { showToast(getApiErrorMessage(error),'error'); }
  finally { await onChanged?.(); setBusy(false); }
 };
 return <div className="finance-owner"><span>{owner ? 'Being handled by '+(trip.financeOwner?.name || 'assigned Finance user') : 'Unassigned'}</span>
  {trip.financeOwner?.status === 'Inactive' && <small>Owner inactive — contact Admin for reassignment.</small>}
  {user.role === 'Finance' && !owner && canAssignFinance(trip) && <button type="button" className="btn btn-small btn-secondary" onClick={claim} disabled={busy}>{busy ? 'Claiming…' : 'Claim request'}</button>}
 </div>;
}
