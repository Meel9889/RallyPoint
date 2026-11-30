import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Clock, MapPin, Minus, Plus, Search } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Roster from '../components/discover/Roster.jsx';
import { LEVEL_LABEL, formatOf, monthShort, weekday } from '../utils/games.js';
import '../discover.css';
import '../appPages.css';
import '../createMatch.css';

const DURATIONS = [60, 90, 120, 180];
const FORMATS = [
  { label: 'Singles', limit: 2 },
  { label: 'Doubles', limit: 4 },
  { label: 'Open play', limit: 8 },
];
const LEVELS = ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const TIMES = ['07:00', '09:00', '12:00', '16:00', '18:00', '20:00'];
const DAY_CHIPS = 7;

const pad = (n) => String(n).padStart(2, '0');
const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (n) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
};
const timeLabel = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

export default function CreateMatch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();

  const courtsQuery = useQuery({
    queryKey: ['courts'],
    queryFn: () => api('/courts'),
    staleTime: 5 * 60 * 1000,
  });
  const courts = courtsQuery.data?.courts ?? [];

  const { data: communitiesData } = useQuery({
    queryKey: ['communities'],
    queryFn: () => api('/communities'),
  });
  const communities = communitiesData?.communities ?? [];

  // State → City → Court. Defaults to the player's own city when we have courts there.
  const states = useMemo(() => [...new Set(courts.map((c) => c.state))], [courts]);
  const home = courts.find((c) => c.city === user?.profile?.city);
  const [stateSel, setStateSel] = useState('');
  const [citySel, setCitySel] = useState('');
  const [changingPlace, setChangingPlace] = useState(false);
  const state = stateSel || home?.state || states[0] || '';
  const cities = useMemo(
    () => [...new Set(courts.filter((c) => c.state === state).map((c) => c.city))],
    [courts, state]
  );
  const city = cities.includes(citySel)
    ? citySel
    : cities.includes(home?.city)
      ? home.city
      : cities[0] || '';

  const [courtId, setCourtId] = useState(null);
  const [changingCourt, setChangingCourt] = useState(false);
  const [search, setSearch] = useState('');
  const cityCourts = courts.filter((c) => c.state === state && c.city === city);
  const shown = cityCourts.filter((c) =>
    `${c.name} ${c.address}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const court = cityCourts.find((c) => c.id === courtId) ?? null;
  const pickingCourt = !court || changingCourt;

  const [date, setDate] = useState(() => toDateInput(addDays(1)));
  const [time, setTime] = useState('18:00');
  const [durationMin, setDurationMin] = useState(90);
  const [playerLimit, setPlayerLimit] = useState(4);
  const [level, setLevel] = useState('ALL');
  const [title, setTitle] = useState('');
  const [communityId, setCommunityId] = useState(params.get('community') || '');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const days = useMemo(() => Array.from({ length: DAY_CHIPS }, (_, i) => addDays(i)), []);
  const isToday = date === toDateInput(new Date());
  const start = date && time ? new Date(`${date}T${time}`) : null;
  const startOk = start && !Number.isNaN(start.getTime());
  const format = formatOf({ playerLimit });
  const autoTitle = `${format}${court ? ` at ${court.name}` : ''}`;
  const clampPlayers = (n) => Math.max(2, Math.min(32, n));
  const pastTime = (t) => isToday && new Date(`${date}T${t}`).getTime() <= Date.now() + 10 * 60 * 1000;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!court) return setError('Pick a court first.');
    if (!startOk || start.getTime() <= Date.now()) return setError('Pick a date and time in the future.');
    setPending(true);
    try {
      const data = await api('/matches', {
        method: 'POST',
        body: {
          title: title.trim().length >= 3 ? title.trim() : autoTitle,
          courtId: court.id,
          scheduledAt: start.toISOString(),
          durationMin,
          playerLimit,
          level,
          communityId: communityId ? Number(communityId) : undefined,
        },
      });
      qc.invalidateQueries({ queryKey: ['matches'] });
      qc.invalidateQueries({ queryKey: ['myMatches'] });
      qc.invalidateQueries({ queryKey: ['publicGames'] });
      navigate(`/matches/${data.match.id}`);
    } catch (err) {
      setError(err.message);
      setPending(false);
    }
  };

  const preview = { playerCount: 1, playerLimit: Math.min(playerLimit, 12), players: [{ userId: user.id }] };

  return (
    <div className="dx nm">
      <header className="dx-wrap nm-head">
        <Link to="/discovery" className="nm-back">
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </Link>
        <h1 className="dx-title">
          Let’s get a game going<span className="lp-accent">.</span>
        </h1>
        <p className="dx-sub">Pick a spot, pick a time, rally your team. Takes 20 seconds.</p>
      </header>

      <form className="dx-wrap nm-grid" onSubmit={submit}>
        <div className="nm-panel">
          {/* WHERE */}
          <section className="nm-block" aria-labelledby="nm-where">
            <h2 id="nm-where" className="nm-q">
              Where’s the game?
            </h2>

            <div className="nm-place">
              <span className="nm-place-pill">
                <MapPin size={14} aria-hidden="true" />
                {city ? `${city}, ${state}` : 'Loading…'}
              </span>
              <button type="button" className="nm-link" onClick={() => setChangingPlace((v) => !v)}>
                {changingPlace ? 'Done' : 'Change city'}
              </button>
            </div>
            {changingPlace && (
              <div className="nm-row">
                <label className="nm-field">
                  State
                  <select
                    value={state}
                    onChange={(e) => {
                      setStateSel(e.target.value);
                      setCitySel('');
                      setCourtId(null);
                    }}
                  >
                    {states.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="nm-field">
                  City
                  <select
                    value={city}
                    onChange={(e) => {
                      setCitySel(e.target.value);
                      setCourtId(null);
                    }}
                  >
                    {cities.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <p className="nm-hint nm-span">Jaipur is live first. More cities are coming soon.</p>
              </div>
            )}

            {courtsQuery.isLoading && <p className="nm-hint">Loading courts…</p>}
            {courtsQuery.isError && (
              <p className="dx-card-error">Couldn’t load courts: {courtsQuery.error.message}</p>
            )}

            {!pickingCourt ? (
              <div className="nm-picked">
                <span className="nm-court-pin" aria-hidden="true">
                  <Check size={16} />
                </span>
                <span className="nm-court-text">
                  <b>{court.name}</b>
                  <span>{court.address}</span>
                </span>
                <button type="button" className="nm-link" onClick={() => setChangingCourt(true)}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <div className="nm-search">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder={`Find a court in ${city || 'your city'}`}
                    aria-label="Search courts"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="nm-courts" role="radiogroup" aria-label="Court">
                  {shown.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={c.id === courtId}
                      className={`nm-court${c.id === courtId ? ' is-on' : ''}`}
                      onClick={() => {
                        setCourtId(c.id);
                        setChangingCourt(false);
                        setSearch('');
                      }}
                    >
                      <span className="nm-court-pin" aria-hidden="true">
                        <MapPin size={16} />
                      </span>
                      <span className="nm-court-text">
                        <b>{c.name}</b>
                        <span>{c.address}</span>
                      </span>
                    </button>
                  ))}
                  {!courtsQuery.isLoading && shown.length === 0 && (
                    <p className="nm-hint">No courts match “{search}”.</p>
                  )}
                </div>
              </>
            )}
          </section>

          {/* WHEN */}
          <section className="nm-block" aria-labelledby="nm-when">
            <h2 id="nm-when" className="nm-q">
              When are we playing?
            </h2>
            <div className="nm-chips nm-scroll" role="group" aria-label="Day">
              {days.map((d, i) => {
                const val = toDateInput(d);
                return (
                  <button
                    key={val}
                    type="button"
                    className={`nm-chip nm-day${date === val ? ' is-on' : ''}`}
                    aria-pressed={date === val}
                    onClick={() => setDate(val)}
                  >
                    <small>{i === 0 ? 'Today' : i === 1 ? 'Tmrw' : weekday(d)}</small>
                    <b>{d.getDate()}</b>
                  </button>
                );
              })}
              <label className="nm-chip nm-day nm-datepick" title="Pick another date">
                <small>Other</small>
                <input
                  type="date"
                  min={toDateInput(new Date())}
                  value={date}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                  aria-label="Pick another date"
                />
              </label>
            </div>
            <div className="nm-chips" role="group" aria-label="Start time">
              {TIMES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`nm-chip${time === t ? ' is-on' : ''}`}
                  aria-pressed={time === t}
                  disabled={pastTime(t)}
                  onClick={() => setTime(t)}
                >
                  {timeLabel(t)}
                </button>
              ))}
              <label className="nm-chip nm-timepick">
                <Clock size={14} aria-hidden="true" />
                <input
                  type="time"
                  step={900}
                  value={time}
                  onChange={(e) => e.target.value && setTime(e.target.value)}
                  aria-label="Custom start time"
                />
              </label>
            </div>
            <div className="nm-chips" role="group" aria-label="Duration">
              <span className="nm-chips-label">For</span>
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`nm-chip${durationMin === d ? ' is-on' : ''}`}
                  aria-pressed={durationMin === d}
                  onClick={() => setDurationMin(d)}
                >
                  {d >= 120 && d % 60 === 0 ? `${d / 60} hrs` : `${d} min`}
                </button>
              ))}
            </div>
          </section>

          {/* WHO */}
          <section className="nm-block" aria-labelledby="nm-who">
            <h2 id="nm-who" className="nm-q">
              Who are we looking for?
            </h2>
            <div className="nm-chips" role="group" aria-label="Format">
              {FORMATS.map((f) => (
                <button
                  key={f.label}
                  type="button"
                  className={`nm-chip${playerLimit === f.limit ? ' is-on' : ''}`}
                  aria-pressed={playerLimit === f.limit}
                  onClick={() => setPlayerLimit(f.limit)}
                >
                  {f.label}
                </button>
              ))}
              <div className="nm-stepper" role="group" aria-label="Number of players">
                <button
                  type="button"
                  onClick={() => setPlayerLimit((n) => clampPlayers(n - 1))}
                  disabled={playerLimit <= 2}
                  aria-label="Fewer players"
                >
                  <Minus size={15} />
                </button>
                <output aria-live="polite">{playerLimit} players</output>
                <button
                  type="button"
                  onClick={() => setPlayerLimit((n) => clampPlayers(n + 1))}
                  disabled={playerLimit >= 32}
                  aria-label="More players"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
            <div className="nm-chips" role="group" aria-label="Skill level">
              <span className="nm-chips-label">Level</span>
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  className={`nm-chip${level === l ? ' is-on' : ''}`}
                  aria-pressed={level === l}
                  onClick={() => setLevel(l)}
                >
                  {l === 'ALL' ? 'All levels' : LEVEL_LABEL[l]}
                </button>
              ))}
            </div>

            <details className="nm-more">
              <summary>
                <Plus size={15} aria-hidden="true" /> Name it or add it to a community
              </summary>
              <div className="nm-row">
                <label className="nm-field">
                  Game name <em>(optional)</em>
                  <input
                    maxLength={80}
                    placeholder={autoTitle}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                <label className="nm-field">
                  Community <em>(optional)</em>
                  <select value={communityId} onChange={(e) => setCommunityId(e.target.value)}>
                    <option value="">Open game, anyone can join</option>
                    {communities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </details>
          </section>
        </div>

        {/* Live ticket */}
        <aside className="nm-summary" aria-live="polite">
          <p className="nm-sum-eyebrow">Your game</p>
          <p className="nm-sum-title">{title.trim().length >= 3 ? title.trim() : autoTitle}</p>
          <ul className="nm-sum-list">
            <li className={court ? undefined : 'is-missing'}>
              <MapPin size={15} aria-hidden="true" />
              {court ? (
                <span>
                  <b>{court.name}</b>
                  <small>{court.address}</small>
                </span>
              ) : (
                <span>Pick a court</span>
              )}
            </li>
            <li className={startOk ? undefined : 'is-missing'}>
              <Clock size={15} aria-hidden="true" />
              <span>
                {startOk
                  ? `${weekday(start)} ${start.getDate()} ${monthShort(start)} · ${timeLabel(time)} · ${durationMin} min`
                  : 'Pick a date and time'}
              </span>
            </li>
          </ul>
          <div className="nm-sum-team">
            <Roster match={preview} meId={user.id} />
            <span>
              {format} · {LEVEL_LABEL[level] ?? 'All levels'}
            </span>
          </div>
          <p className="nm-sum-note">You’re player 1. Everyone else joins from Discover.</p>

          {error && (
            <p className="dx-card-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="nm-submit" disabled={pending || !court}>
            {pending ? 'Posting…' : 'Post game'}
            {!pending && <ArrowRight size={18} aria-hidden="true" />}
          </button>
          {!court && <p className="nm-hint">Pick a court to post.</p>}
        </aside>
      </form>
    </div>
  );
}
