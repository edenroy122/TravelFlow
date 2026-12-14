import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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

export default function Bookings() {
 const { user } = useAuth(); const { showToast } = useToast(); const [params] = useSearchParams();
 const employee = user.role === 'Employee'; const finance = user.role === 'Finance'; const queueView = finance && params.get('view') === 'queue';
 const state = useData('/booking/' + (employee ? 'my' : 'all'), 'bookings');
 const trips = useData('/travelRequest/' + (employee ? 'my' : finance ? 'finance/all' : 'all'), 'travelRequests');
 const queue = useData(finance ? '/booking/finance/queue' : null, 'travelRequests');

 const [editing, setEditing] = useState(null); const [action, setAction] = useState(null); const [detail, setDetail] = useState(null);
 const eligible = trips.data.filter(t => t.status === 'Approved' && t.managerStatus === 'Approved' && t.financeStatus === 'Approved' && !t.reconciled && t.billingType === ('Company') && isFinanceOwner(t,user));
 const tripFor = values => trips.data.find(t => t._id === values.travelRequest);
 const refresh = async () => { await state.reload(); await trips.reload(); if (finance) await queue.reload(); };
 const fields = [
  { name: 'travelRequest', label: 'Approved trip', options: eligible.map(t => ({ value: t._id, label: tripLabel(t) })), disabled: !!editing?._id },
  { name: 'bookingType', label: 'Booking type', options: ['Flight','Hotel'], disabled: !!editing?._id },
  { name: 'provider', label: 'Airline name', show: v => v.bookingType === 'Flight' },
  { name: 'provider', label: 'Hotel name', show: v => v.bookingType === 'Hotel' },
  { name: 'bookingReference', label: 'Booking reference' },
  { name: 'source', label: 'Source airport code', show: v => v.bookingType === 'Flight', required: false },
  { name: 'destination', label: 'Destination airport code', show: v => v.bookingType === 'Flight', required: false },
  { name: 'location', label: 'Hotel location', show: v => v.bookingType === 'Hotel', required: false },
  { name: 'bookingDate', label: 'Booking date', type: 'date', max: today(), validate: (value, values) => {
   const serviceDate = values.bookingType === 'Flight' ? values.departureDate?.slice(0,10) : values.checkInDate;
   if (serviceDate && value > serviceDate) return 'Booking date cannot be after flight departure or hotel check-in.';
   if (values.paymentDate && value > values.paymentDate) return 'Booking date cannot be after the payment date.';
   return '';
  } },
  { name: 'flightNumber', label: 'Flight number', show: v => v.bookingType === 'Flight' },
  { name: 'flightClass', label: 'Actual flight class', options:v=>['Economy','Premium Economy','Business'].slice(0,['Economy','Premium Economy','Business'].indexOf(tripFor(v)?.flightClass)+1), show: v => v.bookingType === 'Flight' },
  { name: 'departureDate', label: 'Departure date and time', type: 'datetime-local',min:v=>tripFor(v)?.startDate.slice(0,10)+'T00:00',max:v=>tripFor(v)?.endDate.slice(0,10)+'T23:59', show: v => v.bookingType === 'Flight' },
  { name: 'arrivalDate', label: 'Arrival date and time', type: 'datetime-local',min:v=>tripFor(v)?.startDate.slice(0,10)+'T00:00',max:v=>tripFor(v)?.endDate.slice(0,10)+'T23:59', show: v => v.bookingType === 'Flight' },
  { name: 'checkInDate', label: 'Hotel check-in', type: 'date',min:v=>tripFor(v)?.startDate.slice(0,10),max:v=>tripFor(v)?.endDate.slice(0,10), show: v => v.bookingType === 'Hotel' },
  { name: 'checkOutDate', label: 'Hotel check-out', type: 'date',min:v=>tripFor(v)?.startDate.slice(0,10),max:v=>tripFor(v)?.endDate.slice(0,10), show: v => v.bookingType === 'Hotel' },
  { name: 'bookingAmount', label: 'Actual booking amount (INR)', type: 'number', min: 0.01, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentMethod', label: 'Payment method', options: companyMethods, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentReference', label: 'Payment reference', disabled: editing?.paymentStatus === 'Paid' },
  { name: 'paymentDate', label: 'Actual payment date', type: 'date', min: v => v.bookingDate, disabled: editing?.paymentStatus === 'Paid' },
  { name: 'confirmationDocument', label: 'Ticket or hotel confirmation PDF / photo (max 5MB)', type: 'file', required: !editing?._id || !editing?.existingConfirmation, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'paymentReceipt', label: 'Payment receipt PDF / photo (optional, max 5MB)', type: 'file', required: false, accept: '.pdf,.jpg,.jpeg,.png,.webp' },
  { name: 'paymentArrangement', label: 'Authorized company payment arrangement', show: v => v.paymentMethod === 'Other', maxLength: 200 },
  { name: 'remarks', label: 'Booking remarks', type: 'textarea', required: false }
 ];
 const save = async values => {
  for (const key of ['departureDate', 'arrivalDate']) if (values[key]) values[key] = new Date(values[key]).toISOString();
  const data = toMultipart(values);
  const response = await api[editing._id ? 'put' : 'post'](editing._id ? '/booking/' + editing._id : '/booking/create', data, { headers: { 'Content-Type': 'multipart/form-data' } });
  setEditing(null); await refresh(); showToast(response.data.additionalReservedAmount > 0 ? 'Booking saved. Additional ' + formatINR(response.data.additionalReservedAmount) + ' reserved for actual costs.' : 'Booking saved', 'success');
 };
 const openCreate = trip => setEditing({ bookingType: 'Flight', flightClass: trip?.flightClass || 'Economy', bookingDate: today(), paymentDate: today(), travelRequest: trip?._id || '' });
 const canManage = b => !b.travelRequest?.reconciled && (isFinanceOwner(b.travelRequest,user) && b.travelRequest?.billingType === 'Company');
 const act = async values => {
  const suffix = { cancel: 'cancel', reconcile: 'cancellation-reconcile' }[action.type];
  await api.patch('/booking/' + action.item._id + '/' + suffix, toMultipart(values), { headers: { 'Content-Type': 'multipart/form-data' } });
  setAction(null); await refresh(); showToast('Booking updated', 'success');
 };
 return <>
  <div className="page-heading"><div><h1>{queueView ? 'Booking queue' : employee ? 'My bookings' : finance ? 'Manage bookings' : 'All bookings'}</h1><p>{employee ? 'View and download travel confirmations arranged and paid for by your company.' : user.role === 'Admin' ? 'View flight and hotel bookings, payment records, and supporting documents.' : 'Claim a request to manage its bookings and payment details. Records assigned to others are read-only.'}</p></div>{finance && <button className="btn btn-create" onClick={() => openCreate()}><Plus size={16}/>Record Company Paid booking</button>}</div>
  
  {queueView ? <DataState {...queue} retry={queue.reload}><DataTable className="bookings-table" rows={queue.data} columns={[
   { key: 'employee', label: 'Employee', render: t => t.requestedBy?.name }, { key: 'trip', label: 'Trip', render: tripLabel },
   { key: 'missing', label: 'Bookings needed', render: t => t.missingBookings.join(', ') || 'Recorded' },
   { key: 'pending', label: 'Follow up', render: t => `${t.flightCount}/${t.expectedFlights} flight segments · ${t.pendingPayments} payments, ${t.pendingConfirmations} confirmations` },
   { key: 'reservedAmount', label: 'Reserved', render: t => formatINR(t.reservedAmount) },
   { key: 'owner', label: 'Finance owner', render: t => <FinanceOwner trip={t} onChanged={refresh}/> },
   { key: 'action', label: 'Action', render: t => t.missingBookings.length && isFinanceOwner(t,user) ? <button className="btn btn-small btn-create" onClick={() => openCreate(t)}>Record booking</button> : <a href="/bookings">Manage bookings</a> }
  ]}/></DataState> : <DataState {...state} retry={state.reload}><DataTable className="bookings-table" rows={state.data} searchKeys={['bookingReference','provider','travelRequest.requestedBy.name','travelRequest.destination']} columns={[
   { key: 'bookingReference', label: 'Booking', render: b => <><strong>{b.bookingReference}</strong><small>{b.bookingType} · {b.provider}</small>{b.travelRequest?.billingType!=='Company'&&<small>Historical · read-only</small>}</> },
   { key: 'bookingType', label: 'Flight / Hotel', render: b => <strong>{b.bookingType}</strong> },
   { key: 'trip', label: 'Trip', render: b => tripLabel(b.travelRequest) }, { key: 'employee', label: 'Employee', render: b => b.travelRequest?.requestedBy?.name || user.name },
   ...(!employee?[{key:'financeOwner',label:'Finance owner',render:b=><FinanceOwner trip={b.travelRequest} onChanged={refresh}/>}]:[]),
   { key: 'amount', label: 'Amount', render: b => formatINR(b.bookingAmount) }, { key: 'paymentMethod', label: 'Method' },
   { key: 'paymentStatus', label: 'Payment', render: b => <Status value={b.paymentStatus || 'Pending'}/> },
   { key: 'status', label: 'Booking status', render: b => <Status value={b.status}/> },
   { key: 'actions', label: 'Actions', render: b => <div className="table-actions"><button className="btn btn-small btn-secondary" onClick={() => setDetail(b)}>Details</button>
    {canManage(b) && b.status === 'Confirmed' && <><button className="btn btn-small btn-ghost" onClick={() => setEditing({ ...b, travelRequest: b.travelRequest._id, bookingDate: b.bookingDate?.slice(0,10), paymentDate: b.paymentDate?.slice(0,10) || new Date().toISOString().slice(0,10), departureDate: localTime(b.departureDate), arrivalDate: localTime(b.arrivalDate), checkInDate: b.checkInDate?.slice(0,10), checkOutDate: b.checkOutDate?.slice(0,10), remarks: b.remarks || b.notes, confirmationDocument: null, paymentReceipt: null, existingConfirmation: b.confirmationDocument, existingReceipt: b.paymentReceipt })}>{b.paymentStatus === 'Pending' ? 'Complete booking & payment' : 'Edit'}</button><button className="btn btn-small btn-ghost" onClick={() => setAction({ type: 'cancel', item: b })}>Cancel</button></>}
    {isFinanceOwner(b.travelRequest,user) && b.travelRequest?.billingType==='Company' && !b.travelRequest?.reconciled && b.status === 'Cancelled' && !b.cancellationReconciled && <button className="btn btn-small btn-ghost" onClick={() => setAction({ type: 'reconcile', item: b })}>Reconcile cancellation</button>}
   </div> }
  ]}/></DataState>}
  {editing && <Modal title={editing._id ? 'Edit booking record' : 'Record Company Paid booking'} onClose={() => setEditing(null)}><Form submitClassName={editing._id?'btn-primary':'btn-create'} fields={fields} initial={editing} onSubmit={save} onCancel={() => setEditing(null)}>{values => {
   const trip = trips.data.find(t => t._id === values.travelRequest);
   const hotelNote = values.bookingType === 'Hotel' ? <p className="form-note">Day-use hotel bookings are allowed. Choose the same check-in and check-out date for a same-day stay; an overnight stay can use different dates.</p> : null;
   return trip ? <div className="booking-trip-summary">{hotelNote}<p className="form-note">Save the booking, ticket PDF or photo, and completed company payment together. Enter the reference and date of the actual payment. Actual costs may be higher or lower than employee estimates; policy limits and available Department Cost Center funds still apply.</p><h3>Approved travel details</h3><dl className="detail-list">{[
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
  {detail && <BookingDetails booking={detail} employee={employee} onClose={() => setDetail(null)}/>}
 </>;
}
