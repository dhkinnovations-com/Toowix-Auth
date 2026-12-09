import { getAccessToken } from './keycloakAuth';

const keycloakUrl = import.meta.env.VITE_KEYCLOAK_URL || 'https://account.toowix.com';
const realm = import.meta.env.VITE_KEYCLOAK_REALM || 'toowix';
const accountUrl = `${keycloakUrl.replace(/\/$/, '')}/realms/${encodeURIComponent(realm)}/account`;
const MAIL_API_URL = import.meta.env.VITE_API_URL || 'https://admin.toowix.com';

function authHeaders(): HeadersInit {
  const token = getAccessToken();
  if (!token) throw new Error('Not signed in.');
  // Accept is required, not optional: Keycloak's /account/* paths serve the Account Console's
  // own HTML page by default and only switch to the JSON REST API when the request explicitly
  // asks for it. An HTML response has no CORS headers at all, which a browser reports as a CORS
  // failure -- a misleading symptom of a missing Accept header, not an actual CORS misconfig.
  return { Authorization: `Bearer ${token}`, Accept: 'application/json' };
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Request to ${url} failed with HTTP ${res.status}`);
  return res.json();
}

async function sendJson<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || data?.error || `Request to ${url} failed with HTTP ${res.status}`);
  return data;
}

// ---- Keycloak's own Account REST API (/realms/toowix/account/*) ----

export interface KeycloakProfile {
  username: string;
  email: string;
  firstName?: string;
  lastName?: string;
  emailVerified?: boolean;
  attributes?: Record<string, string[]>;
}

export function getProfile(): Promise<KeycloakProfile> {
  return getJson(`${accountUrl}/`);
}

/** Updates firstName/lastName on the Keycloak profile. Email/username are not editable here --
 *  they're the account's stable login identity -- but must still be sent back as-is: this
 *  endpoint replaces the whole profile, so omitting them wipes them out on Keycloak's side. */
export function updateProfileName(profile: KeycloakProfile, firstName: string, lastName: string): Promise<void> {
  return sendJson(`${accountUrl}/`, 'POST', {
    username: profile.username,
    email: profile.email,
    firstName,
    lastName,
    attributes: profile.attributes,
  });
}

/**
 * Stores custom fields (birthday, gender, pronouns, phone, language) as Keycloak user
 * attributes. Keycloak only persists attributes that are either declared in the realm's User
 * Profile config or allowed via "Unmanaged Attributes" (Realm Settings -> User profile) -- if
 * that's off, Keycloak 400s and this throws so the caller can surface that to the user.
 */
export async function updateProfileAttributes(profile: KeycloakProfile, attrs: Record<string, string>): Promise<KeycloakProfile> {
  const nextAttributes = { ...(profile.attributes || {}) };
  for (const [key, value] of Object.entries(attrs)) {
    if (value) nextAttributes[key] = [value];
    else delete nextAttributes[key];
  }
  const res = await fetch(`${accountUrl}/`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: profile.username,
      email: profile.email,
      firstName: profile.firstName,
      lastName: profile.lastName,
      attributes: nextAttributes,
    }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 400) {
      throw new Error(
        "Keycloak rejected this field. Enable \"Unmanaged Attributes\" under Realm Settings -> User profile in the Keycloak admin console, then try again."
      );
    }
    throw new Error(data?.errorMessage || data?.error || `Could not save that field (HTTP ${res.status}).`);
  }
  return res.json().catch(() => ({ ...profile, attributes: nextAttributes }));
}

/** Keycloak's own password-change, via the Account REST API's credentials/password endpoint. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const res = await fetch(`${accountUrl}/credentials/password`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword, confirmation: newPassword }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.errorMessage || data?.error || `Password change failed with HTTP ${res.status}`);
  }
}

/**
 * Keycloak has no way to notify Mail when a password changes through its own Account API above --
 * Mail only finds out if we tell it. Best-effort: thrown only for genuine validation failures
 * (e.g. Stalwart rejecting the password as too weak); any other failure here must not undo the
 * Keycloak password change that already succeeded, so callers should treat this as a soft warning.
 */
export async function syncPasswordToMail(newPassword: string): Promise<void> {
  await sendJson(`${MAIL_API_URL}/api/auth/me/password-sync`, 'POST', { newPassword });
}

/** Mail keeps its own copy of your display name (shown in its own admin UI) -- this keeps it in
 * step with whatever account-console just saved to Keycloak. Best-effort, same reasoning as
 * syncPasswordToMail above. */
export async function syncNameToMail(name: string): Promise<void> {
  await sendJson(`${MAIL_API_URL}/api/auth/me/profile-sync`, 'POST', { name });
}

/** Uploads a profile photo (already resized/compressed client-side) as a data URL. Mail stores
 * the file and mirrors the resulting URL into this user's Keycloak `avatarUrl` attribute, so any
 * app on this realm reading that attribute (this one included) shows the same photo. */
export async function uploadAvatar(imageDataUrl: string): Promise<{ avatarUrl: string }> {
  return sendJson(`${MAIL_API_URL}/api/auth/me/avatar`, 'POST', { imageDataUrl });
}

/** Downscales to at most 256x256 and re-encodes as JPEG so uploads stay small regardless of the
 * original photo's size -- the 2MB server-side cap is a backstop, not the normal path. */
export function resizeImageToDataUrl(file: File, maxDim = 256, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a readable image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Could not process that image.'));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export interface KeycloakCredential {
  type: string; // 'password' | 'otp' | ...
  userCredentialMetadatas: { credential: { id: string; type: string; createdDate: number } }[];
}

export function getCredentials(): Promise<KeycloakCredential[]> {
  return getJson(`${accountUrl}/credentials`);
}

/** Removes a Keycloak credential (e.g. a configured OTP authenticator) by its credential id. */
export async function deleteCredential(credentialId: string): Promise<void> {
  const res = await fetch(`${accountUrl}/credentials/${encodeURIComponent(credentialId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Could not remove that credential (HTTP ${res.status}).`);
}

export interface KeycloakSessionEntry {
  id: string;
  ipAddress: string;
  started: number; // epoch seconds
  lastAccess: number; // epoch seconds
  expires: number; // epoch seconds
  browser: string;
  current?: boolean;
  clients: { clientId: string; clientName?: string; inUse: boolean }[];
}

export interface KeycloakDeviceSession {
  os: string;
  osVersion: string;
  device: string;
  mobile: boolean;
  lastAccess: number; // epoch seconds
  current: boolean;
  sessions: KeycloakSessionEntry[];
}

export function getDeviceSessions(): Promise<KeycloakDeviceSession[]> {
  return getJson(`${accountUrl}/sessions/devices`);
}

export async function logoutSession(sessionId: string): Promise<void> {
  const res = await fetch(`${accountUrl}/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE', headers: authHeaders(),
  });
  if (!res.ok) throw new Error(`Logout session failed with HTTP ${res.status}`);
}

