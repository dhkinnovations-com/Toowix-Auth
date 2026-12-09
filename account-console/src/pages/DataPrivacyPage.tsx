import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Download, Trash2, ChevronRight, ChevronDown, ShieldAlert } from 'lucide-react';
import { getAccessToken, signInWithToowix } from '../lib/keycloakAuth';
import {
  getProfile, getDeviceSessions, getDeletionStatus, requestAccountDeletion, cancelAccountDeletion,
  confirmDeletionOrgName, initiateDeletionOtp, generateDeletionOtp, verifyDeletionOtp,
  KeycloakProfile, KeycloakDeviceSession, DeletionView, DeletionTimings,
} from '../lib/accountApi';
import { AccountShell } from '../components/AccountShell';
import { PageHeader, Toggle, Button, Badge, NotAvailable, ErrorBanner, SignInPrompt } from '../components/ui';
import { downloadAccountDataPdf } from '../lib/exportData';

function ToggleRow({ title, description, on }: { title: string; description: string; on: boolean | null }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
      <div className="pr-4">
        <p className="text-sm font-medium text-slate-100">{title}</p>
        <p className="text-sm text-slate-500">{description}</p>
      </div>
      {on === null ? <NotAvailable label="This setting" /> : <Toggle checked={on} onChange={() => {}} disabled />}
    </div>
  );
}

function NavRow({ icon, title, description, onClick, expanded }: {
  icon: React.ReactNode; title: string; description: string; onClick: () => void; expanded?: boolean;
}) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between gap-4 py-4 border-b border-white/5 last:border-0 text-left hover:bg-white/5 -mx-2 px-2 rounded-lg">
      <div className="flex items-start gap-3">
        <span className="text-slate-400 mt-0.5">{icon}</span>
        <div>
          <p className="text-sm font-medium text-slate-100">{title}</p>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
      </div>
      {expanded === undefined ? (
        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
      ) : expanded ? (
        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
      ) : (
        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
      )}
    </button>
  );
}

function fmtWait(target: string | null): string {
  if (!target) return '';
  const ms = new Date(target).getTime() - Date.now();
  if (ms <= 0) return 'now';
  const hours = Math.ceil(ms / (60 * 60 * 1000));
  if (hours < 24) return `in ${hours} hour${hours === 1 ? '' : 's'}`;
  return `in ${Math.ceil(hours / 24)} day${Math.ceil(hours / 24) === 1 ? '' : 's'} (${new Date(target).toLocaleString()})`;
}

