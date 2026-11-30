import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client.js';
import SlotCalendar from '../calendar/SlotCalendar.jsx';

const STEPS = ['Pick', 'Join', 'Play'];

// Landing "Pick your game" section: the same live games players see in
// Discover, from the public read-only endpoint (no login needed).
export default function GamePicker() {
  const [hasSelection, setHasSelection] = useState(false);
  const gamesQuery = useQuery({
    queryKey: ['publicGames'],
    queryFn: () => api('/public/games'),
    staleTime: 60 * 1000,
    retry: 1,
  });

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
              <li key={label} className={i === (hasSelection ? 1 : 0) ? 'is-active' : undefined}>
                <span className="lp-steps-num">0{i + 1}</span> {label}
              </li>
            ))}
          </ol>
        </div>

        <SlotCalendar
          games={gamesQuery.data?.games}
          loading={gamesQuery.isLoading}
          error={gamesQuery.isError}
          mode="public"
          onSelectionChange={setHasSelection}
        />
      </div>
    </section>
  );
}
