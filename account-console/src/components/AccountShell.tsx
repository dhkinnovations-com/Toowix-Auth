import { ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, HelpCircle, Bell, Grid3x3, Home, User, Database, Lock, Laptop, Cloud, LayoutGrid } from 'lucide-react';
import { getBillingSummary, getDeviceSessions, getProfile, getMyAccountRole } from '../lib/accountApi';

const NAV_ITEMS = [
  { label: 'Overview', icon: Home, path: '/' },
  { label: 'Personal Info', icon: User, path: '/personal-info' },
  { label: 'Data & Privacy', icon: Database, path: '/data-privacy' },
  { label: 'Security & Login', icon: Lock, path: '/security', dot: true },
  { label: 'Devices & Active Sessions', icon: Laptop, path: '/devices' },
  // Organisation billing is an Admin-only concern -- filtered out for Members below.
  { label: 'Storage & Billing', icon: Cloud, path: '/storage-billing', adminOnly: true },
  { label: 'Connected Apps', icon: LayoutGrid, path: '/connected-apps' },
];

const SUPPORT_EMAIL = 'support@toowix.com';

const TOOWIX_APPS = [
  { label: 'Mail', url: 'https://admin.toowix.com', logo: '/mail-logo.svg' },
  { label: 'Meet', url: 'https://talk.toowix.com', logo: '/meet-logo.svg' },
];

export function initialsOf(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function useOutsideClick(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onOutside]);
  return ref;
}

function HeaderMenu({ trigger, open, onToggle, children }: {
  trigger: ReactNode; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  const ref = useOutsideClick(() => { if (open) onToggle(); });
  return (
    <div className="relative" ref={ref}>
      <button onClick={onToggle} className="text-slate-400 hover:text-white">{trigger}</button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-[#13151f] border border-white/10 rounded-2xl shadow-xl p-2 z-50">
          {children}
        </div>
      )}
    </div>
  );
}

interface HeaderNotice { id: string; text: string; }

function buildNotifications(
  billing: Awaited<ReturnType<typeof getBillingSummary>> | null,
  otherDeviceCount: number
): HeaderNotice[] {
  const notices: HeaderNotice[] = [];
  if (billing?.trialEnd) {
    const days = Math.ceil((new Date(billing.trialEnd).getTime() - Date.now()) / 86400000);
    if (days >= 0 && days <= 7) {
      notices.push({ id: 'trial', text: `Your free trial ends in ${days} day${days === 1 ? '' : 's'}.` });
    }
  }
  if (billing?.cancelAtPeriodEnd && billing.currentPeriodEnd) {
    notices.push({ id: 'cancel', text: `Your subscription will cancel on ${new Date(billing.currentPeriodEnd).toLocaleDateString()}.` });
  }
  if (otherDeviceCount >= 4) {
    notices.push({ id: 'devices', text: `You're signed in on ${otherDeviceCount + 1} devices. Review your sessions.` });
  }
  return notices;
}

export function AccountShell({ name, children }: { name: string; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState<'help' | 'bell' | 'apps' | null>(null);
  const [notices, setNotices] = useState<HeaderNotice[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(true); // default true so nav doesn't flicker-hide before the role loads
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useOutsideClick(() => setSearchOpen(false));

  useEffect(() => {
    void (async () => {
      try {
        const [billing, devices] = await Promise.all([getBillingSummary(), getDeviceSessions()]);
        const otherDeviceCount = devices.flatMap((d) => d.sessions).filter((s) => !s.current).length;
        setNotices(buildNotifications(billing, otherDeviceCount));
      } catch {
        // Mail billing/device data isn't always available (e.g. account not linked to a tenant) --
        // just show no notifications rather than erroring the whole header.
      }
    })();
    void getProfile().then((p) => setAvatarUrl(p.attributes?.avatarUrl?.[0] || null)).catch(() => {});
    void getMyAccountRole()
      .then((me) => setIsAdmin(me.role === 'TENANT_ADMIN' || me.role === 'SUPER_ADMIN'))
      .catch(() => {});
  }, []);

  const navItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const searchMatches = searchQuery.trim()
    ? navItems.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : [];

  function goToMatch(path: string) {
    navigate(path);
    setSearchQuery('');
    setSearchOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#0B0D14] text-white">
      <header className="h-16 flex items-center justify-between px-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <img src="/toowix-logo.svg" alt="Toowix" className="w-7 h-7" />
          <span className="text-lg font-semibold">Account</span>
        </div>
        <div className="flex-1 max-w-md mx-8 relative" ref={searchRef}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            placeholder="Search Account"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setSearchOpen(true); }}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={(e) => { if (e.key === 'Enter' && searchMatches[0]) goToMatch(searchMatches[0].path); }}
            className="w-full bg-white/5 border border-white/10 rounded-full pl-10 pr-4 py-2 text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          {searchOpen && searchQuery.trim() && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-[#13151f] border border-white/10 rounded-2xl shadow-xl p-2 z-50">
              {searchMatches.length === 0 ? (
                <p className="px-3 py-2 text-sm text-slate-500">No matching settings.</p>
              ) : (
                searchMatches.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => goToMatch(item.path)}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/5 text-left"
                  >
                    <item.icon className="w-4 h-4 text-slate-400" /> {item.label}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-4">
          <HeaderMenu
            trigger={<HelpCircle className="w-5 h-5" />}
            open={openMenu === 'help'}
            onToggle={() => setOpenMenu((m) => (m === 'help' ? null : 'help'))}
          >
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              onClick={() => setOpenMenu(null)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/5"
            >
              Email {SUPPORT_EMAIL}
            </a>
          </HeaderMenu>

          <HeaderMenu
            trigger={
              <span className="relative inline-flex">
                <Bell className="w-5 h-5" />
                {notices.length > 0 && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-pink-500" />}
              </span>
            }
            open={openMenu === 'bell'}
            onToggle={() => setOpenMenu((m) => (m === 'bell' ? null : 'bell'))}
          >
            {notices.length === 0 ? (
              <p className="px-3 py-2 text-sm text-slate-500">No new notifications.</p>
            ) : (
              notices.map((n) => (
                <p key={n.id} className="px-3 py-2 text-sm text-slate-200 border-b border-white/5 last:border-0">{n.text}</p>
              ))
            )}
          </HeaderMenu>

          <HeaderMenu
            trigger={<Grid3x3 className="w-5 h-5" />}
            open={openMenu === 'apps'}
            onToggle={() => setOpenMenu((m) => (m === 'apps' ? null : 'apps'))}
          >
            {TOOWIX_APPS.map((app) => (
              <a
                key={app.label}
                href={app.url}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-white/5"
              >
                <img src={app.logo} alt="" className="w-4 h-4" /> {app.label}
              </a>
            ))}
          </HeaderMenu>

          {avatarUrl ? (
            <img src={avatarUrl} alt="Profile" className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center text-sm font-semibold">
              {initialsOf(name || 'T')}
            </div>
          )}
        </div>
      </header>

      <div className="flex">
        <nav className="w-64 shrink-0 p-4 space-y-1">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.label}
                to={item.path}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm ${
                  active ? 'bg-brand-600/20 text-brand-400 font-medium' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-3">
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.dot && <span className="w-2 h-2 rounded-full bg-emerald-400" />}
              </Link>
            );
          })}
        </nav>

        <main className="flex-1 px-8 py-10 min-w-0">
          <div className="w-full">{children}</div>
        </main>
      </div>
    </div>
  );
}
