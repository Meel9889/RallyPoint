import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function LoginForm({ onDone, onSwitch }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      await login(form.email.trim(), form.password);
      onDone();
    } catch (err) {
      setError(err.message);
      setPending(false);
    }
  };

  return (
    <form className="af-form" onSubmit={submit}>
      <label>
        Email
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </label>
      <label>
        Password
        <span className="af-password">
          <input
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <button
            type="button"
            className="af-link"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </span>
      </label>
      {error && (
        <p className="af-error" role="alert">
          {error}
        </p>
      )}
      <button className="lp-btn lp-btn-forest lp-btn-block" disabled={pending}>
        {pending ? 'Logging in…' : 'Log in'}
      </button>
      <p className="af-foot">
        New here?{' '}
        <button type="button" className="af-link" onClick={onSwitch}>
          Create an account
        </button>
      </p>
      <p className="af-small">Demo: anaya@example.com / password123</p>
    </form>
  );
}
