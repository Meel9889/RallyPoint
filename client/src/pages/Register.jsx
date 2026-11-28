import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const FALLBACK = { lat: 26.9124, lng: 75.7873 };
const SKILL_LABELS = [
  '1.0 — New to the game',
  '2.0 — Learning the basics',
  '3.0 — Intermediate',
  '4.0 — Advanced',
  '5.0 — Competitive',
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    email: '',
    password: '',
    displayName: '',
    skillLevel: 3,
    bio: '',
    city: 'Jaipur',
    lat: FALLBACK.lat,
    lng: FALLBACK.lng,
  });
  const [locStatus, setLocStatus] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const locate = () => {
    if (!navigator.geolocation) {
      setLocStatus('Geolocation not supported');
      return;
    }
    setLocStatus('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          lat: +pos.coords.latitude.toFixed(6),
          lng: +pos.coords.longitude.toFixed(6),
        }));
        setLocStatus('Location set');
      },
      () => setLocStatus('Could not get location — using default')
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      await register({ ...form, skillLevel: Number(form.skillLevel) });
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Join RallyPoint</h1>
        <p className="muted">Create a profile so players near you can find you.</p>
        <label>
          Email
          <input type="email" required value={form.email} onChange={set('email')} />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={set('password')}
          />
        </label>
        <label>
          Display name
          <input required minLength={2} value={form.displayName} onChange={set('displayName')} />
        </label>
        <label>
          Skill level
          <select value={form.skillLevel} onChange={set('skillLevel')}>
            {SKILL_LABELS.map((label, i) => (
              <option key={label} value={i + 1}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          City
          <input value={form.city} onChange={set('city')} />
        </label>
        <label>
          Bio (optional)
          <textarea rows="2" maxLength={300} value={form.bio} onChange={set('bio')} />
        </label>
        <div className="row">
          <button type="button" className="btn btn-ghost" onClick={locate}>
            Use my location
          </button>
          <span className="muted small">
            {locStatus || `${form.lat}, ${form.lng}`}
          </span>
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn btn-primary" disabled={pending}>
          {pending ? 'Creating account…' : 'Create account'}
        </button>
        <p className="muted">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
