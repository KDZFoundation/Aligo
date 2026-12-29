import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Database,
  ExternalLink,
  Globe,
  Lock,
  RefreshCw,
  Save,
  Settings2,
  ShieldCheck,
  Square,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Button } from '../components/ui/button';
import {
  AdminAuditChecklist,
  AuditCategory,
  ContactInquiry,
  Project,
  UserProfile,
} from '../types';
import {
  PreLaunchAuditReport,
  runPreLaunchAudit,
} from '../utils/preLaunchAudit';
import { getAppBasename } from '../utils/appPaths';

interface ManualChecklistItem {
  id: string;
  category: AuditCategory;
  labelPl: string;
  labelEn: string;
  hintPl: string;
  hintEn: string;
}

const MANUAL_CHECKLIST_ITEMS: ManualChecklistItem[] = [
  {
    id: 'oauth_consent_published',
    category: 'environment',
    labelPl: 'Ekran zgody Google OAuth ustawiony jako Produkcyjny',
    labelEn: 'Google OAuth Consent Screen set to Production',
    hintPl: 'W trybie „Testing” logowanie Google działa tylko dla ręcznie dodanych testerów.',
    hintEn: 'In "Testing" mode, Google sign-in only allows manually listed test users.',
  },
  {
    id: 'authorized_domains_verified',
    category: 'environment',
    labelPl: 'Docelowa domena dodana w Firebase Auth → Authorized domains',
    labelEn: 'Production domain added to Firebase Auth → Authorized domains',
    hintPl: 'Niezbędne, aby logowanie popupem Google działało po publikacji pod docelowym adresem.',
    hintEn: 'Required so Google popup sign-in succeeds on the live published domain.',
  },
  {
    id: 'app_check_decision',
    category: 'security',
    labelPl: 'Zabezpieczenie przed spamem (App Check / reCAPTCHA) zweryfikowane',
    labelEn: 'Spam protection (Firebase App Check / reCAPTCHA) reviewed',
    hintPl: 'Publiczny formularz kontaktowy /contactInquiries przyjmuje zgłoszenia gości bez logowania.',
    hintEn: 'Public /contactInquiries allows unauthenticated visitor submissions.',
  },
  {
    id: 'legal_documents_reviewed',
    category: 'workflows',
    labelPl: 'Regulamin i Polityka prywatności (RODO) zatwierdzone',
    labelEn: 'Terms of Service and Privacy Policy (GDPR) legally approved',
    hintPl: 'Zweryfikuj treść podstron /privacy oraz /terms przed startem kampanii.',
    hintEn: 'Verify content on /privacy and /terms prior to public onboarding.',
  },
  {
    id: 'contract_template_approved',
    category: 'workflows',
    labelPl: 'Szablon umowy partnerskiej NGO–Biznes zatwierdzony prawnie',
    labelEn: 'Bilateral NGO–Business partnership contract template approved',
    hintPl: 'Sprawdź zapisy generowanego dokumentu w module ContractGenerator.',
    hintEn: 'Confirm clauses in the generated agreement inside ContractGenerator.',
  },
  {
    id: 'footer_social_updated',
    category: 'environment',
    labelPl: 'Linki w stopce (Facebook, LinkedIn, e-mail kontaktowy) wskazują właściwe profile',
    labelEn: 'Footer links (Facebook, LinkedIn, contact email) point to official channels',
    hintPl: 'Zamień ogólne adresy facebook.com / linkedin.com na oficjalne profile Fundacji D-ARKA.',
    hintEn: 'Update generic facebook.com / linkedin.com URLs to official Fundacja D-ARKA pages.',
  },
  {
    id: 'pilot_e2e_tested',
    category: 'workflows',
    labelPl: 'Przeprowadzono pełny test pilotażowy na parach kont NGO i Biznes',
    labelEn: 'End-to-end pilot test completed with real NGO & Business test accounts',
    hintPl: 'Rejestracja, NIP, weryfikacja admina, oferta wsparcia, czat i zapis umowy w historii.',
    hintEn: 'Sign-up, NIP check, admin approval, funding offer, chat, and saved contract history.',
  },
];

