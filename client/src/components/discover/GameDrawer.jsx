import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, Clock, MapPin, UserPlus, X } from 'lucide-react';
import Roster from './Roster.jsx';
import {
  clock,
  gameState,
  isLooking,
  monthShort,
  spotsLeft,
  statusText,
  useJoinMatch,
  weekday,
} from '../../utils/games.js';

// Slide-in details for one game (bottom sheet on phones). Native <dialog>
// gives focus trapping, Esc and the backdrop.
export default function GameDrawer({ match, meId, onClose }) {
  const ref = useRef(null);
  const pressedBackdrop = useRef(false);
  const join = useJoinMatch();
  const { reset } = join;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (match && !dialog.open) dialog.showModal();
    if (!match && dialog.open) dialog.close();
  }, [match]);

  useEffect(() => {
    reset();
  }, [match?.id, reset]);

  const start = match ? new Date(match.scheduledAt) : null;
  const t = start ? clock(start) : null;
  const state = match ? gameState(match, meId) : null;

  return (
    <dialog
      ref={ref}
      className="dx-drawer"
      aria-labelledby="dx-drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
        pressedBackdrop.current = false;
      }}
    >
      {match && (
        <div className="dx-drawer-body">
          <div className="dx-drawer-top">
            <span className="dx-eyebrow">{match.community?.name ?? 'Open game'}</span>
            <button type="button" className="dx-icon-btn" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>

          <h2 id="dx-drawer-title" className="dx-drawer-title">
            {match.title}
          </h2>

          <div className="dx-chips">
            <span className="dx-chip">
              <CalendarDays size={13} aria-hidden="true" /> {weekday(start)} {start.getDate()}{' '}
              {monthShort(start)}
            </span>
            <span className="dx-chip">
              <Clock size={13} aria-hidden="true" /> {t.time} {t.period} · {match.durationMin} min
            </span>
          </div>
          <p className="dx-drawer-venue">
            <MapPin size={15} aria-hidden="true" /> {match.venue}, {match.city}
          </p>

          <div className="dx-drawer-team">
            <p className="dx-eyebrow">The team</p>
            <Roster match={match} meId={meId} size="lg" max={12} />
            <p>
              <b>
                {match.playerCount} of {match.playerLimit}
              </b>{' '}
              players
              {spotsLeft(match) > 0 ? ` · needs ${spotsLeft(match)} more` : ' · team complete'}
            </p>
          </div>

          {isLooking(state) ? (
            <button
              type="button"
              className="dx-cta"
              onClick={() => join.mutate(match.id)}
              disabled={join.isPending}
            >
              <UserPlus size={18} aria-hidden="true" />
              {join.isPending ? 'Joining…' : 'Join this game'}
            </button>
          ) : (
            <p className={`dx-done is-${state}`}>
              <Check size={16} aria-hidden="true" /> {state === 'joined' ? 'You’re in this game' : `${statusText(match, state)}.`}
            </p>
          )}
          {join.isError && (
            <p className="dx-card-error" role="alert">
              {join.error.message}
            </p>
          )}

          <Link to={`/matches/${match.id}`} className="dx-drawer-link">
            Full details & players <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      )}
    </dialog>
  );
}
