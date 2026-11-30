import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

// Shared header for the app pages (same look as Discover's greeting).
export default function PageHead({ back, kicker, title, sub, children, dot = true }) {
  return (
    <header className="dx-wrap ap-head">
      <div className="ap-head-main">
        {back && (
          <Link to={back.to} className="nm-back">
            <ArrowLeft size={16} aria-hidden="true" /> {back.label}
          </Link>
        )}
        {kicker && <p className="dx-kicker">{kicker}</p>}
        <h1 className="dx-title">
          {title}
          {dot && <span className="lp-accent">.</span>}
        </h1>
        {sub && <p className="dx-sub">{sub}</p>}
      </div>
      {children && <div className="ap-head-actions">{children}</div>}
    </header>
  );
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '?';
