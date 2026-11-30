import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MapPin, Plus, UserPlus, Users } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHead, { initials } from '../components/app/PageHead.jsx';
import GameCard from '../components/discover/GameCard.jsx';
import '../discover.css';
import '../appPages.css';

export default function CommunityDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['community', id],
    queryFn: () => api(`/communities/${id}`),
  });

  const join = useMutation({
    mutationFn: () => api(`/communities/${id}/join`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['community', id] });
      qc.invalidateQueries({ queryKey: ['communities'] });
    },
  });

  if (isLoading || error || !data) {
    return (
      <div className="dx">
        <PageHead
          back={{ to: '/communities', label: 'Communities' }}
          title={error ? 'Community not found' : 'Loading'}
          dot={false}
        />
        {error && (
          <div className="dx-wrap">
            <p className="dx-card-error">{error.message}</p>
          </div>
        )}
      </div>
    );
  }

  const { community, matches, isMember } = data;
  const members = community.members;

  return (
    <div className="dx">
      <PageHead
        back={{ to: '/communities', label: 'Communities' }}
        kicker="Community"
        title={community.name}
        sub={community.description || 'Pickleball community'}
      >
        {isMember ? (
          <>
            <span className="ap-flag is-good">
              <Check size={14} aria-hidden="true" /> You’re a member
            </span>
            <Link to={`/matches/new?community=${id}`} className="ap-btn ap-btn-lime ap-btn-sm">
              <Plus size={16} aria-hidden="true" /> New game here
            </Link>
          </>
        ) : (
          <button
            type="button"
            className="ap-btn ap-btn-lime ap-btn-sm"
            onClick={() => join.mutate()}
            disabled={join.isPending}
          >
            <UserPlus size={16} aria-hidden="true" />
            {join.isPending ? 'Joining…' : 'Join community'}
          </button>
        )}
      </PageHead>

      <div className="dx-wrap">
        <div className="ap-chips">
          <span className="ap-chip">
            <Users size={15} aria-hidden="true" /> {members.length} {members.length === 1 ? 'member' : 'members'}
          </span>
          {community.city && (
            <span className="ap-chip">
              <MapPin size={15} aria-hidden="true" /> {community.city}
            </span>
          )}
          <span className="ap-chip">Led by {community.owner.profile?.displayName}</span>
        </div>
        {join.isError && (
          <p className="dx-card-error" role="alert">
            {join.error.message}
          </p>
        )}
      </div>

      <section className="dx-wrap ap-section" aria-labelledby="cd-games">
        <h2 id="cd-games" className="ap-h">
          Upcoming games
        </h2>
        {matches.length === 0 ? (
          <div className="ap-empty">
            <p className="ap-empty-title">Nothing planned yet.</p>
            <p>{isMember ? 'Start a game and rally the crew.' : 'Join the community to start games here.'}</p>
            {isMember && (
              <div className="ap-empty-actions">
                <Link to={`/matches/new?community=${id}`} className="ap-btn ap-btn-forest ap-btn-sm">
                  <Plus size={16} aria-hidden="true" /> Start a game
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="ap-cards">
            {matches.map((m) => (
              <GameCard
                key={m.id}
                match={{ ...m, community: null }}
                meId={user.id}
                onOpen={(mid) => navigate(`/matches/${mid}`)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="dx-wrap ap-section" aria-labelledby="cd-members">
        <h2 id="cd-members" className="ap-h">
          Members
        </h2>
        <ul className="ap-tiles ap-tiles-wide">
          {members.map((m, i) => {
            const p = m.user.profile;
            return (
              <li key={m.id} className={`ap-tile${m.userId === user.id ? ' is-me' : ''}`}>
                <span className="ap-avatar" data-i={i % 3} aria-hidden="true">
                  {initials(p?.displayName)}
                </span>
                <div className="ap-tile-main">
                  <p className="ap-tile-name">{p?.displayName}</p>
                  <p className="ap-tile-meta">
                    {p?.city || 'Pickleball player'}
                    {m.userId === community.ownerId && <b className="ap-tag">Owner</b>}
                    {m.userId === user.id && <b className="ap-tag is-you">You</b>}
                  </p>
                </div>
                <div className="dx-level" aria-label={`Skill level ${p?.skillLevel ?? 'unknown'}`}>
                  <span aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} className={n <= (p?.skillLevel ?? 0) ? 'on' : undefined} />
                    ))}
                  </span>
                  <b>{p?.skillLevel ? `${p.skillLevel}.0` : '—'}</b>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
