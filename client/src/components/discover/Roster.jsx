import { isIn } from '../../utils/games.js';
import '../../roster.css';

// The team as a row of pickleballs: filled = players in, dashed = still needed.
export default function Roster({ match, meId, size = 'md', max = 8 }) {
  const joined = match.playerCount;
  const limit = match.playerLimit;
  const meIn = isIn(match, meId);
  const shown = Math.min(limit, max);

  const balls = Array.from({ length: shown }, (_, i) => {
    if (i >= joined) return 'open';
    return meIn && i === 0 ? 'me' : 'in';
  });

  return (
    <span
      className={`dx-roster dx-roster-${size}`}
      role="img"
      aria-label={`${joined} of ${limit} players${meIn ? ', including you' : ''}`}
    >
      {balls.map((kind, i) => (
        <i key={i} className={`dx-ball is-${kind}`} />
      ))}
      {limit > shown && <span className="dx-roster-more">+{limit - shown}</span>}
    </span>
  );
}
