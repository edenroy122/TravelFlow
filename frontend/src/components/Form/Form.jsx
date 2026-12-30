import { useId, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { passwordHint, resolveFields, validateValues, getValidationErrors, normalizeValues } from '../../utils/validation';
import { useToast } from '../../context/ToastContext';
import { getApiErrorMessage } from '../../utils/formatters';
import './Form.css';
export function Field({ label, name, type = 'text', options, value, onChange, required = true, show, error, validate, patternMessage, ...props }) {
  const [visible, setVisible] = useState(false);
  const errorId = useId();
  const hintId = useId();
  const { maxLength, minLength, min, max, step, pattern } = resolveFields([{ name, type, ...props }])[0];
  props = { maxLength, minLength, min, max, step, pattern, ...props, 'aria-invalid': error ? true : undefined,
    'aria-describedby': [error ? errorId : '', type === 'password' && props.autoComplete === 'new-password' ? hintId : ''].filter(Boolean).join(' ') || undefined };
  const passwordRules = type === 'password' && props.autoComplete === 'new-password';
  return <label className={'form-field ' + (type === 'textarea' ? 'field-wide' : '')}><span>{label}{required && <b> *</b>}</span>
    {options ? <select name={name} value={value ?? ''} onChange={onChange} required={required} {...props}><option value="">Select {label.toLowerCase()}</option>{options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}</select> :
    type === 'textarea' ? <textarea name={name} value={value ?? ''} onChange={onChange} required={required} rows={3} {...props} /> :
    type === 'file' ? <input name={name} type="file" onChange={onChange} required={required} accept=".pdf,.jpg,.jpeg,.png,.webp" {...props} /> :
    type === 'password' ? <div className="password-input"><input name={name} type={visible ? 'text' : 'password'} value={value ?? ''} onChange={onChange} required={required} {...(passwordRules ? { pattern: '(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s]).{8,72}', title: passwordHint } : {})} {...props} /><button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()} aria-pressed={visible} disabled={props.disabled} onClick={() => setVisible(v => !v)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div> :
    <input name={name} type={type} value={value ?? ''} onChange={onChange} required={required} {...props} />}
    {passwordRules && <small id={hintId} className="password-hint">{passwordHint}</small>}
    {error && <small id={errorId} className="field-error">{error}</small>}
  </label>;
}
export default function Form({ fields, initial = {}, onSubmit, onCancel, submitLabel = 'Save', submitDisabled = false, submitClassName = 'btn-primary', children }) {
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const formRef = useRef(null);
  const { showToast } = useToast();
  const change = e => {
    const field = fields.find(f => f.name === e.target.name);
    const name = e.target.name;
    const next = { ...values, [name]: field?.type === 'file' ? e.target.files[0] : e.target.value };
    setValues(next);
    const checked = getValidationErrors(fields, next);
    setFieldErrors(errors => Object.fromEntries(Object.keys(errors).map(key => [key, checked[key] || ''])));
    setError('');
  };
  const submit = async e => {
    e.preventDefault(); if (busy || submitDisabled) return; setBusy(true); setError('');
    try {
      validateValues(fields, values);
      const payload = normalizeValues(fields, values);
      for (const field of fields) if (field.type === 'number' && payload[field.name] !== undefined && payload[field.name] !== '') payload[field.name] = Number(payload[field.name]);
      await onSubmit(payload);
    } catch (err) {
      const errors = err.fields || err.response?.data?.errors || {};
      setFieldErrors(errors);
      const message = getApiErrorMessage(err); setError(message); showToast(message, 'error');
      requestAnimationFrame(() => formRef.current?.elements.namedItem(Object.keys(errors)[0])?.focus());
    }
    finally { setBusy(false); }
  };
  return <form ref={formRef} noValidate onSubmit={submit}><div className="form-grid">{resolveFields(fields, values).filter(f => !f.show || f.show(values)).map(f =>
    <Field key={f.name} {...f} value={values[f.name]} error={fieldErrors[f.name]} onChange={change}
      onBlur={() => setFieldErrors(errors => ({ ...errors, [f.name]: getValidationErrors(fields, values)[f.name] || '' }))} disabled={busy || f.disabled} />)}</div>
    {typeof children === 'function' ? children(values) : children}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions">{onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>}<button className={'btn '+submitClassName} disabled={busy || submitDisabled}>{busy ? 'Saving…' : submitLabel}</button></div>
  </form>;
}
export const toMultipart = values => {
  const data = new FormData();
  Object.entries(values).forEach(([key,value]) => { if (value !== undefined && value !== null && value !== '') data.append(key,value); });
  return data;
};
