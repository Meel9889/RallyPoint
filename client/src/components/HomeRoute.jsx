import { useAuth } from '../context/AuthContext.jsx';
import { getAccessToken } from '../api/client.js';
import AppLayout from './AppLayout.jsx';
import Landing from '../pages/Landing.jsx';
import Discover from '../pages/Discover.jsx';

// "/" is the landing page for logged-out visitors and Discover for players.
export default function HomeRoute() {
  const { user } = useAuth();

  if (user === undefined) {
    // Session restore still running. A stored access token means this is
    // most likely a returning player, so show the app's loading state;
    // otherwise show the landing page right away instead of waiting on the API.
    if (!getAccessToken()) return <Landing />;
    return (
      <AppLayout>
        <div className="muted" style={{ padding: '3rem 0' }}>
          Loading…
        </div>
      </AppLayout>
    );
  }

  if (!user) return <Landing />;

  return (
    <AppLayout>
      <Discover />
    </AppLayout>
  );
}
