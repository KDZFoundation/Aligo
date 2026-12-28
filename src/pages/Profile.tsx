import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Navigate, Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import {
  User,
  MapPin,
  Phone,
  Mail,
  Award,
  ArrowLeft,
  Settings,
  ShieldCheck,
  Calendar,
  BadgeCheck,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import BadgeDetailCard from '../components/BadgeDetailCard';
import { calculateBadges } from '../utils/badgeCalculator';
import { Project } from '../types';
import { collection, query, where, onSnapshot, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export default function Profile() {
  const { user, profile, loading: authLoading, isDemoMode, demoProjects, updateDemoProfile } = useAuth();
  const { t, language } = useLanguage();
  const [projects, setProjects] = useState<Project[]>([]);
  const [requestingVerification, setRequestingVerification] = useState(false);

  useEffect(() => {
    if (!user || !profile) return;

    if (isDemoMode) {
      const relevant =
        profile.role === 'ngo'
          ? demoProjects.filter((p) => p.ownerId === user.uid)
          : demoProjects.filter(
              (p) => p.interestedBusinesses?.includes(user.uid) || p.confirmedBusinesses?.includes(user.uid)
            );
      setProjects(relevant);
      return;
    }

    if (profile.role === 'ngo' || profile.role === 'admin') {
      const q =
        profile.role === 'admin'
          ? query(collection(db, 'projects'))
          : query(collection(db, 'projects'), where('ownerId', '==', user.uid));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          setProjects(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as Project[]);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
      );
      return () => unsubscribe();
    } else {
      const qInterested = query(collection(db, 'projects'), where('interestedBusinesses', 'array-contains', user.uid));
      const qConfirmed = query(collection(db, 'projects'), where('confirmedBusinesses', 'array-contains', user.uid));

      let interestedData: Project[] = [];
      let confirmedData: Project[] = [];

      const mergeProjects = () => {
        const combined = [...interestedData, ...confirmedData];
        const unique = Array.from(new Map(combined.map((p) => [p.id, p])).values());
        setProjects(unique);
      };

      const unsub1 = onSnapshot(
        qInterested,
        (snap) => {
          interestedData = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
          mergeProjects();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
      );
      const unsub2 = onSnapshot(
        qConfirmed,
        (snap) => {
          confirmedData = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
          mergeProjects();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'projects')
      );

      return () => {
        unsub1();
        unsub2();
      };
    }
  }, [user, profile, isDemoMode, demoProjects]);

  if (authLoading) {
    return <div className="flex justify-center items-center h-screen">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  const badges = profile.badges && profile.badges.length > 0 ? profile.badges : calculateBadges(profile, projects);
  const verificationStatus = profile.role === 'admin' ? 'verified' : profile.verificationStatus || 'unverified';

  const handleRequestVerification = async () => {
    if (!profile.nip || requestingVerification) return;
    if (isDemoMode) {
      updateDemoProfile({ verificationStatus: 'pending' });
      return;
    }
    setRequestingVerification(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        verificationStatus: 'pending',
        updatedAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, 'organizations', user.uid),
        {
          uid: user.uid,
          role: profile.role,
          organizationName: profile.organizationName || 'Organizacja',
          verificationStatus: 'pending',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setRequestingVerification(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="mb-8 flex items-center justify-between">
        <Link to="/dashboard">
          <Button variant="ghost" className="gap-2 text-slate-600 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4" /> {t('common.back', 'Powrót do panelu')}
          </Button>
        </Link>
        <Link to="/complete-profile">
          <Button variant="outline" className="gap-2 rounded-full border-slate-200">
            <Settings className="h-4 w-4" /> {t('profile.edit', 'Edytuj profil')}
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Basic Info */}
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="flex flex-col items-center text-center mb-8">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-blue-50 rounded-full flex items-center justify-center mb-4 border-4 border-white shadow-md">
                <User className="h-12 w-12 text-blue-600" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900">{profile.organizationName}</h1>
              <p className="text-blue-600 font-semibold text-sm uppercase tracking-wider mt-1">
                {profile.role === 'admin'
                  ? language === 'en'
                    ? 'Platform Administrator'
                    : 'Administrator Platformy'
                  : profile.role === 'ngo'
                  ? language === 'en'
                    ? 'Non-Governmental Organization'
                    : 'Organizacja Pozarządowa'
                  : language === 'en'
                  ? 'Business Partner'
                  : 'Partner Biznesowy'}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3 text-slate-600">
                <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">{t('profile.nip', 'NIP')}</p>
                  <p className="font-medium">{profile.nip || '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-slate-600">
                <MapPin className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">{t('profile.address', 'Adres')}</p>
                  <p className="font-medium">{[profile.street, profile.houseNumber].filter(Boolean).join(' ') || '—'}</p>
                  <p className="font-medium">{[profile.postalCode, profile.city].filter(Boolean).join(' ')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-slate-600">
                <Phone className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">{language === 'en' ? 'Phone' : 'Telefon'}</p>
                  <p className="font-medium">{profile.phone || '—'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-slate-600">
                <Mail className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">E-mail</p>
                  <p className="font-medium break-all">{profile.email || user.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 text-slate-600">
                <Calendar className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-tight">
                    {profile.role === 'ngo'
                      ? language === 'en'
                        ? 'Founded'
                        : 'Data założenia'
                      : language === 'en'
                      ? 'CSR Activity Since'
                      : 'Działalność CSR od'}
                  </p>
                  <p className="font-medium">{profile.foundationDate || profile.socialActivityStartDate || '—'}</p>
                </div>
              </div>
            </div>
          </div>

          <div
            className={`rounded-3xl p-8 text-white shadow-xl ${
              verificationStatus === 'verified'
                ? 'bg-emerald-600 shadow-emerald-600/20'
                : verificationStatus === 'pending'
                ? 'bg-amber-600 shadow-amber-600/20'
                : verificationStatus === 'rejected'
                ? 'bg-rose-600 shadow-rose-600/20'
                : 'bg-blue-600 shadow-blue-600/20'
            }`}
          >
            <h3 className="text-lg font-bold mb-2">{language === 'en' ? 'Trust & Verification' : 'Weryfikacja i Wiarygodność'}</h3>
            <p className="text-white/90 text-sm mb-6">
              {verificationStatus === 'verified'
                ? language === 'en'
                  ? 'Your organization has been verified by the Aligo administration.'
                  : 'Twoja organizacja została pomyślnie zweryfikowana przez zespół Aligo.'
                : verificationStatus === 'pending'
                ? language === 'en'
                  ? 'Your NIP and organization details are awaiting administrator approval.'
                  : 'Twój numer NIP i dane organizacji oczekują na zatwierdzenie przez administratora.'
                : verificationStatus === 'rejected'
                ? language === 'en'
                  ? 'Verification was declined. Please review your organization details and resubmit.'
                  : 'Weryfikacja została odrzucona. Zaktualizuj dane organizacji i zgłoś profil ponownie.'
                : profile.nip
                ? language === 'en'
                  ? 'Your NIP is entered. Submit your profile for Aligo Admin verification.'
                  : 'Numer NIP jest uzupełniony. Wyślij profil do weryfikacji administratora Aligo.'
                : language === 'en'
                ? 'Complete your NIP and address to request Aligo verification.'
                : 'Uzupełnij numer NIP i adres, aby wystąpić o odznakę weryfikacji Aligo.'}
            </p>
            <div className="flex items-center gap-2 bg-white/15 p-3 rounded-2xl mb-4">
              {verificationStatus === 'verified' ? (
                <BadgeCheck className="h-5 w-5 text-white" />
              ) : verificationStatus === 'pending' ? (
                <Clock className="h-5 w-5 text-white" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-white" />
              )}
              <span className="font-bold text-sm">
                {verificationStatus === 'verified'
                  ? language === 'en'
                    ? 'Status: Aligo Verified'
                    : 'Status: Zweryfikowana przez Aligo'
                  : verificationStatus === 'pending'
                  ? language === 'en'
                    ? 'Status: Pending Review'
                    : 'Status: Oczekuje na weryfikację'
                  : verificationStatus === 'rejected'
                  ? language === 'en'
                    ? 'Status: Declined'
                    : 'Status: Odrzucona'
                  : language === 'en'
                  ? 'Status: Unverified'
                  : 'Status: Niezweryfikowana'}
              </span>
            </div>

            {verificationStatus !== 'verified' && verificationStatus !== 'pending' && (
              profile.nip ? (
                <Button
                  onClick={handleRequestVerification}
                  disabled={requestingVerification}
                  className="w-full bg-white text-slate-900 hover:bg-slate-100 rounded-xl font-bold"
                >
                  {requestingVerification
                    ? language === 'en'
                      ? 'Submitting...'
                      : 'Wysyłanie...'
                    : language === 'en'
                    ? 'Request Verification'
                    : 'Zgłoś do weryfikacji'}
                </Button>
              ) : (
                <Link to="/complete-profile">
                  <Button className="w-full bg-white text-slate-900 hover:bg-slate-100 rounded-xl font-bold">
                    {language === 'en' ? 'Add NIP & Verify' : 'Uzupełnij NIP i zweryfikuj'}
                  </Button>
                </Link>
              )
            )}
          </div>
        </div>

        {/* Right Column: Badges Breakdown */}
        <div className="lg:col-span-2 space-y-8">
          <section>
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-yellow-100 p-2 rounded-xl">
                <Award className="h-6 w-6 text-yellow-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900">{t('profile.badges_earned', 'Odznaki i Medale')}</h2>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {badges.length > 0 ? (
                badges.map((badge) => <BadgeDetailCard key={badge.id} badge={badge} />)
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                  <Award className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500 font-medium">
                    {language === 'en' ? 'No badges earned yet.' : 'Nie posiadasz jeszcze żadnych odznak.'}
                  </p>
                  <p className="text-slate-400 text-sm mt-1">
                    {language === 'en'
                      ? 'Execute projects and engage with partners to earn badges!'
                      : 'Realizuj projekty i angażuj się w społeczność, aby zdobywać medale!'}
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900 mb-6">
              {language === 'en' ? 'How to Earn Badges?' : 'Jak zdobywać odznaki?'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h4 className="font-bold text-blue-600">{t('home.for_ngo', 'Dla NGO')}</h4>
                <ul className="text-sm text-slate-600 space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0"></span>
                    {language === 'en' ? 'Engage corporate partners in social projects.' : 'Angażuj partnerów biznesowych w projekty.'}
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0"></span>
                    {language === 'en' ? 'Build transparent long-term relationships.' : 'Buduj stałe relacje oparte na zaufaniu.'}
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0"></span>
                    {language === 'en' ? 'Complete initiatives and publish impact results.' : 'Raportuj efekty swoich działań terminowo.'}
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <h4 className="font-bold text-emerald-600">{t('home.for_business', 'Dla Biznesu')}</h4>
                <ul className="text-sm text-slate-600 space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0"></span>
                    {language === 'en' ? 'Support projects financially and operationally.' : 'Wspieraj projekty finansowo i merytorycznie.'}
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0"></span>
                    {language === 'en' ? 'Implement employee volunteering initiatives.' : 'Wdrażaj wolontariat pracowniczy w swojej firmie.'}
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0"></span>
                    {language === 'en' ? 'Track CSR impact across ESG areas.' : 'Raportuj wpływ CSR w obszarach środowiskowych i społecznych.'}
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
