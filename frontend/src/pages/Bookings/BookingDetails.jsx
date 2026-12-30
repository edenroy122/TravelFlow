import { CreditCard, FileText, Plane, Hotel, ArrowRight, Pencil, Ban } from 'lucide-react';
import Modal from '../../components/Modal/Modal';
import FileLink from '../../components/FileLink/FileLink';
import Status from '../../components/Status/Status';
import { formatINR, formatDate, formatDateTime } from '../../utils/formatters';

function Fields({ rows }) {
 return <dl className="detail-list">{rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '-'}</dd></div>)}</dl>;
}

// Format stored history for people, without exposing raw database JSON.
function HistoryFields({ values }) {
 const moneyFields=['bookingAmount','retainedAmount','refundAmount'];
 return Object.entries(values || {}).filter(([,value])=>value !== null && value !== undefined && value !== '').map(([key,value])=>{
  const label=key === 'previous' ? 'Previous booking details' : key.replace(/([A-Z])/g,' $1').replace(/^./,letter=>letter.toUpperCase());
  if(typeof value === 'object') return <div className="booking-history-group" key={key}><h4>{label}</h4><HistoryFields values={value}/></div>;
  if(key.endsWith('Document') || key === 'paymentReceipt') return <div className="booking-history-document" key={key}><FileLink path={value} label={'Download '+label.toLowerCase()}/></div>;
  const formatted=moneyFields.includes(key) ? formatINR(value)
   : ['departureDate','arrivalDate'].includes(key) ? formatDateTime(value)
   : /Date$/.test(key) ? formatDate(value)
   : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  return <Fields key={key} rows={[[label,formatted]]}/>;
 });
}

export default function BookingDetails({ booking: b, employee, onClose, onEdit, onCancel, onReconcile }) {
 const flight=b.bookingType === 'Flight';
 const documents=[
  [flight ? 'Flight ticket' : 'Hotel confirmation',b.confirmationDocument,'Download confirmation'],
  ['Payment receipt',b.paymentReceipt,'Download payment receipt'],
  ...(b.cancellationDocument ? [['Cancellation evidence',b.cancellationDocument,'Download cancellation evidence']] : [])
 ];
 return <Modal className="booking-detail-modal" title={b.bookingType+' booking - '+b.bookingReference} onClose={onClose}>
  <div className="booking-detail-content">
   <section className="booking-detail-overview" aria-label="Booking summary"><span className="booking-overview-icon">{flight?<Plane size={21}/>:<Hotel size={21}/>}</span><div><span className="booking-overview-label">{flight?'Flight booking':'Hotel booking'}</span><h3>{b.provider}</h3><p>{b.travelRequest?.source || b.source}<ArrowRight size={12}/>{b.travelRequest?.destination || b.destination}</p></div><Status value={b.status}/></section>
   {b.travelRequest?.requestedBy && <div className="booking-detail-employee"><span>Employee</span><div><strong>{b.travelRequest.requestedBy.name}</strong><small>{b.travelRequest.requestedBy.email}</small></div></div>}
   <section className="booking-payment" aria-label="Payment details">
    <header><div className="booking-section-title"><CreditCard size={19}/><h3>Payment details</h3></div><Status value={b.paymentStatus || 'Pending'}/></header>
    <div className="booking-payment-total"><span>Booking amount</span><strong>{formatINR(b.bookingAmount)}</strong></div>
    <Fields rows={[
     ['Payment method',b.paymentMethod || 'Not recorded'],
     ['Payment reference',b.paymentReference || 'Not recorded'],
<<<<<<< HEAD
     ['Payment date',b.paymentDate ? formatDate(b.paymentDate) : 'Not recorded'],
=======
>>>>>>> 0ff9c8a (updated)
     ['Payment verified by',b.paymentVerifiedBy?.name || 'Not recorded'],
     ...(b.paymentArrangement ? [['Payment arrangement',b.paymentArrangement]] : [])
    ]}/>
   </section>
   <section className="booking-detail-section"><h3>Trip information</h3><Fields rows={[
    ['Travel Request ID',b.travelRequest?._id],['Trip Title/Purpose',b.travelRequest?.purpose],
    ['Travel dates',formatDate(b.travelRequest?.startDate)+' - '+formatDate(b.travelRequest?.endDate)],['Booking date',formatDate(b.bookingDate)],['Booking status',<Status value={b.status}/>]
   ]}/></section>
   <section className="booking-detail-section"><h3>{flight ? 'Flight details' : 'Hotel details'}</h3><Fields rows={flight ? [
    ['Airline name',b.provider],['Flight number',b.flightNumber],['Flight class',b.flightClass],
    ['Source airport',b.source || b.travelRequest?.source],['Destination airport',b.destination || b.travelRequest?.destination],
    ['Departure',b.departureDate ? formatDateTime(b.departureDate) : formatDate(b.travelDate)],['Arrival',formatDateTime(b.arrivalDate)]
   ] : [
    ['Hotel name',b.provider],['Hotel location',b.location || 'Not provided'],['Check-in',formatDate(b.checkInDate)],['Check-out',formatDate(b.checkOutDate)]
   ]}/></section>
   {b.status === 'Cancelled' && <section className="booking-detail-section"><h3>Cancellation & refund</h3><Fields rows={[
    ['Cancellation reason',b.cancellationReason],['Refund',formatINR(b.refundAmount || 0)],
    ...(b.refundReference ? [['Refund reference',b.refundReference],['Refund date',formatDate(b.refundDate)]] : [])
   ]}/></section>}
   {(b.remarks || b.notes) && <section className="booking-detail-section"><h3>Remarks</h3><p className="booking-detail-remarks">{b.remarks || b.notes}</p></section>}
   <section className="booking-detail-section"><div className="booking-section-title"><FileText size={18}/><h3>Documents</h3></div><div className="booking-documents">{documents.map(([label,path,download])=><div className="booking-document" key={label}><strong>{label}</strong>{path ? <FileLink path={path} label={download}/> : <span className="booking-document-missing">Not uploaded</span>}</div>)}</div></section>
   {!employee && b.history?.length>0 && <section className="booking-detail-section"><h3>Booking history</h3><div className="booking-history-list">{[...b.history].reverse().map((event,index)=><details key={index} className="booking-history-entry"><summary><strong>{event.action}</strong><span>{formatDateTime(event.date)}{event.updatedBy?.name ? ' - '+event.updatedBy.name : ''}</span></summary><div className="booking-history-fields"><HistoryFields values={event.details}/></div></details>)}</div></section>}
  </div>
  {(onEdit || onCancel || onReconcile) && <footer className="booking-detail-actions"><span>Manage this booking</span><div>{onEdit&&<button className="btn btn-secondary" onClick={onEdit}><Pencil size={14}/>{b.paymentStatus==='Pending'?'Complete booking & payment':'Edit'}</button>}{onCancel&&<button className="btn btn-danger-soft" onClick={onCancel}><Ban size={14}/>Cancel booking</button>}{onReconcile&&<button className="btn btn-secondary" onClick={onReconcile}>Reconcile cancellation</button>}</div></footer>}
 </Modal>;
}
