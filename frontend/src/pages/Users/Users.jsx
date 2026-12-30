import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import useData, { DataState } from '../../hooks/useData';
import DataTable from '../../components/DataTable/DataTable';
import Form from '../../components/Form/Form';
import Modal from '../../components/Modal/Modal';
import Status from '../../components/Status/Status';
import { departments, tiers } from '../../utils/options';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../utils/formatters';
import api from '../../api/axios';
import './Users.css';
export default function Users() {
    const state = useData('/user/getAllUser', 'users');
    const managers = useData('/user/managers', 'managers');
    const [editing, setEditing] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [busy, setBusy] = useState(false);
    const { showToast } = useToast();
    const fields = [{ name: 'name', label: 'Full name' }, { name: 'email', label: 'Work email', type: 'email' },
    { name: 'role', label: 'Role', options: editing?.role === 'Admin' ? ['Admin'] : ['Employee', 'Manager', 'Finance'] },
    { name: 'department', label: 'Department', options: departments }, { name: 'policyTier', label: 'Policy tier', options: tiers },
    { name: 'reportingManager', label: 'Reporting manager', options: managers.data.map(m => ({ value: m._id, label: m.name + ' · ' + m.email })), show: v => v.role === 'Employee' },
    ...(!editing?._id ? [{ name: 'password', label: 'Initial password', type: 'password', required: false, minLength: 8, maxLength: 72, autoComplete: 'new-password' }] : [])];
    const save = async values => {
        if (busy) return;
        setBusy(true);
        try {
        const payload = { ...values, reportingManager: values.role === 'Employee' ? values.reportingManager : null };
        const response = editing?._id ? await api.patch('/user/updateuser/' + editing._id, payload) : await api.post('/user/createUser', payload);
        setEditing(null); await state.reload(); await managers.reload(); showToast(response.data.warning || (response.data.credentialsEmailed ? 'User created. Credentials emailed to the account owner.' : 'User saved'), response.data.warning ? 'error' : 'success');
        } finally { setBusy(false); }
    };
    const toggle = async u => {
        if (busy) return; setBusy(true);
        try { await api.patch('/user/status/' + u._id, { status: u.status === 'Active' ? 'Inactive' : 'Active' }); setEditing(null); await state.reload(); await managers.reload(); showToast('Account status updated', 'success'); }
        catch (err) { showToast(getApiErrorMessage(err), 'error'); } finally { setBusy(false); }
    };
    const removeUser = async () => {
        if (busy || !deleting) return;
        setBusy(true);
        try {
            await api.patch('/user/deleteUser/' + deleting._id);
            setDeleting(null);
            await Promise.all([state.reload(), managers.reload()]);
            showToast('User deleted', 'success');
        } finally { setBusy(false); }
    };
    return <><div className="page-heading"><div><h1>User management</h1><p>Manage accounts, reporting managers, and travel entitlements.</p></div><button className="btn btn-create" onClick={() => setEditing({ role: 'Employee', policyTier: 'Tier 3', department: 'IT' })}><Plus size={16} />Create user</button></div>
        <DataState {...state} retry={state.reload}><DataTable hideSinglePagePagination rows={state.data} searchKeys={['name', 'email', 'department']} columns={[
            { key: 'name', label: 'Employee', render: u => <><strong>{u.name}</strong><small>{u.email}</small></> }, { key: 'role', label: 'Role' }, { key: 'department', label: 'Department' },
            { key: 'policyTier', label: 'Policy tier' }, { key: 'manager', label: 'Reporting manager', render: u => u.reportingManager?.name || '—' },
            { key: 'status', label: 'Status', render: u => <Status value={u.status} /> },
            { key: 'actions', label: 'Actions', render: u => <div className="table-actions"><button className="btn btn-small btn-secondary" onClick={() => setEditing({ ...u, reportingManager: u.reportingManager?._id || '' })}>Edit</button>{u.role !== 'Admin' && <button className="btn btn-small btn-danger-soft" onClick={() => setDeleting(u)}><Trash2 size={13}/>Delete</button>}</div> }
        ]} /></DataState>
        {deleting && <Modal title="Delete user" onClose={() => { if (!busy) setDeleting(null); }}><Form fields={[]} onSubmit={removeUser} submitLabel="Delete user" submitClassName="btn-danger-soft" submitDisabled={busy} onCancel={() => { if (!busy) setDeleting(null); }}><div className="user-delete-confirmation"><p>Delete <strong>{deleting.name}</strong> ({deleting.email})?</p><p>This removes the user from User management and disables their sign-in. Existing travel, payment, and audit records are retained. This action cannot be undone from this page.</p></div></Form></Modal>}
        {editing && <Modal title={editing._id ? 'Edit user' : 'Create user'} onClose={() => { if (!busy) setEditing(null); }}><Form submitClassName={editing._id?'btn-primary':'btn-create'} fields={fields} initial={editing} onSubmit={save} submitDisabled={busy} onCancel={() => { if (!busy) setEditing(null); }}>
            {!editing._id && <p className="form-note">Leave the initial password blank to generate a one-time password. The employee must change it at first sign-in.</p>}
            {editing._id && editing.role !== 'Admin' && <section className="user-account-status"><div><h3>Account status</h3><Status value={editing.status}/></div><button type="button" className={'btn ' + (editing.status === 'Active' ? 'btn-danger-soft' : 'btn-secondary')} disabled={busy} onClick={() => toggle(editing)}>{busy ? 'Updating…' : editing.status === 'Active' ? 'Deactivate' : 'Activate'}</button></section>}
        </Form></Modal>}
    </>;
}
