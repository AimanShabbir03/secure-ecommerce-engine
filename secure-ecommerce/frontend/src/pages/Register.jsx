import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

// Mirrors the server-side password rules so users get instant feedback.
const validate = (f) => {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Name must be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Enter a valid email address';
  if (f.password.length < 8) e.password = 'Password must be at least 8 characters';
  else if (!/[a-z]/.test(f.password) || !/[A-Z]/.test(f.password) || !/\d/.test(f.password)) e.password = 'Use upper-case, lower-case letters and a number';
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match';
  return e;
};

export default function Register() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    setServerError('');
    if (Object.keys(v).length) return;

    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      toast.success('Account created. Welcome!');
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(err.errors?.map((x) => x.message).join('. ') || err.message);
      setBusy(false);
    }
  };

  const field = (name, label, type = 'text', autoComplete) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} autoComplete={autoComplete} value={form[name]} onChange={onChange} aria-invalid={Boolean(errors[name])} />
      {errors[name] && <span className="field-error" role="alert">{errors[name]}</span>}
    </div>
  );

  return (
    <form className="card form-card narrow" onSubmit={handleSubmit} noValidate>
      <h1>Create account</h1>
      {serverError && <p className="alert alert-error" role="alert">{serverError}</p>}
      {field('name', 'Full name', 'text', 'name')}
      {field('email', 'Email', 'email', 'email')}
      {field('password', 'Password', 'password', 'new-password')}
      {field('confirm', 'Confirm password', 'password', 'new-password')}
      <p className="muted small">At least 8 characters with upper-case, lower-case and a number.</p>
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating account...' : 'Register'}</button>
      <p className="muted center-text">Already registered? <Link to="/login" state={{ from }}>Log in</Link></p>
    </form>
  );
}
