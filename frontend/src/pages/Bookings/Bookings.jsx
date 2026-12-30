import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import Form, { toMultipart } from '../../components/Form/Form';
import Modal from '../../components/Modal/Modal';
import BookingDetails from './BookingDetails';
import Status from '../../components/Status/Status';
import { tripLabel } from '../../utils/options';
import { formatINR, formatDate } from '../../utils/formatters';
import { today } from '../../utils/validation';
import api from '../../api/axios';
import FinanceOwner from '../../components/FinanceOwner/FinanceOwner';
import { isFinanceOwner } from '../../utils/financeOwnership';
import './Bookings.css';


const companyMethods = ['Corporate Card', 'Central Billing', 'Other'];

const localTime = value => value ? new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0,16) : '';
<<<<<<< HEAD
=======
const travelDay = value => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
>>>>>>> 0ff9c8a (updated)

export default function Bookings() {
 const { user } = useAuth(); const { showToast } = useToast(); const [params] = useSearchParams();
 const employee = user.role === 'Employee'; const finance = user.role === 'Finance';
 const state = useData('/booking/' + (employee ? 'my' : 'all'), 'bookings');
 const trips = useData('/travelRequest/' + (employee ? 'my' : finance ? 'finance/all' : 'all'), 'travelRequests');

 const [editing, setEditing] = useState(null); const [action, setAction] = useState(null); const [detail, setDetail] = useState(null);
 const eligible = trips.data.filter(t => t.status === 'Approved' && t.managerStatus === 'Approved' && t.financeStatus === 'Approved' && !t.reconciled && t.billingType === ('Company') && isFinanceOwner(t,user));
 const tripFor = values => trips.data.find(t => t._id === values.travelRequest);
<<<<<<< HEAD
=======
 const flightBounds = (values, route, field) => {
  const trip = tripFor(values);
  if (!trip || !route) return undefined;
  const legDate = (route === 'return' ? trip.endDate : trip.startDate).slice(0,10);
  const bounds = {
   min: legDate + 'T00:00',
   max: legDate + 'T23:59'
  };
  const otherFlights = state.data.filter(b => b._id !== editing?._id && b.bookingType === 'Flight' && b.status === 'Confirmed' && b.travelRequest?._id === trip._id);
  if (route === 'return' && field === 'departureDate') {
   const latestOutboundArrival = Math.max(...otherFlights.filter(b => b.source?.trim().toUpperCase() === trip.source.trim().toUpperCase()).map(b => +new Date(b.arrivalDate)));
   if (Number.isFinite(latestOutboundArrival)) {
    const min = localTime(new Date(Math.floor(latestOutboundArrival / 60000) * 60000 + 60000).toISOString());
    if (min > bounds.min) bounds.min = min;
   }
  }
  if (route === 'outbound' && field === 'arrivalDate') {
   const earliestReturnDeparture = Math.min(...otherFlights.filter(b => b.source?.trim().toUpperCase() === trip.destination.trim().toUpperCase()).map(b => +new Date(b.departureDate)));
   if (Number.isFinite(earliestReturnDeparture)) {
    const max = localTime(new Date(Math.floor(earliestReturnDeparture / 60000) * 60000 - 60000).toISOString());
    if (max < bounds.max) bounds.max = max;
   }
  }
  return bounds[field === 'departureDate' ? 'min' : 'max'];
 };
 const hotelBounds = (values, field) => {
  const trip = tripFor(values);
  if (!trip) return undefined;
  const confirmedFlights = state.data.filter(b => b._id !== editing?._id && b.bookingType === 'Flight' && b.status === 'Confirmed' && b.travelRequest?._id === trip._id);
  const outboundArrivals = confirmedFlights.filter(b => b.source?.trim().toUpperCase() === trip.source.trim().toUpperCase()).map(b => travelDay(b.arrivalDate));
  const returnDepartures = confirmedFlights.filter(b => b.source?.trim().toUpperCase() === trip.destination.trim().toUpperCase()).map(b => travelDay(b.departureDate));
  const min = outboundArrivals.reduce((latest, date) => date > latest ? date : latest, trip.startDate.slice(0,10));
  const max = returnDepartures.reduce((earliest, date) => date < earliest ? date : earliest, trip.endDate.slice(0,10));
  return field === 'checkInDate'
   ? { min, max: values.checkOutDate && values.checkOutDate < max ? values.checkOutDate : max }
   : { min: values.checkInDate && values.checkInDate > min ? values.checkInDate : min, max };
 };
>>>>>>> 0ff9c8a (updated)
 const refresh = async () => { await state.reload(); await trips.reload(); };
 const fields = [
  { name: 'travelRequest', label: 'Approved trip', options: eligible.map(t => ({ value: t._id, label: tripLabel(t) })), disabled: !!editing?._id },
  { name: 'bookingType', label: 'Booking type', options: ['Flight','Hotel'], disabled: !!editing?._id },
  { name: 'provider', label: 'Airline name', show: v => v.bookingType === 'Flight' },
  { name: 'provider', label: 'Hotel name', show: v => v.bookingType === 'Hotel' },
  { name: 'bookingReference', label: 'Booking reference' },
<<<<<<< HEAD
  { name: 'source', label: 'Source airport code', show: v => v.bookingType === 'Flight', required: false },
  { name: 'destination', label: 'Destination airport code', show: v => v.bookingType === 'Flight', required: false },
=======
  { name: 'flightRoute', label: 'Flight route', show: v => v.bookingType === 'Flight', options: v => {
   const trip = tripFor(v);
   return trip ? [{ value: 'outbound', label: `Outbound: ${trip.source} → ${trip.destination}` }, { value: 'return', label: `Return: ${trip.destination} → ${trip.source}` }] : [];
  } },
>>>>>>> 0ff9c8a (updated)
  { name: 'location', label: 'Hotel location', show: v => v.bookingType === 'Hotel', required: false },
  { name: 'bookingDate', label: 'Booking date', type: 'date', max: today(), validate: (value, values) => {
   const serviceDate = values.bookingType === 'Flight' ? values.departureDate?.slice(0,10) : values.checkInDate;
   if (serviceDate && value > serviceDate) return 'Booking date cannot be after flight departure or hotel check-in.';
   if (values.paymentDate && value > values.paymentDate) return 'Booking date cannot be after the payment date.';
   return '';
  } },
  { name: 'flightNumber', label: 'Flight number', show: v => v.bookingType === 'Flight' },
  { name: 'flightClass', label: 'Actual flight class', options:v=>['Economy','Premium Economy','Business'].slice(0,['Economy','Premium Economy','Business'].indexOf(tripFor(v)?.flightClass)+1), show: v => v.bookingType === 'Flight' },
<<<<<<< HEAD
  { name: 'departureDate', label: 'Departure date and time', type: 'datetime-local',min:v=>tripFor(v)?.startDate.slice(0,10)+'T00:00',max:v=>tripFor(v)?.endDate.slice(0,10)+'T23:59', show: v => v.bookingType === 'Flight' },
  { name: 'arrivalDate', label: 'Arrival date and time', type: 'datetime-local',min:v=>tripFor(v)?.startDate.slice(0,10)+'T00:00',max:v=>tripFor(v)?.endDate.slice(0,10)+'T23:59', show: v => v.bookingType === 'Flight' },
  { name: 'checkInDate', label: 'Hotel check-in', type: 'date',min:v=>tripFor(v)?.startDate.slice(0,10),max:v=>tripFor(v)?.endDate.slice(0,10), show: v => v.bookingType === 'Hotel' },
  { name: 'checkOutDate', label: 'Hotel check-out', type: 'date',min:v=>tripFor(v)?.startDate.slice(0,10),max:v=>tripFor(v)?.endDate.slice(0,10), show: v => v.bookingType === 'Hotel' },
  { name: 'bookingAmount', label: 'Actual booking amount (INR)', type: 'number', min: 0.01, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentMethod', label: 'Payment method', options: companyMethods, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentReference', label: 'Payment reference', disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentDate', label: 'Actual payment date', type: 'date', min: v => v.bookingDate, disabled: editing?.paymentStatus === 'Paid' },
=======
  { name: 'departureDate', label: 'Departure date and time', type: 'datetime-local',min:v=>flightBounds(v, v.flightRoute, 'departureDate') || '',max:v=>flightBounds(v, v.flightRoute, 'arrivalDate') || '', show: v => v.bookingType === 'Flight' },
  { name: 'arrivalDate', label: 'Arrival date and time', type: 'datetime-local',min:v=>flightBounds(v, v.flightRoute, 'departureDate') || '',max:v=>flightBounds(v, v.flightRoute, 'arrivalDate') || '', show: v => v.bookingType === 'Flight' },
  { name: 'checkInDate', label: 'Hotel check-in', type: 'date',min:v=>hotelBounds(v, 'checkInDate')?.min,max:v=>hotelBounds(v, 'checkInDate')?.max, show: v => v.bookingType === 'Hotel' },
  { name: 'checkOutDate', label: 'Hotel check-out', type: 'date',min:v=>hotelBounds(v, 'checkOutDate')?.min,max:v=>hotelBounds(v, 'checkOutDate')?.max, show: v => v.bookingType === 'Hotel' },
  { name: 'bookingAmount', label: 'Actual booking amount (INR)', type: 'number', min: 0.01, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentMethod', label: 'Payment method', options: companyMethods, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentReference', label: 'Payment reference', disabled: editing?.paymentStatus === 'Paid' },
>>>>>>> 0ff9c8a (updated)
  { name: 'confirmationDocument', label: 'Ticket or hotel confirmation PDF / photo (max 5MB)', type: 'file', required: !editing?._id || !editing?.existingConfirmation, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'paymentReceipt', label: 'Payment receipt PDF / photo (optional, max 5MB)', type: 'file', required: false, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'paymentArrangement', label: 'Authorized company payment arrangement', show: v => v.paymentMethod === 'Other', maxLength: 200 },
  { name: 'remarks', label: 'Booking remarks', type: 'textarea', required: false }
 ];
 const save = async values => {
<<<<<<< HEAD
=======
  if (values.bookingType === 'Flight') {
   const trip = tripFor(values);
   const returning = values.flightRoute === 'return';
   values.source = (returning ? trip.destination : trip.source).trim().toUpperCase();
   values.destination = (returning ? trip.source : trip.destination).trim().toUpperCase();
  }
  delete values.flightRoute;
  // Keep existing payment dates; new payments use today's date without a form input.
  values.paymentDate = editing.paymentDate || today();
>>>>>>> 0ff9c8a (updated)
  for (const key of ['departureDate', 'arrivalDate']) if (values[key]) values[key] = new Date(values[key]).toISOString();
  const data = toMultipart(values);
  const response = await api[editing._id ? 'put' : 'post'](editing._id ? '/booking/' + editing._id : '/booking/create', data, { headers: { 'Content-Type': 'multipart/form-data' } });
  setEditing(null); await refresh(); showToast(response.data.additionalReservedAmount > 0 ? 'Booking saved. Additional ' + formatINR(response.data.additionalReservedAmount) + ' reserved for actual costs.' : 'Booking saved', 'success');
 };
<<<<<<< HEAD
 const openCreate = trip => setEditing({ bookingType: 'Flight', flightClass: trip?.flightClass || 'Economy', bookingDate: today(), paymentDate: today(), travelRequest: trip?._id || '' });
 const canManage = b => !b.travelRequest?.reconciled && (isFinanceOwner(b.travelRequest,user) && b.travelRequest?.billingType === 'Company');
 const openEdit = b => { setDetail(null); setEditing({ ...b, travelRequest: b.travelRequest._id, bookingDate: b.bookingDate?.slice(0,10), paymentDate: b.paymentDate?.slice(0,10) || new Date().toISOString().slice(0,10), departureDate: localTime(b.departureDate), arrivalDate: localTime(b.arrivalDate), checkInDate: b.checkInDate?.slice(0,10), checkOutDate: b.checkOutDate?.slice(0,10), remarks: b.remarks || b.notes, confirmationDocument: null, paymentReceipt: null, existingConfirmation: b.confirmationDocument, existingReceipt: b.paymentReceipt }); };
=======
 const openCreate = trip => setEditing({ bookingType: 'Flight', flightRoute: 'outbound', flightClass: trip?.flightClass || 'Economy', bookingDate: today(), paymentDate: today(), travelRequest: trip?._id || '' });
 const canManage = b => !b.travelRequest?.reconciled && (isFinanceOwner(b.travelRequest,user) && b.travelRequest?.billingType === 'Company');
 const openEdit = b => { setDetail(null); setEditing({ ...b, flightRoute: b.source?.trim().toUpperCase() === b.travelRequest.destination?.trim().toUpperCase() ? 'return' : 'outbound', travelRequest: b.travelRequest._id, bookingDate: b.bookingDate?.slice(0,10), paymentDate: b.paymentDate?.slice(0,10) || new Date().toISOString().slice(0,10), departureDate: localTime(b.departureDate), arrivalDate: localTime(b.arrivalDate), checkInDate: b.checkInDate?.slice(0,10), checkOutDate: b.checkOutDate?.slice(0,10), remarks: b.remarks || b.notes, confirmationDocument: null, paymentReceipt: null, existingConfirmation: b.confirmationDocument, existingReceipt: b.paymentReceipt }); };
>>>>>>> 0ff9c8a (updated)
 const canReconcile = b => canManage(b) && b.status === 'Cancelled' && !b.cancellationReconciled;
 const openAction = (type,b) => { setDetail(null); setAction({type,item:b}); };
 const act = async values => {
  const suffix = { cancel: 'cancel', reconcile: 'cancellation-reconcile' }[action.type];
  await api.patch('/booking/' + action.item._id + '/' + suffix, toMultipart(values), { headers: { 'Content-Type': 'multipart/form-data' } });
  setAction(null); await refresh(); showToast('Booking updated', 'success');
 };
 if (params.get('view') === 'queue') return <Navigate to="/bookings" replace />;
 return <>
  <div className="page-heading"><div><h1>{employee ? 'My bookings' : finance ? 'Manage bookings' : 'All bookings'}</h1><p>{employee ? 'View and download travel confirmations arranged and paid for by your company.' : user.role === 'Admin' ? 'View flight and hotel bookings, payment records, and supporting documents.' : 'Claim a request to manage its bookings and payment details. Records assigned to others are read-only.'}</p></div>{finance && <button className="btn btn-create" onClick={() => openCreate()}><Plus size={16}/>Record bookings</button>}</div>
  
  <DataState {...state} retry={state.reload}><DataTable className={'bookings-table'+(finance?' finance-bookings-table':'')} rows={state.data} searchKeys={['bookingReference','provider','travelRequest.requestedBy.name','travelRequest.requestedBy.email','travelRequest.destination']} columns={[
   { key: 'bookingReference', label: 'Booking', render: b => <><strong>{b.bookingReference}</strong><small>{b.bookingType} · {b.provider}</small>{b.travelRequest?.billingType!=='Company'&&<small>Historical · read-only</small>}</> },
   { key: 'bookingType', label: 'Flight / Hotel', render: b => <strong>{b.bookingType}</strong> },
   { key: 'trip', label: 'Trip', render: b => tripLabel(b.travelRequest) }, { key: 'employee', label: 'Employee', render: b => finance ? <><strong>{b.travelRequest?.requestedBy?.name || 'Employee unavailable'}</strong><small className="booking-employee-email" title={b.travelRequest?.requestedBy?.email}>{b.travelRequest?.requestedBy?.email || 'Email unavailable'}</small></> : b.travelRequest?.requestedBy?.name || (employee ? user.name : 'Employee unavailable') },
   ...(!employee?[{key:'financeOwner',label:'Finance owner',render:b=><FinanceOwner trip={b.travelRequest} onChanged={refresh}/>}]:[]),
   { key: 'amount', label: 'Amount', render: b => formatINR(b.bookingAmount) }, ...(!finance ? [{ key: 'paymentMethod', label: 'Method' }] : []),
   { key: 'paymentStatus', label: 'Payment', render: b => <Status value={b.paymentStatus || 'Pending'}/> },
   { key: 'status', label: 'Booking status', render: b => <Status value={b.status}/> },
   { key: 'actions', label: 'Actions', render: b => <div className="table-actions"><button className="btn btn-small btn-secondary" onClick={() => setDetail(b)}>Details</button>

   </div> }
  ]}/></DataState>
  {editing && <Modal title={editing._id ? 'Edit booking record' : 'Record bookings'} onClose={() => setEditing(null)}><Form submitClassName={editing._id?'btn-primary':'btn-create'} fields={fields} initial={editing} onSubmit={save} onCancel={() => setEditing(null)}>{values => {
   const trip = trips.data.find(t => t._id === values.travelRequest);
   const hotelNote = values.bookingType === 'Hotel' ? <p className="form-note">Day-use hotel bookings are allowed. Choose the same check-in and check-out date for a same-day stay; an overnight stay can use different dates.</p> : null;
<<<<<<< HEAD
   return trip ? <div className="booking-trip-summary">{hotelNote}<p className="form-note">Save the booking, ticket PDF or photo, and completed company payment together. Enter the reference and date of the actual payment. Actual costs may be higher or lower than employee estimates; policy limits and available Department Cost Center funds still apply.</p><h3>Approved travel details</h3><dl className="detail-list">{[
=======
   return trip ? <div className="booking-trip-summary">{hotelNote}<h3>Approved travel details</h3><dl className="detail-list">{[
>>>>>>> 0ff9c8a (updated)
    ['Employee', trip.requestedBy?.name || user.name], ['Trip Title/Purpose', trip.purpose], ['Travel Category', trip.travelCategory || 'Not specified'], ['Flight seat preference', trip.flightSeatPreference || 'No preference'], ['Preferred flight time', trip.preferredFlightTime || 'No preference'], ['Travel Request ID', trip._id], ['Policy tier', trip.policyTier], ['Route', trip.source + ' → ' + trip.destination],
    ['Travel dates', formatDate(trip.startDate) + ' – ' + formatDate(trip.endDate)], ['Approved flight class', trip.flightClass], ['Employee total estimate', formatINR(trip.estimatedCost)],
    ['Department Cost Center', trip.costCenter?.code], ['Billing type', trip.billingType], ['Reporting manager', trip.reportingManager?.name], ['Reserved budget', formatINR(trip.reservedAmount)],
    ['Employee flight estimate', formatINR(trip.flightEstimate)], ['Employee hotel estimate / night', formatINR(trip.hotelNightlyRate)]
   ].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value || '—'}</dd></div>)}</dl></div> : <p className="form-note">Choose a fully approved Company Paid request to view its travel details and employee estimates.</p>;
  }}</Form></Modal>}
  {action && <Modal title={action.type === 'cancel' ? 'Cancel booking record' : 'Reconcile cancellation'} onClose={() => setAction(null)}><Form fields={action.type === 'cancel' ? [
   { name: 'reason', label: 'Cancellation reason', type: 'textarea' }, { name: 'cancellationDocument', label: 'Cancellation evidence', type: 'file', required: false }
  ] : [
   { name: 'retainedAmount', label: 'Final retained charge (INR)', type: 'number', max: action.item.bookingAmount },
   { name: 'refundReference', label: 'Refund reference (if refunded)', required: v => action.item.paymentStatus === 'Paid' && Number(v.retainedAmount) < action.item.bookingAmount },
   { name: 'refundDate', label: 'Refund date (if refunded)', type: 'date', min: action.item.paymentDate?.slice(0,10), required: v => action.item.paymentStatus === 'Paid' && Number(v.retainedAmount) < action.item.bookingAmount },
   { name: 'cancellationDocument', label: 'Cancellation evidence', type: 'file', required: !action.item.cancellationDocument }, { name: 'remarks', label: 'Reconciliation remarks', type: 'textarea' }
  ]} onSubmit={act} onCancel={() => setAction(null)}><p className="form-note">Provider cancellation and refunds happen externally. Finance must verify supporting evidence before releasing unused budget.</p></Form></Modal>}
  {detail && <BookingDetails booking={detail} employee={employee} onClose={() => setDetail(null)}
   onEdit={canManage(detail) && detail.status === 'Confirmed' ? () => openEdit(detail) : undefined}
   onCancel={canManage(detail) && detail.status === 'Confirmed' ? () => openAction('cancel',detail) : undefined}
   onReconcile={canReconcile(detail) ? () => openAction('reconcile',detail) : undefined}/>}
 </>;
}
