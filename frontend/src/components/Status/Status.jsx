import './Status.css';
export default function Status({ value }) { return <span className={'status status-' + String(value).toLowerCase().replaceAll(' ','-')}>{value || 'Pending'}</span>; }
