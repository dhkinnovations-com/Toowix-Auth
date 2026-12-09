import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { completeSignInCallback } from '../lib/keycloakAuth';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const result = await completeSignInCallback();
      if (result.ok) {
        navigate(result.kcActionStatus ? `/security?otp=${result.kcActionStatus}` : '/', { replace: true });
      } else {
        setError(result.message);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0B0D14] text-white">
      {error ? (
        <div className="text-center">
          <p className="text-red-400 mb-4">{error}</p>
          <a href="/" className="text-brand-400 underline">Back to Toowix Account</a>
        </div>
      ) : (
        <p className="text-slate-400">Signing you in...</p>
      )}
    </div>
  );
}
