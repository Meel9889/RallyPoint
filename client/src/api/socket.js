import { io } from 'socket.io-client';
import { getAccessToken } from './client.js';

const ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:4000';

let socket = null;

// Single shared connection; auth callback runs on (re)connect so it picks up
// the latest access token after refreshes.
export function getSocket() {
  if (!socket) {
    socket = io(ORIGIN, {
      autoConnect: false,
      auth: (cb) => cb({ token: getAccessToken() }),
    });
  }
  return socket;
}
