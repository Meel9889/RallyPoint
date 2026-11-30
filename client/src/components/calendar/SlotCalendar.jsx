import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Roster from '../discover/Roster.jsx';
import {
  LEVELS,
  LEVEL_LABEL,
  clock,
  dayKey,
  formatOf,
  gameState,
  isLooking,
  monthLong,
  monthShort,
  spotsLeft,
  startOfDay,
  statusText,
  useJoinMatch,
  weekday,
} from '../../utils/games.js';

// The landing-page calendar, driven by real games. Used on the landing page
// (mode "public": actions lead to sign-up) and in Discover (mode "app").

const DAYS = 14;
const GROUPS = [
  { key: 'morning', label: 'Morning', from: 6, to: 12 },
  { key: 'afternoon', label: 'Afternoon', from: 12, to: 17 },
  { key: 'evening', label: 'Evening', from: 17, to: 23 },
];

const hourLabel = (h) => {
  const { time, period } = clock(new Date(2000, 0, 1, h));
  return `${time} ${period}`;
};

function buildDays(games, now) {
  const today = startOfDay(new Date(now));
  const byDay = new Map();
  for (const g of games) {
    const k = dayKey(new Date(g.scheduledAt));
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(g);
  }
  return Array.from({ length: DAYS }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    const list = byDay.get(dayKey(date)) ?? [];
    return { index: i, date, key: dayKey(date), games: list };
  });
}

// Cells for one part of the day: every game, plus an empty "start a game"
// cell for each upcoming hour that has none.
const hourOf = (g) => new Date(g.scheduledAt).getHours();
const gameCell = (g) => ({ type: 'game', id: `g${g.id}`, game: g });

function cellsFor(day, group, now) {
  const cells = [];
  // Very early games open the morning; very late ones close the evening.
  if (group.key === 'morning') day.games.filter((g) => hourOf(g) < group.from).forEach((g) => cells.push(gameCell(g)));
  for (let h = group.from; h < group.to; h++) {
    const inHour = day.games.filter((g) => hourOf(g) === h);
    inHour.forEach((g) => cells.push(gameCell(g)));
    if (inHour.length === 0) {
      const at = new Date(day.date);
      at.setHours(h, 0, 0, 0);
      if (at.getTime() > now) cells.push({ type: 'host', id: `h${day.index}-${h}`, at });
    }
  }
  if (group.key === 'evening') day.games.filter((g) => hourOf(g) >= group.to).forEach((g) => cells.push(gameCell(g)));
  return cells;
}

function cellState(cell, level, meId, now) {
  if (cell.type === 'host') return 'host';
  const g = cell.game;
  if (new Date(g.scheduledAt).getTime() <= now) return 'past';
  if (level !== 'all' && g.level !== level && g.level !== 'ALL') return 'dimmed';
  const s = gameState(g, meId);
  return s === 'complete' ? 'full' : s; // "full" is the shared style for a complete team
}

const selectable = (state) => state !== 'past' && state !== 'dimmed';

