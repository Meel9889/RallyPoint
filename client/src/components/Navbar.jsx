import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = user?.profile?.displayName;

  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to={user ? '/discovery' : '/'} className="brand">
          <span className="brand-ball" aria-hidden="true" />
          RallyPoint
        </Link>
        {user && (
          <nav className="nav-links" aria-label="Main">
            <NavLink to="/discovery">
              Discover
            </NavLink>
            <NavLink to="/communities">Communities</NavLink>
            <NavLink to="/my-games">My Games</NavLink>
            <NavLink to="/matches/new" className="nav-cta">
              + New match
            </NavLink>
            <span className="nav-user" title={name}>
              <span className="nav-avatar" aria-hidden="true">
                {initials(name)}
              </span>
              <span className="nav-user-name">{name}</span>
            </span>
            <button
              type="button"
              className="nav-logout"
              onClick={async () => {
                await logout();
                navigate('/');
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
