import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import useData, { DataState } from '../../hooks/useData';
import Form from '../../components/Form/Form';
import { travelCategories, flightSeatPreferences, preferredFlightTimes } from '../../utils/options';
import { formatINR, getApiErrorMessage } from '../../utils/formatters';
import api from '../../api/axios';
import './TravelForm.css';

const defaults = {
 travelType: 'Domestic', flightSegmentsExpected: 1,
 flightSeatPreference: 'No preference', preferredFlightTime: 'No preference',
 flightEstimate: 0, hotelNightlyRate: 0, dailyPerDiem: 0
};

export default function TravelForm() {
 const { user, refreshProfile } = useAuth();
 const { id } = useParams();
 const { showToast } = useToast();
 const navigate = useNavigate();
 const centers = useData('/costCenter/authorized', 'costCenters');
 const policy = useData('/travelPolicy/my');
 const [initial, setInitial] = useState(id ? null : defaults);
 const [error, setError] = useState('');
 const [checking, setChecking] = useState(false);

 useEffect(() => {
  if (id) api.get('/travelRequest/' + id).then(res => {
   const request = res.data.travelRequest;
   if (request.billingType !== 'Company') throw new Error('Historical Employee Paid requests are read-only. Create a new company-funded request.');
   if (request.status !== 'Pending' || request.managerStatus !== 'Pending') throw new Error('Only unreviewed requests can be edited');
   setInitial({ ...request, startDate: request.startDate.slice(0, 10), endDate: request.endDate.slice(0, 10), costCenter: request.costCenter._id });
  }).catch(err => setError(getApiErrorMessage(err)));
 }, [id]);

 const assignedPolicy = policy.data?.policy;
 const policySetupRequired = ['POLICY_NOT_CONFIGURED', 'POLICY_INACTIVE'].includes(policy.errorCode) ||
  policy.errorStatus === 404 || policy.errorStatus === 409 || assignedPolicy?.status === 'Inactive';
 const activePolicy = !policy.error && assignedPolicy?.status === 'Active';
 const setupIssues = [];
 if (!activePolicy) setupIssues.push({
  title: assignedPolicy?.status === 'Inactive' || policy.errorCode === 'POLICY_INACTIVE' ? 'Travel policy is inactive' : 'Travel policy is not configured',
  detail: 'Ask your administrator to create or activate ' + user.policyTier + ' in Admin → Travel Policies, with your company’s flight, hotel, and food limits.'
 });
 if (!centers.data.length) setupIssues.push({
  title: 'No authorized Department Cost Center',
  detail: 'Ask your administrator to create or activate a Department Cost Center in Admin → Department Cost Centers, authorize your ' + user.department + ' department or your employee account, and allocate a travel budget.'
 });
 if (!user.reportingManager) setupIssues.push({
  title: 'Reporting manager is not assigned',
  detail: 'Ask your administrator to assign an active reporting manager in Admin → User Management.'
 });
 const blocked = checking || setupIssues.length > 0;
 const fatalError = error || centers.error || (policySetupRequired ? '' : policy.error);

 const checkSetup = async () => {
  setChecking(true);
  try { await Promise.all([centers.reload(), policy.reload(), refreshProfile()]); }
  finally { setChecking(false); }
 };

 const fields = [
  { name: 'purpose', label: 'Trip Title/Purpose' },
  { name: 'travelCategory', label: 'Travel Category', options: travelCategories },
  { name: 'projectCode', label: 'Project code' },
  { name: 'costCenter', label: 'Department Cost Center', options: centers.data.map(center => ({ value: center._id, label: center.code })), disabled: !!id },
  { name: 'travelType', label: 'Travel type', options: ['Domestic', 'International'] },
  { name: 'source', label: 'Source airport code', placeholder: 'BLR', pattern: '[A-Za-z]{3}', maxLength: 3 },
  { name: 'destination', label: 'Destination airport code', placeholder: 'DEL', pattern: '[A-Za-z]{3}', maxLength: 3 },
  { name: 'startDate', label: 'Start date', type: 'date' },
  { name: 'endDate', label: 'End date', type: 'date' },
  { name: 'flightEstimate', label: 'Estimated flight cost (INR)', type: 'number', max: activePolicy ? assignedPolicy.maxFlightAmount : 1e12 },
  { name: 'flightSeatPreference', label: 'Flight seat preference', options: flightSeatPreferences, required: false },
  { name: 'preferredFlightTime', label: 'Preferred flight time', options: initial?.preferredFlightTime && !preferredFlightTimes.includes(initial.preferredFlightTime) ? [...preferredFlightTimes, { value: initial.preferredFlightTime, label: initial.preferredFlightTime + ' (previous preference)' }] : preferredFlightTimes, required: false },
  { name: 'preferredHotelChain', label: 'Preferred hotel', required: false },
  { name: 'hotelNightlyRate', label: 'Estimated hotel rate / day-use or night (INR)', type: 'number', max: activePolicy ? assignedPolicy.maxHotelPerNight : 1e12 },
  { name: 'dailyPerDiem', label: 'Food allowance / day (INR)', type: 'number', max: activePolicy ? assignedPolicy.maxFoodPerDay : 1e12 }
 ];

 const save = async values => {
  if (blocked) return;
  if (id) {
   await api.put('/travelRequest/' + id, values);
   showToast('Travel request updated', 'success');
   navigate('/requests/' + id);
  } else {
   const managerId = user.reportingManager?._id || user.reportingManager;
   const response = await api.post('/travelRequest/create/' + managerId + '/' + values.costCenter, values);
   showToast('Travel request submitted', 'success');
   navigate('/requests/' + response.data.travelRequest._id);
  }
 };

 return <>
  <Link className="back-link" to="/requests">← Travel requests</Link>
  <div className="page-heading"><div>
   <h1>{id ? 'Edit travel request' : 'Create travel request'}</h1>
  </div></div>
  <DataState loading={centers.loading || policy.loading || (!initial && !error)} error={fatalError} retry={checkSetup}>
   {setupIssues.length > 0 && <section className="travel-setup-notice" role="status" aria-label="Travel setup required">
    <h2>Travel setup required</h2>
    <p>You can enter your trip details below. Submission becomes available once your administrator completes these settings.</p>
    <ul>{setupIssues.map(issue => <li key={issue.title}><strong>{issue.title}</strong><span>{issue.detail}</span></li>)}</ul>
    <button type="button" className="btn btn-secondary" onClick={checkSetup} disabled={checking}>{checking ? 'Checking setup…' : 'Check setup again'}</button>
   </section>}
   <div className="travel-form-layout">
    <section className="panel">{initial && <Form submitClassName={id?'btn-primary':'btn-create'} fields={fields} initial={initial} onSubmit={save}
     onCancel={() => navigate('/requests')} submitLabel={id ? 'Save changes' : 'Submit travel request'} submitDisabled={blocked}>
     {values => {
      const nights = values.startDate && values.endDate ? Math.max(0, Math.round((new Date(values.endDate) - new Date(values.startDate)) / 86400000)) : 0;
      const days = nights + 1;
      return <><div className="estimate-box"><div><span>Travel duration</span><strong>{days} days · {nights} nights</strong></div>
       <div><span>Estimated total</span><strong>{formatINR(Number(values.flightEstimate || 0) + Number(values.hotelNightlyRate || 0) * Math.max(1, nights) + Number(values.dailyPerDiem || 0) * days)}</strong></div></div>
       {blocked && <p className="travel-submit-note">Complete the travel setup above, then check again to submit.</p>}</>;
     }}
    </Form>}</section>
    <aside className="panel travel-policy-summary">
     <h2>Your travel policy</h2><div className="policy-tier-label">{user.policyTier}</div>
     <dl className="detail-list">{[
      ['Reporting manager', user.reportingManager?.name || 'Not assigned'],
      ['Flight limit', activePolicy ? formatINR(assignedPolicy.maxFlightAmount) : '—'],
      ['Hotel / day-use or night', activePolicy ? formatINR(assignedPolicy.maxHotelPerNight) : '—'],
      ['Food / day', activePolicy ? formatINR(assignedPolicy.maxFoodPerDay) : '—']
     ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
     <p className="form-note">Your reporting manager reviews first. Finance reserves the approved budget before you can record bookings.</p>
    </aside>
   </div>
  </DataState>
 </>;
}
