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
  const refreshSessionRef = useRef(refreshSession);
  refreshSessionRef.current = refreshSession;

  const resolveRedirectTarget = () => {
    try {
      const stored = sessionStorage.getItem('spexsy_post_auth_redirect');
      if (stored && stored.startsWith('/')) {
        sessionStorage.removeItem('spexsy_post_auth_redirect');
        return stored;
      }
    } catch {
      // ignore storage access errors
    }
    return '/account';
  };

  useEffect(() => {
    if (exchangedRef.current) return;

    const params = new URLSearchParams(window.location.search);
    const oauthErrorCode = params.get('error');
    const oauthError = params.get('error_description') || oauthErrorCode;
    if (oauthError) {
      if (oauthErrorCode === 'access_denied') {
        setError('Google sign-in was cancelled before completion. You can sign in again or use Email OTP anytime.');
      } else {
        setError(oauthError);
      }
      return;
    }

    const code = params.get('code');
    const state = params.get('state');

    if (!code) {
      setError('Missing OAuth authorization code. Please try signing in again.');
      return;
    }

    exchangedRef.current = true;
    const timeoutId = window.setTimeout(() => {
      setError('Google sign-in timed out. Please try signing in again.');
    }, 20000);

    (async () => {
      try {
        await apiRequest('/api/v1/auth/google/callback', {
          method: 'POST',
          body: { code, state },
          timeoutMs: 15000,
        });
        await refreshSessionRef.current();
        window.clearTimeout(timeoutId);
        navigate(resolveRedirectTarget(), { replace: true });
      } catch (err) {
        window.clearTimeout(timeoutId);
        setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    })();

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [navigate]);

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
