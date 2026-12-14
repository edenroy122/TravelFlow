export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const passwordHint = 'Use at least 8 characters with at least 1 upper character, 1 lower character, 1 number and 1 special character';
export const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value && value >= '0001-01-01';
};

const lengths = { name: 100, email: 254, code: 50, projectCode: 100, provider: 200, airline: 200, hotelName: 200,
  location: 200, bookingReference: 100, flightNumber: 30, paymentReference: 100, refundReference: 100,
  preferredHotelChain: 200, preferredFlightTime: 100, employeeIds: 4000, token: 64 };
const airportRule = { minLength: 3, maxLength: 3, pattern: '[A-Za-z]{3}', patternMessage: 'Enter a three-letter airport code.' };
const decimal = /^\d+(?:\.\d{1,2})?$/;

// All standard forms and the multi-item claim form use the same rules.
export function resolveFields(fields, values = {}) {
  return fields.map(field => {
    const type = field.type || 'text';
    const defaults = type === 'number' ? { min: 0, max: 1e12, step: '0.01' } :
      type === 'password' ? { maxLength: 72 } : { maxLength: lengths[field.name] || 4000 };
    const result = { ...defaults, ...(['source', 'destination'].includes(field.name) ? airportRule : {}), ...field, type };
    for (const key of ['required', 'min', 'max', 'options', 'accept']) if (typeof result[key] === 'function') result[key] = result[key](values);
    if (type === 'date') {
      result.min ??= field.name === 'startDate' ? today() : '0001-01-01';
      result.max ??= ['bookingDate', 'expenseDate', 'paymentDate', 'refundDate'].includes(field.name) ? today() : '9999-12-31';
      if (field.name === 'endDate' && values.startDate) result.min = values.startDate;
    }
    return result;
  });
}

export function validateFile(file, label = 'File', accept = '.pdf,.jpg,.jpeg,.png,.webp') {
  if (!file || typeof file.name !== 'string' || !Number.isFinite(file.size)) return label + ': select a valid file.';
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) return label + ': files must be non-empty and at most 5MB.';
  const ext = '.' + file.name.split('.').pop().toLowerCase();
  const types = { '.pdf': ['application/pdf'], '.jpg': ['image/jpeg', 'image/jpg'], '.jpeg': ['image/jpeg', 'image/jpg'], '.png': ['image/png'], '.webp': ['image/webp'] };
  if (!types[ext] || !accept.split(',').map(s => s.trim()).includes(ext) || file.type && !types[ext].includes(file.type)) return label + ': select an allowed PDF or image file.';
  return '';
}

export function getValidationErrors(fields, values) {
  const errors = {};
  const active = resolveFields(fields, values).filter(f => !f.show || f.show(values));
  for (const field of active) {
    if (field.disabled) continue;
    const { name, label, type } = field;
    const value = values[name];
    const blank = value == null || typeof value === 'string' && !value.trim();
    const setError = message => { errors[name] ||= message; };
    if (blank) { if (field.required !== false) setError(label + ' is required.'); continue; }
    if (type === 'file') { const message = validateFile(value, label, field.accept); if (message) setError(message); continue; }
    if (!['string', 'number'].includes(typeof value)) { setError(label + ': enter a valid value.'); continue; }
    const text = typeof value === 'string' ? type === 'password' ? value : value.trim() : String(value);
    if (type === 'number') {
      if (!decimal.test(String(value)) || !Number.isFinite(Number(value)) || Math.abs(Number(value) * 100 - Math.round(Number(value) * 100)) > 0.000001) setError(label + ': enter a decimal amount with at most two decimal places.');
      else if (Number(value) < Number(field.min) || Number(value) > Number(field.max)) setError(label + ': enter an amount between ' + field.min + ' and ' + field.max + '.');
      else if (field.step === '1' && !Number.isInteger(Number(value))) setError(label + ': enter a whole number.');
    } else {
      if (text.length < (field.minLength || 0)) setError(label + ': use at least ' + field.minLength + ' characters.');
      if (text.length > field.maxLength) setError(label + ': use at most ' + field.maxLength + ' characters.');
    }
    if (field.options && !field.options.some(o => String(o.value ?? o) === String(value))) setError('Select a valid ' + label.toLowerCase() + '.');
    if (field.pattern && !new RegExp('^(?:' + field.pattern + ')$').test(text)) setError(field.patternMessage || label + ': enter a valid format.');
    if (type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) setError('Enter a valid email address.');
    if (type === 'password') {
      if (new TextEncoder().encode(value).length > 72) setError('Passwords must be at most 72 UTF-8 bytes.');
      if (field.autoComplete === 'new-password' && (text.length < 8 || !/[A-Z]/.test(text) || !/[a-z]/.test(text) || !/[0-9]/.test(text) || !/[^A-Za-z0-9\s]/.test(text))) setError(passwordHint);
    }
    if (type === 'date' || type === 'datetime-local') {
      if (typeof value !== 'string' || !validDate(value.slice(0, 10)) || type === 'datetime-local' && (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) || !Number.isFinite(+new Date(value)))) setError(label + ': enter a valid date.');
      else if (field.min && value < field.min || field.max && value > field.max) setError(label + ': choose a date between ' + (field.min || 'the start') + ' and ' + (field.max || 'the end') + '.');
    }
    if (field.validate) { const message = field.validate(value, values); if (message) setError(message); }
  }
  const present = name => active.some(f => f.name === name);
  for (const [start, end, strict] of [['startDate', 'endDate', false], ['checkInDate', 'checkOutDate', false], ['departureDate', 'arrivalDate', true]]) {
    if (present(start) && present(end) && values[start] && values[end] && (strict ? values[end] <= values[start] : values[end] < values[start])) errors[end] ||= 'End date/time must be ' + (strict ? 'after' : 'on or after') + ' the start date/time.';
  }
  if (present('source') && present('destination') && typeof values.source === 'string' && typeof values.destination === 'string' && values.source.trim().toUpperCase() === values.destination.trim().toUpperCase() && values.source.trim()) errors.destination ||= 'Source and destination must be different.';
  if (values.oldPassword && values.newPassword && values.oldPassword === values.newPassword) errors.newPassword ||= 'New password must be different from current password.';
  return errors;
}

export function validateValues(fields, values) {
  const errors = getValidationErrors(fields, values);
  if (Object.keys(errors).length) { const error = new Error(Object.values(errors)[0]); error.fields = errors; throw error; }
}

export const normalizeValues = (fields, values) => Object.fromEntries(resolveFields(fields, values)
  .filter(f => (!f.show || f.show(values)) && values[f.name] !== undefined)
  .map(f => [f.name, typeof values[f.name] === 'string' && f.type !== 'password' ? values[f.name].trim() : values[f.name]]));
