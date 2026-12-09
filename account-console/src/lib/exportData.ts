import jsPDF from 'jspdf';
import {
  getProfile, getCredentials, getDeviceSessions, getApplications, getTenantInfo,
  getMailSecuritySettings, getBillingSummary,
} from './accountApi';

function fmtEpochSeconds(sec: number): string {
  return new Date(sec * 1000).toLocaleString();
}

function fmtIso(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : 'Not set';
}

export async function downloadAccountDataPdf(): Promise<void> {
  const [profile, credentials, devices, applications, tenant, security, billing] = await Promise.all([
    getProfile(),
    getCredentials().catch(() => []),
    getDeviceSessions().catch(() => []),
    getApplications().catch(() => []),
    getTenantInfo().catch(() => null),
    getMailSecuritySettings().catch(() => null),
    getBillingSummary().catch(() => null),
  ]);

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 48;
  let y = 56;

  function pageBreakIfNeeded(nextLineHeight = 16) {
    if (y + nextLineHeight > doc.internal.pageSize.getHeight() - 48) {
      doc.addPage();
      y = 56;
    }
  }

  function heading(text: string) {
    pageBreakIfNeeded(28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(text, marginX, y);
    y += 10;
    doc.setDrawColor(200);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 20;
  }

  function row(label: string, value: string) {
    pageBreakIfNeeded(16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(label, marginX, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value || 'Not set', marginX + 160, y, { maxWidth: pageWidth - marginX * 2 - 160 });
    y += 18;
  }

  function subheading(text: string) {
    pageBreakIfNeeded(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(text, marginX, y);
    y += 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('Your Toowix Account Data', marginX, y);
  y += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(120);
  doc.text(`Generated on ${new Date().toLocaleString()}`, marginX, y);
  doc.setTextColor(0);
  y += 34;

  heading('Personal Info');
  row('Username', profile.username);
  row('Email', profile.email);
  row('First name', profile.firstName || '');
  row('Last name', profile.lastName || '');
  row('Email verified', profile.emailVerified ? 'Yes' : 'No');
  const attrs = profile.attributes || {};
  for (const key of ['birthday', 'gender', 'pronouns', 'phoneNumber', 'language']) {
    if (attrs[key]?.[0]) row(key, attrs[key][0]);
  }
  y += 10;

  if (tenant) {
    heading('Organisation');
    row('Organisation name', tenant.name);
    row('Plan', tenant.domain?.planName || 'Not set');
    y += 10;
  }

  heading('Security');
  const credentialTypes = Array.from(new Set(credentials.map((c) => c.type)));
  row('Login methods', credentialTypes.length ? credentialTypes.join(', ') : 'Password');
  if (security) {
    row('Recovery email', security.recoveryEmail || 'Not set');
    row('2-Step Verification', security.twoFactorEnabled ? `On (${security.twoFactorMethod})` : 'Off');
    row('Backup codes remaining', String(security.remainingBackupCodes));
  }
  y += 10;

  heading('Devices & Sessions');
  if (devices.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('No recorded sessions.', marginX, y);
    y += 18;
  }
  for (const d of devices) {
    subheading(`${d.device || 'Device'} -- ${d.os} ${d.osVersion}${d.current ? ' (current)' : ''}`);
    for (const s of d.sessions) {
      row(s.browser, `${s.ipAddress} -- last active ${fmtEpochSeconds(s.lastAccess)}`);
    }
    y += 6;
  }
  y += 4;

  heading('Connected Apps');
  if (applications.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('No connected apps.', marginX, y);
    y += 18;
  }
  for (const app of applications) {
    row(app.clientName || app.clientId, app.inUse ? 'Connected' : 'Not connected');
  }
  y += 10;

  if (billing) {
    heading('Billing');
    row('Subscription status', billing.status || 'None');
    row('Current period ends', fmtIso(billing.currentPeriodEnd));
    row('Monthly total', `Rs ${(billing.totalMonthlyPaise / 100).toFixed(2)}`);
    for (const d of billing.domains) {
      row(d.domainName, `${d.planName || 'No plan'} -- Rs ${(d.monthlySubtotalPaise / 100).toFixed(2)}/mo`);
    }
  }

  doc.save(`toowix-account-data-${profile.username}.pdf`);
}
