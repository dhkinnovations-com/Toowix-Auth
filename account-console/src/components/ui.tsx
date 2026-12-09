import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, Pencil, X } from 'lucide-react';

export function Section({ title, icon, children, description }: { title: string; icon?: ReactNode; description?: string; children: ReactNode }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-5">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {description && <p className="text-sm text-slate-400 mb-4">{description}</p>}
      <div className={description ? '' : 'mt-4'}>{children}</div>
    </div>
  );
}

export function PageHeader({ title, subtitle, description }: { title: string; subtitle?: string; description?: string }) {
  return (
    <div className="mb-8">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-brand-400 hover:underline mb-4">
        <ChevronLeft className="w-4 h-4" /> Account
      </Link>
      <h1 className="text-3xl font-semibold">{title}</h1>
      {subtitle && <p className="text-slate-400 mt-1">{subtitle}</p>}
      {description && <p className="text-slate-500 text-sm mt-3 max-w-2xl">{description}</p>}
    </div>
  );
}

export function IconEditButton({ onClick, label = 'Edit' }: { onClick?: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10"
    >
      <Pencil className="w-4 h-4" />
    </button>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' }) {
  const styles = tone === 'success' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/10 text-slate-300';
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles}`}>{children}</span>;
}

export function Row({ label, value, action }: { label: string; value?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
      <div>
        <p className="text-sm text-slate-200">{label}</p>
        {value && <p className="text-sm text-slate-500">{value}</p>}
      </div>
      {action}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-40 ${checked ? 'bg-brand-500' : 'bg-white/15'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export function Button({ children, onClick, variant = 'outline', disabled, type = 'button' }: {
  children: ReactNode; onClick?: () => void; variant?: 'outline' | 'solid' | 'danger'; disabled?: boolean; type?: 'button' | 'submit';
}) {
  const styles = {
    outline: 'border border-white/15 text-slate-200 hover:bg-white/5',
    solid: 'bg-brand-600 hover:bg-brand-700 text-white',
    danger: 'bg-red-600/90 hover:bg-red-600 text-white',
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-1.5 rounded-full text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed ${styles}`}
    >
      {children}
    </button>
  );
}

export function NotAvailable({ label }: { label: string }) {
  return (
    <span className="text-xs px-2 py-1 rounded-full bg-white/5 border border-white/10 text-slate-500">{label} not available yet</span>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return <p className="text-center text-red-400 mb-6 text-sm">{message}</p>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg bg-[#13151f] border border-white/10 rounded-2xl p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SignInPrompt({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0B0D14] text-white">
      <div className="text-center">
        <p className="text-slate-400 mb-4">Sign in to your Toowix Account to continue.</p>
        <Button variant="solid" onClick={onSignIn}>Sign in with Toowix</Button>
      </div>
    </div>
  );
}
