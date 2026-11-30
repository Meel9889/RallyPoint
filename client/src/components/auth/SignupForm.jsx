import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../api/client.js';

const FALLBACK = { lat: 26.9124, lng: 75.7873 };
const SKILL_LABELS = [
  '1.0 — New to the game',
  '2.0 — Learning the basics',
  '3.0 — Intermediate',
  '4.0 — Advanced',
  '5.0 — Competitive',
];

// Same rules as the server (server/src/routes/auth.js).
const GMAIL_RE = /^[a-z0-9._%+-]+@gmail\.com$/;
const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 && p.length <= 72 },
  { label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'A number', test: (p) => /[0-9]/.test(p) },
];
const STEPS = ['Email', 'Verify', 'Profile'];

const normalizeEmail = (v) => v.trim().toLowerCase();

export default function SignupForm({ onDone, onSwitch }) {
  const { register } = useAuth();

  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [signupToken, setSignupToken] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [form, setForm] = useState({
    password: '',
    confirm: '',
    displayName: '',
    skillLevel: 3,
    bio: '',
    city: 'Jaipur',
    lat: FALLBACK.lat,
    lng: FALLBACK.lng,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [locStatus, setLocStatus] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);

  // Resend countdown.
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const cleanEmail = normalizeEmail(email);
  const emailLooksOk = GMAIL_RE.test(cleanEmail);
  const passwordOk = PASSWORD_RULES.every((r) => r.test(form.password));
  const confirmMismatch = form.confirm !== '' && form.confirm !== form.password;

  const run = async (fn) => {
    setError('');
    setNotice('');
    setPending(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  };

  const sendCode = (e) => {
    e?.preventDefault();
    if (!emailLooksOk) {
      setError('Use a Gmail address (ending in @gmail.com).');
      return;
    }
    const isResend = step === 1;
    run(async () => {
      const data = await api('/auth/register/start', { method: 'POST', body: { email: cleanEmail } });
      setEmail(cleanEmail);
      setCode('');
      setResendIn(data.resendIn ?? 60);
      setStep(1);
      setNotice(
        data.delivery === 'console'
          ? `Email isn’t set up on this server yet, so the code for ${cleanEmail} was printed in the API terminal.`
          : `We ${isResend ? 'sent a new' : 'sent a 6-digit'} code to ${cleanEmail}.`
      );
    });
  };

  const verifyCode = (e) => {
    e.preventDefault();
    run(async () => {
      const data = await api('/auth/register/verify', {
        method: 'POST',
        body: { email: cleanEmail, code },
      });
      setSignupToken(data.signupToken);
      setStep(2);
    });
  };

  const createAccount = (e) => {
    e.preventDefault();
    if (!passwordOk) {
      setError('Your password doesn’t meet all the rules yet.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('Passwords don’t match.');
      return;
    }
    run(async () => {
      const { confirm, ...profile } = form;
      try {
        await register({ ...profile, signupToken, skillLevel: Number(form.skillLevel) });
      } catch (err) {
        if (err.code === 'SIGNUP_EXPIRED') {
          setSignupToken('');
          setStep(0);
        }
        throw err;
      }
      onDone();
    });
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setLocStatus('Geolocation not supported');
      return;
    }
    setLocStatus('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          lat: +pos.coords.latitude.toFixed(6),
          lng: +pos.coords.longitude.toFixed(6),
        }));
        setLocStatus('Location set');
      },
      () => setLocStatus('Could not get location — using default')
    );
  };

  const errorBox = error && (
    <p className="af-error" role="alert">
      {error}
    </p>
  );

  return (
    <div className="af-signup">
      <ol className="af-steps" aria-label="Sign-up progress">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={i === step ? 'is-current' : i < step ? 'is-done' : undefined}
            aria-current={i === step ? 'step' : undefined}
          >
            <span>{i < step ? '✓' : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form className="af-form" onSubmit={sendCode} noValidate>
          <p className="af-text">Sign up with your Gmail. We’ll email you a code to confirm it’s yours.</p>
          <label>
            Gmail address
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@gmail.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={email !== '' && !emailLooksOk}
            />
            {email !== '' && !emailLooksOk && (
              <span className="af-hint">Use an address ending in @gmail.com</span>
            )}
          </label>
          {errorBox}
          <button className="lp-btn lp-btn-forest lp-btn-block" disabled={pending || !emailLooksOk}>
            {pending ? 'Sending code…' : 'Send code'}
          </button>
        </form>
      )}

      {step === 1 && (
        <form className="af-form" onSubmit={verifyCode} noValidate>
          {notice && <p className="af-notice">{notice}</p>}
          <label>
            6-digit code
            <input
              className="af-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="••••••"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          {errorBox}
          <button className="lp-btn lp-btn-forest lp-btn-block" disabled={pending || code.length !== 6}>
            {pending ? 'Checking…' : 'Verify email'}
          </button>
          <div className="af-resend">
            <span>Didn’t get the code?</span>
            <button
              type="button"
              className="af-resend-btn"
              onClick={() => sendCode()}
              disabled={pending || resendIn > 0}
              aria-live="polite"
            >
              {resendIn > 0 ? (
                <>
                  Resend in <span className="af-timer">0:{String(resendIn).padStart(2, '0')}</span>
                </>
              ) : (
                'Resend code'
              )}
            </button>
          </div>
          <div className="af-row af-row-center">
            <button
              type="button"
              className="af-link"
              onClick={() => {
                setStep(0);
                setError('');
                setNotice('');
              }}
            >
              Change email
            </button>
          </div>
          <p className="af-small">Can’t find it? Check Spam or Promotions.</p>
        </form>
      )}

      {step === 2 && (
        <form className="af-form" onSubmit={createAccount} noValidate>
          <p className="af-notice">
            <strong>{cleanEmail}</strong> is verified. Now set up your profile.
          </p>
          <label>
            Password
            <span className="af-password">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                autoFocus
                value={form.password}
                onChange={set('password')}
                aria-describedby="af-password-rules"
              />
              <button
                type="button"
                className="af-link"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>
          <ul className="af-rules" id="af-password-rules">
            {PASSWORD_RULES.map((r) => (
              <li key={r.label} className={r.test(form.password) ? 'is-met' : undefined}>
                {r.label}
              </li>
            ))}
          </ul>
          <label>
            Confirm password
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={form.confirm}
              onChange={set('confirm')}
              aria-invalid={confirmMismatch}
            />
            {confirmMismatch && <span className="af-hint">Passwords don’t match</span>}
          </label>
          <label>
            Display name
            <input
              required
              minLength={2}
              maxLength={50}
              autoComplete="nickname"
              value={form.displayName}
              onChange={set('displayName')}
            />
          </label>
          <div className="af-grid">
            <label>
              Skill level
              <select value={form.skillLevel} onChange={set('skillLevel')}>
                {SKILL_LABELS.map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              City
              <input value={form.city} maxLength={80} onChange={set('city')} />
            </label>
          </div>
          <label>
            Bio (optional)
            <textarea rows="2" maxLength={300} value={form.bio} onChange={set('bio')} />
          </label>
          <div className="af-row">
            <button type="button" className="af-link" onClick={locate}>
              Use my location
            </button>
            <span className="af-small">{locStatus || `${form.lat}, ${form.lng}`}</span>
          </div>
          {errorBox}
          <button
            className="lp-btn lp-btn-forest lp-btn-block"
            disabled={pending || !passwordOk || form.password !== form.confirm || form.displayName.trim().length < 2}
          >
            {pending ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      )}

      <p className="af-foot">
        Already have an account?{' '}
        <button type="button" className="af-link" onClick={onSwitch}>
          Log in
        </button>
      </p>
    </div>
  );
}
