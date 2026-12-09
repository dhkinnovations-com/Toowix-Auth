import { useEffect, useState } from 'react';
import { Laptop, Smartphone, LogOut, ShieldCheck } from 'lucide-react';
import { getAccessToken, signInWithToowix } from '../lib/keycloakAuth';
import { getProfile, getDeviceSessions, logoutSession, logoutAllOtherSessions, KeycloakProfile, KeycloakDeviceSession, KeycloakSessionEntry } from '../lib/accountApi';
import { AccountShell } from '../components/AccountShell';
import { PageHeader, Button, Badge, ErrorBanner, SignInPrompt } from '../components/ui';

function deviceIcon(device: string) {
  return /mobile|android|iphone/i.test(device) ? Smartphone : Laptop;
}

type FlatSession = KeycloakSessionEntry & { os: string; osVersion: string; device: string };

function SessionCard({ session, isCurrent, onSignOut, busy }: {
  session: FlatSession; isCurrent: boolean; onSignOut?: () => void; busy?: boolean;
}) {
  const Icon = deviceIcon(session.device);
  return (
    <div className="flex items-start gap-3 py-4 border-b border-white/5 last:border-0">
      <Icon className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
      <div className="flex-1">
        <p className="text-sm font-medium text-slate-100">{session.device === 'Other' ? `${session.os} device` : session.device}</p>
        <p className="text-sm text-slate-400">
          {session.browser} · {session.os} {session.osVersion} · IP: {session.ipAddress}
        </p>
        <p className="text-sm text-slate-500">
          {isCurrent ? <span className="text-emerald-400">Active now</span> : `Last active ${new Date(session.lastAccess * 1000).toLocaleString()}`}
          {' '}· First sign-in: {new Date(session.started * 1000).toLocaleDateString()}
        </p>
      </div>
      {isCurrent ? (
        <Badge tone="success">This device</Badge>
      ) : (
        <Button onClick={onSignOut} disabled={busy}>{busy ? 'Signing out...' : 'Sign out of device'}</Button>
      )}
    </div>
  );
}

export function DevicesSessionsPage() {
  const signedIn = !!getAccessToken();
  const [profile, setProfile] = useState<KeycloakProfile | null>(null);
  const [devices, setDevices] = useState<KeycloakDeviceSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);

  async function load() {
    const [p, d] = await Promise.all([getProfile(), getDeviceSessions()]);
    setProfile(p);
    setDevices(d);
  }

  useEffect(() => {
    if (!signedIn) return;
    void load().catch((err) => setError(err?.message || 'Could not load device sessions.'));
  }, [signedIn]);

  async function signOutSession(sessionId: string) {
    setBusySessionId(sessionId);
    setError(null);
    try {
      await logoutSession(sessionId);
      await load();
      setNotice('Signed out of that device.');
    } catch (err: any) {
      setError(err?.message || 'Could not sign out that session.');
    } finally {
      setBusySessionId(null);
    }
  }

  async function signOutAllOthers() {
    setBusyAll(true);
    setError(null);
    try {
      await logoutAllOtherSessions();
      await load();
      setNotice('Signed out of all other sessions.');
    } catch (err: any) {
      setError(err?.message || 'Could not sign out other sessions.');
    } finally {
      setBusyAll(false);
    }
  }

  if (!signedIn) {
    return <SignInPrompt onSignIn={() => void signInWithToowix()} />;
  }

  const name = profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.username : '';
  const allSessions: FlatSession[] = devices.flatMap((d) => d.sessions.map((s) => ({ ...s, os: d.os, osVersion: d.osVersion, device: d.device })));
  const currentSession = allSessions.find((s) => s.current);
  const otherSessions = allSessions.filter((s) => !s.current).sort((a, b) => b.lastAccess - a.lastAccess);
  const totalDevices = allSessions.length;

  return (
    <AccountShell name={name}>
      <PageHeader
        title="Devices & Active Sessions"
        subtitle="Manage devices where you're signed in to your Toowix Account"
        description={`You are currently signed in on ${totalDevices} active device${totalDevices === 1 ? '' : 's'}. Sign out of any device you don't recognize.`}
      />
      {error && <ErrorBanner message={error} />}
      {notice && <p className="text-center text-emerald-400 mb-6 text-sm">{notice}</p>}

      <div className="bg-gradient-to-r from-brand-600/20 to-pink-500/10 border border-white/10 rounded-3xl p-6 mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Laptop className="w-8 h-8 text-brand-400 shrink-0" />
          <div>
            <h2 className="text-lg font-semibold">You're signed in on {totalDevices} device{totalDevices === 1 ? '' : 's'}</h2>
            <p className="text-sm text-slate-400">Review where you're signed in and manage device access. If you see an unfamiliar device, sign out immediately and change your password.</p>
          </div>
        </div>
        <Button variant="danger" onClick={() => void signOutAllOthers()} disabled={busyAll || otherSessions.length === 0}>
          <LogOut className="w-3.5 h-3.5 inline mr-1" />{busyAll ? 'Signing out...' : 'Sign out of all other sessions'}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Your current session</h2>
          <p className="text-sm text-slate-400 mb-2">Current device</p>
          {currentSession ? (
            <SessionCard session={currentSession} isCurrent />
          ) : (
            <p className="text-sm text-slate-500 py-2">Current session not found.</p>
          )}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Other active devices</h2>
          <p className="text-sm text-slate-400 mb-2">Signed in on other sessions and clients</p>
          {otherSessions.length === 0 && <p className="text-sm text-slate-500 py-2">No other active devices.</p>}
          {otherSessions.map((s) => (
            <SessionCard key={s.id} session={s} isCurrent={false} onSignOut={() => void signOutSession(s.id)} busy={busySessionId === s.id} />
          ))}
        </div>
      </div>

      <p className="text-center text-sm text-slate-500 mt-8 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4" /> Keep your devices secure. Only sign in on personal, trusted devices.
      </p>
    </AccountShell>
  );
}
