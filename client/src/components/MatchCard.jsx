import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { formatDateTime } from '../utils/format.js';

export default function MatchCard({ match, meId }) {
  const qc = useQueryClient();

  const join = useMutation({
    mutationFn: () => api(`/matches/${match.id}/join`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matches'] });
      qc.invalidateQueries({ queryKey: ['myMatches'] });
    },
    onError: (e) => window.alert(e.message),
  });

  const inMatch = match.players?.some((p) => p.userId === meId);
  const full = match.playerCount >= match.playerLimit;

  return (
    <div className="card">
      <div className="card-head">
        <strong>{match.title}</strong>
        <span className={`badge ${match.status === 'FULL' ? 'badge-full' : 'badge-open'}`}>
          {match.status}
        </span>
      </div>
      <div className="muted small">
        {formatDateTime(match.scheduledAt)} · {match.durationMin} min
      </div>
      <div className="small">
        {match.venue}, {match.city}
      </div>
      {match.community && <div className="muted small">via {match.community.name}</div>}
      <div className="card-foot">
        <span className="muted small">
          {match.playerCount}/{match.playerLimit} players
        </span>
        <div className="row">
          <Link to={`/matches/${match.id}`} className="btn btn-ghost btn-sm">
            Details
          </Link>
          {!full && !inMatch && (
            <button
              className="btn btn-primary btn-sm"
              onClick={() => join.mutate()}
              disabled={join.isPending}
            >
              {join.isPending ? 'Joining…' : 'Join'}
            </button>
          )}
          {inMatch && <span className="badge badge-joined">Joined</span>}
        </div>
      </div>
    </div>
  );
}
