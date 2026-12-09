import { useEffect, useState } from 'react';
import { User, Check, X, Camera, ShieldCheck } from 'lucide-react';
import { getAccessToken, signInWithToowix } from '../lib/keycloakAuth';
import { getProfile, updateProfileName, updateProfileAttributes, getMailSecuritySettings, syncNameToMail, uploadAvatar, resizeImageToDataUrl, KeycloakProfile, MailSecuritySettings } from '../lib/accountApi';
import { AccountShell, initialsOf } from '../components/AccountShell';
import { PageHeader, IconEditButton, Badge, Button, ErrorBanner } from '../components/ui';

function Row({ label, value, action }: { label: string; value: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-white/5 last:border-0">
      <div>
        <p className="text-sm text-slate-400">{label}</p>
        <div className="text-slate-100 mt-0.5">{value}</div>
      </div>
      {action}
    </div>
  );
}

const GENDER_OPTIONS = ['', 'Female', 'Male', 'Non-binary', 'Prefer not to say'];


export function PersonalInfoPage() {
  const signedIn = !!getAccessToken();
  const [profile, setProfile] = useState<KeycloakProfile | null>(null);
  const [security, setSecurity] = useState<MailSecuritySettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingField, setEditingField] = useState<string | null>(null);
  const [fieldValue, setFieldValue] = useState('');
  const [fieldSaving, setFieldSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  async function load() {
    const p = await getProfile();
    setProfile(p);
    setFirstName(p.firstName || '');
    setLastName(p.lastName || '');
    try {
      setSecurity(await getMailSecuritySettings());
    } catch (err) {
      console.warn('[Account] Mail security settings unavailable:', err);
      setSecurity(null);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    void load().catch((err) => setError(err?.message || 'Could not load your profile.'));
  }, [signedIn]);

  async function save() {
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      await updateProfileName(profile, firstName, lastName);
      await load();
      setEditing(false);
      try {
        await syncNameToMail(`${firstName} ${lastName}`.trim());
      } catch (syncErr: any) {
        setError(`Name updated, but could not sync it to Mail yet: ${syncErr?.message || 'unknown error'}.`);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not save your name.');
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(file: File) {
    setAvatarUploading(true);
    setError(null);
    setNotice(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      await uploadAvatar(dataUrl);
      await load();
      setNotice('Profile photo updated.');
    } catch (err: any) {
      setError(err?.message || 'Could not upload that photo.');
    } finally {
      setAvatarUploading(false);
    }
  }

  function startEditField(key: string, currentValue: string) {
    setError(null);
    setNotice(null);
    setFieldValue(currentValue);
    setEditingField(key);
  }

  async function saveField(key: string) {
    if (!profile) return;
    setFieldSaving(true);
    setError(null);
    try {
      const updated = await updateProfileAttributes(profile, { [key]: fieldValue });
      setProfile(updated);
      setEditingField(null);
      setNotice('Saved.');
    } catch (err: any) {
      setError(err?.message || 'Could not save that field.');
    } finally {
      setFieldSaving(false);
    }
  }

  if (!signedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0D14] text-white">
        <Button variant="solid" onClick={() => void signInWithToowix()}>Sign in with Toowix</Button>
      </div>
    );
  }

  const name = profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.username : '';

  function attrRow(key: string, label: string, display: string, inputType: 'text' | 'date' | 'tel' | 'select' = 'text') {
    const value = profile?.attributes?.[key]?.[0] || '';
    if (editingField === key) {
      return (
        <div className="py-4 border-b border-white/5 last:border-0">
          <p className="text-sm text-slate-400 mb-2">{label}</p>
          <div className="flex gap-2">
            {inputType === 'select' ? (
              <select
                value={fieldValue}
                onChange={(e) => setFieldValue(e.target.value)}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {GENDER_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt || 'Not set'}</option>)}
              </select>
            ) : (
              <input
                type={inputType}
                value={fieldValue}
                onChange={(e) => setFieldValue(e.target.value)}
                placeholder={label}
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            )}
            <Button variant="solid" onClick={() => void saveField(key)} disabled={fieldSaving}>
              <Check className="w-3.5 h-3.5 inline mr-1" />{fieldSaving ? 'Saving...' : 'Save'}
            </Button>
            <Button onClick={() => setEditingField(null)} disabled={fieldSaving}><X className="w-3.5 h-3.5" /></Button>
          </div>
        </div>
      );
    }
    return (
      <Row
        label={label}
        value={value || `${display} not set`}
        action={<IconEditButton onClick={() => startEditField(key, value)} />}
      />
    );
  }

  return (
    <AccountShell name={name}>
      <PageHeader
        title="Personal info"
        subtitle="Info about you and your preferences across Toowix services"
        description="Manage your basic information, contact details, and preferences to customize your Toowix experience."
      />
      {error && <ErrorBanner message={error} />}
      {notice && <p className="text-center text-emerald-400 mb-6 text-sm">{notice}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Basic info -- wider left column */}
        <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-3xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <User className="w-4 h-4 text-slate-400" />
            <h2 className="text-lg font-semibold">Basic info</h2>
          </div>
          <p className="text-sm text-slate-400 mb-2">Some info may be visible to people using Toowix services.</p>

          <Row
            label="Profile photo"
            value={<p className="text-sm text-slate-500">{avatarUploading ? 'Uploading...' : 'A photo helps personalize your account'}</p>}
            action={
              <label className="relative cursor-pointer">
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
                {profile?.attributes?.avatarUrl?.[0] ? (
                  <img
                    src={profile.attributes.avatarUrl[0]}
                    alt="Profile"
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-xl font-semibold">
                    {initialsOf(name || '?')}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                  <Camera className="w-3 h-3" />
                </span>
              </label>
            }
          />

          {!editing ? (
            <Row
              label="Name"
              value={profile ? `${profile.firstName || '—'} ${profile.lastName || ''}`.trim() : 'Loading...'}
              action={<IconEditButton onClick={() => setEditing(true)} />}
            />
          ) : (
            <div className="py-4 border-b border-white/5">
              <p className="text-sm text-slate-400 mb-2">Name</p>
              <div className="flex gap-2 mb-3">
                <input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div className="flex gap-2">
                <Button variant="solid" onClick={() => void save()} disabled={saving}>
                  <Check className="w-3.5 h-3.5 inline mr-1" />{saving ? 'Saving...' : 'Save'}
                </Button>
                <Button onClick={() => setEditing(false)} disabled={saving}><X className="w-3.5 h-3.5 inline mr-1" />Cancel</Button>
              </div>
            </div>
          )}

          {attrRow('birthday', 'Birthday', 'Birthday', 'date')}
          {attrRow('gender', 'Gender', 'Gender', 'select')}
          {attrRow('pronouns', 'Pronouns', 'Pronouns', 'text')}
        </div>

        {/* Right column */}
        <div className="space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
            <h2 className="text-lg font-semibold mb-1">Contact info</h2>
            <p className="text-sm text-slate-400 mb-2">How people can reach you and how Toowix contacts you</p>

            <Row
              label="Email"
              value={
                <span className="flex items-center gap-2">
                  {security?.email || profile?.username || 'Loading...'} <Badge tone="success">Primary</Badge>
                </span>
              }
            />
            <Row
              label="Recovery email"
              value={security?.recoveryEmail || 'Not set'}
              action={<IconEditButton />}
            />
            {attrRow('phoneNumber', 'Phone number', 'Phone number', 'tel')}
          </div>

          <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
            <h2 className="text-lg font-semibold mb-1">Preferences</h2>
            <p className="text-sm text-slate-400 mb-2">Settings for language and display</p>

            <Row label="Display name" value={profile?.firstName || profile?.username || '—'} />
            {attrRow('language', 'Language', 'Language', 'text')}
          </div>
        </div>
      </div>

      <p className="text-center text-sm text-slate-500 mt-8 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4" /> Your personal info is protected and confidential. Only you can see most of this information.
      </p>
    </AccountShell>
  );
}
