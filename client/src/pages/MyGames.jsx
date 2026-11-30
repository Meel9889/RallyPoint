import { Link, useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHead from '../components/app/PageHead.jsx';
import GameCard from '../components/discover/GameCard.jsx';
import { timeAgo } from '../utils/format.js';
import '../discover.css';
import '../appPages.css';

const LABELS = {
  MATCH_CREATED: 'You started',
  MATCH_JOINED: 'You joined',
  MATCH_LEFT: 'You left',
  COMMUNITY_JOINED: 'You joined the community',
};

export default function MyGames() {
  const { user } = useAuth();
  const navigate = useNavigate();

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
  const matches = matchesData?.matches ?? [];

  return (
    <div className="dx">
      <PageHead
        kicker="My games"
        title="Your games"
        sub={
          isLoading
            ? 'Loading your schedule…'
            : matches.length
              ? `${matches.length} ${matches.length === 1 ? 'game' : 'games'} on your calendar.`
              : 'Nothing on your calendar yet.'
        }
      >
        <Link to="/matches/new" className="ap-btn ap-btn-lime ap-btn-sm">
          <Plus size={16} aria-hidden="true" /> New game
        </Link>
      </PageHead>

      <section className="dx-wrap ap-section" aria-labelledby="mg-up">
        <h2 id="mg-up" className="ap-h">
          Coming up
        </h2>
        {isLoading ? (
          <p className="ap-note">Loading…</p>
        ) : matches.length === 0 ? (
          <div className="ap-empty">
            <p className="ap-empty-title">No games lined up.</p>
            <p>Join one that’s looking for players, or start your own.</p>
            <div className="ap-empty-actions">
              <Link to="/discovery" className="ap-btn ap-btn-forest ap-btn-sm">
                <Search size={16} aria-hidden="true" /> Find a game
              </Link>
              <Link to="/matches/new" className="ap-btn ap-btn-ghost ap-btn-sm">
                Start one
              </Link>
            </div>
          </div>
        ) : (
          <div className="ap-cards">
            {matches.map((m) => (
              <GameCard key={m.id} match={m} meId={user.id} onOpen={(id) => navigate(`/matches/${id}`)} />
            ))}
          </div>
        )}
      </section>

      <section className="dx-wrap ap-section" aria-labelledby="mg-act">
        <h2 id="mg-act" className="ap-h">
          Recent activity
        </h2>
        {items.length === 0 ? (
          <p className="ap-note">No activity yet.</p>
        ) : (
          <ul className="ap-activity">
            {items.map((a) => (
              <li key={a.id}>
                <span className="ap-activity-dot" aria-hidden="true" />
                <span className="ap-activity-text">
                  {LABELS[a.type] || a.type}{' '}
                  {a.match && <Link to={`/matches/${a.matchId}`}>{a.match.title}</Link>}
                  {a.community && <Link to={`/communities/${a.communityId}`}>{a.community.name}</Link>}
                </span>
                <span className="ap-activity-time">{timeAgo(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
        {activity.hasNextPage && (
          <button
            type="button"
            className="ap-btn ap-btn-ghost ap-btn-sm"
            onClick={() => activity.fetchNextPage()}
            disabled={activity.isFetchingNextPage}
          >
            {activity.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        )}
      </section>
    </div>
  );
}
