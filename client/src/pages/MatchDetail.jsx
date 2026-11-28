import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDateTime } from '../utils/format.js';

const SKILLS = { 1: '1.0', 2: '2.0', 3: '3.0', 4: '4.0', 5: '5.0' };

export default function MatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['match', id],
    queryFn: () => api(`/matches/${id}`),
  });

  // Watch this specific match room; updates are pushed over Socket.io.
  useEffect(() => {
    const s = getSocket();
    s.connect();
    s.emit('match:watch', Number(id));
    const onUpdate = () => qc.invalidateQueries({ queryKey: ['match', id] });
    s.on('match:updated', onUpdate);
    return () => {
      s.emit('match:unwatch', Number(id));
      s.off('match:updated', onUpdate);
    };
  }, [id, qc]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['match', id] });
    qc.invalidateQueries({ queryKey: ['matches'] });
    qc.invalidateQueries({ queryKey: ['myMatches'] });
  };
  const onError = (e) => window.alert(e.message);

  const joinMut = useMutation({
    mutationFn: () => api(`/matches/${id}/join`, { method: 'POST' }),
    onSuccess: invalidate,
    onError,
  });
  const leaveMut = useMutation({
    mutationFn: () => api(`/matches/${id}/leave`, { method: 'POST' }),
    onSuccess: invalidate,
    onError,
  });
  const cancelMut = useMutation({
    mutationFn: () => api(`/matches/${id}/cancel`, { method: 'POST' }),
    onSuccess: invalidate,
    onError,
  });

  if (isLoading) return <p className="muted">Loading match…</p>;
  if (error) return <p className="error">{error.message}</p>;

  const match = data.match;
  const meIn = match.players.some((p) => p.userId === user.id);
  const canCancel =
    match.creatorId === user.id ||
    user.role === 'ADMIN' ||
    match.community?.ownerId === user.id;
  const isPast = new Date(match.scheduledAt) < new Date();
  const live = !isPast && match.status !== 'CANCELLED';

  return (
    <div>
      <div className="page-head">
        <h1>{match.title}</h1>
        <span className={`badge ${match.status === 'FULL' ? 'badge-full' : 'badge-open'}`}>
          {match.status}
        </span>
      </div>
      {live && (
        <p className="muted small">
          <span className="live-dot" />
          Live — roster updates in real time
        </p>
      )}

      <div className="card detail-meta">
        <div>{formatDateTime(match.scheduledAt)} · {match.durationMin} min</div>
        <div className="muted">
          {match.venue}, {match.city}
        </div>
        {match.community && (
          <div className="muted">
            Organized via <Link to={`/communities/${match.community.id}`}>{match.community.name}</Link>
          </div>
        )}
        <div className="muted">
          Created by {match.creator.profile?.displayName}
        </div>
      </div>

      <div className="detail-actions">
        {!meIn && match.status === 'OPEN' && !isPast && (
          <button className="btn btn-primary" onClick={() => joinMut.mutate()} disabled={joinMut.isPending}>
            {joinMut.isPending ? 'Joining…' : 'Join this match'}
          </button>
        )}
        {meIn && match.creatorId !== user.id && (
          <button className="btn btn-ghost" onClick={() => leaveMut.mutate()} disabled={leaveMut.isPending}>
            {leaveMut.isPending ? 'Leaving…' : 'Leave match'}
          </button>
        )}
        {canCancel && match.status !== 'CANCELLED' && (
          <button
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm('Cancel this match for everyone?')) cancelMut.mutate();
            }}
            disabled={cancelMut.isPending}
          >
            Cancel match
          </button>
        )}
        {meIn && <span className="badge badge-joined">You are in this match</span>}
      </div>

      <h2>
        Roster ({match.playerCount}/{match.playerLimit})
      </h2>
      {match.players.length === 0 ? (
        <p className="muted">No players yet.</p>
      ) : (
        <div className="roster">
          {match.players.map((p) => (
            <div key={p.id} className="roster-item">
              <span>
                {p.user.profile?.displayName}
                {p.userId === match.creatorId && <span className="badge badge-skill">creator</span>}
                {p.userId === user.id && <span className="badge badge-joined">you</span>}
              </span>
              <span className="muted small">Skill {SKILLS[p.user.profile?.skillLevel] || '—'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