export async function logoutAllOtherSessions(): Promise<void> {
  const res = await fetch(`${accountUrl}/sessions?current=false`, { method: 'DELETE', headers: authHeaders() });
  if (!res.ok) throw new Error(`Logout-all failed with HTTP ${res.status}`);
}

export interface KeycloakApplication {
  clientId: string;
  clientName?: string;
  inUse: boolean;
}

export function getApplications(): Promise<KeycloakApplication[]> {
  return getJson(`${accountUrl}/applications`);
}

// ---- Mail backend (admin.toowix.com) -- same endpoints Mail's own dashboard already uses.
// These accept a raw Keycloak access token directly (see backend/src/auth/middleware.ts
// keycloakRequireAuth), no Mail-issued session token needed. ----

export interface TenantInfo {
  id: string;
  name: string;
  domains: { id: string; planId: string | null; planName: string | null; isPrimary: boolean }[];
  domain: { id: string; planId: string | null; planName: string | null } | null;
}

export async function getTenantInfo(): Promise<TenantInfo> {
  const data = await getJson<{ tenant: TenantInfo }>(`${MAIL_API_URL}/api/tenants/me`);
  return data.tenant;
}

export interface StorageSummary {
  totalStorageBytes: number;
  totalStorageFormatted: string;
  mailboxCount: number;
}

