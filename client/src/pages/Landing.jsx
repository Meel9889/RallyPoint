import { useState } from 'react';
import { Link } from 'react-router-dom';
import CourtLines from '../components/landing/CourtLines.jsx';
import RallyCanvas from '../components/landing/RallyCanvas.jsx';
import GamePicker from '../components/landing/GamePicker.jsx';
import LandingFooter from '../components/landing/LandingFooter.jsx';
import '../landing.css';

export default function Landing() {
  const [hasHit, setHasHit] = useState(false);

  return (
    <main className="landing">
      {/* The paddle game lives only in this first screen: the canvas sizes
          to, and takes input from, .lp-top. */}
      <div className="lp-top" id="top">
        <CourtLines />
        <RallyCanvas onFirstHit={() => setHasHit(true)} />
        <div className="lp-shade" aria-hidden="true" />

        <header className="lp-nav lp-wrap">
          <Link to="/" className="lp-brand">
            <span className="lp-brand-ball" aria-hidden="true" />
            RallyPoint
          </Link>
          <nav className="lp-nav-actions" aria-label="Account">
            <Link to="/login" className="lp-nav-link">
              Log in
            </Link>
            <Link to="/register" className="lp-btn lp-btn-lime lp-btn-sm">
              Sign up
            </Link>
          </nav>
        </header>

        <section className="lp-hero lp-wrap" aria-labelledby="lp-hero-title">
          <h1 id="lp-hero-title" className="lp-title">
            <span>Find your</span>{' '}
            <span>
              next rally<span className="lp-accent">.</span>
            </span>
          </h1>
          <p className="lp-sub">Pickleball games near you. Join in seconds.</p>
          <div className="lp-ctas">
            <Link to="/register" className="lp-btn lp-btn-lime">
              Get started
              <span className="lp-arrow" aria-hidden="true">
                →
              </span>
            </Link>
            <Link to="/login" className="lp-btn lp-btn-outline">
              Log in
            </Link>
          </div>
        </section>

        <p className={`lp-hint${hasHit ? ' is-hidden' : ''}`} aria-hidden="true">
          Swing the paddle
        </p>
      </div>

      <GamePicker />
      <LandingFooter />
    </main>
  );
}
