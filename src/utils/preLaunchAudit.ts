import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { db } from '../firebase';
import { getAppBasename } from './appPaths';
import {
  AuditCheckResult,
  ContactInquiry,
  Project,
  UserProfile,
} from '../types';

export interface SyncMismatch {
  user: UserProfile;
  reason: 'missing_org_doc' | 'status_mismatch' | 'role_mismatch' | 'name_mismatch';
}

export interface PreLaunchAuditReport {
  checks: AuditCheckResult[];
  score: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  latencyMs: number | null;
  syncMismatches: SyncMismatch[];
  nipInvalidUsers: UserProfile[];
  pendingVerificationUsers: UserProfile[];
  missingEnProjects: Project[];
  openInquiriesCount: number;
  executedAt: string;
}

export function isValidPolishNip(raw?: string | null): boolean {
  if (!raw) return false;
  const digits = raw.replace(/[^0-9]/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;

  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * weights[i];
  }
  const control = sum % 11;
  if (control === 10) return false;
  return control === Number(digits[9]);
}

export interface RunPreLaunchAuditParams {
  user: User;
  profile: UserProfile;
  projects: Project[];
  users: UserProfile[];
  organizations: Record<string, Record<string, any>>;
  inquiries: ContactInquiry[];
}

export async function runPreLaunchAudit({
  user,
  profile,
  projects,
  users,
  organizations,
  inquiries,
}: RunPreLaunchAuditParams): Promise<PreLaunchAuditReport> {
  const checks: AuditCheckResult[] = [];
  let latencyMs: number | null = null;

  // 1. Live Firestore Roundtrip & Admin Config Rule Probe
  try {
    const t0 = performance.now();
    await getDocFromServer(doc(db, 'users', user.uid));
    await getDocFromServer(doc(db, 'adminConfig', 'preLaunchChecklist'));
    latencyMs = Math.round(performance.now() - t0);

    checks.push({
      id: 'db-live-connectivity',
      category: 'security',
      status: latencyMs > 2500 ? 'warn' : 'pass',
      titlePl: 'Połączenie z bazą Firestore i reguła /adminConfig',
      titleEn: 'Live Firestore Connectivity & /adminConfig Rule',
      detailPl: `Odczyt z serwera powiódł się w ${latencyMs} ms. Baza "${firebaseConfig.firestoreDatabaseId}" i reguła /adminConfig odpowiadają poprawnie.`,
      detailEn: `Server roundtrip succeeded in ${latencyMs} ms. Database "${firebaseConfig.firestoreDatabaseId}" and /adminConfig rule responded cleanly.`,
      remediationPl:
        latencyMs > 2500
          ? 'Wysokie opóźnienie odczytu serwera (> 2,5 s). Zweryfikuj region bazy Firestore.'
          : undefined,
      remediationEn:
        latencyMs > 2500
          ? 'Server latency exceeded 2.5s. Verify Firestore database region.'
          : undefined,
    });
  } catch (err: any) {
    checks.push({
      id: 'db-live-connectivity',
      category: 'security',
      status: 'fail',
      titlePl: 'Połączenie z bazą Firestore i reguła /adminConfig',
      titleEn: 'Live Firestore Connectivity & /adminConfig Rule',
      detailPl: `Błąd sondy serwerowej: ${err?.message || 'brak dostępu'}.`,
      detailEn: `Server probe failed: ${err?.message || 'unavailable'}.`,
      remediationPl: 'Sprawdź połączenie sieciowe oraz wdrożenie pliku firestore.rules.',
      remediationEn: 'Verify network connectivity and deployed firestore.rules.',
    });
  }

  // 2. Verified Admin Identity Gate
  const emailVerified = Boolean(user.emailVerified);
  const isAdminRole = profile.role === 'admin';
  checks.push({
    id: 'sec-admin-gate',
    category: 'security',
    status: emailVerified && isAdminRole ? 'pass' : 'fail',
    titlePl: 'Bramka tożsamości i weryfikacji e-mail administratora',
    titleEn: 'Verified Admin Identity Gate',
    detailPl: `Konto: ${user.email || 'brak'} • emailVerified=${String(emailVerified)} • rola=${profile.role}.`,
    detailEn: `Account: ${user.email || 'none'} • emailVerified=${String(emailVerified)} • role=${profile.role}.`,
    remediationPl:
      !emailVerified || !isAdminRole
        ? 'Wymagane jest zweryfikowane konto e-mail z rolą admin w kolekcji /users.'
        : undefined,
    remediationEn:
      !emailVerified || !isAdminRole
        ? 'Requires an email-verified account with admin role in /users.'
        : undefined,
  });

  // 3. PII Split Isolation (/users vs /organizations)
  const orgEntries = Object.entries(organizations);
  const leakedPiiOrgIds = orgEntries
    .filter(([, data]) => 'email' in data || 'phone' in data)
    .map(([orgId]) => orgId);

  checks.push({
    id: 'sec-pii-isolation',
    category: 'security',
    status: leakedPiiOrgIds.length === 0 ? 'pass' : 'fail',
    titlePl: 'Izolacja danych osobowych (PII) między /users i /organizations',
    titleEn: 'PII Split Isolation (/users vs /organizations)',
    detailPl:
      leakedPiiOrgIds.length === 0
        ? `Przeskanowano ${orgEntries.length} publicznych kart organizacji — żadna nie zawiera prywatnych pól email ani phone.`
        : `Wykryto ${leakedPiiOrgIds.length} kart w /organizations zawierających pola PII (email/phone).`,
    detailEn:
      leakedPiiOrgIds.length === 0
        ? `Scanned ${orgEntries.length} partner-visible organization cards — zero private email or phone fields exposed.`
        : `Detected ${leakedPiiOrgIds.length} documents in /organizations containing PII fields (email/phone).`,
    remediationPl:
      leakedPiiOrgIds.length > 0
        ? 'Usuń pola email/phone z dokumentów w kolekcji /organizations i zweryfikuj firestore.rules.'
        : undefined,
    remediationEn:
      leakedPiiOrgIds.length > 0
        ? 'Remove email/phone fields from /organizations documents and verify firestore.rules.'
        : undefined,
  });

  // 4. Notifications & Project Subcollections Read Probe
  try {
    await getDocs(
      query(collection(db, 'notifications'), where('recipientId', '==', user.uid), limit(5))
    );
    const sampleProjectId = projects.find((p) => Boolean(p.id))?.id;
    let subcollectionTested = false;
    if (sampleProjectId) {
      await Promise.all([
        getDocs(query(collection(db, 'projects', sampleProjectId, 'offers'), limit(5))),
        getDocs(query(collection(db, 'projects', sampleProjectId, 'contracts'), limit(5))),
      ]);
      subcollectionTested = true;
    }

    checks.push({
      id: 'sec-subcollections-probe',
      category: 'security',
      status: subcollectionTested ? 'pass' : 'warn',
      titlePl: 'Sonda zapytań kolekcji powiadomień i podkolekcji projektowych',
      titleEn: 'Notifications & Project Subcollections Query Probe',
      detailPl: subcollectionTested
        ? 'Zapytania do /notifications oraz podkolekcji /offers i /contracts wykonały się bez błędów uprawnień i indeksów.'
        : 'Zapytanie do /notifications powiodło się. Brak aktywnych projektów do przetestowania /offers i /contracts.',
      detailEn: subcollectionTested
        ? 'Queries to /notifications plus project /offers and /contracts subcollections succeeded without permission or index errors.'
        : 'Notifications query succeeded. No existing projects found to probe /offers and /contracts subcollections.',
      actionPath: subcollectionTested ? undefined : '/create-project',
    });
  } catch (err: any) {
    checks.push({
      id: 'sec-subcollections-probe',
      category: 'security',
      status: 'fail',
      titlePl: 'Sonda zapytań kolekcji powiadomień i podkolekcji projektowych',
      titleEn: 'Notifications & Project Subcollections Query Probe',
      detailPl: `Błąd odczytu podkolekcji lub powiadomień: ${err?.message || 'odmowa dostępu'}.`,
      detailEn: `Subcollection or notifications query error: ${err?.message || 'permission denied'}.`,
      remediationPl: 'Sprawdź reguły dla /notifications oraz /projects/{id}/offers i /contracts.',
      remediationEn: 'Inspect firestore.rules for /notifications and /projects/{id}/offers & /contracts.',
    });
  }

  // 5. Environment: Firebase Project & Explicit Database ID (No secrets revealed)
  const hasProjectId = Boolean(firebaseConfig.projectId) && firebaseConfig.projectId !== 'remixed-project-id';
  const hasCustomDbId =
    Boolean(firebaseConfig.firestoreDatabaseId) &&
    firebaseConfig.firestoreDatabaseId !== '(default)';
  const hasAuthDomain = Boolean(firebaseConfig.authDomain);
  const hasClientConfigKeys = Boolean(firebaseConfig.apiKey) && Boolean(firebaseConfig.appId);

  checks.push({
    id: 'env-firebase-binding',
    category: 'environment',
    status: hasProjectId && hasCustomDbId && hasAuthDomain && hasClientConfigKeys ? 'pass' : 'fail',
    titlePl: 'Konfiguracja projektu Firebase i dedykowanej bazy danych',
    titleEn: 'Firebase Project & Explicit Database Binding',
    detailPl: `Projekt: ${firebaseConfig.projectId || 'brak'} • ID bazy: ${firebaseConfig.firestoreDatabaseId || 'brak'} • Auth Domain: ${firebaseConfig.authDomain || 'brak'} • Klucz klienta: ${hasClientConfigKeys ? 'skonfigurowany' : 'brak'}.`,
    detailEn: `Project: ${firebaseConfig.projectId || 'missing'} • Database ID: ${firebaseConfig.firestoreDatabaseId || 'missing'} • Auth Domain: ${firebaseConfig.authDomain || 'missing'} • Client config: ${hasClientConfigKeys ? 'configured' : 'missing'}.`,
    remediationPl:
      hasProjectId && hasCustomDbId && hasAuthDomain && hasClientConfigKeys
        ? undefined
        : 'Zweryfikuj firebase-applet-config.json i upewnij się, że firestoreDatabaseId jest przekazane jawnie do getFirestore().',
    remediationEn:
      hasProjectId && hasCustomDbId && hasAuthDomain && hasClientConfigKeys
        ? undefined
        : 'Inspect firebase-applet-config.json and confirm firestoreDatabaseId is explicitly passed to getFirestore().',
  });

  // 6. Environment: HTTPS & Hosting Domain Readiness
  const protocol = typeof window !== 'undefined' ? window.location.protocol : 'https:';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
  const activeBase = getAppBasename();
  const activeBaseSuffix = activeBase === '/' ? '' : activeBase;
  const isHttps = protocol === 'https:';
  const isTargetProductionHost =
    hostname === 'd-arka.org' || hostname.endsWith('.d-arka.org');
  const isPreviewOrLocalHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('ais-dev-') ||
    hostname.startsWith('ais-pre-');

  checks.push({
    id: 'env-https-origin',
    category: 'environment',
    status: !isHttps ? 'fail' : isPreviewOrLocalHost ? 'warn' : 'pass',
    titlePl: 'Protokół HTTPS i domena produkcyjna / Autoryzowane domeny OAuth',
    titleEn: 'HTTPS Transport & Production Origin Readiness',
    detailPl: `Aktywny adres: ${protocol}//${hostname}${activeBaseSuffix}. ${
      isPreviewOrLocalHost
        ? 'Aplikacja działa w środowisku podglądu lub lokalnym — przed wdrożeniem na https://d-arka.org/aligo dodaj d-arka.org w Firebase Authentication → Authorized domains oraz https://d-arka.org w Google Cloud OAuth Authorized JavaScript origins.'
        : isTargetProductionHost
          ? `Aplikacja działa pod bezpiecznym protokołem HTTPS na domenie docelowej (${hostname}${activeBaseSuffix || '/'}).`
          : 'Aplikacja działa pod bezpiecznym protokołem HTTPS na docelowej domenie.'
    }`,
    detailEn: `Active origin: ${protocol}//${hostname}${activeBaseSuffix}. ${
      isPreviewOrLocalHost
        ? 'Running on a preview/local host — before deploying to https://d-arka.org/aligo, allowlist d-arka.org in Firebase Authentication → Authorized domains and https://d-arka.org in Google Cloud OAuth Authorized JavaScript origins.'
        : isTargetProductionHost
          ? `Served over HTTPS on the target production domain (${hostname}${activeBaseSuffix || '/'}).`
          : 'Served over HTTPS on a custom/production domain.'
    }`,
    remediationPl: isPreviewOrLocalHost
      ? 'Po wdrożeniu na https://d-arka.org/aligo zweryfikuj d-arka.org w Firebase Auth Authorized domains oraz https://d-arka.org w Authorized JavaScript origins klienta OAuth.'
      : undefined,
    remediationEn: isPreviewOrLocalHost
      ? 'After deploying to https://d-arka.org/aligo, verify d-arka.org in Firebase Auth Authorized domains and https://d-arka.org in OAuth Authorized JavaScript origins.'
      : undefined,
  });

  // 7. Environment: Metadata, SEO & HTML Localization
  const docTitle = typeof document !== 'undefined' ? document.title.trim() : '';
  const metaDesc =
    typeof document !== 'undefined'
      ? document.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || ''
      : '';
  const ogTitle =
    typeof document !== 'undefined'
      ? document.querySelector('meta[property="og:title"]')?.getAttribute('content')?.trim() || ''
      : '';
  const htmlLang = typeof document !== 'undefined' ? document.documentElement.lang : '';
  const hasPlaceholderTitle =
    !docTitle || docTitle.toLowerCase().includes('google ai studio') || docTitle.toLowerCase().includes('vite');

  checks.push({
    id: 'env-metadata-seo',
    category: 'environment',
    status: !hasPlaceholderTitle && Boolean(metaDesc) && Boolean(ogTitle) && Boolean(htmlLang) ? 'pass' : 'warn',
    titlePl: 'Metadane HTML, OpenGraph i atrybut języka (PL/EN)',
    titleEn: 'HTML Metadata, OpenGraph & Language Readiness',
    detailPl: `Tytuł: "${docTitle || 'brak'}" • Opis meta: ${metaDesc ? 'obecny' : 'brak'} • OG title: ${ogTitle ? 'obecny' : 'brak'} • <html lang="${htmlLang || 'brak'}">.`,
    detailEn: `Title: "${docTitle || 'missing'}" • Meta description: ${metaDesc ? 'present' : 'missing'} • OG title: ${ogTitle ? 'present' : 'missing'} • <html lang="${htmlLang || 'missing'}">.`,
    remediationPl:
      hasPlaceholderTitle || !metaDesc || !ogTitle
        ? 'Uzupełnij tagi <title>, description oraz og:title w pliku index.html.'
        : undefined,
    remediationEn:
      hasPlaceholderTitle || !metaDesc || !ogTitle
        ? 'Update <title>, meta description, and og:title in index.html.'
        : undefined,
  });

  // 8. Environment: App Check / Anti-Spam Protection for Public Forms
  const hasRecaptcha = Boolean((firebaseConfig as Record<string, any>).recaptchaSiteKey);
  checks.push({
    id: 'env-app-check',
    category: 'environment',
    status: hasRecaptcha ? 'pass' : 'warn',
    titlePl: 'Ochrona przed spamem (Firebase App Check / reCAPTCHA)',
    titleEn: 'Spam Protection (Firebase App Check / reCAPTCHA)',
    detailPl: hasRecaptcha
      ? 'Klucz witryny reCAPTCHA dla Firebase App Check jest skonfigurowany.'
      : 'Brak klucza recaptchaSiteKey. Publiczny formularz /contactInquiries pozwala na wysyłanie zapytań bez logowania — zalecane włączenie App Check lub limitowania przed otwartą kampanią.',
    detailEn: hasRecaptcha
      ? 'Firebase App Check reCAPTCHA site key is configured.'
      : 'recaptchaSiteKey is not set. Public /contactInquiries allows unauthenticated writes — enabling Firebase App Check is recommended before wide public launch.',
    remediationPl: !hasRecaptcha
      ? 'Skonfiguruj Firebase App Check (reCAPTCHA v3) dla projektu aligo-495418 przed dużą kampanią.'
      : undefined,
    remediationEn: !hasRecaptcha
      ? 'Enable Firebase App Check (reCAPTCHA v3) in Firebase Console before high-traffic launch.'
      : undefined,
  });

  // 9. Workflows: Organization Verification Queue & Polish NIP Checksum Integrity
  const orgUsers = users.filter((u) => u.role !== 'admin');
  const verifiedUsers = orgUsers.filter((u) => u.verificationStatus === 'verified');
  const pendingVerificationUsers = orgUsers.filter((u) => u.verificationStatus === 'pending');
  const nipInvalidUsers = orgUsers.filter((u) => Boolean(u.nip?.trim()) && !isValidPolishNip(u.nip));
  const verifiedWithInvalidNip = verifiedUsers.filter((u) => !isValidPolishNip(u.nip));
  const missingNipUsers = orgUsers.filter((u) => !u.nip?.trim());

  let nipStatus: AuditCheckResult['status'] = 'pass';
  if (verifiedWithInvalidNip.length > 0) {
    nipStatus = 'fail';
  } else if (
    nipInvalidUsers.length > 0 ||
    pendingVerificationUsers.length > 0 ||
    verifiedUsers.length === 0
  ) {
    nipStatus = 'warn';
  }

  checks.push({
    id: 'wf-verification-nip',
    category: 'workflows',
    status: nipStatus,
    titlePl: 'Kolejka weryfikacji organizacji i poprawność sum kontrolnych NIP',
    titleEn: 'Organization Verification Queue & Polish NIP Checksums',
    detailPl: `Konta NGO/Biznes: ${orgUsers.length} • Zweryfikowane: ${verifiedUsers.length} • Oczekujące: ${pendingVerificationUsers.length} • Błędny NIP: ${nipInvalidUsers.length} • Brak NIP: ${missingNipUsers.length}.`,
    detailEn: `NGO/Business accounts: ${orgUsers.length} • Verified: ${verifiedUsers.length} • Pending: ${pendingVerificationUsers.length} • Invalid NIP checksum: ${nipInvalidUsers.length} • Missing NIP: ${missingNipUsers.length}.`,
    remediationPl:
      verifiedWithInvalidNip.length > 0
        ? `Cofnij weryfikację lub popraw NIP dla ${verifiedWithInvalidNip.length} zweryfikowanych kont z nieprawidłowym NIP.`
        : pendingVerificationUsers.length > 0 || nipInvalidUsers.length > 0
        ? 'Rozpatrz oczekujące wnioski w panelu administratora i zweryfikuj niepoprawne numery NIP.'
        : undefined,
    remediationEn:
      verifiedWithInvalidNip.length > 0
        ? `Review or revoke verification for ${verifiedWithInvalidNip.length} verified account(s) failing Polish NIP checksum.`
        : pendingVerificationUsers.length > 0 || nipInvalidUsers.length > 0
        ? 'Review pending verification requests in the admin dashboard and flag invalid NIP entries.'
        : undefined,
    actionPath: '/dashboard',
  });

  // 10. Workflows: Users <-> Organizations Card Sync Integrity
  const syncMismatches: SyncMismatch[] = [];
  for (const u of users) {
    const orgDoc = organizations[u.uid];
    if (!orgDoc) {
      syncMismatches.push({ user: u, reason: 'missing_org_doc' });
    } else if ((orgDoc.verificationStatus || 'unverified') !== (u.verificationStatus || 'unverified')) {
      syncMismatches.push({ user: u, reason: 'status_mismatch' });
    } else if (orgDoc.role !== u.role) {
      syncMismatches.push({ user: u, reason: 'role_mismatch' });
    } else if ((orgDoc.organizationName || '') !== (u.organizationName || '')) {
      syncMismatches.push({ user: u, reason: 'name_mismatch' });
    }
  }

  checks.push({
    id: 'wf-org-card-sync',
    category: 'workflows',
    status: syncMismatches.length === 0 ? 'pass' : 'warn',
    titlePl: 'Spójność synchronizacji profili (/users ↔ /organizations)',
    titleEn: 'Partner Organization Card Sync (/users ↔ /organizations)',
    detailPl:
      syncMismatches.length === 0
        ? `Wszystkie ${users.length} kont ma zsynchronizowaną publiczną kartę w /organizations (nazwa, rola, status weryfikacji).`
        : `Wykryto ${syncMismatches.length} rozbieżności lub brakujących kart w kolekcji /organizations.`,
    detailEn:
      syncMismatches.length === 0
        ? `All ${users.length} accounts have synchronized partner cards in /organizations (name, role, verification status).`
        : `Found ${syncMismatches.length} missing or out-of-sync partner card(s) in /organizations.`,
    remediationPl:
      syncMismatches.length > 0
        ? 'Użyj przycisku „Synchronizuj karty organizacji” na tej stronie, aby automatycznie naprawić wpisy.'
        : undefined,
    remediationEn:
      syncMismatches.length > 0
        ? 'Use the "Sync Organization Cards" button on this page to repair mismatched records.'
        : undefined,
  });

  // 11. Workflows: Bilingual Project Fields & Safe Image URLs
  const missingEnProjects = projects.filter(
    (p) => !p.titleEn?.trim() || !p.assumptionsEn?.trim() || !p.effectEn?.trim()
  );
  const unsafeImageProjects = projects.filter(
    (p) => Boolean(p.imageUrl?.trim()) && !p.imageUrl!.trim().startsWith('https://')
  );

  checks.push({
    id: 'wf-bilingual-projects',
    category: 'workflows',
    status:
      unsafeImageProjects.length > 0
        ? 'fail'
        : missingEnProjects.length > 0
        ? 'warn'
        : 'pass',
    titlePl: 'Kompletność dwujęzyczna (PL/EN) i bezpieczne adresy grafik projektów',
    titleEn: 'Bilingual Project Content (PL/EN) & HTTPS Media URLs',
    detailPl: `Projekty w bazie: ${projects.length} • Brakujące pola EN: ${missingEnProjects.length} • Niebezpieczne URL grafik (non-HTTPS): ${unsafeImageProjects.length}.`,
    detailEn: `Live projects: ${projects.length} • Missing English fields: ${missingEnProjects.length} • Non-HTTPS image URLs: ${unsafeImageProjects.length}.`,
    remediationPl:
      unsafeImageProjects.length > 0
        ? 'Zmień linki grafik na adresy https://, aby uniknąć błędów mixed-content.'
        : missingEnProjects.length > 0
        ? 'Uzupełnij tłumaczenia angielskie (titleEn, assumptionsEn, effectEn) dla projektów widocznych międzynarodowo.'
        : undefined,
    remediationEn:
      unsafeImageProjects.length > 0
        ? 'Replace non-HTTPS project image URLs with https:// links.'
        : missingEnProjects.length > 0
        ? 'Complete English translations (titleEn, assumptionsEn, effectEn) for international partner visibility.'
        : undefined,
    actionPath: '/dashboard',
  });

  // 12. Workflows: Contact Inquiries Backlog & Footer Social Links Check
  const openInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const genericSocialLinks =
    typeof document !== 'undefined'
      ? Array.from(document.querySelectorAll('footer a[href]'))
          .map((a) => a.getAttribute('href') || '')
          .filter((href) => /^https:\/\/(www\.)?(facebook|linkedin)\.com\/?$/i.test(href.trim()))
      : [];

  checks.push({
    id: 'wf-inquiries-and-footer',
    category: 'workflows',
    status: openInquiriesCount > 0 || genericSocialLinks.length > 0 ? 'warn' : 'pass',
    titlePl: 'Skrzynka kontaktowa oraz linki prawne i społecznościowe w stopce',
    titleEn: 'Contact Inquiries Backlog & Footer Social/Legal Links',
    detailPl: `Nierozwiązane zapytania: ${openInquiriesCount} (łącznie ${inquiries.length}) • Ogólne linki social media w stopce: ${genericSocialLinks.length}.`,
    detailEn: `Unresolved contact inquiries: ${openInquiriesCount} (${inquiries.length} total) • Generic placeholder social links in footer: ${genericSocialLinks.length}.`,
    remediationPl:
      openInquiriesCount > 0 || genericSocialLinks.length > 0
        ? 'Odpowiedz na nowe wiadomości w panelu administratora oraz zaktualizuj linki Facebook/LinkedIn w stopce na oficjalne profile Fundacji D-ARKA.'
        : undefined,
    remediationEn:
      openInquiriesCount > 0 || genericSocialLinks.length > 0
        ? 'Process open inquiries in the admin dashboard and point footer social links to official Fundacja D-ARKA profiles.'
        : undefined,
    actionPath: '/dashboard',
  });

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const weightedPoints = passCount * 1 + warnCount * 0.5;
  const score = Math.round((weightedPoints / checks.length) * 100);

  return {
    checks,
    score,
    passCount,
    warnCount,
    failCount,
    latencyMs,
    syncMismatches,
    nipInvalidUsers,
    pendingVerificationUsers,
    missingEnProjects,
    openInquiriesCount,
    executedAt: new Date().toISOString(),
  };
}
