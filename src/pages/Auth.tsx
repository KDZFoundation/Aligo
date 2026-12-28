import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { useAuth, ensureUserProfile, setPendingLoginRole } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { Building2, Heart, PlayCircle, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export default function Auth() {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const { enterDemoMode, setAdminViewMode } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async (role: 'ngo' | 'business') => {
    setLoading(true);
    setError(null);
    setPendingLoginRole(role);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const { isNew, profile } = await ensureUserProfile(result.user, role);

      if (profile.role === 'admin') {
        setAdminViewMode('admin');
        navigate('/dashboard');
      } else if (isNew) {
        navigate('/complete-profile');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      setPendingLoginRole(null);
      console.error('Auth error:', err);
      let errorMessage = t('common.error', 'Wystąpił błąd podczas logowania.');

      if (err.code === 'auth/network-request-failed') {
        errorMessage = language === 'en' ? 'Network error' : 'Błąd sieci';
      } else if (err.code === 'auth/popup-blocked') {
        errorMessage = language === 'en' ? 'Popup blocked by browser' : 'Okno logowania zostało zablokowane przez przeglądarkę';
      } else if (err.code === 'auth/popup-closed-by-user') {
        errorMessage = language === 'en' ? 'Login window was closed' : 'Zamknięto okno logowania';
      } else {
        try {
          const parsed = JSON.parse(err.message);
          if (parsed.error) {
            errorMessage = `Error: ${parsed.error}`;
          }
        } catch {
          errorMessage = err.message || errorMessage;
        }
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoStart = (role: 'ngo' | 'business') => {
    enterDemoMode(role);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-2xl shadow-xl border border-slate-100">
        <div>
          <h2 className="mt-2 text-center text-3xl font-extrabold text-slate-900">
            {t('auth.login_title', 'Dołącz do Aligo')}
          </h2>
          <p className="mt-2 text-center text-sm text-slate-600">
            {t('nav.home')} &bull; Aligo Connect for Good
          </p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm text-center border border-red-100">
            {error}
          </div>
        )}

        <div className="mt-8 space-y-6">
          <div className="grid grid-cols-1 gap-4">
            <Button
              onClick={() => handleGoogleLogin('ngo')}
              disabled={loading}
              className="h-14 text-base bg-blue-600 hover:bg-blue-700 rounded-xl"
            >
              <Heart className="mr-3 h-5 w-5" />
              {t('home.for_ngo', 'Jestem NGO')} (Google)
            </Button>

            <Button
              onClick={() => handleGoogleLogin('business')}
              disabled={loading}
              className="h-14 text-base bg-emerald-600 hover:bg-emerald-700 rounded-xl"
            >
              <Building2 className="mr-3 h-5 w-5" />
              {t('home.for_business', 'Jestem Biznesem')} (Google)
            </Button>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-slate-500 bg-slate-50 py-2.5 px-3 rounded-xl border border-slate-100">
            <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
            <span>
              {language === 'en'
                ? 'Administrator accounts are recognized automatically on Google Sign-In.'
                : 'Konto administratora jest rozpoznawane automatycznie po zalogowaniu Google.'}
            </span>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-wider">
              <span className="px-3 bg-white text-slate-500 font-semibold">
                {language === 'en' ? 'Interactive Preview' : 'Podgląd Demo'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => handleDemoStart('ngo')}
              disabled={loading}
              className="h-11 text-xs font-semibold rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50 gap-1.5"
            >
              <PlayCircle className="h-4 w-4" />
              {t('auth.demo_login', 'Tryb Demo (NGO)', 'Demo Mode (NGO)')}
            </Button>
            <Button
              variant="outline"
              onClick={() => handleDemoStart('business')}
              disabled={loading}
              className="h-11 text-xs font-semibold rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50 gap-1.5"
            >
              <PlayCircle className="h-4 w-4" />
              {t('auth.demo_biz_login', 'Tryb Demo (Biznes)', 'Demo Mode (Business)')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
