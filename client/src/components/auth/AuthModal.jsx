import { useEffect, useRef } from 'react';
import LoginForm from './LoginForm.jsx';
import SignupForm from './SignupForm.jsx';

const TITLES = { login: 'Welcome back.', register: 'Join RallyPoint.' };

// Log in / sign up popup. `mode` is 'login', 'register' or null (closed).
// Uses a native <dialog> for focus trapping, Esc and the backdrop.
export default function AuthModal({ mode, onClose, onSwitch, onDone }) {
  const dialogRef = useRef(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mode) {
      if (!dialog.open) dialog.showModal();
      dialog.querySelector('form input')?.focus();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [mode]);

  return (
    <dialog
      ref={dialogRef}
      className="auth-modal"
      aria-labelledby="auth-modal-title"
      onCancel={(e) => {
        e.preventDefault(); // Esc: let the route close it
        onClose();
      }}
      // Close on a click that starts and ends on the backdrop (not on a
      // text selection that drifts outside the card).
      onMouseDown={(e) => {
        pressedBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pressedBackdrop.current && e.target === e.currentTarget) onClose();
        pressedBackdrop.current = false;
      }}
    >
      {mode && (
        <div className="auth-modal-card">
          <div className="auth-modal-top">
            <span className="auth-modal-brand">
              <span className="lp-brand-ball" aria-hidden="true" />
              RallyPoint
            </span>
            <button type="button" className="auth-modal-close" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>

          <h2 id="auth-modal-title" className="auth-modal-title">
            {TITLES[mode]}
          </h2>

          <div className="auth-tabs" role="group" aria-label="Log in or sign up">
            <button
              type="button"
              className={mode === 'login' ? 'is-active' : undefined}
              aria-pressed={mode === 'login'}
              onClick={() => mode !== 'login' && onSwitch('login')}
            >
              Log in
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'is-active' : undefined}
              aria-pressed={mode === 'register'}
              onClick={() => mode !== 'register' && onSwitch('register')}
            >
              Sign up
            </button>
          </div>

          {mode === 'login' ? (
            <LoginForm onDone={onDone} onSwitch={() => onSwitch('register')} />
          ) : (
            <SignupForm onDone={onDone} onSwitch={() => onSwitch('login')} />
          )}
        </div>
      )}
    </dialog>
  );
}
