import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, User, Lock, Laptop, Cloud, LayoutGrid, Shield } from 'lucide-react';
import { getAccessToken, signInWithToowix } from '../lib/keycloakAuth';
import {
  getProfile, getCredentials, getDeviceSessions, getApplications,
  getTenantInfo, getStorageSummary, getPlans, getMyAccountRole, uploadAvatar, resizeImageToDataUrl,
  KeycloakProfile, KeycloakCredential, KeycloakDeviceSession, KeycloakApplication, StorageSummary,
} from '../lib/accountApi';
import { AccountShell, initialsOf } from '../components/AccountShell';

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 GB';
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toFixed(1)} GB`;
}

interface DashboardData {
  profile: KeycloakProfile;
  credentials: KeycloakCredential[];
  deviceSessions: KeycloakDeviceSession[];
  applications: KeycloakApplication[];
  storage: StorageSummary | null;
  storageQuotaGb: number | null;
  planName: string | null;
  isAdmin: boolean;
}

export function OverviewPage() {
  const signedIn = !!getAccessToken();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  async function load(): Promise<void> {
    const [profile, credentials, deviceSessions, applications] = await Promise.all([
      getProfile(), getCredentials(), getDeviceSessions(), getApplications(),
    ]);
    // Mail's data is tenant-scoped and only reachable for a linked Tenant Admin -- a
    // Keycloak identity with no linked Toowix account (or a non-admin role) gets
    // ACCOUNT_NOT_LINKED/FORBIDDEN from Mail, which should never blank out the rest of the
    // page (profile/security/devices are still real and useful on their own).
    let storage: StorageSummary | null = null;
    let storageQuotaGb: number | null = null;
    let planName: string | null = null;
    let isAdmin = false;
    try {
      const me = await getMyAccountRole();
      isAdmin = me.role === 'TENANT_ADMIN' || me.role === 'SUPER_ADMIN';
    } catch (roleErr) {
      console.warn('[Account] Could not resolve account role:', roleErr);
    }
    try {
      const tenant = await getTenantInfo();
      const planId = tenant.domain?.planId;
      planName = tenant.domain?.planName ?? null;
      const [storageSummary, plans] = await Promise.all([getStorageSummary(), getPlans()]);
      storage = storageSummary;
      storageQuotaGb = planId ? plans.find((p) => p.id === planId)?.storageQuotaGb ?? null : null;
    } catch (mailErr) {
      console.warn('[Account] Mail storage data unavailable:', mailErr);
    }
    setData({ profile, credentials, deviceSessions, applications, storage, storageQuotaGb, planName, isAdmin });
  }

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void load()
      .catch((err: any) => { if (!cancelled) setError(err?.message || 'Could not load your account data.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [signedIn]);

  async function uploadPhoto(file: File) {
    setAvatarUploading(true);
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      await uploadAvatar(dataUrl);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not upload that photo.');
    } finally {
      setAvatarUploading(false);
    }
  }

  if (!signedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0D14] text-white">
        <div className="text-center">
          <h1 className="text-2xl font-semibold mb-6">Toowix Account</h1>
          <button
            onClick={() => void signInWithToowix()}
            className="px-6 py-3 rounded-lg bg-brand-600 hover:bg-brand-700 font-medium"
          >
            Sign in with Toowix
          </button>
        </div>
      </div>
    );
  }

  const name = data ? `${data.profile.firstName || ''} ${data.profile.lastName || ''}`.trim() || data.profile.username : '';
  const email = data?.profile.email || '';
  const devicesSignedIn = data?.deviceSessions.length ?? 0;
  const passwordCred = data?.credentials.find((c) => c.type === 'password');
  const otpCred = data?.credentials.find((c) => c.type === 'otp');
  const usedBytes = data?.storage?.totalStorageBytes ?? 0;
  const quotaGb = data?.storageQuotaGb ?? null;
  const usedPct = quotaGb ? Math.min(100, Math.round((usedBytes / (quotaGb * 1024 * 1024 * 1024)) * 100)) : null;
  const mailApp = data?.applications.find((a) => a.clientId === 'toowix-tenant-admin');
  const meetApp = data?.applications.find((a) => a.clientId === 'toowix-meet');

  return (
    <AccountShell name={name}>
          {loading && <p className="text-center text-slate-400 mb-6">Loading your account...</p>}
          {error && <p className="text-center text-red-400 mb-6">{error}</p>}

          <div className="flex flex-col items-center mb-12">
            <div className="relative">
              {data?.profile.attributes?.avatarUrl?.[0] ? (
                <img
                  src={data.profile.attributes.avatarUrl[0]}
                  alt="Profile"
                  className="w-36 h-36 rounded-full object-cover"
                />
              ) : (
                <div className="w-36 h-36 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-5xl font-semibold">
                  {initialsOf(name || '?')}
                </div>
              )}
              <label className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-white/10 border border-white/20 flex items-center justify-center cursor-pointer">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={avatarUploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void uploadPhoto(file);
                  }}
                />
                <Pencil className="w-4 h-4" />
              </label>
            </div>
            {avatarUploading && <p className="text-sm text-slate-400 mt-2">Uploading...</p>}
            <div className="mt-4 flex items-center gap-2">
              {data && (
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    data.isAdmin ? 'bg-brand-500/90' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {data.isAdmin ? 'Admin' : 'Member'}
                </span>
              )}
              {data?.planName && (
                <span className="px-3 py-1 rounded-full bg-pink-500/90 text-xs font-semibold">{data.planName}</span>
              )}
            </div>
            <h2 className="text-3xl font-semibold mt-4">{name || '—'}</h2>
            <p className="text-slate-400 text-lg">{email || '—'}</p>
            <div className="flex gap-3 mt-5 flex-wrap justify-center">
              {['My password', 'Devices', 'Password Manager', 'My Activity', 'Email'].map((label) => (
                <button key={label} className="px-5 py-2 rounded-full border border-white/15 text-sm text-slate-200 hover:bg-white/5">
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Security */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3 text-slate-300">
                <Shield className="w-4 h-4" /> <span className="text-sm">Security</span>
              </div>
              <h3 className="text-lg font-semibold mb-1">{otpCred ? 'Your account is secure' : 'Add 2-Step Verification'}</h3>
              <p className="text-sm text-slate-400 mb-5">
                2-Step Verification: {otpCred ? 'On' : 'Off'} · Password updated{' '}
                {passwordCred?.userCredentialMetadatas?.[0]
                  ? new Date(passwordCred.userCredentialMetadatas[0].credential.createdDate).toLocaleDateString()
                  : 'recently'}
              </p>
              <Link to="/security" className="inline-block px-5 py-2 rounded-full bg-pink-500/90 hover:bg-pink-500 text-sm font-medium">
                Security checkup
              </Link>
            </div>

            {/* Devices & Sessions */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3 text-slate-300">
                <Laptop className="w-4 h-4" /> <span className="text-sm">Devices & Sessions</span>
              </div>
              <h3 className="text-lg font-semibold mb-1">{devicesSignedIn} device{devicesSignedIn === 1 ? '' : 's'} signed in</h3>
              <p className="text-sm text-slate-400 mb-5">
                {data?.deviceSessions.slice(0, 2).map((d) => `${d.sessions[0]?.browser || d.device} · ${d.current ? 'Active now' : 'Active'}`).join(' · ') || '—'}
              </p>
              <Link to="/devices" className="inline-block px-5 py-2 rounded-full border border-white/15 text-sm hover:bg-white/5">
                Manage devices
              </Link>
            </div>

            {/* Storage */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3 text-slate-300">
                <Cloud className="w-4 h-4" /> <span className="text-sm">Storage</span>
              </div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-14 h-14 rounded-full border-4 border-brand-500 flex items-center justify-center text-xs font-semibold">
                  {usedPct !== null ? `${usedPct}%` : '—'}
                </div>
                <div>
                  <p className="font-semibold">
                    {formatBytes(usedBytes)} of {quotaGb ? `${quotaGb} GB` : '—'} used
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-400 mb-5">
                {usedPct !== null ? `${usedPct}% of ${quotaGb} GB total used across Toowix services` : 'Storage data unavailable'}
              </p>
              <Link to="/storage-billing" className="inline-block px-5 py-2 rounded-full border border-white/15 text-sm hover:bg-white/5">
                Manage storage
              </Link>
            </div>

            {/* Personal info */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3 text-slate-300">
                <User className="w-4 h-4" /> <span className="text-sm">Personal info</span>
              </div>
              <h3 className="text-lg font-semibold mb-1">Name, email, photo</h3>
              <p className="text-sm text-slate-400 mb-5">Manage your contact info, display name, and avatar visibility.</p>
              <Link to="/personal-info" className="inline-block px-5 py-2 rounded-full border border-white/15 text-sm hover:bg-white/5">
                Go to personal info
              </Link>
            </div>

            {/* Connected apps */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3 text-slate-300">
                <LayoutGrid className="w-4 h-4" /> <span className="text-sm">Connected apps</span>
              </div>
              <div className="flex gap-2 mb-4">
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">
                  Toowix Mail
                  <span className={mailApp ? 'text-emerald-400' : 'text-slate-500'}>{mailApp ? 'Connected' : 'Not connected'}</span>
                </span>
                <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-xs">
                  Toowix Meet
                  <span className={meetApp ? 'text-emerald-400' : 'text-slate-500'}>{meetApp ? 'Connected' : 'Not connected'}</span>
                </span>
              </div>
              <p className="text-sm text-slate-400 mb-5">
                {data?.applications.filter((a) => a.inUse).length ?? 0} apps have access to your Toowix account
              </p>
              <Link to="/connected-apps" className="inline-block px-5 py-2 rounded-full border border-white/15 text-sm hover:bg-white/5">
                Manage apps
              </Link>
            </div>

            {/* Privacy & activity */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-3 text-slate-300">
                <Lock className="w-4 h-4" /> <span className="text-sm">Privacy & activity</span>
              </div>
              <h3 className="text-lg font-semibold mb-1">Review your recent sign-in activity</h3>
              <p className="text-sm text-slate-400 mb-5">Check recent sign-ins, security alerts, and privacy history.</p>
              <Link to="/data-privacy" className="inline-block px-5 py-2 rounded-full border border-white/15 text-sm hover:bg-white/5">
                Review activity
              </Link>
            </div>
          </div>

          <p className="text-center text-sm text-slate-500 mt-12 flex items-center justify-center gap-2">
            <Shield className="w-4 h-4" /> Only you can see your settings... <a href="#" className="underline">Learn more</a>
          </p>
    </AccountShell>
  );
}
