import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../utils/errorMessage';
import VrMark from '../../components/VrMark';
import styles from './Login.module.css';

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/daily-streak" replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      navigate('/daily-streak', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container min-vh-100 d-flex align-items-center justify-content-center py-4">
      <form className={`${styles.card} w-100`} onSubmit={onSubmit}>
        <div className="mb-2">
          <VrMark size={44} />
        </div>
        <h1 className={styles.title}>VELoop Rewards</h1>
        <p className={styles.sub}>Log in to claim your daily streak rewards.</p>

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
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {error && <div className={`${styles.error} alert alert-danger py-2 mt-3 mb-0`} role="alert">{error}</div>}

        <button className={`btn w-100 mt-4 ${styles.button}`} type="submit" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
    </main>
  );
}
