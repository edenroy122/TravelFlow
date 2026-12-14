import { useEffect, useState, useCallback } from 'react';
import api from '../api/axios';
import { getApiErrorMessage } from '../utils/formatters';
export default function useData(url, key) {
  const [data, setData] = useState(key ? [] : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorCode, setErrorCode] = useState('');
  const reload = useCallback(async () => {
    if (!url) { setLoading(false); return; }
    setError('');
    setErrorStatus(null);
    setErrorCode('');
    try { const response = await api.get(url); setData(key ? response.data[key] || [] : response.data); }
    catch (err) {
      setError(getApiErrorMessage(err));
      setErrorStatus(err.response?.status || null);
      setErrorCode(err.response?.data?.code || '');
      setData(key ? [] : null);
    }
    finally { setLoading(false); }
  }, [url, key]);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, errorStatus, errorCode, reload };
}
export function DataState({ loading, error, retry, children }) {
  if (loading) return <div className="page-loading" role="status">Loading records…</div>;
  if (error) return <div className="error-state" role="alert"><p>{error}</p><button className="btn btn-secondary" onClick={retry}>Try again</button></div>;
  return children;
}
