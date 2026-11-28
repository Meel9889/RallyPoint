import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link to="/" className="brand">
          RallyPoint
        </Link>
        {user && (
          <nav className="nav-links">
            <NavLink to="/" end>
              Discover
            </NavLink>
            <NavLink to="/communities">Communities</NavLink>
            <NavLink to="/my-games">My Games</NavLink>
            <NavLink to="/matches/new" className="btn btn-primary btn-sm">
              + New match
            </NavLink>
            <span className="muted nav-user">{user.profile?.displayName}</span>
            <button
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              Log out
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
