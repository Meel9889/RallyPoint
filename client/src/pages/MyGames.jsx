import { Link } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import MatchCard from '../components/MatchCard.jsx';
import { timeAgo } from '../utils/format.js';

const LABELS = {
  MATCH_CREATED: 'You created the match',
  MATCH_JOINED: 'You joined the match',
  MATCH_LEFT: 'You left the match',
  COMMUNITY_JOINED: 'You joined the community',
};

export default function MyGames() {
  const { user } = useAuth();

  const { data: matchesData, isLoading } = useQuery({
    queryKey: ['myMatches'],
    queryFn: () => api('/matches/mine'),
  });

  const activity = useInfiniteQuery({
    queryKey: ['activity'],
    queryFn: ({ pageParam }) =>
      api(`/activity/me?limit=10${pageParam ? `&cursor=${pageParam}` : ''}`),
    initialPageParam: null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = activity.data?.pages.flatMap((p) => p.activities) || [];

  return (
    <div>
      <div className="page-head">
        <h1>My Games</h1>
      </div>

      <h2>Upcoming matches</h2>
      {isLoading ? (
        <p className="muted">Loading…</p>
      ) : matchesData.matches.length === 0 ? (
        <p className="muted">
          Nothing scheduled. <Link to="/">Find a match</Link>.
        </p>
      ) : (
        <div className="card-list">
          {matchesData.matches.map((m) => (
            <MatchCard key={m.id} match={m} meId={user.id} />
          ))}
        </div>
      )}

      <h2>Activity</h2>
      {items.length === 0 ? (
        <p className="muted">No activity yet.</p>
      ) : (
        <ul className="activity-list">
          {items.map((a) => (
            <li key={a.id}>
              <span>
                {LABELS[a.type] || a.type}{' '}
                {a.match && (
                  <Link to={`/matches/${a.matchId}`}>{a.match.title}</Link>
                )}
                {a.community && (
                  <Link to={`/communities/${a.communityId}`}>{a.community.name}</Link>
                )}
              </span>
              <span className="muted small">{timeAgo(a.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {activity.hasNextPage && (
        <button
          className="btn btn-ghost"
          onClick={() => activity.fetchNextPage()}
          disabled={activity.isFetchingNextPage}
        >
          {activity.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
