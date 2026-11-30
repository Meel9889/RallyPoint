import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getAccessToken } from '../api/client.js';
import AppLayout from './AppLayout.jsx';
import Landing from '../pages/Landing.jsx';
import Discover from '../pages/Discover.jsx';

// "/" is the landing page for logged-out visitors and Discover for players.
// "/login" and "/register" are the landing page with the auth popup open.
// All three use this one element, so moving between them never remounts the
// landing page (the game and scroll position stay put).
export default function HomeRoute() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isAuthPath = pathname === '/login' || pathname === '/register';

  if (user) {
    if (isAuthPath) return <Navigate to="/" replace />;
    return (
      <AppLayout>
        <Discover />
      </AppLayout>
    );
  }

  // Session restore still running with a stored access token: most likely a
  // returning player, so show the app's loading state instead of the landing.
  if (user === undefined && getAccessToken() && !isAuthPath) {
    return (
      <AppLayout>
        <div className="muted" style={{ padding: '3rem 0' }}>
          Loading…
        </div>
      </AppLayout>
    );
  }

  return <Landing />;
}
