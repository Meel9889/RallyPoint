import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import HomeRoute from './components/HomeRoute.jsx';
import Discover from './pages/Discover.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import MatchDetail from './pages/MatchDetail.jsx';
import CreateMatch from './pages/CreateMatch.jsx';
import Communities from './pages/Communities.jsx';
import CommunityDetail from './pages/CommunityDetail.jsx';
import MyGames from './pages/MyGames.jsx';

export default function App() {
  return (
    <Routes>
      {/* "/" is the landing page (with the log in / sign up popup on /login
          and /register); logged-in players are sent on to /discovery. */}
      <Route path="/" element={<HomeRoute />} />
      <Route path="/login" element={<HomeRoute />} />
      <Route path="/register" element={<HomeRoute />} />
      <Route element={<AppLayout bleed />}>
        <Route element={<ProtectedRoute />}>
          <Route path="/discovery" element={<Discover />} />
          <Route path="/matches/new" element={<CreateMatch />} />
          <Route path="/matches/:id" element={<MatchDetail />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/communities/:id" element={<CommunityDetail />} />
          <Route path="/my-games" element={<MyGames />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
