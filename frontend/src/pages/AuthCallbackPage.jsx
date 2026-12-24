import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthCallbackPage() {
  const { completeGoogleAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash || '';
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const token = params.get('token');

    // Clean the token from browser history/URL immediately
    window.history.replaceState(null, '', window.location.pathname);

    completeGoogleAuth(token).then((session) => {
      if (session?.user) {
        navigate('/', { replace: true });
      } else {
        navigate('/login?auth_error=Could+not+verify+your+Google+session', { replace: true });
      }
    });
  }, [completeGoogleAuth, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600 dark:bg-zinc-950 dark:text-zinc-400">
      <Loader2 className="h-6 w-6 animate-spin text-brand" />
      <p className="text-sm font-medium">Signing you in with Google...</p>
    </div>
  );
}