export default function AdminAudit() {
  const { user, profile, loading: authLoading, isAdmin, isDemoMode } = useAuth();
  const { language } = useLanguage();

  const [running, setRunning] = useState(true);
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [syncingOrgs, setSyncingOrgs] = useState(false);
  const [report, setReport] = useState<PreLaunchAuditReport | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'issues' | AuditCategory>('all');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const executeAudit = useCallback(async () => {
    if (!user || !profile || !isAdmin || isDemoMode) return;
    setRunning(true);
    setBanner(null);
    try {
      const [usersSnap, orgsSnap, projectsSnap, inquiriesSnap, checklistSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'organizations')),
        getDocs(collection(db, 'projects')),
        getDocs(collection(db, 'contactInquiries')),
        getDoc(doc(db, 'adminConfig', 'preLaunchChecklist')),
      ]);

      const usersData = usersSnap.docs.map((d) => d.data() as UserProfile);
      const orgsMap: Record<string, Record<string, any>> = {};
      orgsSnap.docs.forEach((d) => {
        orgsMap[d.id] = d.data();
      });
      const projectsData = projectsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
      const inquiriesData = inquiriesSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ContactInquiry));

      if (checklistSnap.exists()) {
        const data = checklistSnap.data() as AdminAuditChecklist;
        setCheckedIds(Array.isArray(data.checkedIds) ? data.checkedIds : []);
        setNotes(typeof data.notes === 'string' ? data.notes : '');
        const updatedDate = data.updatedAt?.toDate ? data.updatedAt.toDate() : null;
        if (updatedDate && !isNaN(updatedDate.getTime())) {
          setLastSavedAt(updatedDate.toLocaleString(language === 'en' ? 'en-US' : 'pl-PL'));
        }
      }

      const result = await runPreLaunchAudit({
        user,
        profile,
        projects: projectsData,
        users: usersData,
        organizations: orgsMap,
        inquiries: inquiriesData,
      });
      setReport(result);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'adminConfig/preLaunchChecklist');
    } finally {
      setRunning(false);
    }
  }, [user, profile, isAdmin, isDemoMode, language]);

  useEffect(() => {
    if (user && profile && isAdmin && !isDemoMode) {
      executeAudit();
    } else if (!authLoading) {
      setRunning(false);
    }
  }, [user, profile, isAdmin, isDemoMode, authLoading, executeAudit]);

  const persistChecklist = async (nextCheckedIds: string[], nextNotes: string) => {
    if (!user || !isAdmin || isDemoMode) return;
    setSavingChecklist(true);
    try {
      const payload: Record<string, any> = {
        checkedIds: nextCheckedIds.slice(0, 50),
        notes: nextNotes.slice(0, 2000),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (report) {
        payload.lastAuditScore = report.score;
      }
      await setDoc(doc(db, 'adminConfig', 'preLaunchChecklist'), payload);
      setLastSavedAt(new Date().toLocaleString(language === 'en' ? 'en-US' : 'pl-PL'));
      setBanner({
        type: 'success',
        text:
          language === 'en'
            ? 'Pre-launch sign-off checklist saved to Firestore.'
            : 'Lista kontrolna przed publikacją została zapisana w bazie.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'adminConfig/preLaunchChecklist');
    } finally {
      setSavingChecklist(false);
    }
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    const next = checkedIds.includes(itemId)
      ? checkedIds.filter((id) => id !== itemId)
      : [...checkedIds, itemId];
    setCheckedIds(next);
    await persistChecklist(next, notes);
  };

  const handleSyncMissingOrganizations = async () => {
    if (!report || report.syncMismatches.length === 0 || !isAdmin || isDemoMode) return;
    setSyncingOrgs(true);
    setBanner(null);
    try {
      await Promise.all(
        report.syncMismatches.map(({ user: u }) => {
          const payload: Record<string, any> = {
            uid: u.uid,
            role: u.role,
            organizationName: (u.organizationName || 'Organizacja').slice(0, 200),
            verificationStatus: u.verificationStatus || 'unverified',
            updatedAt: serverTimestamp(),
          };
          if (u.nip) payload.nip = String(u.nip).slice(0, 20);
          if (u.street) payload.street = String(u.street).slice(0, 150);
          if (u.houseNumber) payload.houseNumber = String(u.houseNumber).slice(0, 30);
          if (u.postalCode) payload.postalCode = String(u.postalCode).slice(0, 20);
          if (u.city) payload.city = String(u.city).slice(0, 100);
          if (u.firstName) payload.firstName = String(u.firstName).slice(0, 100);
          if (u.lastName) payload.lastName = String(u.lastName).slice(0, 100);
          if (u.foundationDate) payload.foundationDate = String(u.foundationDate).slice(0, 30);
          if (u.socialActivityStartDate) {
            payload.socialActivityStartDate = String(u.socialActivityStartDate).slice(0, 30);
          }
          if (Array.isArray(u.industry)) {
            payload.industry = u.industry.slice(0, 20).map((s) => String(s));
          }
          if (u.verificationStatus === 'verified') {
            payload.verifiedAt = u.verifiedAt || serverTimestamp();
          }
          return setDoc(doc(db, 'organizations', u.uid), payload, { merge: true });
        })
      );

      setBanner({
        type: 'success',
        text:
          language === 'en'
            ? `Synchronized ${report.syncMismatches.length} partner organization card(s).`
            : `Zsynchronizowano ${report.syncMismatches.length} kart(y) organizacji w /organizations.`,
      });
      await executeAudit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'organizations');
    } finally {
      setSyncingOrgs(false);
    }
  };

  const filteredChecks = useMemo(() => {
    if (!report) return [];
    if (activeFilter === 'all') return report.checks;
    if (activeFilter === 'issues') {
      return report.checks.filter((c) => c.status === 'fail' || c.status === 'warn');
    }
    return report.checks.filter((c) => c.category === activeFilter);
  }, [report, activeFilter]);

  const manualProgress = Math.round((checkedIds.length / MANUAL_CHECKLIST_ITEMS.length) * 100);
  const combinedScore = report
    ? Math.round(report.score * 0.65 + manualProgress * 0.35)
    : manualProgress;

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-slate-500">
        {language === 'en' ? 'Loading audit console...' : 'Ładowanie konsoli audytu...'}
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  if (!isAdmin || isDemoMode) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {language === 'en'
              ? 'Administrator Access Required'
              : 'Wymagane uprawnienia administratora'}
          </h1>
          <p className="text-slate-600 max-w-lg mx-auto">
            {isDemoMode
              ? language === 'en'
                ? 'The pre-launch audit runs live checks against Firestore security rules and production configuration, so it is unavailable in Demo Mode.'
                : 'Audyt przed publikacją wykonuje testy na żywej bazie Firestore i regułach bezpieczeństwa, dlatego nie jest dostępny w trybie Demo.'
              : language === 'en'
              ? 'This pre-launch production audit and readiness checklist is restricted to verified platform administrators.'
              : 'Panel audytu przed publikacją i lista kontrolna są dostępne wyłącznie dla zweryfikowanego administratora platformy.'}
          </p>
          <Link to="/dashboard">
            <Button className="rounded-full gap-2 bg-blue-600 hover:bg-blue-700 text-white">
              <ArrowLeft className="h-4 w-4" />
              {language === 'en' ? 'Back to Dashboard' : 'Wróć do panelu'}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const getCategoryIcon = (category: AuditCategory) => {
    if (category === 'security') return <Database className="h-4 w-4 text-indigo-600" />;
    if (category === 'environment') return <Settings2 className="h-4 w-4 text-blue-600" />;
    return <ClipboardCheck className="h-4 w-4 text-emerald-600" />;
  };

  const getCategoryLabel = (category: AuditCategory) => {
    if (category === 'security') {
      return language === 'en' ? 'Database & Security Rules' : 'Baza danych i reguły';
    }
    if (category === 'environment') {
      return language === 'en' ? 'Environment Config' : 'Środowisko i konfiguracja';
    }
    return language === 'en' ? 'Verification & Workflows' : 'Weryfikacja i procesy';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="space-y-2">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            {language === 'en' ? 'Back to Admin Dashboard' : 'Wróć do panelu administratora'}
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {language === 'en'
                ? 'Production Readiness & Pre-Launch Audit'
                : 'Audyt przed publikacją i gotowość produkcyjna'}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Admin
            </span>
          </div>
          <p className="text-slate-600 max-w-3xl">
            {language === 'en'
              ? 'Live verification of Firestore security rules, environment binding, organization NIP verification integrity, and pre-launch compliance sign-off.'
              : 'Weryfikacja na żywo reguł bezpieczeństwa Firestore, konfiguracji środowiska, spójności weryfikacji NIP oraz listy kontrolnej przed upublicznieniem systemu.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {report && report.syncMismatches.length > 0 && (
            <Button
              type="button"
              onClick={handleSyncMissingOrganizations}
              disabled={syncingOrgs}
              className="rounded-full gap-2 bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Wrench className="h-4 w-4" />
              {syncingOrgs
                ? language === 'en'
                  ? 'Syncing...'
                  : 'Synchronizowanie...'
                : language === 'en'
                ? `Sync Organization Cards (${report.syncMismatches.length})`
                : `Synchronizuj karty (${report.syncMismatches.length})`}
            </Button>
          )}
          <Button
            type="button"
            onClick={executeAudit}
            disabled={running}
            className="rounded-full gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20"
          >
            <RefreshCw className={`h-4 w-4 ${running ? 'animate-spin' : ''}`} />
            {running
              ? language === 'en'
                ? 'Running Checks...'
                : 'Trwa audyt...'
              : language === 'en'
              ? 'Re-run Live Audit'
              : 'Uruchom audyt ponownie'}
          </Button>
        </div>
      </motion.div>

      {banner && (
        <div
          className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-medium ${
            banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {banner.type === 'error' ? (
            <XCircle className="h-5 w-5 shrink-0" />
          ) : (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {language === 'en' ? 'Launch Readiness Score' : 'Ogólny wynik gotowości'}
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-4xl font-extrabold ${
                combinedScore >= 85
                  ? 'text-emerald-600'
                  : combinedScore >= 60
                  ? 'text-amber-600'
                  : 'text-rose-600'
              }`}
            >
              {combinedScore}%
            </span>
            <span className="text-xs text-slate-500">
              ({language === 'en' ? 'auto + sign-off' : 'auto + lista'})
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                combinedScore >= 85
                  ? 'bg-emerald-500'
                  : combinedScore >= 60
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${combinedScore}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {language === 'en' ? 'Automated Probes' : 'Testy automatyczne'}
          </p>
          {report ? (
            <>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {report.passCount}/{report.checks.length}
                <span className="text-sm font-semibold text-slate-500 ml-2">
                  {language === 'en' ? 'passed' : 'zaliczonych'}
                </span>
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {report.failCount > 0
                  ? `${report.failCount} ${language === 'en' ? 'critical' : 'krytycznych'} • `
                  : ''}
                {report.warnCount} {language === 'en' ? 'warnings' : 'ostrzeżeń'}
                {report.latencyMs !== null ? ` • ${report.latencyMs} ms` : ''}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-400">
              {language === 'en' ? 'Scanning...' : 'Skanowanie...'}
            </p>
          )}
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {language === 'en' ? 'Manual Sign-Off' : 'Odbiór ręczny'}
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {checkedIds.length}/{MANUAL_CHECKLIST_ITEMS.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {lastSavedAt
              ? `${language === 'en' ? 'Saved:' : 'Zapisano:'} ${lastSavedAt}`
              : language === 'en'
              ? 'Not saved yet'
              : 'Jeszcze niezapisano'}
          </p>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {language === 'en' ? 'Environment Snapshot' : 'Środowisko'}
          </p>
          <p className="mt-2 text-sm font-bold text-slate-900 truncate">
            {firebaseConfig.projectId}
          </p>
          <p className="mt-1 text-xs text-slate-500 truncate">
            DB: {firebaseConfig.firestoreDatabaseId}
          </p>
          <p className="mt-1 text-xs text-slate-500 truncate">
            Host: {typeof window !== 'undefined' ? `${window.location.hostname}${getAppBasename() === '/' ? '' : getAppBasename()}` : '—'}
          </p>
        </div>
      </div>

      {/* Automated Audit Results Section */}
      <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {language === 'en'
                ? 'Live Automated Audit Checks'
                : 'Automatyczne testy gotowości na żywo'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {language === 'en'
                ? 'Executed directly against Firestore rules, live database records, and active runtime metadata.'
                : 'Wykonywane bezpośrednio wobec reguł Firestore, aktualnych rekordów w bazie oraz metadanych środowiska.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'all', pl: 'Wszystkie', en: 'All' },
                { id: 'issues', pl: 'Wymaga uwagi', en: 'Issues Only' },
                { id: 'security', pl: 'Reguły i Baza', en: 'Security Rules' },
                { id: 'environment', pl: 'Środowisko', en: 'Environment' },
                { id: 'workflows', pl: 'Weryfikacja', en: 'Workflows' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                  activeFilter === tab.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {language === 'en' ? tab.en : tab.pl}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {running && !report ? (
            <div className="p-10 text-center text-slate-500">
              {language === 'en'
                ? 'Running live probes against Firestore...'
                : 'Wykonywanie sond kontrolnych w Firestore...'}
            </div>
          ) : filteredChecks.length === 0 ? (
            <div className="p-10 text-center text-slate-500">
              {language === 'en'
                ? 'No warnings or failures in this filter.'
                : 'Brak ostrzeżeń ani błędów w wybranym filtrze.'}
            </div>
          ) : (
            filteredChecks.map((check) => {
              const statusBadge =
                check.status === 'pass'
                  ? {
                      cls: 'bg-emerald-100 text-emerald-800 border-emerald-200',
                      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
                      label: language === 'en' ? 'PASS' : 'OK',
                    }
                  : check.status === 'warn'
                  ? {
                      cls: 'bg-amber-100 text-amber-800 border-amber-200',
                      icon: <AlertTriangle className="h-4 w-4 text-amber-600" />,
                      label: language === 'en' ? 'WARN' : 'UWAGA',
                    }
                  : {
                      cls: 'bg-rose-100 text-rose-800 border-rose-200',
                      icon: <XCircle className="h-4 w-4 text-rose-600" />,
                      label: language === 'en' ? 'FAIL' : 'BŁĄD',
                    };

              return (
                <div
                  key={check.id}
                  className="p-6 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-slate-50/50"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {statusBadge.icon}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                        {getCategoryIcon(check.category)}
                        {getCategoryLabel(check.category)}
                      </span>
                      <h3 className="font-bold text-slate-900 text-base">
                        {language === 'en' ? check.titleEn : check.titlePl}
                      </h3>
                    </div>

                    <p className="text-sm text-slate-600">
                      {language === 'en' ? check.detailEn : check.detailPl}
                    </p>

                    {(check.remediationPl || check.remediationEn) && (
                      <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 inline-block">
                        {language === 'en' ? check.remediationEn : check.remediationPl}
                      </p>
                    )}

                    {/* Actionable sub-details for NIP / missing EN */}
                    {check.id === 'wf-verification-nip' &&
                      report &&
                      (report.nipInvalidUsers.length > 0 ||
                        report.pendingVerificationUsers.length > 0) && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          {report.pendingVerificationUsers.map((u) => (
                            <span
                              key={`pending-${u.uid}`}
                              className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900"
                            >
                              {language === 'en' ? 'Pending:' : 'Oczekuje:'}{' '}
                              <strong>{u.organizationName || u.email}</strong>
                            </span>
                          ))}
                          {report.nipInvalidUsers.map((u) => (
                            <span
                              key={`nip-${u.uid}`}
                              className="text-xs px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900"
                            >
                              {language === 'en' ? 'Invalid NIP:' : 'Błędny NIP:'}{' '}
                              <strong>{u.organizationName || u.email}</strong> ({u.nip})
                            </span>
                          ))}
                        </div>
                      )}

                    {check.id === 'wf-bilingual-projects' &&
                      report &&
                      report.missingEnProjects.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-2">
                          {report.missingEnProjects.slice(0, 6).map((p) => (
                            <Link
                              key={p.id}
                              to={p.id ? `/edit-project/${p.id}` : '/dashboard'}
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 hover:bg-blue-100"
                            >
                              {p.title}
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          ))}
                        </div>
                      )}
                  </div>

                  {check.actionPath && (
                    <Link to={check.actionPath} className="shrink-0">
                      <Button variant="outline" size="sm" className="rounded-full gap-1.5 text-xs">
                        {language === 'en' ? 'Inspect' : 'Przejdź'}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Persisted Manual Pre-Launch Sign-off Checklist & Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {language === 'en'
                    ? 'Pre-Launch Governance & Sign-Off Checklist'
                    : 'Lista kontrolna odbioru przed publikacją'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {language === 'en'
                    ? 'Changes are persisted securely in /adminConfig/preLaunchChecklist.'
                    : 'Zmiany zapisują się bezpiecznie w kolekcji /adminConfig/preLaunchChecklist.'}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {manualProgress}%
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {MANUAL_CHECKLIST_ITEMS.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={savingChecklist}
                  onClick={() => handleToggleChecklistItem(item.id)}
                  className="w-full text-left p-5 flex items-start gap-4 hover:bg-slate-50 transition-colors disabled:opacity-60"
                >
                  <div className="pt-0.5 shrink-0">
                    {checked ? (
                      <CheckSquare className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Square className="h-5 w-5 text-slate-400" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold text-sm ${
                          checked ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {language === 'en' ? item.labelEn : item.labelPl}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        {getCategoryIcon(item.category)}
                        {getCategoryLabel(item.category)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {language === 'en' ? item.hintEn : item.hintPl}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Admin Notes & Quick Links */}
        <section className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {language === 'en' ? 'Release Sign-Off Notes' : 'Notatki z audytu wydania'}
              </h3>
              <Globe className="h-4 w-4 text-slate-400" />
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              rows={7}
              placeholder={
                language === 'en'
                  ? 'Record release blockers, pilot NGO approvals, or domain verification notes...'
                  : 'Zapisz blokery wdrożenia, uwagi po testach NGO lub decyzje dot. domeny i RODO...'
              }
              className="w-full rounded-2xl border border-slate-200 p-3.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">{notes.length}/2000</span>
              <Button
                type="button"
                disabled={savingChecklist}
                onClick={() => persistChecklist(checkedIds, notes)}
                className="rounded-full gap-2 bg-slate-900 hover:bg-slate-800 text-white"
              >
                <Save className="h-4 w-4" />
                {savingChecklist
                  ? language === 'en'
                    ? 'Saving...'
                    : 'Zapisywanie...'
                  : language === 'en'
                  ? 'Save Notes'
                  : 'Zapisz notatki'}
              </Button>
            </div>
          </div>

          <div className="bg-slate-900 text-white rounded-3xl p-6 space-y-4">
            <h3 className="font-bold text-base">
              {language === 'en' ? 'Safe Configuration Summary' : 'Podsumowanie konfiguracji'}
            </h3>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2 border-b border-slate-800 pb-2">
                <dt className="text-slate-400">Firebase Project</dt>
                <dd className="font-mono font-semibold">{firebaseConfig.projectId}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-800 pb-2">
                <dt className="text-slate-400">Firestore DB ID</dt>
                <dd className="font-mono font-semibold truncate max-w-[170px]">
                  {firebaseConfig.firestoreDatabaseId}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-800 pb-2">
                <dt className="text-slate-400">Auth Domain</dt>
                <dd className="font-mono font-semibold truncate max-w-[170px]">
                  {firebaseConfig.authDomain}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-400">App Check / reCAPTCHA</dt>
                <dd
                  className={`font-semibold ${
                    firebaseConfig.recaptchaSiteKey ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {firebaseConfig.recaptchaSiteKey
                    ? language === 'en'
                      ? 'Configured'
                      : 'Skonfigurowany'
                    : language === 'en'
                    ? 'Not set'
                    : 'Nie ustawiono'}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
