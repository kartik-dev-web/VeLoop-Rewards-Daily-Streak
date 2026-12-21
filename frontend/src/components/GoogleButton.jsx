import { useEffect, useRef, useState } from 'react';
import { FIREBASE_CONFIG, GOOGLE_ENABLED } from '../config/firebase';

let sdkPromise; // load + initialise the Firebase SDK once, only when Google sign-in is configured

function loadFirebase() {
  if (!sdkPromise) {
    sdkPromise = Promise.all([import('firebase/app'), import('firebase/auth')])
      .then(([{ initializeApp }, auth]) => {
        const app = initializeApp(FIREBASE_CONFIG);
        return { auth: auth.getAuth(app), ...auth };
      })
      .catch((err) => {
        sdkPromise = undefined; // allow a retry later (e.g. an ad blocker was switched off)
        throw err;
      });
  }
  return sdkPromise;
}

// Closing the popup is a normal choice, not an error worth showing.
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

function friendly(err) {
  switch (err?.code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google window. Allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'Google sign-in is not enabled for this website address yet.';
    case 'auth/network-request-failed':
      return 'Could not reach Google. Check your connection and try again.';
    default:
      return 'Google sign-in did not complete. Please try again or use email and password.';
  }
}

/**
 * "Continue with Google" through Firebase Authentication. Firebase opens Google's popup and gives us a
 * signed ID token; we pass it to our API, which verifies it. Nothing in the browser is trusted as identity,
 * and the Firebase session is dropped straight away because our own JWT is the app's session.
 */
export default function GoogleButton({ onCredential, disabled = false }) {
  const sdk = useRef(null);
  const [working, setWorking] = useState(false);
  const [note, setNote] = useState('');

  // Load the SDK ahead of the click so the popup opens inside the click (browsers block it otherwise).
  useEffect(() => {
    if (!GOOGLE_ENABLED) return;
    loadFirebase().then((s) => { sdk.current = s; }).catch(() => {});
  }, []);

  async function onClick() {
    setNote('');
    setWorking(true);
    try {
      const s = sdk.current || (await loadFirebase());
      sdk.current = s;
      const provider = new s.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await s.signInWithPopup(s.auth, provider);
      const idToken = await result.user.getIdToken();
      await s.signOut(s.auth);
      await onCredential?.(idToken);
    } catch (err) {
      if (!SILENT.has(err?.code)) setNote(friendly(err));
    } finally {
      setWorking(false);
    }
  }

  if (!GOOGLE_ENABLED) return null;
  const off = disabled || working;
  return (
    <div className="w-100 mt-3">
      <button
        type="button"
        className="btn w-100 d-flex align-items-center justify-content-center gap-2"
        style={{ border: '1px solid var(--vl-border, rgba(255,255,255,.18))', background: 'transparent', color: 'inherit', borderRadius: 999, padding: '.6rem 1rem' }}
        onClick={onClick}
        disabled={off}
        aria-label="Continue with Google"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
        </svg>
        <span>{working ? 'Opening Google…' : 'Continue with Google'}</span>
      </button>
      {note && (
        <p className="text-center small mt-2 mb-0" role="alert" style={{ color: 'var(--vl-muted)' }}>
          {note}
        </p>
      )}
    </div>
  );
}
