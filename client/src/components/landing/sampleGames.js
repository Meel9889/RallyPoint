// Sample games for the landing-page preview. The real match API needs a
// login, so logged-out visitors see generated (but stable per date) data.

export const GROUPS = [
  { key: 'morning', label: 'Morning', start: 6 * 60, end: 9 * 60 },
  { key: 'evening', label: 'Evening', start: 17 * 60, end: 21 * 60 },
  { key: 'night', label: 'Night', start: 21 * 60, end: 23 * 60 },
];

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

const FORMATS = [
  { label: 'Doubles', limit: 4 },
  { label: 'Doubles', limit: 4 },
  { label: 'Singles', limit: 2 },
  { label: 'Open play', limit: 8 },
];
const GAME_LEVELS = [...LEVELS, 'All levels'];
const VENUES = ['Riverside Courts', 'Central Park Club', 'Northgate Rec Centre', 'Lakeview Sports Hub'];
const DURATIONS = [60, 90, 120];
const INITIALS = ['AK', 'RS', 'PM', 'KV', 'NJ', 'SD', 'MT', 'IB', 'YG', 'HC'];
const DAYS_AHEAD = 14;
const SLOT_STEP = 30;

// Small deterministic PRNG so the preview doesn't reshuffle on every render.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

function buildDay(date, index, nowMinutes) {
  const rng = mulberry32(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate());
  const groups = GROUPS.map((group) => {
    const slots = [];
    for (let min = group.start; min < group.end; min += SLOT_STEP) {
      const past = index === 0 && min <= nowMinutes;
      let game = null;
      if (rng() < 0.7) {
        const format = pick(rng, FORMATS);
        const joined = 1 + Math.floor(rng() * format.limit);
        const offset = Math.floor(rng() * INITIALS.length);
        game = {
          format: format.label,
          limit: format.limit,
          joined,
          level: pick(rng, GAME_LEVELS),
          venue: pick(rng, VENUES),
          duration: pick(rng, DURATIONS),
          players: Array.from({ length: joined }, (_, i) => INITIALS[(offset + i) % INITIALS.length]),
        };
      }
      slots.push({ id: `${index}-${min}`, min, past, game });
    }
    return { ...group, slots };
  });

  const all = groups.flatMap((g) => g.slots);
  const joinable = all.filter((s) => !s.past && s.game && s.game.joined < s.game.limit);
  let status = 'open';
  if (all.every((s) => s.past)) status = 'ended';
  else if (joinable.length === 0) status = 'full';
  else if (joinable.length <= 4) status = 'few';

  return { index, date, groups, status };
}

export function buildWeek(now = new Date()) {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return buildDay(date, i, nowMinutes);
  });
}

export function formatTime(min) {
  const h24 = Math.floor(min / 60);
  const h = h24 % 12 || 12;
  return { time: `${String(h).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`, period: h24 < 12 ? 'AM' : 'PM' };
}

export const spotsLeft = (game) => game.limit - game.joined;
