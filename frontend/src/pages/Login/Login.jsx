import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Plane, ShieldCheck, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import Form from '../../components/Form/Form';
import api from '../../api/axios';
import './Login.css';

export default function Login({ mode = 'login' }) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [message, setMessage] = useState('');
  if (user && mode === 'login') return <Navigate to={user.mustChangePassword ? '/profile' : '/'} replace />;
  const title = mode === 'forgot' ? 'Reset your password' : mode === 'reset' ? 'Choose a new password' : 'Welcome back';
  const fields = mode === 'reset' ? [
    { name:'token',label:'Reset token', type:'text', minLength:64, maxLength:64, pattern:'[a-fA-F0-9]{64}', patternMessage:'Enter the complete 64-character reset token from your reset link.' },
    { name:'newPassword',label:'New password',type:'password',minLength:8,maxLength:72,autoComplete:'new-password' }
  ] : [
    { name:'email',label:'Work email',type:'email',placeholder:'you@company.com',autoComplete:'username' },
    ...(mode === 'login' ? [{ name:'password',label:'Password',type:'password',autoComplete:'current-password',maxLength:72 }] : [])
  ];
  const submit = async values => {
    if (mode === 'login') { const logged = await login(values.email,values.password); navigate(logged.mustChangePassword ? '/profile' : '/'); }
    else {
      const response = await api.post('/auth/' + (mode === 'forgot' ? 'forgot-password' : 'reset-password'),values);
      setMessage(mode === 'forgot' ? 'If your account is active, check your email for a reset link. Contact your administrator if it does not arrive.' : response.data.message);
    }
  };
  return <div className="login-page"><section className="login-story">
    <Link to="/" className="login-brand"><Plane size={28} />TravelFlow</Link>
    <div><span className="story-eyebrow">CORPORATE TRAVEL, SIMPLIFIED</span><h1>Every journey.<br />A clear path forward.</h1><p>From the first request to confirmed company-paid travel, keep your business moving.</p>
      <div className="story-points"><span><CheckCircle2 size={17} />Connected approvals</span><span><CheckCircle2 size={17} />Clear budgets</span><span><CheckCircle2 size={17} />Expenses in one place</span></div></div>
    <small>Built for the way your team travels.</small>
  </section><section className="login-form-panel"><div className="login-form-wrap"><div className="login-lock"><ShieldCheck size={25} /></div><h2>{title}</h2><p>{mode === 'login' ? 'Sign in to your corporate travel workspace.' : 'Secure access to your TravelFlow account.'}</p>
    {message ? <div className="login-message" role="status">{message}<Link to="/login">Back to sign in <ArrowRight size={14} /></Link></div> :
      <Form key={mode} fields={fields} initial={{ token:params.get('token') || '' }} onSubmit={submit} submitLabel={mode === 'login' ? 'Sign in' : mode === 'forgot' ? 'Send reset link' : 'Reset password'} />}
    {mode !== 'login' && <Link className="forgot-link" to="/login">Back to sign in</Link>}
    <div className="login-help">Accounts are managed by your company administrator.</div>
  </div><footer>Secure access · TravelFlow</footer></section></div>;
}
