import { Activity } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import { formatINR, formatDate, formatDateTime } from '../../utils/formatters';

const fieldLabel = key => ({ entityId:'Entity ID', ipAddress:'IP address', travelRequest:'Travel request ID', financeOwner:'Finance owner ID', previousOwner:'Previous owner ID' }[key]
 || key.replace(/([a-z0-9])([A-Z])/g,'$1 $2').replaceAll('_',' ').toLowerCase().replace(/^./,letter=>letter.toUpperCase()));
const actionLabel = action => action.replaceAll('_',' ').toLowerCase().replace('cost center','department cost center').replace(/^./,letter=>letter.toUpperCase());

function DetailValue({ name, value }) {
 if(value === null || value === undefined || value === '') return 'Not provided';
 if(typeof value === 'boolean') return value ? 'Yes' : 'No';
 if(typeof value === 'number' && /amount|budget|reserved|spending/i.test(name)) return formatINR(value);
 if(/Date$/.test(name) && !isNaN(new Date(value).getTime())) return formatDate(value);
 if(/At$/.test(name) && !isNaN(new Date(value).getTime())) return formatDateTime(value);
 return String(value);
}

function EventFields({ values }) {
 if(!values || typeof values !== 'object') return <p className="audit-event-note"><DetailValue name="details" value={values}/></p>;
 if(!Object.keys(values).length) return <p className="audit-event-note">No additional details recorded.</p>;
 return <dl className="audit-event-fields">{Object.entries(values).map(([key,value])=>
  <div key={key} className={value && typeof value === 'object' ? 'audit-event-nested' : ''}>
   <dt>{Array.isArray(values) ? 'Item '+(Number(key)+1) : fieldLabel(key)}</dt>
   <dd>{value && typeof value === 'object' ? <EventFields values={value}/> : <DetailValue name={key} value={value}/>}</dd>
  </div>)}</dl>;
}

export default function AuditEvent({ event, onClose }) {
 return <Modal title="Audit event" className="audit-event-modal" onClose={onClose}>
  <div className="audit-event-content">
   <section className="audit-event-summary" aria-label="Event summary"><span className="audit-event-icon"><Activity size={21}/></span><div><span>ACTIVITY</span><h3>{actionLabel(event.action)}</h3><p>{formatDateTime(event.createdAt)}</p></div></section>
   <section className="audit-event-section"><h3>Event information</h3><EventFields values={{
    actor:event.actor?.name || 'System',
    ...(event.actor?.role ? {actorRole:event.actor.role} : {}),
    ...(event.actor?.email ? {actorEmail:event.actor.email} : {}),
    entityType:fieldLabel(event.entityType),entityId:event.entityId
   }}/></section>
  </div>
 </Modal>;
}
