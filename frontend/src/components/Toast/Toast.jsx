import { X } from 'lucide-react';
import './Toast.css';
export default function ToastContainer({ toasts, onRemove }) {
  return <div className="toast-stack" aria-live="polite">{toasts.map(t =>
    <div key={t.id} className={'toast toast-' + t.type} role={t.type === 'error' ? 'alert' : 'status'}>
      <span>{t.message}</span><button aria-label="Dismiss notification" onClick={() => onRemove(t.id)}><X size={16} /></button>
    </div>)}</div>;
}
