import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  Link2,
  MapPin,
  Signal,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api/client.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../components/app/PageHead.jsx';
import Roster from '../components/discover/Roster.jsx';
import {
  LEVEL_LABEL,
  clock,
  formatOf,
  gameState,
  isIn,
  isLooking,
  monthShort,
  spotsLeft,
  weekday,
} from '../utils/games.js';
import '../discover.css';
import '../appPages.css';

const MAX_SPOT_TILES = 10;

export default function MatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState(false);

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
    qc.invalidateQueries({ queryKey: ['publicGames'] });
  };
  const joinMut = useMutation({
    mutationFn: () => api(`/matches/${id}/join`, { method: 'POST' }),
    onSuccess: invalidate,
  });
  const leaveMut = useMutation({
    mutationFn: () => api(`/matches/${id}/leave`, { method: 'POST' }),
    onSuccess: invalidate,
  });
  const cancelMut = useMutation({
    mutationFn: () => api(`/matches/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => {
      setConfirmCancel(false);
      invalidate();
    },
  });

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link to invite players:', window.location.href);
    }
  };

  const back = (
    <div className="dx-wrap md-top">
      <Link to="/discovery" className="nm-back">
        <ArrowLeft size={16} aria-hidden="true" /> Back to Discover
      </Link>
    </div>
  );

  if (isLoading || error) {
    return (
      <div className="dx md">
        {back}
        <div className="dx-wrap">
          {error ? (
            <div className="ap-empty">
              <p className="ap-empty-title">Game not found.</p>
              <p>{error.message}</p>
            </div>
          ) : (
            <div className="md-hero md-hero-loading" aria-busy="true" />
          )}
        </div>
      </div>
    );
  }

  const match = data.match;
  const start = new Date(match.scheduledAt);
  const { time, period } = clock(start);
  const meIn = isIn(match, user.id);
  const isHost = match.creatorId === user.id;
  const canCancel = isHost || user.role === 'ADMIN' || match.community?.ownerId === user.id;
  const cancelled = match.status === 'CANCELLED';
  const finished = !cancelled && start.getTime() + match.durationMin * 60000 < Date.now();
  const live = !cancelled && !finished;
  const state = gameState(match, user.id);
  const left = spotsLeft(match);
  const openTiles = live ? Math.min(left, Math.max(0, MAX_SPOT_TILES - match.players.length)) : 0;
  const placeName = match.court?.name ?? match.venue;
  const placeAddr = match.court?.address ?? `${match.venue}, ${match.city}`;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${placeName}, ${match.city}`
  )}`;

  let caption = left === 1 ? 'Needs 1 more player' : `Needs ${left} more players`;
  if (cancelled) caption = 'This game was cancelled';
  else if (finished) caption = 'That’s a wrap';
  else if (left === 0) caption = 'Team complete';

  return (
    <div className="dx md">
      {back}

      {/* Scoreboard banner */}
      <section className="dx-wrap">
        <div className="md-hero">
          <svg className="md-court" viewBox="0 0 440 200" aria-hidden="true" focusable="false">
            <rect x="1" y="1" width="438" height="198" />
            <line x1="150" y1="1" x2="150" y2="199" />
            <line x1="290" y1="1" x2="290" y2="199" />
            <line x1="1" y1="100" x2="150" y2="100" />
            <line x1="290" y1="100" x2="439" y2="100" />
            <line x1="220" y1="-10" x2="220" y2="210" className="net" />
          </svg>

          <div className="md-hero-main">
            <p className="md-kicker">
              {match.community ? (
                <Link to={`/communities/${match.community.id}`}>{match.community.name}</Link>
              ) : (
                <span>Open game</span>
              )}
              {cancelled && <span className="md-flag is-bad">Cancelled</span>}
              {finished && <span className="md-flag">Finished</span>}
            </p>
            <h1 className="md-title">{match.title}</h1>
            <div className="md-pills">
              <span>
                <CalendarDays size={15} aria-hidden="true" /> {weekday(start, 'long')} {start.getDate()}{' '}
                {monthShort(start)}
              </span>
              <span>
                <Clock size={15} aria-hidden="true" /> {time} {period} · {match.durationMin} min
              </span>
              <span>
                <Users size={15} aria-hidden="true" /> {formatOf(match)} ·{' '}
                {LEVEL_LABEL[match.level] ?? 'All levels'}
              </span>
            </div>
            <p className="md-host">
              <span className="ap-avatar md-host-avatar" aria-hidden="true">
                {initials(match.creator.profile?.displayName)}
              </span>
              Hosted by <b>{match.creator.profile?.displayName}</b>
            </p>
          </div>

          <div className="md-score" aria-live="polite">
            {live && (
              <p className="ap-live">
                <Signal size={14} aria-hidden="true" /> Live
              </p>
            )}
            <p className="md-score-num">
              {match.playerCount}
              <span>/{match.playerLimit}</span>
            </p>
            <p className="md-score-cap">{caption}</p>
            <Roster match={match} meId={user.id} size="lg" max={12} />

            {live && isLooking(state) && (
              <button
                type="button"
                className="ap-btn ap-btn-lime md-cta"
                onClick={() => joinMut.mutate()}
                disabled={joinMut.isPending}
              >
                <UserPlus size={18} aria-hidden="true" />
                {joinMut.isPending ? 'Joining…' : 'Join this game'}
              </button>
            )}
            {live && meIn && (
              <p className="ap-in">
                <Check size={16} aria-hidden="true" /> You’re in
              </p>
            )}
            {live && state === 'complete' && !meIn && (
              <p className="ap-in is-muted">This team is complete.</p>
            )}
            {joinMut.isError && (
              <p className="dx-card-error" role="alert">
                {joinMut.error.message}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="dx-wrap md-grid">
        <section className="ap-panel" aria-labelledby="md-team">
          <div className="ap-panel-head">
            <h2 id="md-team" className="ap-h">
              The team
            </h2>
            <span className="ap-count">
              {match.playerCount}/{match.playerLimit}
            </span>
          </div>
          <ul className="ap-tiles">
            {match.players.map((p, i) => (
              <li key={p.id} className={`ap-tile${p.userId === user.id ? ' is-me' : ''}`}>
                <span className="ap-avatar" data-i={i % 3} aria-hidden="true">
                  {initials(p.user.profile?.displayName)}
                </span>
                <div className="ap-tile-main">
                  <p className="ap-tile-name">{p.user.profile?.displayName}</p>
                  <p className="ap-tile-meta">
                    {p.user.profile?.city || 'Pickleball player'}
                    {p.userId === match.creatorId && <b className="ap-tag">Host</b>}
                    {p.userId === user.id && <b className="ap-tag is-you">You</b>}
                  </p>
                </div>
                <div className="dx-level" aria-label={`Skill level ${p.user.profile?.skillLevel ?? 'unknown'}`}>
                  <span aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <i key={n} className={n <= (p.user.profile?.skillLevel ?? 0) ? 'on' : undefined} />
                    ))}
                  </span>
                  <b>{p.user.profile?.skillLevel ? `${p.user.profile.skillLevel}.0` : '—'}</b>
                </div>
              </li>
            ))}
            {Array.from({ length: openTiles }, (_, i) => (
              <li key={`open-${i}`} className="ap-tile ap-spot">
                <span className="ap-avatar is-empty" aria-hidden="true">
                  +
                </span>
                <p className="ap-tile-name">Open spot</p>
              </li>
            ))}
          </ul>
          {live && left > openTiles && <p className="ap-note">+ {left - openTiles} more open spots</p>}
        </section>

        <div className="md-side">
          <section className="ap-panel md-spot" aria-labelledby="md-where">
            <h2 id="md-where" className="ap-h">
              The spot
            </h2>
            <div className="ap-place">
              <span className="nm-court-pin" aria-hidden="true">
                <MapPin size={18} />
              </span>
              <div>
                <p className="ap-place-name">{placeName}</p>
                <p className="ap-place-addr">{placeAddr}</p>
              </div>
            </div>
            <a className="md-maps" href={mapsUrl} target="_blank" rel="noopener noreferrer">
              Open in Google Maps <ExternalLink size={14} aria-hidden="true" />
            </a>
          </section>

          {live && (
            <section className="ap-panel md-actions" aria-label="Game actions">
              <button type="button" className="ap-btn ap-btn-forest" onClick={copyLink}>
                <Link2 size={16} aria-hidden="true" /> {copied ? 'Link copied!' : 'Invite players'}
              </button>
              <p className="md-actions-hint">Share the link. Anyone on RallyPoint can join.</p>

              {meIn && !isHost && (
                <button
                  type="button"
                  className="md-text-btn"
                  onClick={() => leaveMut.mutate()}
                  disabled={leaveMut.isPending}
                >
                  {leaveMut.isPending ? 'Leaving…' : 'Leave this game'}
                </button>
              )}
              {canCancel &&
                (confirmCancel ? (
                  <div className="md-confirm" role="alertdialog" aria-label="Confirm cancel">
                    <p>Cancel this game for everyone?</p>
                    <div>
                      <button
                        type="button"
                        className="ap-btn ap-btn-danger ap-btn-sm"
                        onClick={() => cancelMut.mutate()}
                        disabled={cancelMut.isPending}
                      >
                        {cancelMut.isPending ? 'Cancelling…' : 'Yes, cancel it'}
                      </button>
                      <button type="button" className="md-text-btn" onClick={() => setConfirmCancel(false)}>
                        Keep it
                      </button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="md-text-btn is-danger" onClick={() => setConfirmCancel(true)}>
                    Cancel game
                  </button>
                ))}
              {(leaveMut.error || cancelMut.error) && (
                <p className="dx-card-error" role="alert">
                  {(leaveMut.error || cancelMut.error).message}
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
