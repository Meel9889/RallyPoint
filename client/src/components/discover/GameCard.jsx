import { Check, Clock, MapPin, UserPlus } from 'lucide-react';
import Roster from './Roster.jsx';
import { clock, gameState, isLooking, statusText, useJoinMatch } from '../../utils/games.js';

export default function GameCard({ match, meId, onOpen }) {
  const join = useJoinMatch();
  const state = gameState(match, meId);
  const { time, period } = clock(new Date(match.scheduledAt));

  return (
    <article className={`dx-game is-${state}`}>
      <div className="dx-game-top">
        <span className="dx-game-time">
          {time}
          <small>{period}</small>
        </span>
        <span className="dx-chip">
          <Clock size={12} aria-hidden="true" /> {match.durationMin} min
        </span>
      </div>
      {match.community && <p className="dx-game-club">{match.community.name}</p>}
      <h4 className="dx-game-title">
        {/* Stretched button: the whole card opens the details drawer. */}
        <button type="button" className="dx-game-open" onClick={() => onOpen(match.id)}>
          {match.title}
        </button>
      </h4>
      <p className="dx-game-venue">
        <MapPin size={13} aria-hidden="true" /> {match.venue}
      </p>
      <div className="dx-game-foot">
        <div className="dx-game-team">
          <Roster match={match} meId={meId} />
          <span className={`dx-status is-${state}`}>
            {(state === 'complete' || state === 'joined') && <Check size={13} aria-hidden="true" />}
            {statusText(match, state)}
          </span>
        </div>
        {isLooking(state) && (
          <button
            type="button"
            className="dx-join"
            onClick={() => join.mutate(match.id)}
            disabled={join.isPending}
          >
            <UserPlus size={14} aria-hidden="true" />
            {join.isPending ? 'Joining…' : 'Join'}
          </button>
        )}
      </div>
      {join.isError && (
        <p className="dx-card-error" role="alert">
          {join.error.message}
        </p>
      )}
    </article>
  );
}
