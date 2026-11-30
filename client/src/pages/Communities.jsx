import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Users, X } from 'lucide-react';
import { api } from '../api/client.js';
import PageHead, { initials } from '../components/app/PageHead.jsx';
import '../discover.css';
import '../appPages.css';

export default function Communities() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error: loadError } = useQuery({
    queryKey: ['communities'],
    queryFn: () => api('/communities'),
  });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', city: '' });
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: () => api('/communities', { method: 'POST', body: form }),
    onSuccess: () => {
      setForm({ name: '', description: '', city: '' });
      setError('');
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['communities'] });
    },
    onError: (e) => setError(e.message),
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const communities = data?.communities ?? [];

  return (
    <div className="dx">
      <PageHead
        kicker="Communities"
        title="Find your crew"
        sub="Clubs and crews that play together. Join one, or start your own."
      >
        <button type="button" className="ap-btn ap-btn-lime ap-btn-sm" onClick={() => setOpen((v) => !v)}>
          {open ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
          {open ? 'Close' : 'Start a community'}
        </button>
      </PageHead>

      {open && (
        <div className="dx-wrap">
          <form
            className="ap-panel ap-create"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <h2 className="ap-h">New community</h2>
            <div className="ap-create-grid">
              <label className="nm-field">
                Name
                <input
                  required
                  minLength={3}
                  maxLength={80}
                  autoFocus
                  placeholder="Sunday Dinkers"
                  value={form.name}
                  onChange={set('name')}
                />
              </label>
              <label className="nm-field">
                City <em>(optional)</em>
                <input maxLength={80} placeholder="Jaipur" value={form.city} onChange={set('city')} />
              </label>
              <label className="nm-field ap-span">
                What’s it about? <em>(optional)</em>
                <input
                  maxLength={300}
                  placeholder="Casual doubles every Sunday morning"
                  value={form.description}
                  onChange={set('description')}
                />
              </label>
            </div>
            {error && (
              <p className="dx-card-error" role="alert">
                {error}
              </p>
            )}
            <button className="ap-btn ap-btn-forest ap-btn-sm" disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create community'}
            </button>
          </form>
        </div>
      )}

      <section className="dx-wrap ap-section">
        {isLoading ? (
          <p className="ap-note">Loading…</p>
        ) : isError ? (
          <p className="dx-card-error">{loadError.message}</p>
        ) : communities.length === 0 ? (
          <div className="ap-empty">
            <p className="ap-empty-title">No communities yet.</p>
            <p>Be the first to start one.</p>
          </div>
        ) : (
          <div className="ap-cards ap-cards-wide">
            {communities.map((c, i) => (
              <Link key={c.id} to={`/communities/${c.id}`} className="ap-community">
                <span className="ap-avatar ap-avatar-lg" data-i={i % 3} aria-hidden="true">
                  {initials(c.name)}
                </span>
                <div className="ap-community-main">
                  <h3>{c.name}</h3>
                  <p className="ap-community-desc">{c.description || 'Pickleball community'}</p>
                  <p className="ap-community-meta">
                    <span>
                      <Users size={13} aria-hidden="true" /> {c._count.members}{' '}
                      {c._count.members === 1 ? 'member' : 'members'}
                    </span>
                    {c.city && (
                      <span>
                        <MapPin size={13} aria-hidden="true" /> {c.city}
                      </span>
                    )}
                  </p>
                  <p className="ap-community-lead">Led by {c.owner.profile?.displayName}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
