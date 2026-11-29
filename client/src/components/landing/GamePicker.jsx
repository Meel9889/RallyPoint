import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { buildWeek, formatTime, spotsLeft, LEVELS } from './sampleGames.js';

const DAY_STATUS = { open: 'Open', few: 'Few left', full: 'Full', ended: 'Done' };
const STEPS = ['Pick', 'Join', 'Play'];

const weekday = (d) => d.toLocaleDateString('en-US', { weekday: 'short' });
const monthShort = (d) => d.toLocaleDateString('en-US', { month: 'short' });
const monthLong = (d) => d.toLocaleDateString('en-US', { month: 'long' });

function slotState(slot, level) {
  if (slot.past) return 'past';
  if (!slot.game) return 'host';
  if (level !== 'all' && slot.game.level !== level && slot.game.level !== 'All levels') return 'dimmed';
  const left = spotsLeft(slot.game);
  if (left === 0) return 'full';
  return left === 1 ? 'last' : 'open';
}

const isSelectable = (state) => state === 'open' || state === 'last' || state === 'host';

export default function GamePicker() {
  const week = useMemo(() => buildWeek(), []);
  const firstOpen = Math.max(0, week.findIndex((d) => d.status === 'open' || d.status === 'few'));
  const [dayIndex, setDayIndex] = useState(firstOpen);
  const [level, setLevel] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const stripRef = useRef(null);

  const day = week[dayIndex];
  const selected = selectedId ? day.groups.flatMap((g) => g.slots).find((s) => s.id === selectedId) : null;

  const chooseDay = (i) => {
    const next = Math.max(0, Math.min(week.length - 1, i));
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
    if (selected && !isSelectable(slotState(selected, value))) setSelectedId(null);
  };

  return (
    <section className="lp-games" id="games" aria-labelledby="lp-games-title">
      <div className="lp-wrap">
        <div className="lp-games-head">
          <div>
            <p className="lp-eyebrow">Games this week</p>
            <h2 id="lp-games-title" className="lp-section-title">
              Pick your
              <br />
              game<span className="lp-accent">.</span>
            </h2>
          </div>
          <ol className="lp-steps" aria-label="How it works">
            {STEPS.map((label, i) => (
              <li key={label} className={i === (selected ? 1 : 0) ? 'is-active' : undefined}>
                <span className="lp-steps-num">0{i + 1}</span> {label}
              </li>
            ))}
          </ol>
        </div>

        <div className="lp-board">
          <div className="lp-board-main">
            <div className="lp-day-head">
              <button
                type="button"
                className="lp-round-btn"
                onClick={() => chooseDay(dayIndex - 1)}
                disabled={dayIndex === 0}
                aria-label="Previous day"
              >
                ←
              </button>
              <p className="lp-day-title" aria-live="polite">
                {monthLong(day.date)} {day.date.getDate()}
                <span>{dayIndex === 0 ? 'Today' : weekday(day.date)}</span>
              </p>
              <button
                type="button"
                className="lp-round-btn"
                onClick={() => chooseDay(dayIndex + 1)}
                disabled={dayIndex === week.length - 1}
                aria-label="Next day"
              >
                →
              </button>
            </div>

            <div className="lp-days" ref={stripRef}>
              {week.map((d, i) => (
                <button
                  key={d.index}
                  type="button"
                  className={`lp-day is-${d.status}${i === dayIndex ? ' is-selected' : ''}`}
                  aria-pressed={i === dayIndex}
                  onClick={() => chooseDay(i)}
                >
                  <span className="lp-day-name">{i === 0 ? 'Today' : weekday(d.date)}</span>
                  <span className="lp-day-num">{String(d.date.getDate()).padStart(2, '0')}</span>
                  <span className="lp-day-month">{monthShort(d.date)}</span>
                  <span className="lp-day-status">{DAY_STATUS[d.status]}</span>
                </button>
              ))}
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
                  {value === 'all' ? 'All levels' : value}
                </button>
              ))}
            </div>

            {day.groups.map((group) => {
              const from = formatTime(group.start);
              const to = formatTime(group.end);
              return (
                <div key={group.key} className="lp-group">
                  <div className="lp-group-head">
                    <h3>{group.label}</h3>
                    <span>
                      {from.time} {from.period} – {to.time} {to.period}
                    </span>
                  </div>
                  <div className="lp-slots">
                    {group.slots.map((slot) => (
                      <Slot
                        key={slot.id}
                        slot={slot}
                        state={slotState(slot, level)}
                        selected={slot.id === selectedId}
                        onSelect={() => setSelectedId(slot.id === selectedId ? null : slot.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="lp-legend">
              <ul>
                <li><i className="sw-open" /> Open</li>
                <li><i className="sw-selected" /> Selected</li>
                <li><i className="sw-last" /> Last spot</li>
                <li><i className="sw-full" /> Full</li>
                <li><i className="sw-host" /> No game yet</li>
              </ul>
              <p>Sample games for preview. Sign up to see real games near you.</p>
            </div>
          </div>

          <Panel slot={selected} day={day} />
        </div>
      </div>
    </section>
  );
}

function Slot({ slot, state, selected, onSelect }) {
  const { time, period } = formatTime(slot.min);
  const game = slot.game;
  const left = game ? spotsLeft(game) : 0;

  let meta = null;
  let status;
  if (state === 'past') status = 'Started';
  else if (state === 'host') status = '+ Host a game';
  else if (state === 'full') status = 'Full';
  else if (state === 'dimmed') status = game.level;
  else status = left === 1 ? '1 spot left' : `${left} spots left`;

  if (game && state !== 'past') {
    meta = (
      <span className="lp-slot-meta">
        <span>{game.format}</span>
        <b>
          {game.joined}/{game.limit}
        </b>
      </span>
    );
  }

  return (
    <button
      type="button"
      className={`lp-slot is-${state}${selected ? ' is-selected' : ''}`}
      disabled={!isSelectable(state)}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="lp-slot-time">
        {time} <small>{period}</small>
      </span>
      {meta}
      <span className="lp-slot-status">{status}</span>
    </button>
  );
}

function Panel({ slot, day }) {
  if (!slot) {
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
        <p className="lp-panel-text">Tap any open slot to see who&rsquo;s playing.</p>
      </aside>
    );
  }

  const { time, period } = formatTime(slot.min);
  const when = `${weekday(day.date)} ${day.date.getDate()} ${monthShort(day.date)} · ${time} ${period}`;
  const game = slot.game;

  if (!game) {
    return (
      <aside className="lp-panel" aria-live="polite">
        <p className="lp-eyebrow lp-eyebrow-dark">Open slot</p>
        <p className="lp-panel-title">Host a game.</p>
        <p className="lp-panel-text">
          Nothing on {when} yet. Start one and players nearby can join.
        </p>
        <p className="lp-panel-summary">{when}</p>
        <Link to="/register" className="lp-btn lp-btn-forest lp-btn-block">
          Host a game <span className="lp-arrow" aria-hidden="true">→</span>
        </Link>
        <p className="lp-panel-foot">
          Have an account? <Link to="/login">Log in</Link>
        </p>
      </aside>
    );
  }

  return (
    <aside className="lp-panel" aria-live="polite">
      <p className="lp-eyebrow lp-eyebrow-dark">Selected game</p>
      <p className="lp-panel-title">
        {game.format}
        <span>{game.level}</span>
      </p>
      <dl className="lp-panel-rows">
        <div>
          <dt>When</dt>
          <dd>
            {when} · {game.duration} min
          </dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>{game.venue}</dd>
        </div>
        <div>
          <dt>Players</dt>
          <dd className="lp-players">
            <span className="lp-avatars" aria-hidden="true">
              {game.players.slice(0, 4).map((p) => (
                <i key={p}>{p}</i>
              ))}
            </span>
            {game.joined} of {game.limit} joined
          </dd>
        </div>
      </dl>
      <p className="lp-panel-summary">
        {when} · {game.venue}
      </p>
      <Link to="/register" className="lp-btn lp-btn-forest lp-btn-block">
        Join this game <span className="lp-arrow" aria-hidden="true">→</span>
      </Link>
      <p className="lp-panel-foot">
        Have an account? <Link to="/login">Log in</Link>
      </p>
    </aside>
  );
}