export async function getStorageSummary(): Promise<StorageSummary> {
  const data = await getJson<{ summary: StorageSummary }>(`${MAIL_API_URL}/api/tenants/me/storage`);
  return data.summary;
}

export interface Plan {
  id: string;
  name: string;
  storageQuotaGb: number | null;
}

export async function getPlans(): Promise<Plan[]> {
  const data = await getJson<{ plans: Plan[] }>(`${MAIL_API_URL}/api/plans`);
  return data.plans;
}

// ---- Mail's own account-security system (backend/src/api/auth.routes.ts) -- separate from
// Keycloak's credentials/sessions above. This is Mail's own recovery-email + email-based 2FA +
// backup-codes system, which predates the Keycloak integration and still has no Keycloak
// equivalent. ----

export interface MailSecuritySettings {
  email: string;
  recoveryEmail: string | null;
  twoFactorEnabled: boolean;
  twoFactorMethod: 'totp' | 'email' | null;
  hasTotpConfigured: boolean;
  remainingBackupCodes: number;
}

export function getMailSecuritySettings(): Promise<MailSecuritySettings> {
  return getJson(`${MAIL_API_URL}/api/auth/security/settings`);
}

export type MailAccountRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'TENANT_MODERATOR';

export interface MailAccountUser {
  id: string;
  email: string;
  role: MailAccountRole;
  tenantId?: string | null;
  twoFactorEnabled: boolean;
}

/** Who this signed-in identity actually is on the Mail/organisation side -- Tenant Admin ("Admin")
 *  vs a regular mailbox's auto-provisioned login ("Member", role TENANT_MODERATOR). */
export async function getMyAccountRole(): Promise<MailAccountUser> {
  const data = await getJson<{ user: MailAccountUser }>(`${MAIL_API_URL}/api/auth/me`);
  return data.user;
}

export function sendRecoveryEmailOtp(email: string): Promise<{ success: boolean; message: string }> {
  return sendJson(`${MAIL_API_URL}/api/auth/security/recovery-email/send-otp`, 'POST', { email });
}

export function verifyRecoveryEmailOtp(code: string): Promise<{ success: boolean; recoveryEmail: string }> {
  return sendJson(`${MAIL_API_URL}/api/auth/security/recovery-email/verify-otp`, 'POST', { code });
}

export async function removeRecoveryEmail(): Promise<void> {
  await sendJson(`${MAIL_API_URL}/api/auth/security/recovery-email`, 'DELETE');
}

export function setTwoFactorMode(mode: 'totp' | 'email' | 'disabled'): Promise<MailSecuritySettings & { backupCodes?: string[] }> {
  return sendJson(`${MAIL_API_URL}/api/auth/security/2fa/mode`, 'POST', { mode });
}

export function regenerateBackupCodes(): Promise<{ backupCodes: string[]; remainingBackupCodes: number }> {
  return sendJson(`${MAIL_API_URL}/api/auth/security/2fa/backup-codes/regenerate`, 'POST');
}

// ---- Mail billing (backend/src/api/billing.routes.ts), tenant-wide. Read operations plus the
// two simple single-call mutations (delete a saved card, redeem a coupon); full add-card/
// upgrade/downgrade flows need Stripe Elements and are out of scope here -- those stay on Mail's
// own billing page for now. ----

export interface BillingSummary {
  hasSubscription: boolean;
  status: string | null;
  currentPeriodEnd: string | null;
  trialEnd: string | null;
  cancelAtPeriodEnd: boolean;
  totalMonthlyPaise: number;
  domains: { domainId: string; domainName: string; planName: string | null; monthlySubtotalPaise: number }[];
}

