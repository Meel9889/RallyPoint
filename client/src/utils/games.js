import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client.js';

// Shared helpers for showing games (Discover planner, calendar, landing).

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const dayKey = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const weekday = (d, style = 'short') => d.toLocaleDateString('en-US', { weekday: style });
export const monthShort = (d) => d.toLocaleDateString('en-US', { month: 'short' });
export const monthLong = (d) => d.toLocaleDateString('en-US', { month: 'long' });

export function clock(d) {
  const h = d.getHours();
  return {
    time: `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`,
    period: h < 12 ? 'AM' : 'PM',
  };
}

export const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
export const LEVEL_LABEL = {
  ALL: 'All levels',
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
};

// Format follows the team size.
export const formatOf = (m) =>
  m.playerLimit === 2 ? 'Singles' : m.playerLimit === 4 ? 'Doubles' : 'Open play';

export const spotsLeft = (m) => Math.max(0, m.playerLimit - m.playerCount);
export const isIn = (m, meId) =>
  meId != null && Boolean(m.players?.some((p) => p.userId === meId));

// RallyPoint connects players; it isn't a booking site. A game is looking for
// players, or its team is complete.
export function gameState(m, meId) {
  if (isIn(m, meId)) return 'joined';
  const left = spotsLeft(m);
  if (left === 0 || m.status === 'FULL') return 'complete';
  return left === 1 ? 'last' : 'open';
}

export function statusText(m, state) {
  if (state === 'joined') return 'You’re in';
  if (state === 'complete') return 'Team complete';
  if (state === 'last') return 'Needs 1 more';
  return `Needs ${spotsLeft(m)} players`;
}

export const isLooking = (state) => state === 'open' || state === 'last';

export function useJoinMatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/matches/${id}/join`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['matches'] });
      qc.invalidateQueries({ queryKey: ['myMatches'] });
      qc.invalidateQueries({ queryKey: ['publicGames'] });
    },
  });
}
