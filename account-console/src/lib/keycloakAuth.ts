// "Sign in with Toowix" for the Account app -- same Authorization Code + PKCE pattern used by
// Mail (apps/tenant-admin) and Meet (toowix-web-app). Deliberately reuses the existing
// `toowix-tenant-admin` client_id rather than registering a new Keycloak client: Mail's backend
// token verifier (keycloak/token-verifier.ts: verifyKeycloakAccessToken) hard-binds on
// `azp === config.keycloak.tenantAdminClientId`, so a token issued to any other client would be
// rejected by every Mail endpoint this app calls (storage, tenant info, plans). The access token
// is kept in memory only (module-level variable) -- never localStorage/sessionStorage.

const keycloakUrl = import.meta.env.VITE_KEYCLOAK_URL || 'https://account.toowix.com';
const realm = import.meta.env.VITE_KEYCLOAK_REALM || 'toowix';
const clientId = import.meta.env.VITE_KEYCLOAK_CLIENT_ID || 'toowix-tenant-admin';
const redirectUri = import.meta.env.VITE_KEYCLOAK_REDIRECT_URI || `${window.location.origin}/auth/callback`;
const authority = `${keycloakUrl.replace(/\/$/, '')}/realms/${encodeURIComponent(realm)}`;
const transactionKey = 'toowix_account_pkce';

interface PkceTransaction {
  verifier: string;
  state: string;
}

let currentAccessToken: string | null = null;

const base64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const randomString = () => base64Url(crypto.getRandomValues(new Uint8Array(32)));

async function challengeFor(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(hash));
}

export function getAccessToken(): string | null {
  return currentAccessToken;
}

export function clearAccessToken(): void {
  currentAccessToken = null;
}

/** The account realm's own hosted login page -- full-page redirect, no custom login form here. */
export async function signInWithToowix(): Promise<void> {
  const verifier = randomString();
  const state = randomString();
  sessionStorage.setItem(transactionKey, JSON.stringify({ verifier, state } satisfies PkceTransaction));

  const url = new URL(`${authority}/protocol/openid-connect/auth`);
  url.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid profile email',
    state, code_challenge: await challengeFor(verifier), code_challenge_method: 'S256',
  }).toString();
  window.location.assign(url.toString());
}

/**
 * Sends an already-signed-in user through Keycloak's own hosted "Configure OTP" screen
 * (an Application Initiated Action), reusing the live SSO session -- no password re-entry.
 * Lands back on /auth/callback like a normal sign-in, but with `kc_action_status` appended
 * so the callback can tell the difference between "set up" and "cancelled".
 */
export async function startConfigureOtp(): Promise<void> {
  const verifier = randomString();
  const state = randomString();
  sessionStorage.setItem(transactionKey, JSON.stringify({ verifier, state } satisfies PkceTransaction));

  const url = new URL(`${authority}/protocol/openid-connect/auth`);
  url.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'openid profile email',
    state, code_challenge: await challengeFor(verifier), code_challenge_method: 'S256',
    kc_action: 'CONFIGURE_TOTP',
  }).toString();
  window.location.assign(url.toString());
}

export type CallbackResult =
  | { ok: true; kcActionStatus: string | null }
  | { ok: false; message: string };

async function exchangeCodeForToken(code: string, verifier: string, useRedirectUri: string): Promise<string | null> {
  const res = await fetch(`${authority}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code', client_id: clientId, code,
      redirect_uri: useRedirectUri, code_verifier: verifier,
    }),
  });
  if (!res.ok) return null;
  const tokens = await res.json();
  const accessToken = String(tokens.access_token || '');
  return accessToken || null;
}

/** Exchanges the ?code= on this page's URL for tokens and keeps the access token in memory. */
export async function completeSignInCallback(): Promise<CallbackResult> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const returnedState = params.get('state');
  const raw = sessionStorage.getItem(transactionKey);
  sessionStorage.removeItem(transactionKey);

  const kcActionStatus = params.get('kc_action_status');
  if (params.get('error')) return { ok: false, message: 'Sign-in was cancelled or denied.' };
  if (!code || !raw) return { ok: false, message: 'The sign-in response is missing or has expired.' };

  let stored: PkceTransaction;
  try {
    stored = JSON.parse(raw);
  } catch {
    return { ok: false, message: 'The sign-in response could not be verified.' };
  }
  if (!returnedState || returnedState !== stored.state) {
    return { ok: false, message: 'The sign-in response could not be verified.' };
  }

  try {
    const accessToken = await exchangeCodeForToken(code, stored.verifier, redirectUri);
    if (!accessToken) return { ok: false, message: 'Unable to complete Keycloak authentication.' };
    currentAccessToken = accessToken;
    return { ok: true, kcActionStatus };
  } catch {
    return { ok: false, message: 'Could not reach the Toowix identity server. Please try again.' };
  }
}

const silentRedirectUri = `${window.location.origin}/silent-check-sso`;

let silentSignInInFlight: Promise<boolean> | null = null;

/**
 * Quietly asks Keycloak (via a hidden iframe + `prompt=none`) whether this browser still has a
 * live SSO session, and if so mints a fresh access token without showing any UI. This is what lets
 * a page refresh survive even though the access token itself is memory-only: the token is gone
 * after reload, but Keycloak's own session cookie isn't, so we can silently recover from it.
 * Resolves false (no visible error) when there's no active session -- that's just "not signed in".
 *
 * Deduped to a single in-flight attempt: two overlapping calls (e.g. React StrictMode's
 * double-effect-invoke in dev) would otherwise race two parallel authorize requests against the
 * same SSO session, and Keycloak only lets one of the resulting one-time codes redeem.
 */
export function attemptSilentSignIn(): Promise<boolean> {
  if (!silentSignInInFlight) {
    silentSignInInFlight = runSilentSignIn().finally(() => {
      silentSignInInFlight = null;
    });
  }
  return silentSignInInFlight;
}

async function runSilentSignIn(): Promise<boolean> {
  const verifier = randomString();
  const state = randomString();

  const url = new URL(`${authority}/protocol/openid-connect/auth`);
  url.search = new URLSearchParams({
    client_id: clientId, redirect_uri: silentRedirectUri, response_type: 'code', scope: 'openid profile email',
    state, code_challenge: await challengeFor(verifier), code_challenge_method: 'S256',
    prompt: 'none',
  }).toString();

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.src = url.toString();

    const finish = (result: boolean) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      iframe.remove();
      resolve(result);
    };

    const timer = setTimeout(() => finish(false), 6000);

    async function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (typeof event.data !== 'string' || !event.data.startsWith(silentRedirectUri)) return;

      const redirected = new URL(event.data);
      const code = redirected.searchParams.get('code');
      const returnedState = redirected.searchParams.get('state');
      if (redirected.searchParams.get('error') || !code || returnedState !== state) {
        finish(false);
        return;
      }
      try {
        const accessToken = await exchangeCodeForToken(code, verifier, silentRedirectUri);
        if (!accessToken) { finish(false); return; }
        currentAccessToken = accessToken;
        finish(true);
      } catch {
        finish(false);
      }
    }

    window.addEventListener('message', onMessage);
    document.body.appendChild(iframe);
  });
}
