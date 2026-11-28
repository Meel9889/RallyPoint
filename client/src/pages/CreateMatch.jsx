import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const FALLBACK = { lat: 26.9124, lng: 75.7873 };

export default function CreateMatch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const center =
    user?.profile?.lat != null
      ? { lat: user.profile.lat, lng: user.profile.lng }
      : FALLBACK;

  const [form, setForm] = useState({
    title: '',
    venue: '',
    city: user?.profile?.city || 'Jaipur',
    lat: center.lat,
    lng: center.lng,
    scheduledAt: '',
    durationMin: 120,
    playerLimit: 4,
    communityId: params.get('community') || '',
  });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const { data: communitiesData } = useQuery({
    queryKey: ['communities'],
    queryFn: () => api('/communities'),
  });
  const myCommunities = communitiesData?.communities || [];

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setPending(true);
    try {
      const data = await api('/matches', {
        method: 'POST',
        body: {
          ...form,
          communityId: form.communityId ? Number(form.communityId) : undefined,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          durationMin: Number(form.durationMin),
          playerLimit: Number(form.playerLimit),
          lat: Number(form.lat),
          lng: Number(form.lng),
        },
      });
      navigate(`/matches/${data.match.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit}>
        <h1>Create a match</h1>
        <label>
          Title
          <input
            required
            minLength={3}
            placeholder="Saturday doubles"
            value={form.title}
            onChange={set('title')}
          />
        </label>
        <label>
          Venue
          <input
            required
            placeholder="Central Park Courts"
            value={form.venue}
            onChange={set('venue')}
          />
        </label>
        <label>
          City
          <input required value={form.city} onChange={set('city')} />
        </label>
        <div className="grid-2">
          <label>
            Date & time
            <input
              type="datetime-local"
              required
              value={form.scheduledAt}
              onChange={set('scheduledAt')}
            />
          </label>
          <label>
            Duration
            <select value={form.durationMin} onChange={set('durationMin')}>
              {[60, 90, 120, 180].map((d) => (
                <option key={d} value={d}>
                  {d} min
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Player limit
          <input
            type="number"
            min="2"
            max="32"
            required
            value={form.playerLimit}
            onChange={set('playerLimit')}
          />
        </label>
        <div className="grid-2">
          <label>
            Latitude
            <input type="number" step="any" required value={form.lat} onChange={set('lat')} />
          </label>
          <label>
            Longitude
            <input type="number" step="any" required value={form.lng} onChange={set('lng')} />
          </label>
        </div>
        <label>
          Community (optional)
          <select value={form.communityId} onChange={set('communityId')}>
            <option value="">No community — open match</option>
            {myCommunities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn btn-primary" disabled={pending}>
          {pending ? 'Creating…' : 'Create match'}
        </button>
        <Link to="/" className="muted small">
          Cancel
        </Link>
      </form>
    </div>
  );
}
