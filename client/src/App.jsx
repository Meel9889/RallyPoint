import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/AppLayout.jsx';
import HomeRoute from './components/HomeRoute.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import MatchDetail from './pages/MatchDetail.jsx';
import CreateMatch from './pages/CreateMatch.jsx';
import Communities from './pages/Communities.jsx';
import CommunityDetail from './pages/CommunityDetail.jsx';
import MyGames from './pages/MyGames.jsx';

export default function App() {
  return (
    <Routes>
      {/* Landing for logged-out visitors, Discover for logged-in players. */}
      <Route path="/" element={<HomeRoute />} />
      <Route element={<AppLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<ProtectedRoute />}>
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
