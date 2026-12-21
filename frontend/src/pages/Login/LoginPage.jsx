import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../utils/errorMessage';
import VrMark from '../../components/VrMark';
import GoogleButton from '../../components/GoogleButton';
import { GOOGLE_ENABLED } from '../../config/firebase';
import styles from './Login.module.css';

const SLOW_AFTER_MS = 4000; // after this long we tell the user the server may be waking up

export default function LoginPage() {
  const { user, login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);

  const isRegister = mode === 'register';

  // Show a "waking up" note if the request is taking a while (Render free tier cold start).
  useEffect(() => {
    if (!busy) return undefined;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [busy]);

  if (user) return <Navigate to="/daily-streak" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isRegister) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
      navigate('/daily-streak', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  // Firebase hands us a signed ID token after the Google popup; the API verifies it and returns our own JWT.
  async function onGoogle(credential) {
    setBusy(true);
    setError('');
    try {
      await loginWithGoogle(credential);
      navigate('/daily-streak', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setError('');
  }

  return (
    <main className="container min-vh-100 d-flex align-items-center justify-content-center py-4">
      <form className={`${styles.card} w-100`} onSubmit={onSubmit} noValidate={false}>
        <div className="mb-2">
          <VrMark size={44} />
        </div>
        <h1 className={styles.title}>VELoop Rewards</h1>
        <p className={styles.sub}>
          {isRegister ? 'Create an account to start your daily streak.' : 'Log in to claim your daily streak rewards.'}
        </p>

        {isRegister && (
          <>
            <label className={`form-label ${styles.label}`} htmlFor="name">Name</label>
            <input
              id="name"
              className={`form-control ${styles.input}`}
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
            />
          </>
        )}

        <label className={`form-label ${styles.label}`} htmlFor="email">Email</label>
        <input
          id="email"
          className={`form-control ${styles.input}`}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <label className={`form-label ${styles.label}`} htmlFor="password">Password</label>
        <input
          id="password"
          className={`form-control ${styles.input}`}
          type="password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={isRegister ? 8 : undefined}
          required
        />
        {isRegister && <div className={styles.hint}>At least 8 characters.</div>}

        {error && <div className={`${styles.error} alert alert-danger py-2 mt-3 mb-0`} role="alert">{error}</div>}

        {busy && slow && (
          <div className={`${styles.info} mt-3`} role="status">
            Waking up the server — the first request after a quiet period can take up to a minute. Please keep this page open.
          </div>
        )}

        <button className={`btn w-100 mt-4 ${styles.button}`} type="submit" disabled={busy}>
          {busy ? (isRegister ? 'Creating account…' : 'Logging in…') : isRegister ? 'Create account' : 'Log in'}
        </button>

        {GOOGLE_ENABLED && (
          <>
            <div className={styles.divider} role="separator"><span>or</span></div>
            <GoogleButton onCredential={onGoogle} disabled={busy} />
          </>
        )}

        <div className={`${styles.links} d-flex flex-column align-items-center gap-1 mt-3`}>
          <button type="button" className={styles.link} onClick={switchMode} disabled={busy}>
            {isRegister ? 'Already have an account? Log in' : 'New here? Create an account'}
          </button>
        </div>
      </form>
    </main>
  );
}
