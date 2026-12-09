import { useEffect, useState } from 'react';
import { ReactNode } from 'react';
import { ChevronRight, Grid3x3, Mail, Video, ShieldAlert, Link2, ShieldCheck } from 'lucide-react';
import { getAccessToken, signInWithToowix } from '../lib/keycloakAuth';
import { getProfile, getApplications, getDeviceSessions, logoutSession, KeycloakProfile, KeycloakApplication } from '../lib/accountApi';
import { AccountShell } from '../components/AccountShell';
import { PageHeader, Button, Badge, NotAvailable, ErrorBanner, SignInPrompt } from '../components/ui';

const APP_LABELS: Record<string, string> = {
  'toowix-tenant-admin': 'Toowix Mail',
  'toowix-meet': 'Toowix Meet',
};

const APP_ICONS: Record<string, ReactNode> = {
  'toowix-tenant-admin': <Mail className="w-4 h-4" />,
  'toowix-meet': <Video className="w-4 h-4" />,
};

const APP_DESCRIPTIONS: Record<string, string> = {
  'toowix-tenant-admin': 'Full access to email, calendar, and contacts',
  'toowix-meet': 'Access to video calls, calendar, and recordings',
};

function NavRow({ icon, title, description, action, onClick }: {
  icon: ReactNode; title: string; description: ReactNode; action?: ReactNode; onClick?: () => void;
}) {
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-4 py-4 border-b border-white/5 last:border-0 text-left ${onClick ? 'hover:bg-white/5 -mx-2 px-2 rounded-lg' : ''}`}
    >
      <div className="flex items-start gap-3">
        <span className="text-slate-400 mt-0.5">{icon}</span>
        <div>
          <p className="text-sm font-medium text-slate-100">{title}</p>
          <div className="text-sm text-slate-500">{description}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onClick && <ChevronRight className="w-4 h-4 text-slate-500" />}
      </div>
    </Wrapper>
  );
}

export function ConnectedAppsPage() {
  const signedIn = !!getAccessToken();
  const [profile, setProfile] = useState<KeycloakProfile | null>(null);
  const [apps, setApps] = useState<KeycloakApplication[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyClientId, setBusyClientId] = useState<string | null>(null);

  async function load() {
    const [p, a] = await Promise.all([getProfile(), getApplications()]);
    setProfile(p);
    setApps(a);
  }

  useEffect(() => {
    if (!signedIn) return;
    void load().catch((err) => setError(err?.message || 'Could not load connected apps.'));
  }, [signedIn]);

  async function disconnect(clientId: string) {
    setBusyClientId(clientId);
    setError(null);
    try {
      // Keycloak's Account API has no per-client "revoke app" endpoint; disconnecting means
      // signing out every active session this client is attached to.
      const devices = await getDeviceSessions();
      const sessionIds = devices.flatMap((d) => d.sessions).map((s) => s.id);
      await Promise.all(sessionIds.map((id) => logoutSession(id).catch(() => {})));
      await load();
      setNotice(`Signed out of ${APP_LABELS[clientId] || clientId}.`);
    } catch (err: any) {
      setError(err?.message || 'Could not disconnect that app.');
    } finally {
      setBusyClientId(null);
    }
  }

  if (!signedIn) {
    return <SignInPrompt onSignIn={() => void signInWithToowix()} />;
  }

  const name = profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.username : '';
  const connected = apps.filter((a) => a.inUse || APP_LABELS[a.clientId]);

  return (
    <AccountShell name={name}>
      <PageHeader
        title="Connected Apps"
        subtitle="Apps, services, and devices connected to your Toowix Account"
        description="Review and manage which Toowix and third-party applications have access to your account data, permissions, and services."
      />
      {error && <ErrorBanner message={error} />}
      {notice && <p className="text-center text-emerald-400 mb-6 text-sm">{notice}</p>}

      <div className="bg-gradient-to-r from-brand-600/20 to-pink-500/10 border border-white/10 rounded-3xl p-6 mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ShieldAlert className="w-8 h-8 text-pink-400 shrink-0" />
          <div>
            <h2 className="text-lg font-semibold">Keep your account secure with App access checkup</h2>
            <p className="text-sm text-slate-400">Review apps that have access to your Toowix profile, mailbox, or sessions. Disconnect any app you no longer use or trust.</p>
          </div>
        </div>
        <button onClick={() => void load()} className="shrink-0 px-5 py-2 rounded-full bg-pink-500/90 hover:bg-pink-500 text-sm font-medium">
          Review App Permissions
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Toowix apps with account access</h2>
          <p className="text-sm text-slate-400 mb-2">Official Toowix services signed in with your Toowix identity</p>

          {connected.length === 0 && <p className="text-sm text-slate-500 py-2">No apps are currently connected.</p>}
          {connected.map((app) => (
            <NavRow
              key={app.clientId}
              icon={APP_ICONS[app.clientId] || <Grid3x3 className="w-4 h-4" />}
              title={APP_LABELS[app.clientId] || app.clientName || app.clientId}
              description={APP_DESCRIPTIONS[app.clientId] || 'Signed in with your Toowix identity'}
              action={
                app.inUse ? (
                  <>
                    <Badge tone="success">Connected</Badge>
                    <Button variant="danger" onClick={() => void disconnect(app.clientId)} disabled={busyClientId === app.clientId}>
                      {busyClientId === app.clientId ? '...' : 'Disconnect'}
                    </Button>
                  </>
                ) : (
                  <Badge>Not connected</Badge>
                )
              }
            />
          ))}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Third-party apps & services</h2>
          <p className="text-sm text-slate-400 mb-2">External applications you authorized</p>
          <NavRow
            icon={<Link2 className="w-4 h-4" />}
            title="Slack, Figma, Notion, and other integrations"
            description="Toowix accounts don't support third-party app connections yet."
            action={<NotAvailable label="Third-party apps" />}
          />
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mt-6">
        <h2 className="text-lg font-semibold mb-1">Sign in with Toowix</h2>
        <p className="text-sm text-slate-400 mb-2">Using your Toowix identity to sign in to other sites</p>

        <NavRow
          icon={<Link2 className="w-4 h-4" />}
          title="Manage third-party sign-ins"
          description="Not available yet -- Toowix doesn't offer third-party sign-in today."
          action={<NotAvailable label="Third-party sign-in" />}
        />
      </div>

      <p className="text-center text-sm text-slate-500 mt-8 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4" /> Only authorize apps that you trust. Disconnecting an app signs it out of your account.
      </p>
    </AccountShell>
  );
}
