import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Moon,
  Plus,
  Sun,
  Sunrise,
} from 'lucide-react';
import GameCard from './GameCard.jsx';
import {
  dayKey,
  gameState,
  isLooking,
  monthLong,
  monthShort,
  startOfDay,
  weekday,
} from '../../utils/games.js';

const PARTS = [
  { key: 'morning', label: 'Morning', range: 'Before 12 PM', from: 0, to: 12, Icon: Sunrise, empty: 'Quiet morning so far.' },
  { key: 'afternoon', label: 'Afternoon', range: '12 – 5 PM', from: 12, to: 17, Icon: Sun, empty: 'Nothing this afternoon yet.' },
  { key: 'evening', label: 'Evening', range: 'After 5 PM', from: 17, to: 24, Icon: Moon, empty: 'The evening’s wide open.' },
];
const MIN_DAYS = 14;
const MAX_DAYS = 60;
const MAX_DOTS = 4;

// Day rail + Morning / Afternoon / Evening columns for one selected day.
export default function DayPlanner({ matches, meId, loading, radiusKm, onOpen }) {
  const [dayKeySel, setDayKeySel] = useState(null);
  const railRef = useRef(null);

  const days = useMemo(() => {
    const today = startOfDay(new Date());
    const last = matches.length ? startOfDay(new Date(matches[matches.length - 1].scheduledAt)) : today;
    const span = Math.min(MAX_DAYS, Math.max(MIN_DAYS, Math.round((last - today) / 86400000) + 1));
    const byDay = new Map();
    for (const m of matches) {
      const k = dayKey(new Date(m.scheduledAt));
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(m);
    }
    return Array.from({ length: span }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const list = byDay.get(dayKey(date)) ?? [];
      return {
        index: i,
        date,
        key: dayKey(date),
        matches: list,
        states: list.map((m) => gameState(m, meId)),
      };
    });
  }, [matches, meId]);

  const day = days.find((d) => d.key === dayKeySel) ?? days.find((d) => d.matches.length) ?? days[0];
  const looking = day.states.filter(isLooking).length;

  const scrollTo = (index, smooth) => {
    const rail = railRef.current;
    const el = rail?.querySelector(`[data-day="${index}"]`);
    if (!rail || !el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollTo({
      left: el.offsetLeft - rail.clientWidth / 2 + el.clientWidth / 2,
      behavior: smooth && !reduce ? 'smooth' : 'auto',
    });
  };

  const chooseDay = (i) => {
    const next = days[Math.max(0, Math.min(days.length - 1, i))];
    setDayKeySel(next.key);
    scrollTo(next.index, true);
  };

  useEffect(() => {
    if (dayKeySel === null) scrollTo(day.index, false);
  }, [day.index, dayKeySel]);

  return (
    <div className="dx-planner">
      <div className="dx-rail" ref={railRef} role="group" aria-label="Choose a day">
        {days.map((d) => (
          <Fragment key={d.key}>
            {(d.index === 0 || d.date.getDate() === 1) && (
              <span className="dx-month" aria-hidden="true">
                {monthShort(d.date)}
              </span>
            )}
            <button
              type="button"
              data-day={d.index}
              className={`dx-day${d.key === day.key ? ' is-selected' : ''}${d.matches.length ? '' : ' is-empty'}`}
              aria-pressed={d.key === day.key}
              aria-label={`${weekday(d.date, 'long')} ${d.date.getDate()} ${monthLong(d.date)}: ${
                d.matches.length || 'no'
              } ${d.matches.length === 1 ? 'game' : 'games'}`}
              onClick={() => chooseDay(d.index)}
            >
              <span className="dx-day-wd">{d.index === 0 ? 'Today' : weekday(d.date)}</span>
              <span className="dx-day-num">{d.date.getDate()}</span>
              <span className="dx-day-dots" aria-hidden="true">
                {d.states.slice(0, MAX_DOTS).map((s, i) => (
                  <i key={i} className={`is-${s}`} />
                ))}
                {d.states.length > MAX_DOTS && <b>+{d.states.length - MAX_DOTS}</b>}
              </span>
            </button>
          </Fragment>
        ))}
      </div>

      <div className="dx-dayhead">
        <div>
          <h2 className="dx-dayname" aria-live="polite">
            {day.index === 0 ? 'Today' : weekday(day.date, 'long')}
            <span>
              {day.date.getDate()} {monthLong(day.date)}
            </span>
          </h2>
          <p className="dx-daymeta">
            {loading
              ? 'Loading games…'
              : matches.length === 0
                ? `No games within ${radiusKm} km yet. Try a bigger radius, or start one.`
                : day.matches.length === 0
                  ? 'No games yet. Be the one to start it.'
                  : `${day.matches.length} ${day.matches.length === 1 ? 'game' : 'games'} · ${looking} looking for players`}
          </p>
        </div>
        <div className="dx-daynav">
          <button
            type="button"
            className="dx-icon-btn"
            onClick={() => chooseDay(day.index - 1)}
            disabled={day.index === 0}
            aria-label="Previous day"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="dx-icon-btn"
            onClick={() => chooseDay(day.index + 1)}
            disabled={day.index === days.length - 1}
            aria-label="Next day"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="dx-parts">
        {PARTS.map(({ key, label, range, from, to, Icon, empty }) => {
          const list = day.matches.filter((m) => {
            const h = new Date(m.scheduledAt).getHours();
            return h >= from && h < to;
          });
          return (
            <section key={key} className={`dx-part is-${key}`} aria-labelledby={`dx-part-${key}`}>
              <header className="dx-part-head">
                <span className="dx-part-icon" aria-hidden="true">
                  <Icon size={17} strokeWidth={2} />
                </span>
                <h3 id={`dx-part-${key}`}>{label}</h3>
                <span className="dx-part-range">{range}</span>
                <span className="dx-part-count">{list.length}</span>
              </header>
              <div className="dx-part-body">
                {list.map((m) => (
                  <GameCard key={m.id} match={m} meId={meId} onOpen={onOpen} />
                ))}
                {!loading && list.length === 0 && (
                  <Link to="/matches/new" className="dx-empty-slot">
                    <span className="dx-empty-plus" aria-hidden="true">
                      <Plus size={16} />
                    </span>
                    <span>{empty}</span>
                    <b>Start a game</b>
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
