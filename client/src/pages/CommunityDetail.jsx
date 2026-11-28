import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import MatchCard from '../components/MatchCard.jsx';

const SKILLS = { 1: '1.0', 2: '2.0', 3: '3.0', 4: '4.0', 5: '5.0' };

export default function CommunityDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['community', id],
    queryFn: () => api(`/communities/${id}`),
  });

  const join = useMutation({
    mutationFn: () => api(`/communities/${id}/join`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['community', id] }),
    onError: (e) => window.alert(e.message),
  });

  if (isLoading || !data) return <p className="muted">Loading…</p>;
  const { community, matches, isMember } = data;

  return (
    <div>
      <div className="page-head">
        <h1>{community.name}</h1>
        {!isMember && (
          <button
            className="btn btn-primary"
            onClick={() => join.mutate()}
            disabled={join.isPending}
          >
            {join.isPending ? 'Joining…' : 'Join community'}
          </button>
        )}
      </div>
      <p className="muted">
        {community.description} · {community.city} · led by{' '}
        {community.owner.profile?.displayName}
      </p>

      <h2>Upcoming matches</h2>
      {matches.length === 0 ? (
        <p className="muted">
          No upcoming matches.{' '}
          {isMember && <Link to={`/matches/new?community=${id}`}>Create one</Link>}
        </p>
      ) : (
        <div className="card-list">
          {matches.map((m) => (
            <MatchCard key={m.id} match={m} meId={user.id} />
          ))}
        </div>
      )}
      {isMember && (
        <Link className="btn btn-ghost" to={`/matches/new?community=${id}`}>
          + New match in this community
        </Link>
      )}

      <h2>Members ({community.members.length})</h2>
      <div className="card-list">
        {community.members.map((m) => (
          <div key={m.id} className="card player-card">
            <div>
              <strong>{m.user.profile?.displayName}</strong>
              <span className="badge badge-skill">{SKILLS[m.user.profile?.skillLevel]}</span>
              {m.userId === community.ownerId && (
                <span className="badge badge-skill">owner</span>
              )}
            </div>
            <div className="muted small">{m.user.profile?.city || ''}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
