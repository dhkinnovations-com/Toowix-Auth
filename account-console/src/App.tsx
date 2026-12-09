import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { SilentCheckSsoPage } from './pages/SilentCheckSsoPage';
import { OverviewPage } from './pages/OverviewPage';
import { PersonalInfoPage } from './pages/PersonalInfoPage';
import { DataPrivacyPage } from './pages/DataPrivacyPage';
import { SecurityLoginPage } from './pages/SecurityLoginPage';
import { DevicesSessionsPage } from './pages/DevicesSessionsPage';
import { StorageBillingPage } from './pages/StorageBillingPage';
import { ConnectedAppsPage } from './pages/ConnectedAppsPage';
import { getAccessToken, attemptSilentSignIn } from './lib/keycloakAuth';

// Paths that handle their own auth handshake and must never be held behind the silent-recovery gate.
const SKIP_BOOT_GATE_PATHS = ['/auth/callback', '/silent-check-sso'];

export default function App() {
  const [booting, setBooting] = useState(
    () => !getAccessToken() && !SKIP_BOOT_GATE_PATHS.includes(window.location.pathname)
  );

  useEffect(() => {
    if (!booting) return;
    void attemptSilentSignIn().finally(() => setBooting(false));
  }, [booting]);

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0D14] text-slate-400 text-sm">
        Loading your account...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route path="/silent-check-sso" element={<SilentCheckSsoPage />} />
      <Route path="/" element={<OverviewPage />} />
      <Route path="/personal-info" element={<PersonalInfoPage />} />
      <Route path="/data-privacy" element={<DataPrivacyPage />} />
      <Route path="/security" element={<SecurityLoginPage />} />
      <Route path="/devices" element={<DevicesSessionsPage />} />
      <Route path="/storage-billing" element={<StorageBillingPage />} />
      <Route path="/connected-apps" element={<ConnectedAppsPage />} />
      <Route path="*" element={<OverviewPage />} />
    </Routes>
  );
}
