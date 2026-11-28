const ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const API = `${ORIGIN}/api`;

let accessToken = localStorage.getItem('rp_access') || null;

export const getAccessToken = () => accessToken;

export function setAccessToken(token) {
  accessToken = token;
  if (token) localStorage.setItem('rp_access', token);
  else localStorage.removeItem('rp_access');
}

// Refresh-token rotation: the refresh token lives in an httpOnly cookie,
// so it is never accessible to JS (XSS-safe by construction).
export async function refreshTokens() {
  const res = await fetch(`${API}/auth/refresh`, { method: 'POST', credentials: 'include' });
  if (!res.ok) return false;
  const data = await res.json();
  setAccessToken(data.accessToken);
  return true;
}

// Small fetch wrapper with a single error shape: { code, message }.
export async function api(path, { method = 'GET', body, _retried = false } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !_retried && !path.startsWith('/auth/')) {
    const ok = await refreshTokens();
    if (ok) return api(path, { method, body, _retried: true });
    setAccessToken(null);
    window.location.assign('/login');
    throw { code: 'UNAUTHENTICATED', message: 'Session expired' };
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw {
      code: data?.error?.code || 'ERROR',
      message: data?.error?.message || `Request failed (${res.status})`,
    };
  }
  return data;
}
