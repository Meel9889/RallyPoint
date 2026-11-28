import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';
import { getSocket } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import MatchCard from '../components/MatchCard.jsx';

const RADII = [5, 10, 25, 50];
const FALLBACK = { lat: 26.9124, lng: 75.7873 };
const SKILLS = { 1: '1.0', 2: '2.0', 3: '3.0', 4: '4.0', 5: '5.0' };

export default function Discover() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState('matches');
  const [radiusKm, setRadiusKm] = useState(25);
  const [skill, setSkill] = useState('');

  const center =
    user?.profile?.lat != null
      ? { lat: user.profile.lat, lng: user.profile.lng }
      : FALLBACK;

  // Real-time: any match change (join/leave/cancel/create) anywhere
  // invalidates the cached lists - no manual refresh needed.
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
    queryKey: ['matches', { status: 'OPEN', radiusKm }],
    queryFn: () =>
      api(`/matches?status=OPEN&lat=${center.lat}&lng=${center.lng}&radiusKm=${radiusKm}`),
  });

  const playersQuery = useQuery({
    queryKey: ['players', { radiusKm, skill }],
    queryFn: () =>
      api(
        `/players/nearby?lat=${center.lat}&lng=${center.lng}&radiusKm=${radiusKm}` +
          (skill ? `&skill=${skill}` : '')
      ),
    enabled: tab === 'players',
  });

  return (
    <div>
      <div className="page-head">
        <h1>Discover</h1>
        <div className="tabs">
          <button
            className={tab === 'matches' ? 'tab active' : 'tab'}
            onClick={() => setTab('matches')}
          >
            Open matches
          </button>
          <button
            className={tab === 'players' ? 'tab active' : 'tab'}
            onClick={() => setTab('players')}
          >
            Players nearby
          </button>
        </div>
      </div>

      <div className="filters">
        <label>
          Radius
          <select value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
            {RADII.map((r) => (
              <option key={r} value={r}>
                {r} km
              </option>
            ))}
          </select>
        </label>
        {tab === 'players' && (
          <label>
            Skill
            <select value={skill} onChange={(e) => setSkill(e.target.value)}>
              <option value="">Any</option>
              {Object.entries(SKILLS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="muted small">Centered on your profile location</span>
      </div>

      {tab === 'matches' &&
        (matchesQuery.isLoading ? (
          <p className="muted">Loading matches…</p>
        ) : matchesQuery.data?.matches.length === 0 ? (
          <p className="muted">
            No open matches within {radiusKm} km. <Link to="/matches/new">Create one</Link>.
          </p>
        ) : (
          <div className="card-list">
            {matchesQuery.data.matches.map((m) => (
              <MatchCard key={m.id} match={m} meId={user.id} />
            ))}
          </div>
        ))}

      {tab === 'players' &&
        (playersQuery.isLoading ? (
          <p className="muted">Loading players…</p>
        ) : playersQuery.data?.players.length === 0 ? (
          <p className="muted">No players found within {radiusKm} km.</p>
        ) : (
          <div className="card-list">
            {playersQuery.data.players.map((p) => (
              <div key={p.id} className="card player-card">
                <div>
                  <strong>{p.displayName}</strong>
                  <span className="badge badge-skill">{SKILLS[p.skillLevel]}</span>
                </div>
                <div className="muted small">{p.bio || 'Pickleball player'} · {p.city || '—'}</div>
                <div className="muted small">{p.distanceKm} km away</div>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
