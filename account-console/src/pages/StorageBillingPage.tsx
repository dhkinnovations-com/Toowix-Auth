import { useEffect, useState } from 'react';
import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { CreditCard, Trash2, ChevronRight, Receipt, Gift, HardDrive, ShieldCheck } from 'lucide-react';
import { getAccessToken, signInWithToowix } from '../lib/keycloakAuth';
import {
  getProfile, getTenantInfo, getStorageSummary, getPlans,
  getBillingSummary, getInvoices, getPaymentMethods, deletePaymentMethod, setDefaultPaymentMethod, redeemCoupon,
  getMyAccountRole,
  KeycloakProfile, StorageSummary, BillingSummary, Invoice, PaymentMethod,
} from '../lib/accountApi';
import { AccountShell } from '../components/AccountShell';
import { PageHeader, Button, Badge, NotAvailable, ErrorBanner, SignInPrompt, Modal } from '../components/ui';

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 GB';
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function formatPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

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

export function StorageBillingPage() {
  const signedIn = !!getAccessToken();
  const [profile, setProfile] = useState<KeycloakProfile | null>(null);
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [quotaGb, setQuotaGb] = useState<number | null>(null);
  const [planName, setPlanName] = useState<string | null>(null);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [mailUnavailable, setMailUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [showCoupon, setShowCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [showInvoices, setShowInvoices] = useState(false);
  const [busyPmId, setBusyPmId] = useState<string | null>(null);
  // null = still checking (render nothing yet, avoid a flash of billing content); false = a
  // confirmed non-admin, redirect away -- this is a Member page redirect, not a security
  // boundary, since Mail's billing endpoints already refuse non-Tenant-Admin accounts server-side.
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    void getMyAccountRole()
      .then((me) => setIsAdmin(me.role === 'TENANT_ADMIN' || me.role === 'SUPER_ADMIN'))
      .catch(() => setIsAdmin(true)); // fail open on a role-lookup error -- Mail's own endpoints still enforce this server-side
  }, [signedIn]);

  async function load() {
    setProfile(await getProfile());
    try {
      const tenant = await getTenantInfo();
      const planId = tenant.domain?.planId;
      const [storageSummary, plans, billingSummary, invoiceList, pmResult] = await Promise.all([
        getStorageSummary(), getPlans(), getBillingSummary(), getInvoices(), getPaymentMethods(),
      ]);
      setStorage(storageSummary);
      const plan = planId ? plans.find((p) => p.id === planId) : undefined;
      setQuotaGb(plan?.storageQuotaGb ?? null);
      setPlanName(tenant.domain?.planName ?? plan?.name ?? null);
      setBilling(billingSummary);
      setInvoices(invoiceList);
      setPaymentMethods(pmResult.paymentMethods);
      setMailUnavailable(false);
    } catch (err) {
      console.warn('[Account] Mail billing/storage unavailable:', err);
      setMailUnavailable(true);
    }
  }

  useEffect(() => {
    if (!signedIn) return;
    void load().catch((err) => setError(err?.message || 'Could not load storage & billing.'));
  }, [signedIn]);

  async function removeCard(id: string) {
    setBusyPmId(id);
    setError(null);
    try {
      await deletePaymentMethod(id);
      await load();
      setNotice('Card removed.');
    } catch (err: any) {
      setError(err?.message || 'Could not remove that card.');
    } finally {
      setBusyPmId(null);
    }
  }

  async function makeDefault(id: string) {
    setBusyPmId(id);
    setError(null);
    try {
      await setDefaultPaymentMethod(id);
      await load();
      setNotice('Default payment method updated.');
    } catch (err: any) {
      setError(err?.message || 'Could not set default card.');
    } finally {
      setBusyPmId(null);
    }
  }

  async function applyCoupon() {
    setCouponBusy(true);
    setCouponError(null);
    try {
      const result = await redeemCoupon(couponCode);
      setNotice(result.message || 'Coupon applied.');
      setCouponCode('');
      setShowCoupon(false);
      await load();
    } catch (err: any) {
      setCouponError(err?.message || 'Could not redeem that coupon.');
    } finally {
      setCouponBusy(false);
    }
  }

  if (!signedIn) {
    return <SignInPrompt onSignIn={() => void signInWithToowix()} />;
  }

  if (isAdmin === false) {
    return <Navigate to="/" replace />;
  }
  if (isAdmin === null) {
    return null;
  }

  const name = profile ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || profile.username : '';
  const usedBytes = storage?.totalStorageBytes ?? 0;
  const usedPct = quotaGb ? Math.min(100, Math.round((usedBytes / (quotaGb * 1024 * 1024 * 1024)) * 100)) : null;
  const freeBytes = quotaGb ? Math.max(0, quotaGb * 1024 * 1024 * 1024 - usedBytes) : null;

  return (
    <AccountShell name={name}>
      <PageHeader
        title="Storage & Billing"
        subtitle="Manage your account storage, subscription plans, and billing methods"
        description={
          mailUnavailable
            ? "This account isn't linked to a Toowix Mail tenant, so storage and billing data isn't available."
            : `You are currently on the ${planName || 'default'} plan. Track your storage usage, view payment details, or upgrade your plan.`
        }
      />
      {error && <ErrorBanner message={error} />}
      {notice && <p className="text-center text-emerald-400 mb-6 text-sm">{notice}</p>}

      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mb-6">
        {mailUnavailable ? (
          <p className="text-sm text-slate-500">Storage data unavailable.</p>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className="flex items-center gap-4 shrink-0">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                style={{ background: `conic-gradient(#8B5CF6 ${(usedPct ?? 0) * 3.6}deg, rgba(255,255,255,0.08) 0deg)` }}
              >
                <div className="w-12 h-12 rounded-full bg-[#0B0D14] flex items-center justify-center">{usedPct ?? '—'}%</div>
              </div>
              <div>
                <p className="text-2xl font-semibold">{formatBytes(usedBytes)}</p>
                <p className="text-sm text-slate-400">of {quotaGb ? `${quotaGb} GB` : '—'} used</p>
              </div>
            </div>
            <div className="flex-1">
              <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden mb-3 flex">
                <div className="h-full bg-brand-500" style={{ width: `${usedPct ?? 0}%` }} />
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-brand-500" /> Toowix Mail <span className="text-slate-400">{formatBytes(usedBytes)}</span></span>
                <span className="flex items-center gap-1.5 text-slate-500"><span className="w-2 h-2 rounded-full bg-white/20" /> Toowix Drive <NotAvailable label="Drive" /></span>
                <span className="flex items-center gap-1.5 text-slate-500"><span className="w-2 h-2 rounded-full bg-white/20" /> Meet & Recordings <NotAvailable label="Recordings" /></span>
                {freeBytes !== null && (
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-white/40" /> Free space <span className="text-slate-400">{formatBytes(freeBytes)} remaining</span></span>
                )}
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <NotAvailable label="Upgrading storage" />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1">Current Plan & Subscription</h2>
          <p className="text-sm text-slate-400 mb-2">Subscription plan</p>

          {mailUnavailable || !billing ? (
            <p className="text-sm text-slate-500 py-2">Billing data unavailable.</p>
          ) : (
            <>
              <div className="flex items-center gap-2 py-3 border-b border-white/5">
                <p className="text-base font-semibold">{planName || 'No plan'}</p>
                <Badge tone={billing.hasSubscription ? 'success' : 'neutral'}>
                  {billing.hasSubscription ? (billing.cancelAtPeriodEnd ? 'Cancels at period end' : billing.status || 'Active') : 'No active subscription'}
                </Badge>
              </div>
              {billing.currentPeriodEnd && (
                <div className="py-3 border-b border-white/5 text-sm text-slate-400">Renews {new Date(billing.currentPeriodEnd).toLocaleDateString()}</div>
              )}
              {billing.trialEnd && (
                <div className="py-3 border-b border-white/5 text-sm text-slate-400">Trial ends {new Date(billing.trialEnd).toLocaleDateString()}</div>
              )}
              <div className="py-3 border-b border-white/5 text-sm text-slate-400">Monthly total: {formatPaise(billing.totalMonthlyPaise)}</div>
              {billing.domains.map((d) => (
                <div key={d.domainId} className="py-3 border-b border-white/5 last:border-0 text-sm text-slate-400">
                  {d.domainName}: {d.planName || 'No plan'} · {formatPaise(d.monthlySubtotalPaise)}/mo
                </div>
              ))}
              <div className="flex gap-2 pt-3">
                <NotAvailable label="Plan comparison & upgrades" />
              </div>
            </>
          )}
        </div>

        <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-lg font-semibold mb-1 flex items-center gap-2"><CreditCard className="w-4 h-4" /> Payment & Billing</h2>
          <p className="text-sm text-slate-400 mb-2">Manage how you pay for premium Toowix services</p>

          {mailUnavailable ? (
            <p className="text-sm text-slate-500 py-2">Unavailable.</p>
          ) : (
            <>
              {paymentMethods.length === 0 && (
                <NavRow icon={<CreditCard className="w-4 h-4" />} title="No saved payment methods" description="Adding a new card isn't available yet." action={<NotAvailable label="Add card" />} />
              )}
              {paymentMethods.map((pm) => (
                <NavRow
                  key={pm.id}
                  icon={<CreditCard className="w-4 h-4" />}
                  title={`${pm.brand.toUpperCase()} ending in ${pm.last4}`}
                  description={`Expires ${pm.expMonth}/${pm.expYear}`}
                  action={
                    <div className="flex items-center gap-2">
                      {pm.isDefault && <Badge tone="success">Default</Badge>}
                      {!pm.isDefault && (
                        <Button onClick={() => void makeDefault(pm.id)} disabled={busyPmId === pm.id}>Make default</Button>
                      )}
                      <Button variant="danger" onClick={() => void removeCard(pm.id)} disabled={busyPmId === pm.id}>
                        <Trash2 className="w-3.5 h-3.5 inline mr-1" />Remove
                      </Button>
                    </div>
                  }
                />
              ))}

              <NavRow
                icon={<Receipt className="w-4 h-4" />}
                title="Billing & invoice history"
                description={`${invoices.length} invoice${invoices.length === 1 ? '' : 's'} on file`}
                onClick={() => setShowInvoices((v) => !v)}
              />
              {showInvoices && (
                <div className="pl-7 pb-2">
                  {invoices.length === 0 ? (
                    <p className="text-sm text-slate-500 py-2">No invoices yet.</p>
                  ) : (
                    invoices.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between py-2 text-sm">
                        <span className="text-slate-300">{inv.createdAt ? new Date(inv.createdAt).toLocaleDateString() : inv.id}</span>
                        <span className="text-slate-400">{formatPaise(inv.amountPaid)} {inv.currency.toUpperCase()} · {inv.status}</span>
                        {inv.hostedInvoiceUrl && <a href={inv.hostedInvoiceUrl} target="_blank" rel="noreferrer" className="text-brand-400 underline">View</a>}
                      </div>
                    ))
                  )}
                </div>
              )}

              <NavRow
                icon={<Gift className="w-4 h-4" />}
                title="Redeem promo code or gift card"
                description="Apply a coupon to your subscription"
                onClick={() => { setCouponError(null); setShowCoupon(true); }}
              />
            </>
          )}
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mt-6">
        <h2 className="text-lg font-semibold mb-1">Storage tips & management tools</h2>
        <p className="text-sm text-slate-400 mb-2">Storage management tools</p>

        <NavRow
          icon={<HardDrive className="w-4 h-4" />}
          title="Toowix Storage Manager"
          description="Review and delete large files, spam emails, and deleted items to free up space."
          action={<NotAvailable label="Storage manager" />}
        />
      </div>

      <p className="text-center text-sm text-slate-500 mt-8 flex items-center justify-center gap-2">
        <ShieldCheck className="w-4 h-4" /> Your payment and billing details are protected with industry-standard encryption.
      </p>

      {showCoupon && (
        <Modal title="Redeem promo code or gift card" onClose={() => setShowCoupon(false)}>
          <p className="text-sm text-slate-400 mb-4">
            Coupons add bonus days to your free trial. Enter the code exactly as it was given to you.
          </p>
          <input
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
            placeholder="Coupon code"
            autoFocus
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 mb-3"
          />
          {couponError && <p className="text-sm text-red-400 mb-3">{couponError}</p>}
          <div className="flex gap-2">
            <Button variant="solid" onClick={() => void applyCoupon()} disabled={couponBusy || !couponCode}>
              {couponBusy ? 'Applying...' : 'Apply'}
            </Button>
            <Button onClick={() => setShowCoupon(false)}>Cancel</Button>
          </div>
        </Modal>
      )}
    </AccountShell>
  );
}