export default function SlotCalendar({ games, loading, error, meId, mode, onSelectionChange }) {
  const [now] = useState(() => Date.now());
  const days = useMemo(() => buildDays(games ?? [], now), [games, now]);
  const [dayIndex, setDayIndex] = useState(null);
  const [level, setLevel] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const stripRef = useRef(null);

  const firstActive = days.findIndex((d) =>
    d.games.some((g) => new Date(g.scheduledAt).getTime() > now && isLooking(gameState(g, meId)))
  );
  const day = days[dayIndex ?? Math.max(0, firstActive)];

  const groups = GROUPS.map((group) => ({ ...group, cells: cellsFor(day, group, now) }));
  const selectedCell = groups.flatMap((g) => g.cells).find((c) => c.id === selectedId) ?? null;

  useEffect(() => {
    onSelectionChange?.(Boolean(selectedCell));
  }, [selectedCell, onSelectionChange]);

  const chooseDay = (i) => {
    const next = Math.max(0, Math.min(days.length - 1, i));
    setDayIndex(next);
    setSelectedId(null);
    const strip = stripRef.current;
    const el = strip?.children[next];
    if (strip && el) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      strip.scrollTo({
        left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2,
        behavior: reduce ? 'auto' : 'smooth',
      });
    }
  };

  const chooseLevel = (value) => {
    setLevel(value);
    if (selectedCell && !selectable(cellState(selectedCell, value, meId, now))) setSelectedId(null);
  };

  return (
    <div className="lp-board lp-cal">
      <div className="lp-board-main">
        <div className="lp-day-head">
          <button
            type="button"
            className="lp-round-btn"
            onClick={() => chooseDay(day.index - 1)}
            disabled={day.index === 0}
            aria-label="Previous day"
          >
            ←
          </button>
          <p className="lp-day-title" aria-live="polite">
            {monthLong(day.date)} {day.date.getDate()}
            <span>{day.index === 0 ? 'Today' : weekday(day.date)}</span>
          </p>
          <button
            type="button"
            className="lp-round-btn"
            onClick={() => chooseDay(day.index + 1)}
            disabled={day.index === days.length - 1}
            aria-label="Next day"
          >
            →
          </button>
        </div>

        <div className="lp-days" ref={stripRef}>
          {days.map((d) => {
            const upcoming = d.games.filter((g) => new Date(g.scheduledAt).getTime() > now);
            const looking = upcoming.filter((g) => isLooking(gameState(g, meId))).length;
            const endOfDay = new Date(d.date);
            endOfDay.setHours(23, 0, 0, 0);
            let status = 'open';
            let label = `${looking} ${looking === 1 ? 'game' : 'games'}`;
            if (endOfDay.getTime() <= now) [status, label] = ['ended', 'Done'];
            else if (upcoming.length === 0) [status, label] = ['ended', 'No games'];
            else if (looking === 0) [status, label] = ['full', 'Teams set'];
            else if (looking <= 2) status = 'few';
            return (
              <button
                key={d.key}
                type="button"
                className={`lp-day is-${status}${d.index === day.index ? ' is-selected' : ''}`}
                aria-pressed={d.index === day.index}
                onClick={() => chooseDay(d.index)}
              >
                <span className="lp-day-name">{d.index === 0 ? 'Today' : weekday(d.date)}</span>
                <span className="lp-day-num">{String(d.date.getDate()).padStart(2, '0')}</span>
                <span className="lp-day-month">{monthShort(d.date)}</span>
                <span className="lp-day-status">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="lp-filter" role="group" aria-label="Skill level">
          <span className="lp-filter-label">Show games for</span>
          {['all', ...LEVELS].map((value) => (
            <button
              key={value}
              type="button"
              className={`lp-chip${level === value ? ' is-active' : ''}`}
              aria-pressed={level === value}
              onClick={() => chooseLevel(value)}
            >
              {value === 'all' ? 'All levels' : LEVEL_LABEL[value]}
            </button>
          ))}
        </div>

        {loading && <p className="lp-cal-note">Loading games…</p>}
        {error && <p className="lp-cal-note">Live games are unavailable right now. Please try again soon.</p>}

        {groups.map((group) => (
          <div key={group.key} className="lp-group">
            <div className="lp-group-head">
              <h3>{group.label}</h3>
              <span>
                {hourLabel(group.from)} – {hourLabel(group.to)}
              </span>
            </div>
            <div className="lp-slots">
              {group.cells.map((cell) => {
                const state = cellState(cell, level, meId, now);
                return (
                  <Slot
                    key={cell.id}
                    cell={cell}
                    state={state}
                    selected={cell.id === selectedId}
                    onSelect={() => setSelectedId(cell.id === selectedId ? null : cell.id)}
                  />
                );
              })}
              {group.cells.length === 0 && <p className="lp-cal-empty">That’s it for today.</p>}
            </div>
          </div>
        ))}

        <div className="lp-legend">
          <ul>
            <li><i className="sw-open" /> Needs players</li>
            <li><i className="sw-last" /> Needs 1 more</li>
            <li><i className="sw-full" /> Team complete</li>
            {mode === 'app' && <li><i className="sw-joined" /> You’re in</li>}
            <li><i className="sw-selected" /> Selected</li>
            <li><i className="sw-host" /> No game yet</li>
          </ul>
          <p>
            {mode === 'app'
              ? 'Updates live as players join.'
              : 'Live games from the RallyPoint community. Sign up to join one.'}
          </p>
        </div>
      </div>

      <Panel key={selectedCell?.id ?? 'none'} cell={selectedCell} meId={meId} mode={mode} />
    </div>
  );
}

function Slot({ cell, state, selected, onSelect }) {
  const at = cell.type === 'game' ? new Date(cell.game.scheduledAt) : cell.at;
  const { time, period } = clock(at);
  const g = cell.game;

  let status;
  if (state === 'host') status = '+ Start a game';
  else if (state === 'past') status = 'Started';
  else if (state === 'dimmed') status = LEVEL_LABEL[g.level];
  else if (state === 'full') status = 'Team complete';
  else status = statusText(g, state);

  return (
    <button
      type="button"
      className={`lp-slot is-${state}${selected ? ' is-selected' : ''}`}
      disabled={!selectable(state)}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="lp-slot-time">
        {time} <small>{period}</small>
      </span>
      {g && state !== 'past' && (
        <span className="lp-slot-meta">
          <span>{formatOf(g)}</span>
          <b>
            {g.playerCount}/{g.playerLimit}
          </b>
        </span>
      )}
      <span className="lp-slot-status">{status}</span>
    </button>
  );
}

function Panel({ cell, meId, mode }) {
  const join = useJoinMatch();

  if (!cell) {
    return (
      <aside className="lp-panel is-empty">
        <svg className="lp-panel-ball" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="30" />
          {[
            [32, 32],
            [32, 18],
            [44, 25],
            [44, 39],
            [32, 46],
            [20, 39],
            [20, 25],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" className="hole" />
          ))}
        </svg>
        <p className="lp-panel-title">Pick a game.</p>
        <p className="lp-panel-text">Tap any game to see who&rsquo;s playing.</p>
      </aside>
    );
  }

  const at = cell.type === 'game' ? new Date(cell.game.scheduledAt) : cell.at;
  const { time, period } = clock(at);
  const when = `${weekday(at)} ${at.getDate()} ${monthShort(at)} · ${time} ${period}`;
  const startHref = mode === 'app' ? '/matches/new' : '/register';
  const foot =
    mode === 'app' ? null : (
      <p className="lp-panel-foot">
        Have an account? <Link to="/login">Log in</Link>
      </p>
    );

  if (cell.type === 'host') {
    return (
      <aside className="lp-panel" aria-live="polite">
        <p className="lp-eyebrow lp-eyebrow-dark">No game yet</p>
        <p className="lp-panel-title">Start a game.</p>
        <p className="lp-panel-text">
          Nothing on {when} yet. Start one and players nearby can join your team.
        </p>
        <p className="lp-panel-summary">{when}</p>
        <Link to={startHref} className="lp-btn lp-btn-forest lp-btn-block">
          Start a game <span className="lp-arrow" aria-hidden="true">→</span>
        </Link>
        {foot}
      </aside>
    );
  }

  const g = cell.game;
  const state = gameState(g, meId);
  const left = spotsLeft(g);

  return (
    <aside className="lp-panel" aria-live="polite">
      <p className="lp-eyebrow lp-eyebrow-dark">{g.community?.name ?? 'Selected game'}</p>
      <p className="lp-panel-title">
        {g.title}
        <span>
          {formatOf(g)} · {LEVEL_LABEL[g.level] ?? 'All levels'}
        </span>
      </p>
      <dl className="lp-panel-rows">
        <div>
          <dt>When</dt>
          <dd>
            {when} · {g.durationMin} min
          </dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>
            {g.venue}, {g.city}
          </dd>
        </div>
        <div>
          <dt>Players</dt>
          <dd className="lp-players">
            <Roster match={g} meId={meId} size="sm" />
            {g.playerCount} of {g.playerLimit}
            {left > 0 ? ` · needs ${left} more` : ''}
          </dd>
        </div>
      </dl>
      <p className="lp-panel-summary">
        {when} · {g.venue}
      </p>

      {mode === 'public' && isLooking(state) && (
        <Link to="/register" className="lp-btn lp-btn-forest lp-btn-block">
          Join this game <span className="lp-arrow" aria-hidden="true">→</span>
        </Link>
      )}
      {mode === 'app' && isLooking(state) && (
        <button
          type="button"
          className="lp-btn lp-btn-forest lp-btn-block"
          onClick={() => join.mutate(g.id)}
          disabled={join.isPending}
        >
          {join.isPending ? 'Joining…' : 'Join this game'}
          {!join.isPending && (
            <span className="lp-arrow" aria-hidden="true">
              →
            </span>
          )}
        </button>
      )}
      {state === 'joined' && <p className="lp-cal-done is-in">✓ You’re in this game</p>}
      {state === 'complete' && <p className="lp-cal-done">✓ This team is complete.</p>}
      {join.isError && (
        <p className="lp-cal-error" role="alert">
          {join.error.message}
        </p>
      )}
      {mode === 'app' ? (
        <p className="lp-panel-foot">
          <Link to={`/matches/${g.id}`}>View details & players</Link>
        </p>
      ) : (
        foot
      )}
    </aside>
  );
}
