import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CalendarDays, LayoutGrid, MapPin } from 'lucide-react';
import { api } from '../api/client.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import DayPlanner from '../components/discover/DayPlanner.jsx';
import GameDrawer from '../components/discover/GameDrawer.jsx';
import Roster from '../components/discover/Roster.jsx';
import SlotCalendar from '../components/calendar/SlotCalendar.jsx';
import { clock, gameState, isIn, isLooking, monthShort, weekday } from '../utils/games.js';
import '../landing.css';
import '../discover.css';

const VIEW_KEY = 'rp_discover_view';
const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'calendar' ? 'calendar' : 'planner';
  } catch {
    return 'planner';
  }
};

const RADII = [5, 10, 25, 50];
const FALLBACK = { lat: 26.9124, lng: 75.7873 };
const SKILLS = { 1: '1.0', 2: '2.0', 3: '3.0', 4: '4.0', 5: '5.0' };

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export default function Discover() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState('matches');
  const [radiusKm, setRadiusKm] = useState(25);
  const [skill, setSkill] = useState('');
  const [openId, setOpenId] = useState(null);
  const [view, setViewState] = useState(readView);
  const setView = (v) => {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* per-viewer convenience only */
    }
  };

  const center =
    user?.profile?.lat != null ? { lat: user.profile.lat, lng: user.profile.lng } : FALLBACK;
  const firstName = user?.profile?.displayName?.split(' ')[0] || 'there';
  const city = user?.profile?.city;

  // Real-time: any match change anywhere refreshes the lists.
  useEffect(() => {
    const s = getSocket();
    s.connect();
    const onUpdate = () => {
      qc.invalidateQueries({ queryKey: ['matches'] });
      qc.invalidateQueries({ queryKey: ['players'] });
    };
    s.on('match:updated', onUpdate);
    return () => s.off('match:updated', onUpdate);
  }, [qc]);

  const matchesQuery = useQuery({
    queryKey: ['matches', { status: 'all', radiusKm }],
    queryFn: () =>
      api(`/matches?status=all&lat=${center.lat}&lng=${center.lng}&radiusKm=${radiusKm}`),
  });

  // Upcoming games that are still on (not cancelled/finished).
  const games = useMemo(() => {
    const now = Date.now();
    return (matchesQuery.data?.matches ?? []).filter(
      (m) =>
        (m.status === 'OPEN' || m.status === 'FULL') &&
        new Date(m.scheduledAt).getTime() + m.durationMin * 60000 > now
    );
  }, [matchesQuery.data]);

  const lookingCount = games.filter((m) => isLooking(gameState(m, user.id))).length;
  const openGame = games.find((m) => m.id === openId) ?? null;

  const playersQuery = useQuery({
    queryKey: ['players', { radiusKm, skill }],
    queryFn: () =>
      api(
        `/players/nearby?lat=${center.lat}&lng=${center.lng}&radiusKm=${radiusKm}` +
          (skill ? `&skill=${skill}` : '')
      ),
    enabled: tab === 'players',
  });

  const today = new Date();

  return (
    <div className="dx">
      <header className="dx-head dx-wrap">
        <div className="dx-hello">
          <p className="dx-kicker">
            <CalendarDays size={15} aria-hidden="true" />
            {weekday(today, 'long')} {today.getDate()} {monthShort(today)}
            {city && <> · {city}</>}
          </p>
          <h1 className="dx-title">
            {greeting()}, <em>{firstName}</em>.
          </h1>
          <p className="dx-sub">
            {matchesQuery.isLoading
              ? 'Finding games near you…'
              : `${lookingCount} ${lookingCount === 1 ? 'game is' : 'games are'} looking for players within ${radiusKm} km.`}
          </p>
        </div>
        <NextUp games={games} meId={user.id} onOpen={setOpenId} />
      </header>

      <div className="dx-toolbar dx-wrap">
        <div className="dx-tabs" role="group" aria-label="View">
          <button
            type="button"
            className={tab === 'matches' ? 'is-active' : undefined}
            aria-pressed={tab === 'matches'}
            onClick={() => setTab('matches')}
          >
            Games
          </button>
          <button
            type="button"
            className={tab === 'players' ? 'is-active' : undefined}
            aria-pressed={tab === 'players'}
            onClick={() => setTab('players')}
          >
            Players nearby
          </button>
        </div>
        <div className="dx-toolbar-right">
          {tab === 'matches' && (
            <div className="dx-seg dx-view" role="group" aria-label="Layout">
              <button
                type="button"
                className={view === 'planner' ? 'is-active' : undefined}
                aria-pressed={view === 'planner'}
                onClick={() => setView('planner')}
              >
                <LayoutGrid size={15} aria-hidden="true" /> Planner
              </button>
              <button
                type="button"
                className={view === 'calendar' ? 'is-active' : undefined}
                aria-pressed={view === 'calendar'}
                onClick={() => setView('calendar')}
              >
                <CalendarDays size={15} aria-hidden="true" /> Calendar
              </button>
            </div>
          )}
          <div className="dx-seg" role="group" aria-label="Search radius">
            {RADII.map((r) => (
              <button
                key={r}
                type="button"
                className={radiusKm === r ? 'is-active' : undefined}
                aria-pressed={radiusKm === r}
                onClick={() => setRadiusKm(r)}
              >
                {r} km
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="dx-wrap dx-main">
        {tab === 'matches' ? (
          matchesQuery.isError ? (
            <p className="dx-card-error">Couldn’t load games: {matchesQuery.error.message}</p>
          ) : view === 'calendar' ? (
            <div className="dx-cal">
              <SlotCalendar
                games={games}
                meId={user.id}
                loading={matchesQuery.isLoading}
                mode="app"
              />
            </div>
          ) : (
            <DayPlanner
              matches={games}
              meId={user.id}
              loading={matchesQuery.isLoading}
              radiusKm={radiusKm}
              onOpen={setOpenId}
            />
          )
        ) : (
          <>
            <div className="dx-seg dx-skill-filter" role="group" aria-label="Skill level">
              {[['', 'Any level'], ...Object.entries(SKILLS)].map(([value, label]) => (
                <button
                  key={value || 'any'}
                  type="button"
                  className={skill === value ? 'is-active' : undefined}
                  aria-pressed={skill === value}
                  onClick={() => setSkill(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {playersQuery.isLoading ? (
              <p className="dx-daymeta">Loading players…</p>
            ) : playersQuery.isError ? (
              <p className="dx-card-error">{playersQuery.error.message}</p>
            ) : playersQuery.data?.players.length === 0 ? (
              <p className="dx-daymeta">No players found. Try a bigger radius or another level.</p>
            ) : (
              <ul className="dx-people">
                {playersQuery.data.players.map((p) => (
                  <li key={p.id} className="dx-person">
                    <span className="dx-person-avatar" aria-hidden="true">
                      {initials(p.displayName)}
                    </span>
                    <div className="dx-person-main">
                      <p className="dx-person-name">{p.displayName}</p>
                      <p className="dx-person-meta">
                        <MapPin size={12} aria-hidden="true" /> {p.city || '—'} · {p.distanceKm} km
                      </p>
                    </div>
                    <div className="dx-level" aria-label={`Skill level ${SKILLS[p.skillLevel]}`}>
                      <span aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <i key={i} className={i <= p.skillLevel ? 'on' : undefined} />
                        ))}
                      </span>
                      <b>{SKILLS[p.skillLevel]}</b>
                    </div>
                    <p className="dx-person-bio">{p.bio || 'Pickleball player'}</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <GameDrawer match={openGame} meId={user.id} onClose={() => setOpenId(null)} />
    </div>
  );
}

// "Your next game" summary in the header.
function NextUp({ games, meId, onOpen }) {
  const mine = games.filter((m) => isIn(m, meId));
  const next = mine[0];

  if (!next) {
    return (
      <aside className="dx-next">
        <p className="dx-next-eyebrow">Your week</p>
        <p className="dx-next-title">No games yet.</p>
        <p className="dx-next-when">Join one below, or start your own and find players.</p>
        <Link to="/matches/new" className="dx-next-btn">
          Start a game <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </aside>
    );
  }

  const start = new Date(next.scheduledAt);
  const { time, period } = clock(start);
  return (
    <aside className="dx-next">
      <p className="dx-next-eyebrow">Your next game</p>
      <p className="dx-next-title">{next.title}</p>
      <p className="dx-next-when">
        {weekday(start)} {start.getDate()} {monthShort(start)} · {time} {period}
      </p>
      <p className="dx-next-venue">
        <MapPin size={13} aria-hidden="true" /> {next.venue}
      </p>
      <div className="dx-next-foot">
        <Roster match={next} meId={meId} size="sm" />
        <button type="button" className="dx-next-btn" onClick={() => onOpen(next.id)}>
          Details <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      {mine.length > 1 && (
        <p className="dx-next-more">
          + {mine.length - 1} more {mine.length - 1 === 1 ? 'game' : 'games'} you’re in
        </p>
      )}
    </aside>
  );
}
