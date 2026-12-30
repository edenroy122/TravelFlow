import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Form from '../../components/Form/Form';
import useData from '../../hooks/useData';
import { formatINR } from '../../utils/formatters';
import api from '../../api/axios';
import './Profile.css';
export default function Profile() {
    const { user, refreshProfile } = useAuth();
    const { showToast } = useToast();
    const policy = useData('/travelPolicy/my');
    return <><div className="page-heading"><div><h1>My profile</h1><p>Your account, travel entitlement, and security settings.</p></div></div>
        {user.mustChangePassword && <div className="form-note">Change your initial password to access your workspace.</div>}
        <div className="profile-grid"><section className="panel"><div className="profile-identity"><span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span><div><h2>{user.name}</h2><p>{user.email}</p></div></div>
            <dl className="detail-list">{[['Role', user.role], ['Department', user.department], ['Policy tier', user.policyTier], ['Reporting manager', user.reportingManager?.name || 'Not applicable'], ['Account status', user.status]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {!user.mustChangePassword && policy.data?.policy && <div className="policy-entitlement"><h3>Travel allowance · {policy.data.policy.tier}</h3><p>{policy.data.policy.flightClass} · Flight {formatINR(policy.data.policy.maxFlightAmount)}</p><p>Hotel {formatINR(policy.data.policy.maxHotelPerNight)} / night · Food {formatINR(policy.data.policy.maxFoodPerDay)} / day</p></div>}
        </section><section className="panel"><h2>Change password</h2><p className="muted">Use at least 8 characters with at least 1 upper character, 1 lower character,1 number and 1 special character</p>
                <Form fields={[{ name: 'oldPassword', label: 'Current password', type: 'password', autoComplete: 'current-password', maxLength: 72 }, { name: 'newPassword', label: 'New password', type: 'password', minLength: 8, maxLength: 72, autoComplete: 'new-password' }]}
                    onSubmit={async values => { const res = await api.post('/auth/change-password', values); localStorage.setItem('travelflow_token', res.data.token); await refreshProfile(); showToast('Password updated', 'success'); }} submitLabel="Update password" /></section></div></>;
}
