import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import { useSpexsy } from '../context/SpexsyContext';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshSession } = useSpexsy();
  const [error, setError] = useState<string | null>(null);
  const exchangedRef = useRef(false);

  useEffect(() => {
    if (exchangedRef.current) return;

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('error_description') || params.get('error');
    if (oauthError) {
      setError(oauthError);
      return;
    }

    const code = params.get('code');
    const state = params.get('state');

    if (!code) {
      setError('Missing OAuth authorization code. Please try signing in again.');
      return;
    }

    exchangedRef.current = true;
    let active = true;

    (async () => {
      try {
        await apiRequest('/api/v1/auth/google/callback', {
          method: 'POST',
          body: { code, state },
          timeoutMs: 15000,
        });
        await refreshSession();
        if (active) {
          navigate('/account', { replace: true });
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Google sign-in failed.');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [navigate, refreshSession]);

  return (
    <div className="min-h-screen bg-[#F8F6EF] flex items-center justify-center px-5">
      <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 max-w-sm w-full text-center space-y-3">
        {error ? (
          <>
            <p className="text-xs font-semibold text-[#991B1B]">{error}</p>
            <button
              type="button"
              onClick={() => navigate('/account', { replace: true })}
              className="text-xs font-semibold text-[#3448F5] hover:underline"
            >
              Return to Account Sign-In
            </button>
          </>
        ) : (
          <>
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#151515]" />
            <p className="text-xs font-semibold text-[#52524E]">Completing Google Sign-In...</p>
          </>
        )}
      </div>
    </div>
  );
}
