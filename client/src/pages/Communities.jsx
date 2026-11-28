import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';

export default function Communities() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['communities'],
    queryFn: () => api('/communities'),
  });
  const [form, setForm] = useState({ name: '', description: '', city: '' });
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: () => api('/communities', { method: 'POST', body: form }),
    onSuccess: () => {
      setForm({ name: '', description: '', city: '' });
      setError('');
      qc.invalidateQueries({ queryKey: ['communities'] });
    },
    onError: (e) => setError(e.message),
  });

  return (
    <div>
      <div className="page-head">
        <h1>Communities</h1>
      </div>

      <form
        className="card inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <input
          required
          minLength={3}
          placeholder="Community name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          placeholder="Description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <input
          placeholder="City"
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
        />
        <button className="btn btn-primary" disabled={create.isPending}>
          Create
        </button>
      </form>
      {error && <div className="error">{error}</div>}

      {isLoading ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="card-list">
          {data.communities.map((c) => (
            <Link key={c.id} to={`/communities/${c.id}`} className="card link-card">
              <div className="card-head">
                <strong>{c.name}</strong>
                <span className="badge">{c._count.members} members</span>
              </div>
              <div className="muted small">
                {c.description || 'Pickleball community'} · {c.city || '—'} · led by{' '}
                {c.owner.profile?.displayName}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
