import { useEffect, useState } from 'react';
import { ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronRight, Check, X, KeyRound, ShieldCheck, Smartphone, Mail, KeySquare, Laptop, ShieldAlert, Copy, Download } from 'lucide-react';
import { getAccessToken, signInWithToowix, startConfigureOtp } from '../lib/keycloakAuth';
import {
  getProfile, getCredentials, getDeviceSessions, changePassword, syncPasswordToMail, getMailSecuritySettings,
  sendRecoveryEmailOtp, verifyRecoveryEmailOtp, removeRecoveryEmail, setTwoFactorMode, regenerateBackupCodes,
  deleteCredential,
  KeycloakProfile, KeycloakCredential, KeycloakDeviceSession, MailSecuritySettings,
} from '../lib/accountApi';
import { AccountShell } from '../components/AccountShell';
import { PageHeader, Button, Toggle, NotAvailable, Badge, ErrorBanner, SignInPrompt, IconEditButton, Modal } from '../components/ui';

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

export function SecurityLoginPage() {
  const signedIn = !!getAccessToken();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState<KeycloakProfile | null>(null);
  const [credentials, setCredentials] = useState<KeycloakCredential[]>([]);
  const [devices, setDevices] = useState<KeycloakDeviceSession[]>([]);
  const [security, setSecurity] = useState<MailSecuritySettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  const [changingPw, setChangingPw] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const [addingRecovery, setAddingRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryOtp, setRecoveryOtp] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'email' | 'otp'>('email');
  const [recoveryBusy, setRecoveryBusy] = useState(false);

  const [twoFaBusy, setTwoFaBusy] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [regenBusy, setRegenBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [addingPhone, setAddingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');

  async function load() {
    const [p, c, d] = await Promise.all([getProfile(), getCredentials(), getDeviceSessions()]);
    setProfile(p);
    setCredentials(c);
    setDevices(d);
    try {
      setSecurity(await getMailSecuritySettings());
    } catch (err) {
      console.warn('[Account] Mail security settings unavailable:', err);
      setSecurity(null);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    void load().catch((err) => setError(err?.message || 'Could not load security settings.'));
  }, [signedIn]);

  // Lands here after a round trip through Keycloak's hosted "Configure OTP" screen
  // (see startConfigureOtp / AuthCallbackPage) -- `otp` is `success` or `cancelled`.
  useEffect(() => {
    const otp = searchParams.get('otp');
    if (!otp) return;
    setNotice(otp === 'success' ? 'Authenticator app configured.' : 'Authenticator app setup was cancelled.');
    setSearchParams((p) => { p.delete('otp'); return p; }, { replace: true });
  }, [searchParams, setSearchParams]);

  async function savePassword() {
    setError(null);
    if (newPw !== confirmPw) {
      setError('New password and confirmation do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await changePassword(currentPw, newPw);
      setChangingPw(false);
      setCurrentPw(''); setNewPw(''); setConfirmPw('');
      setNotice('Password updated.');
      await load();
      // Keycloak's own password change above already succeeded and is the source of truth --
      // a failure here (e.g. Mail temporarily unreachable) must not look like the password
      // change itself failed, so this is reported as a soft warning, not a thrown error.
      try {
        await syncPasswordToMail(newPw);
      } catch (syncErr: any) {
        setNotice(null);
        setError(`Password updated, but could not sync it to Mail/Stalwart yet: ${syncErr?.message || 'unknown error'}. It will keep using your old mail password until this succeeds.`);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not change your password.');
    } finally {
      setPwSaving(false);
    }
  }

  async function submitRecoveryEmail() {
    setRecoveryBusy(true);
    setError(null);
    try {
      await sendRecoveryEmailOtp(recoveryEmail);
      setRecoveryStep('otp');
    } catch (err: any) {
      setError(err?.message || 'Could not send verification code.');
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function submitRecoveryOtp() {
    setRecoveryBusy(true);
    setError(null);
    try {
      await verifyRecoveryEmailOtp(recoveryOtp);
      setAddingRecovery(false);
      setRecoveryStep('email'); setRecoveryEmail(''); setRecoveryOtp('');
      setNotice('Recovery email added.');
      setSecurity(await getMailSecuritySettings());
    } catch (err: any) {
      setError(err?.message || 'Invalid or expired code.');
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function removeRecovery() {
    setError(null);
    try {
      await removeRecoveryEmail();
      setNotice('Recovery email removed.');
      setSecurity(await getMailSecuritySettings());
    } catch (err: any) {
      setError(err?.message || 'Could not remove recovery email.');
    }
  }

  async function toggleTwoFactor(on: boolean) {
    setTwoFaBusy(true);
    setError(null);
    try {
      const result = await setTwoFactorMode(on ? 'email' : 'disabled');
      if (result.backupCodes) setBackupCodes(result.backupCodes);
      setNotice(on ? '2-Step Verification turned on.' : '2-Step Verification turned off.');
      // The mode-change response omits email/recoveryEmail -- re-fetch the full settings object
      // instead of trusting it directly, so those fields don't disappear from the UI.
      setSecurity(await getMailSecuritySettings());
    } catch (err: any) {
      setError(err?.message || 'Could not update 2-Step Verification.');
    } finally {
      setTwoFaBusy(false);
    }
  }

  async function regenCodes() {
    setError(null);
    setRegenBusy(true);
    try {
      const result = await regenerateBackupCodes();
      setBackupCodes(result.backupCodes);
      setSecurity((s) => (s ? { ...s, remainingBackupCodes: result.remainingBackupCodes } : s));
    } catch (err: any) {
      setError(err?.message || 'Could not regenerate backup codes.');
    } finally {
      setRegenBusy(false);
    }
  }

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode((c) => (c === code ? null : c)), 1500);
  }

  async function copyAllCodes() {
    if (!backupCodes) return;
    await navigator.clipboard.writeText(backupCodes.join('\n'));
    setCopiedCode('__all__');
    setTimeout(() => setCopiedCode((c) => (c === '__all__' ? null : c)), 1500);
  }

  function downloadCodes() {
    if (!backupCodes) return;
    const body = `Toowix backup codes\nGenerated ${new Date().toLocaleString()}\nEach code can only be used once.\n\n${backupCodes.join('\n')}\n`;
    const blob = new Blob([body], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'toowix-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function removeAuthenticatorApp() {
    if (!otpCred) return;
    const credentialId = otpCred.userCredentialMetadatas?.[0]?.credential?.id;
    if (!credentialId) return;
    setOtpBusy(true);
    setError(null);
    try {
      await deleteCredential(credentialId);
      setNotice('Authenticator app removed.');
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not remove the authenticator app.');
    } finally {
      setOtpBusy(false);
    }
  }

  function saveRecoveryPhone() {
    setError('Recovery phone isn\'t available yet -- it needs SMS/OTP delivery infrastructure on the Mail backend, which doesn\'t exist yet.');
    setAddingPhone(false);
    setPhoneInput('');
  }

  if (!signedIn) {
    return <SignInPrompt onSignIn={() => void signInWithToowix()} />;
  }

  const name = profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.username : '';
  const passwordCred = credentials.find((c) => c.type === 'password');
  const otpCred = credentials.find((c) => c.type === 'otp');
  const twoFaOn = security?.twoFactorEnabled ?? false;
  const isSecure = twoFaOn && !!security?.recoveryEmail;

  const recentActivity = devices
    .flatMap((d) => d.sessions.map((s) => ({ ...s, os: d.os, osVersion: d.osVersion })))
    .sort((a, b) => b.lastAccess - a.lastAccess)
    .slice(0, 5);

  return (
    <AccountShell name={name}>
      <PageHeader
        title="Security & Login"
        subtitle="Settings and recommendations to help keep your account secure"
        description="Review recent security activity, update your login credentials, and manage verification methods."
      />
      {error && <ErrorBanner message={error} />}
      {notice && <p className="text-center text-emerald-400 mb-6 text-sm">{notice}</p>}

      <div className={`border border-white/10 rounded-3xl p-6 mb-6 flex items-center justify-between gap-4 ${isSecure ? 'bg-gradient-to-r from-emerald-600/15 to-brand-600/10' : 'bg-gradient-to-r from-brand-600/20 to-pink-500/10'}`}>
        <div className="flex items-center gap-4">
          {isSecure ? <ShieldCheck className="w-8 h-8 text-emerald-400 shrink-0" /> : <ShieldAlert className="w-8 h-8 text-pink-400 shrink-0" />}
          <div>
            <h2 className="text-lg font-semibold">{isSecure ? 'Your account is secure' : 'Finish securing your account'}</h2>
            <p className="text-sm text-slate-400">
              {isSecure
                ? '2-Step Verification is on, and a recovery email is set.'
                : `2-Step Verification is ${twoFaOn ? 'on' : 'off'}${security?.recoveryEmail ? '' : ', and no recovery email is set'}.`}
            </p>
          </div>
        </div>
        <button
          onClick={() => void load()}
          className="shrink-0 px-5 py-2 rounded-full bg-pink-500/90 hover:bg-pink-500 text-sm font-medium"
        >
          Refresh Security Checkup
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">How you sign in to Toowix</h2>
          <p className="text-sm text-slate-400 mb-2">Manage password and two-factor authentication</p>

          {!changingPw ? (
            <NavRow
              icon={<KeyRound className="w-4 h-4" />}
              title="Password"
              description={passwordCred?.userCredentialMetadatas?.[0]
                ? `Last changed ${new Date(passwordCred.userCredentialMetadatas[0].credential.createdDate).toLocaleDateString()}`
                : '—'}
              onClick={() => setChangingPw(true)}
            />
          ) : (
            <div className="py-4 border-b border-white/5 space-y-2">
              <p className="text-sm text-slate-200 mb-1">Change password</p>
              <input type="password" placeholder="Current password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <input type="password" placeholder="New password" value={newPw} onChange={(e) => setNewPw(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <input type="password" placeholder="Confirm new password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <div className="flex gap-2 pt-1">
                <Button variant="solid" onClick={() => void savePassword()} disabled={pwSaving}>
                  <Check className="w-3.5 h-3.5 inline mr-1" />{pwSaving ? 'Saving...' : 'Save password'}
                </Button>
                <Button onClick={() => setChangingPw(false)} disabled={pwSaving}><X className="w-3.5 h-3.5 inline mr-1" />Cancel</Button>
              </div>
            </div>
          )}

          <NavRow
            icon={<ShieldCheck className="w-4 h-4" />}
            title="2-Step Verification"
            description={security ? `${twoFaOn ? 'On' : 'Off'} · via ${security.twoFactorMethod || 'email'}` : otpCred ? 'On (Keycloak OTP)' : 'Unavailable'}
            action={security ? <Toggle checked={twoFaOn} onChange={toggleTwoFactor} disabled={twoFaBusy} /> : <NotAvailable label="2-Step Verification" />}
          />

          <NavRow
            icon={<Smartphone className="w-4 h-4" />}
            title="Authenticator app"
            description={otpCred ? 'An authenticator app can approve your sign-ins to Jitsi, Meet, and Account.' : 'Not set up -- add one to require a code from an app like Google Authenticator when signing in.'}
            action={
              otpCred
                ? <Button variant="danger" disabled={otpBusy} onClick={() => void removeAuthenticatorApp()}>{otpBusy ? 'Removing...' : 'Remove'}</Button>
                : <Button variant="solid" disabled={otpBusy} onClick={() => void startConfigureOtp()}>Set up</Button>
            }
          />
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Recovery & verification methods</h2>
          <p className="text-sm text-slate-400 mb-2">Ways Toowix can verify it's really you if you're locked out</p>

          {!addingPhone ? (
            <NavRow
              icon={<Smartphone className="w-4 h-4" />}
              title="Recovery phone"
              description="Not available yet -- this account doesn't have a recovery phone."
              action={
                <>
                  <NotAvailable label="Recovery phone" />
                  <IconEditButton label="Add recovery phone" onClick={() => setAddingPhone(true)} />
                </>
              }
            />
          ) : (
            <div className="py-4 border-b border-white/5 space-y-2">
              <input type="tel" placeholder="Phone number" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <div className="flex gap-2">
                <Button variant="solid" onClick={saveRecoveryPhone}>Save</Button>
                <Button onClick={() => { setAddingPhone(false); setPhoneInput(''); }}>Cancel</Button>
              </div>
            </div>
          )}

          {!addingRecovery ? (
            <NavRow
              icon={<Mail className="w-4 h-4" />}
              title="Recovery email"
              description={security?.recoveryEmail || 'Not set'}
              action={
                security?.recoveryEmail
                  ? <Button variant="danger" onClick={() => void removeRecovery()}>Remove</Button>
                  : <Button onClick={() => setAddingRecovery(true)}>Add</Button>
              }
            />
          ) : (
            <div className="py-4 border-b border-white/5 space-y-2">
              {recoveryStep === 'email' ? (
                <>
                  <input type="email" placeholder="Recovery email address" value={recoveryEmail} onChange={(e) => setRecoveryEmail(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                  <div className="flex gap-2">
                    <Button variant="solid" onClick={() => void submitRecoveryEmail()} disabled={recoveryBusy}>
                      {recoveryBusy ? 'Sending...' : 'Send verification code'}
                    </Button>
                    <Button onClick={() => setAddingRecovery(false)} disabled={recoveryBusy}>Cancel</Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-slate-400">Enter the code sent to {recoveryEmail}</p>
                  <input placeholder="6-digit code" value={recoveryOtp} onChange={(e) => setRecoveryOtp(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                  <div className="flex gap-2">
                    <Button variant="solid" onClick={() => void submitRecoveryOtp()} disabled={recoveryBusy}>
                      {recoveryBusy ? 'Verifying...' : 'Verify'}
                    </Button>
                    <Button onClick={() => { setAddingRecovery(false); setRecoveryStep('email'); }} disabled={recoveryBusy}>Cancel</Button>
                  </div>
                </>
              )}
            </div>
          )}

          <NavRow
            icon={<KeySquare className="w-4 h-4" />}
            title="Backup codes"
            description={security ? `${security.remainingBackupCodes} unused one-time codes` : 'Unavailable'}
            action={
              security ? (
                <>
                  <Badge tone={security.remainingBackupCodes > 0 ? 'success' : 'neutral'}>{security.remainingBackupCodes}</Badge>
                  <Button disabled={regenBusy} onClick={() => void regenCodes()}>{regenBusy ? 'Generating...' : 'Get codes'}</Button>
                </>
              ) : <NotAvailable label="Backup codes" />
            }
          />
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mt-6">
        <h2 className="text-lg font-semibold mb-1">Recent security activity</h2>
        <p className="text-sm text-slate-400 mb-2">Sourced from your active and recent Keycloak sessions</p>
        {recentActivity.length === 0 && <p className="text-sm text-slate-500 py-2">No recent activity.</p>}
        {recentActivity.map((s) => (
          <div key={s.id} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
            <div className="flex items-center gap-3">
              <Laptop className="w-4 h-4 text-slate-400" />
              <div>
                <p className="text-sm text-slate-100">{s.browser} on {s.os} {s.osVersion}</p>
                <p className="text-sm text-slate-500">{s.ipAddress}</p>
              </div>
            </div>
            <p className="text-sm text-slate-500">
              {new Date(s.lastAccess * 1000).toLocaleString()} {s.current && <span className="text-emerald-400">· Active now</span>}
            </p>
          </div>
        ))}
      </div>

      <p className="text-center text-sm text-slate-500 mt-8 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4" /> Toowix protects your account with industry-standard encryption and security protocols.
      </p>

      {backupCodes && (
        <Modal title="Your backup codes" onClose={() => setBackupCodes(null)}>
          <p className="text-sm text-slate-400 mb-4">
            Save these somewhere safe -- each code can only be used once. Generating new codes invalidates any old ones.
          </p>
          <div className="space-y-2 mb-4">
            {backupCodes.map((code) => (
              <div key={code} className="flex items-center justify-between bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                <span className="font-mono text-sm text-slate-200">{code}</span>
                <button
                  onClick={() => void copyCode(code)}
                  className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                >
                  <Copy className="w-3.5 h-3.5" /> {copiedCode === code ? 'Copied' : 'Copy'}
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="solid" onClick={() => void copyAllCodes()}>{copiedCode === '__all__' ? 'Copied all' : 'Copy all'}</Button>
            <Button onClick={downloadCodes}><Download className="w-3.5 h-3.5 inline mr-1" />Download .txt</Button>
            <Button onClick={() => setBackupCodes(null)}>Done</Button>
          </div>
        </Modal>
      )}
    </AccountShell>
  );
}