export function getBillingSummary(): Promise<BillingSummary> {
  return getJson(`${MAIL_API_URL}/api/tenants/me/billing/summary`);
}

export interface Invoice {
  id: string;
  status: string;
  amountPaid: number;
  currency: string;
  createdAt: string | null;
  hostedInvoiceUrl: string | null;
}

export async function getInvoices(): Promise<Invoice[]> {
  const data = await getJson<{ invoices: Invoice[] }>(`${MAIL_API_URL}/api/tenants/me/billing/invoices`);
  return data.invoices;
}

export interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  isDefault: boolean;
}

export function getPaymentMethods(): Promise<{ paymentMethods: PaymentMethod[]; defaultPaymentMethodId: string | null }> {
  return getJson(`${MAIL_API_URL}/api/tenants/me/billing/payment-methods`);
}

export async function deletePaymentMethod(id: string): Promise<void> {
  await sendJson(`${MAIL_API_URL}/api/tenants/me/billing/payment-methods/${encodeURIComponent(id)}`, 'DELETE');
}

export async function setDefaultPaymentMethod(id: string): Promise<void> {
  await sendJson(`${MAIL_API_URL}/api/tenants/me/billing/payment-methods/${encodeURIComponent(id)}/default`, 'POST');
}

export function redeemCoupon(code: string): Promise<{ success: boolean; message?: string }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/billing/redeem-coupon`, 'POST', { code });
}

// ---- Organisation (tenant) deletion -- backend/src/api/organisation-deletion.routes.ts, mounted
// at /api/tenants/me/deletion. A multi-step, time-gated flow: request -> confirm exact org name
// (suspends the org) -> 7-day wait -> request OTP -> 24h wait -> emailed code -> verify (purges
// the tenant permanently). Every step is Tenant-Admin-only and fully audited server-side. ----

export type DeletionStage = 'requested' | 'name_confirmed' | 'otp_initiated' | 'final_otp_sent' | 'completed' | 'cancelled';
export type DeletionNextAction = 'confirm_name' | 'initiate_otp' | 'generate_final_otp' | 'verify_final_otp' | null;

export interface DeletionView {
  id: string;
  tenantId: string;
  organisationName: string;
  stage: DeletionStage;
  initiatedAt: string;
  suspensionEndsAt: string | null;
  nameConfirmedAt: string | null;
  otpInitiatedAt: string | null;
  finalLockEndsAt: string | null;
  otpVerifiedAt: string | null;
  finalOtpExpiresAt: string | null;
  completedAt: string | null;
  nextAction: DeletionNextAction;
  nextActionAvailableAt: string | null;
}

export interface DeletionTimings {
  suspensionDays: number;
  otpWaitHours: number;
  finalOtpMinutes: number;
}

export function getDeletionStatus(): Promise<{ deletion: DeletionView | null; timings: DeletionTimings }> {
  return getJson(`${MAIL_API_URL}/api/tenants/me/deletion`);
}

export function requestAccountDeletion(reason?: string): Promise<{ deletion: DeletionView }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/deletion`, 'POST', reason ? { reason } : {});
}

export function cancelAccountDeletion(): Promise<{ deletion: DeletionView }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/deletion/cancel`, 'POST');
}

export function confirmDeletionOrgName(organisationName: string): Promise<{ deletion: DeletionView }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/deletion/confirm-name`, 'POST', { organisationName });
}

export function initiateDeletionOtp(): Promise<{ deletion: DeletionView }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/deletion/otp/initiate`, 'POST');
}

export function generateDeletionOtp(): Promise<{ deletion: DeletionView }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/deletion/otp/generate`, 'POST');
}

export function verifyDeletionOtp(code: string): Promise<{ deletion: DeletionView }> {
  return sendJson(`${MAIL_API_URL}/api/tenants/me/deletion/otp/verify`, 'POST', { code });
}