export function DataPrivacyPage() {
  const navigate = useNavigate();
  const signedIn = !!getAccessToken();
  const [profile, setProfile] = useState<KeycloakProfile | null>(null);
  const [devices, setDevices] = useState<KeycloakDeviceSession[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [deletion, setDeletion] = useState<DeletionView | null>(null);
  const [timings, setTimings] = useState<DeletionTimings | null>(null);
  const [deletionUnavailable, setDeletionUnavailable] = useState(false);
  const [showDeletion, setShowDeletion] = useState(false);
  const [deletionBusy, setDeletionBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [orgNameInput, setOrgNameInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [exporting, setExporting] = useState(false);

  async function loadDeletion() {
    try {
      const result = await getDeletionStatus();
      setDeletion(result.deletion);
      setTimings(result.timings);
      setDeletionUnavailable(false);
    } catch (err) {
      console.warn('[Account] Deletion status unavailable:', err);
      setDeletionUnavailable(true);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    void Promise.all([getProfile(), getDeviceSessions()])
      .then(([p, d]) => { setProfile(p); setDevices(d); })
      .catch(() => {});
    void loadDeletion();
  }, [signedIn]);

  if (!signedIn) {
    return <SignInPrompt onSignIn={() => void signInWithToowix()} />;
  }

  const name = profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.username : '';

  async function runDeletionStep(fn: () => Promise<{ deletion: DeletionView }>) {
    setDeletionBusy(true);
    setError(null);
    try {
      const result = await fn();
      setDeletion(result.deletion);
    } catch (err: any) {
      setError(err?.message || 'That step failed.');
    } finally {
      setDeletionBusy(false);
    }
  }

  const deletionActive = !!deletion && deletion.stage !== 'completed' && deletion.stage !== 'cancelled';
  const deletionRowDescription = deletionUnavailable
    ? "Not available from this console yet -- contact your administrator."
    : deletionActive
      ? `In progress -- stage: ${deletion!.stage.replace(/_/g, ' ')}`
      : 'Permanently deletes your Toowix Mail organisation after a security timeline.';

  return (
    <AccountShell name={name}>
      <PageHeader
        title="Data & privacy"
        subtitle="Manage the data that helps customize your Toowix experience"
        description="Review what activity is saved, control your privacy preferences, and download or delete your data."
      />

      {notice && <p className="text-center text-emerald-400 mb-6 text-sm">{notice}</p>}
      {error && <ErrorBanner message={error} />}

      <div className="bg-gradient-to-r from-brand-600/20 to-pink-500/10 border border-white/10 rounded-3xl p-6 mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <ShieldAlert className="w-8 h-8 text-pink-400 shrink-0" />
          <div>
            <h2 className="text-lg font-semibold">Security Checkup</h2>
            <p className="text-sm text-slate-400">Review your password, 2-Step Verification, and recovery options.</p>
          </div>
        </div>
        <button
          onClick={() => navigate('/security')}
          className="shrink-0 px-5 py-2 rounded-full bg-pink-500/90 hover:bg-pink-500 text-sm font-medium"
        >
          Go to Security & Login
        </button>
      </div>

      <div className="mb-6">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Download or delete your data</h2>
          <p className="text-sm text-slate-400 mb-2">Get a copy of your data or remove services you no longer use</p>

          <NavRow
            icon={<Download className="w-4 h-4" />}
            title="Download your data"
            description={exporting ? 'Preparing your PDF...' : 'Get a PDF of your profile, security, devices, and billing info.'}
            onClick={() => {
              if (exporting) return;
              setExporting(true);
              setError(null);
              downloadAccountDataPdf()
                .then(() => setNotice('Your data was downloaded as a PDF.'))
                .catch((err: any) => setError(err?.message || 'Could not generate your data export.'))
                .finally(() => setExporting(false));
            }}
          />
          <NavRow
            icon={<Trash2 className="w-4 h-4" />}
            title="Delete your Toowix Account"
            description={deletionRowDescription}
            onClick={() => (deletionUnavailable ? setNotice('Account deletion is not available for this account.') : setShowDeletion((v) => !v))}
            expanded={deletionUnavailable ? undefined : showDeletion}
          />

          {!deletionUnavailable && showDeletion && (
            <div className="pl-2 pb-2 pt-2 space-y-4">
              {!deletionActive && (
                <div className="bg-red-950/30 border border-red-500/20 rounded-xl p-4">
                  <p className="text-sm text-slate-300 mb-3">
                    This permanently deletes your Toowix Mail organisation and all its data. It takes
                    {timings ? ` ${timings.suspensionDays} days + ${timings.otpWaitHours} hours` : ' several days'} of
                    mandatory waiting (name confirmation, then an emailed code) before anything is actually deleted,
                    and you can cancel at any point until the final code is entered.
                  </p>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why are you leaving? (optional)"
                    rows={2}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <Button variant="danger" disabled={deletionBusy} onClick={() => void runDeletionStep(() => requestAccountDeletion(reason || undefined))}>
                    {deletionBusy ? 'Starting...' : 'Start deletion request'}
                  </Button>
                </div>
              )}

              {deletionActive && deletion && (
                <div className="bg-red-950/30 border border-red-500/20 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{deletion.stage.replace(/_/g, ' ')}</Badge>
                    {deletion.initiatedAt && <span className="text-xs text-slate-500">started {new Date(deletion.initiatedAt).toLocaleDateString()}</span>}
                  </div>

                  {deletion.nextAction === 'confirm_name' && (
                    <>
                      <p className="text-sm text-slate-300">
                        Type the exact organisation name <span className="font-mono text-slate-100">{deletion.organisationName}</span> to confirm
                        and suspend this organisation.
                      </p>
                      <input
                        value={orgNameInput}
                        onChange={(e) => setOrgNameInput(e.target.value)}
                        placeholder="Organisation name"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                      <Button variant="danger" disabled={deletionBusy || !orgNameInput} onClick={() => void runDeletionStep(() => confirmDeletionOrgName(orgNameInput))}>
                        {deletionBusy ? 'Confirming...' : 'Confirm name & suspend organisation'}
                      </Button>
                    </>
                  )}

                  {deletion.nextAction === 'initiate_otp' && (
                    <>
                      <p className="text-sm text-slate-300">
                        Your organisation is suspended. You can request the final verification step {fmtWait(deletion.nextActionAvailableAt)}.
                      </p>
                      <Button
                        variant="danger"
                        disabled={deletionBusy || !!(deletion.nextActionAvailableAt && new Date(deletion.nextActionAvailableAt) > new Date())}
                        onClick={() => void runDeletionStep(initiateDeletionOtp)}
                      >
                        {deletionBusy ? 'Requesting...' : 'Request final verification'}
                      </Button>
                    </>
                  )}

                  {deletion.nextAction === 'generate_final_otp' && (
                    <>
                      <p className="text-sm text-slate-300">
                        The final code can be emailed to you {fmtWait(deletion.nextActionAvailableAt)}.
                      </p>
                      <Button
                        variant="danger"
                        disabled={deletionBusy || !!(deletion.nextActionAvailableAt && new Date(deletion.nextActionAvailableAt) > new Date())}
                        onClick={() => void runDeletionStep(generateDeletionOtp)}
                      >
                        {deletionBusy ? 'Sending...' : 'Email me the final code'}
                      </Button>
                    </>
                  )}

                  {deletion.nextAction === 'verify_final_otp' && (
                    <>
                      <p className="text-sm text-slate-300">
                        Enter the 6-digit code sent to your email
                        {deletion.finalOtpExpiresAt && ` (expires ${new Date(deletion.finalOtpExpiresAt).toLocaleTimeString()})`}.
                        Entering it correctly deletes your organisation immediately and permanently.
                      </p>
                      <input
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="6-digit code"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                      <Button variant="danger" disabled={deletionBusy || otpCode.length !== 6} onClick={() => void runDeletionStep(() => verifyDeletionOtp(otpCode))}>
                        {deletionBusy ? 'Verifying...' : 'Verify & permanently delete'}
                      </Button>
                    </>
                  )}

                  <Button disabled={deletionBusy} onClick={() => void runDeletionStep(cancelAccountDeletion)}>
                    {deletionBusy ? 'Cancelling...' : 'Cancel deletion'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mb-6">
        <h2 className="text-lg font-semibold mb-1">Personalized experiences</h2>
        <p className="text-sm text-slate-400 mb-2">Manage how Toowix uses your info to customize recommendations</p>

        <ToggleRow title="Ad settings" description="Toowix does not show personalized ads based on your activity." on={false} />
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-lg font-semibold">Recent sign-in activity</h2>
        </div>
        <p className="text-sm text-slate-400 mb-2">Sourced from your active and recent Keycloak sessions.</p>
        {devices.length === 0 && <p className="text-sm text-slate-500 py-2">No recent activity.</p>}
        {devices
          .flatMap((d) => d.sessions.map((s) => ({ ...s, os: d.os, osVersion: d.osVersion })))
          .sort((a, b) => b.lastAccess - a.lastAccess)
          .slice(0, 10)
          .map((s) => (
            <div key={s.id} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
              <p className="text-sm text-slate-200">{s.browser} on {s.os} {s.osVersion}</p>
              <p className="text-sm text-slate-500">{s.ipAddress} · {new Date(s.lastAccess * 1000).toLocaleString()}</p>
            </div>
          ))}
      </div>

      <p className="text-center text-sm text-slate-500 mt-8 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4" /> Your privacy controls are personal.
      </p>
    </AccountShell>
  );
}
