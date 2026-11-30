import { Link } from 'react-router-dom';

// Placeholder contact details: replace with the real ones.
const CONTACT = [
  { label: 'Gmail', href: 'mailto:meeldevanshu9889@example.com', external: true },
  { label: 'Instagram', href: 'https://instagram.com/', external: true },
  { label: 'Jaipur, India' },
];

export default function LandingFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        {/* SVG text with textLength always spans the full width exactly. */}
        <svg className="lp-footer-word" viewBox="0 0 1000 132" role="img" aria-label="Go Rally">
          <text x="2" y="128" textLength="996" lengthAdjust="spacingAndGlyphs">
            GO RALLY
          </text>
        </svg>

        <div className="lp-footer-row">
          <nav className="lp-footer-links" aria-label="Footer">
            <a href="#top">Play</a>
            <a href="#games">Games</a>
            <Link to="/register">Sign up</Link>
            <Link to="/login">Log in</Link>
          </nav>
          <ul className="lp-footer-contact">
            {CONTACT.map((c) => (
              <li key={c.label}>
                {c.href ? (
                  <a
                    href={c.href}
                    {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    {c.label}
                    {c.external && <span aria-hidden="true"> ↗</span>}
                  </a>
                ) : (
                  <span>{c.label}</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="lp-footer-base">
          <span>© {new Date().getFullYear()} RallyPoint</span>
          <span>
            Made by <b>Meel</b>
          </span>
        </div>
      </div>
    </footer>
  );
}
