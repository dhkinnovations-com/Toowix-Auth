import { useEffect } from 'react';

// Module-level, not component state: this page's whole bundle (including React.StrictMode,
// which double-invokes effects in dev) reloads fresh inside the hidden iframe on every silent
// check, so a plain flag here is enough to stop that double-invoke from posting the one-time
// code back twice -- two parents racing to redeem the same code is what broke the sign-in.
let posted = false;

/** Loaded only inside the hidden iframe attemptSilentSignIn() creates. Hands this page's own
 * URL (the final Keycloak redirect, carrying ?code= or ?error=) back to the parent window that
 * is waiting for it, then does nothing else -- no token exchange happens in here. */
export function SilentCheckSsoPage() {
  useEffect(() => {
    if (posted) return;
    posted = true;
    window.parent.postMessage(window.location.href, window.location.origin);
  }, []);

  return null;
}
