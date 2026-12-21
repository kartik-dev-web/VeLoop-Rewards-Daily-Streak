import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID } from '../config/google';

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
let scriptPromise; // load Google's script once per page

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = undefined; // allow a retry later (e.g. an ad blocker was switched off)
        reject(new Error('Google script blocked'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

/**
 * "Continue with Google". Google draws the button and hands back a signed ID token (`credential`);
 * we pass it straight to our API, which verifies it. Nothing in the browser is trusted as identity.
 */
export default function GoogleButton({ onCredential, disabled = false }) {
  const holder = useRef(null);
  const handler = useRef(onCredential);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !holder.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => response?.credential && handler.current?.(response.credential),
        });
        const width = Math.min(360, Math.max(220, Math.floor(holder.current.clientWidth || 300)));
        holder.current.innerHTML = '';
        window.google.accounts.id.renderButton(holder.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'left',
          width,
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!GOOGLE_CLIENT_ID) return null;
  if (failed) {
    return (
      <p className="text-center small mt-3 mb-0" style={{ color: 'var(--vl-muted)' }}>
        Google sign-in could not load. Check your connection or ad blocker, or use email and password.
      </p>
    );
  }
  return (
    <div
      ref={holder}
      className="d-flex justify-content-center w-100"
      style={{ minHeight: 44, opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? 'none' : 'auto' }}
      aria-label="Continue with Google"
    />
  );
}
