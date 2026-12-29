import React, { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Edit,
  FileText,
  HandCoins,
  Heart,
  History,
  MapPin,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Project, ProjectContract, ProjectOffer, SupportType, UserProfile } from '../types';
import { samplePartnerProfiles } from '../seed';
import { Button } from '../components/ui/button';
import ContractGenerator from '../components/ContractGenerator';
import Chat from '../components/Chat';
import { createNotification } from '../utils/notifications';

const isSafeHttpUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const {
    user,
    profile,
    loading: authLoading,
    isDemoMode,
    isAdmin,
    adminViewMode,
    demoProjects,
    setDemoProjects,
    demoOffers,
    demoContracts,
    upsertDemoOffer,
    withdrawDemoOffer,
    addDemoNotification,
  } = useAuth();
  const { t, language } = useLanguage();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [ngoOrg, setNgoOrg] = useState<UserProfile | null>(null);
  const [partnerOrgs, setPartnerOrgs] = useState<Record<string, UserProfile>>({});
  const [offers, setOffers] = useState<ProjectOffer[]>([]);
  const [contracts, setContracts] = useState<ProjectContract[]>([]);
  const [openedContract, setOpenedContract] = useState<ProjectContract | null>(null);

  const [offerAmount, setOfferAmount] = useState<number>(0);
  const [supportType, setSupportType] = useState<SupportType>('financial');
  const [offerNote, setOfferNote] = useState('');
  const [submittingOffer, setSubmittingOffer] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const [selectedContractPartner, setSelectedContractPartner] = useState<UserProfile | null>(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);

  const downloadContract = (contract: ProjectContract) => {
    if (!contract.content) return;
    const url = URL.createObjectURL(new Blob(['\uFEFF', contract.content], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `aligo-umowa-${contract.id || 'projekt'}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const effectiveRole: 'admin' | 'ngo' | 'business' = isAdmin
    ? adminViewMode
    : profile?.role === 'business'
    ? 'business'
    : 'ngo';

  useEffect(() => {
    if (!user || !id) return;

    if (isDemoMode) {
      const found = demoProjects.find((p) => p.id === id) || null;
      if (!found) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setProject(found);
      setNotFound(false);

      if (found.ownerId === user.uid && profile) {
        setNgoOrg(profile);
      } else {
        const sampleOwner = samplePartnerProfiles[found.ownerId];
        setNgoOrg({
          uid: found.ownerId,
          organizationName: sampleOwner?.organizationName || found.ownerName,
          role: 'ngo',
          verificationStatus: 'verified',
          city: sampleOwner?.city || 'Warszawa',
          street: sampleOwner?.street || 'ul. Marszałkowska',
          houseNumber: sampleOwner?.houseNumber || '10',
          postalCode: sampleOwner?.postalCode || '00-001',
          nip: sampleOwner?.nip || '5251234567',
          firstName: sampleOwner?.firstName || 'Anna',
          lastName: sampleOwner?.lastName || 'Kowalska',
        } as UserProfile);
      }

      const partnerIds = Array.from(
        new Set([...(found.interestedBusinesses || []), ...(found.confirmedBusinesses || [])])
      );
      const mappedOrgs: Record<string, UserProfile> = {};
      for (const pid of partnerIds) {
        if (pid === user.uid && profile) {
          mappedOrgs[pid] = profile;
        } else {
          const sampleBiz = samplePartnerProfiles[pid];
          mappedOrgs[pid] = {
            uid: pid,
            organizationName: sampleBiz?.organizationName || 'TechCorp Solutions Sp. z o.o.',
            role: 'business',
            verificationStatus: 'verified',
            city: sampleBiz?.city || 'Warszawa',
            street: sampleBiz?.street || 'ul. Prosta',
            houseNumber: sampleBiz?.houseNumber || '20',
            postalCode: sampleBiz?.postalCode || '00-850',
            nip: sampleBiz?.nip || '5250001122',
            firstName: sampleBiz?.firstName || 'Anna',
            lastName: sampleBiz?.lastName || 'Nowak',
          } as UserProfile;
        }
      }
      setPartnerOrgs(mappedOrgs);

      const currentOffers = demoOffers[id] || [];
      setOffers(currentOffers);
      const myOffer = currentOffers.find((o) => o.businessId === user.uid);
      if (myOffer) {
        setOfferAmount(myOffer.amount);
        setSupportType(myOffer.supportType);
        setOfferNote(myOffer.note || '');
      } else {
        setOfferAmount(found.contributionValue || 0);
      }

      setContracts((demoContracts[id] || []).filter((c) => isAdmin || found.ownerId === user.uid || c.businessId === user.uid));
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubProject = onSnapshot(
      doc(db, 'projects', id),
      (snap) => {
        if (!snap.exists()) {
          setNotFound(true);
          setProject(null);
          setLoading(false);
          return;
        }
        const loaded = { id: snap.id, ...snap.data() } as Project;
        setProject(loaded);
        setNotFound(false);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.GET, `projects/${id}`);
      }
    );

    return () => unsubProject();
  }, [id, user, isDemoMode, demoProjects, demoOffers, demoContracts, profile]);

  // Fetch NGO organization profile, partner organizations, offers, and contracts in live Firestore
  useEffect(() => {
    if (!user || !project || !project.id || isDemoMode) return;

    const loadOwnerOrg = async () => {
      try {
        const orgSnap = await getDoc(doc(db, 'organizations', project.ownerId));
        if (orgSnap.exists()) {
          setNgoOrg(orgSnap.data() as UserProfile);
        }
      } catch (err) {
        console.warn('Failed loading owner org:', err);
      }
    };

    const loadPartnerOrgs = async () => {
      const ids = Array.from(
        new Set([...(project.interestedBusinesses || []), ...(project.confirmedBusinesses || [])])
      );
      if (ids.length === 0) {
        setPartnerOrgs({});
        return;
      }
      const next: Record<string, UserProfile> = {};
      await Promise.all(
        ids.map(async (bizId) => {
          try {
            const snap = await getDoc(doc(db, 'organizations', bizId));
            if (snap.exists()) {
              next[bizId] = snap.data() as UserProfile;
            }
          } catch (err) {
            console.warn(`Failed loading partner org ${bizId}:`, err);
          }
        })
      );
      setPartnerOrgs(next);
    };

    loadOwnerOrg();
    loadPartnerOrgs();

    const isOwnerOrAdmin = project.ownerId === user.uid || isAdmin;
    const isParticipant =
      isOwnerOrAdmin ||
      Boolean(project.interestedBusinesses?.includes(user.uid)) ||
      Boolean(project.confirmedBusinesses?.includes(user.uid));

    let unsubOffers: (() => void) | null = null;
    if (isOwnerOrAdmin) {
      unsubOffers = onSnapshot(
        collection(db, 'projects', project.id, 'offers'),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProjectOffer));
          setOffers(list);
        },
        (err) => console.warn('Offers listener warning:', err)
      );
    } else {
      unsubOffers = onSnapshot(
        doc(db, 'projects', project.id, 'offers', user.uid),
        (snap) => {
          if (snap.exists()) {
            const mine = { id: snap.id, ...snap.data() } as ProjectOffer;
            setOffers([mine]);
            setOfferAmount(mine.amount);
            setSupportType(mine.supportType);
            setOfferNote(mine.note || '');
          } else {
            setOffers([]);
            setOfferAmount((prev) => (prev === 0 && project.contributionValue ? project.contributionValue : prev));
          }
        },
        (err) => console.warn('My offer listener warning:', err)
      );
    }

    let unsubContracts: (() => void) | null = null;
    if (isParticipant) {
      unsubContracts = onSnapshot(
        isOwnerOrAdmin
          ? collection(db, 'projects', project.id, 'contracts')
          : query(collection(db, 'projects', project.id, 'contracts'), where('businessId', '==', user.uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ProjectContract));
          list.sort((a, b) => {
            const ta = (a.createdAt as any)?.toDate ? (a.createdAt as any).toDate().getTime() : new Date(a.createdAt).getTime();
            const tb = (b.createdAt as any)?.toDate ? (b.createdAt as any).toDate().getTime() : new Date(b.createdAt).getTime();
            return (tb || 0) - (ta || 0);
          });
          setContracts(list);
        },
        (err) => console.warn('Contracts listener warning:', err)
      );
    } else {
      setContracts([]);
    }

    return () => {
      if (unsubOffers) unsubOffers();
      if (unsubContracts) unsubContracts();
    };
  }, [project?.id, project?.ownerId, project?.interestedBusinesses?.length, project?.confirmedBusinesses?.length, user, isDemoMode, isAdmin]);

  if (authLoading || loading) {
    return <div className="max-w-5xl mx-auto px-4 py-16 text-center text-slate-500">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  if (notFound || !project) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <AlertCircle className="h-12 w-12 text-slate-300 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-slate-900 mb-2">
          {language === 'en' ? 'Project Not Found' : 'Nie znaleziono projektu'}
        </h1>
        <p className="text-slate-500 mb-6">
          {language === 'en'
            ? 'The initiative you are looking for may have been removed or is unavailable.'
            : 'Projekt, którego szukasz, mógł zostać usunięty lub nie istnieje.'}
        </p>
        <Link to="/projects">
          <Button className="rounded-full bg-blue-600 hover:bg-blue-700">
            {t('projects.title', 'Baza projektów NGO')}
          </Button>
        </Link>
      </div>
    );
  }

  const title = language === 'en' && project.titleEn ? project.titleEn : project.title;
  const assumptions = language === 'en' && project.assumptionsEn ? project.assumptionsEn : project.assumptions;
  const effect = language === 'en' && project.effectEn ? project.effectEn : project.effect;

  const categoryMap: Record<string, string> = {
    'Ekologia': 'Ecology',
    'Edukacja': 'Education',
    'Zdrowie': 'Health',
    'Kultura': 'Culture',
    'Pomoc Społeczna': 'Social Help',
    'Inne': 'Other',
  };
  const categoryLabel =
    language === 'en'
      ? project.categoryEn || categoryMap[project.category || ''] || project.category
      : project.category;

  const statusLabels: Record<string, string> = {
    'planned': t('dashboard.status_planned', 'Planowany'),
    'in-progress': t('dashboard.status_in_progress', 'W realizacji'),
    'completed': t('dashboard.status_completed', 'Zrealizowany'),
  };

  const statusColors: Record<string, string> = {
    'planned': 'bg-blue-100 text-blue-700 border-blue-200',
    'in-progress': 'bg-amber-100 text-amber-700 border-amber-200',
    'completed': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  };

  const supportTypeLabels: Record<SupportType, string> = {
    'financial': language === 'en' ? 'Financial Support' : 'Wsparcie finansowe',
    'in-kind': language === 'en' ? 'In-kind / Equipment' : 'Wsparcie rzeczowe / sprzęt',
    'volunteering': language === 'en' ? 'Employee Volunteering' : 'Wolontariat pracowniczy',
    'mixed': language === 'en' ? 'Mixed (Financial + Volunteering)' : 'Mieszane (finansowe + wolontariat)',
  };

  const formatDate = (val: any) => {
    if (!val) return '—';
    const d = val?.toDate ? val.toDate() : new Date(val);
    return isNaN(d.getTime()) ? String(val) : d.toLocaleDateString(language === 'en' ? 'en-US' : 'pl-PL');
  };

  const isOwner = project.ownerId === user.uid || isAdmin;
  const isInterested = Boolean(project.interestedBusinesses?.includes(user.uid));
  const isConfirmed = Boolean(project.confirmedBusinesses?.includes(user.uid));
  const canExpressInterest = effectiveRole === 'business' && project.ownerId !== user.uid && project.status !== 'completed';
  const canChat =
    (project.status === 'in-progress' || project.status === 'completed') &&
    (isOwner || isConfirmed || isInterested);

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project.id || !user || !profile || submittingOffer) return;

    const cleanAmount = Math.max(0, Number(offerAmount) || 0);
    const cleanNote = offerNote.trim().slice(0, 1000);
    setSubmittingOffer(true);
    setNotice(null);

    if (isDemoMode) {
      upsertDemoOffer(project.id, cleanAmount, supportType, cleanNote);
      addDemoNotification({
        type: 'interest_expressed',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `Wysłano ofertę wsparcia (${cleanAmount.toLocaleString('pl-PL')} PLN) do projektu „${project.title}”.`,
        messageEn: `Submitted a support offer (${cleanAmount.toLocaleString('en-US')} PLN) for "${project.titleEn || project.title}".`,
      });
      setSubmittingOffer(false);
      setNotice({
        type: 'info',
        text: language === 'en' ? 'Your support offer has been saved.' : 'Twoja oferta wsparcia została zapisana.',
      });
      return;
    }

    try {
      const offerRef = doc(db, 'projects', project.id, 'offers', user.uid);
      const existingSnap = await getDoc(offerRef);
      const offerData: Record<string, any> = {
        projectId: project.id,
        businessId: user.uid,
        businessName: (profile.organizationName || 'Partner Biznesowy').slice(0, 200),
        amount: cleanAmount,
        supportType,
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) {
        offerData.note = cleanNote;
      }

      if (existingSnap.exists()) {
        offerData.createdAt = existingSnap.data().createdAt;
        await updateDoc(offerRef, offerData);
      } else {
        offerData.createdAt = serverTimestamp();
        await setDoc(offerRef, offerData);
      }

      if (!isInterested) {
        await updateDoc(doc(db, 'projects', project.id), {
          interestedBusinesses: arrayUnion(user.uid),
          updatedAt: serverTimestamp(),
        });
      }

      await createNotification({
        recipientId: project.ownerId,
        actorId: user.uid,
        actorName: profile.organizationName || 'Partner Biznesowy',
        type: 'interest_expressed',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `${profile.organizationName || 'Firma'} zgłosiła zainteresowanie projektem „${project.title}” (oferta: ${cleanAmount.toLocaleString('pl-PL')} PLN).`,
        messageEn: `${profile.organizationName || 'A business'} expressed interest in "${project.titleEn || project.title}" (offer: ${cleanAmount.toLocaleString('en-US')} PLN).`,
      });

      setNotice({
        type: 'info',
        text:
          language === 'en'
            ? 'Support offer submitted! The NGO can now review and confirm partnership.'
            : 'Zgłoszenie i oferta wsparcia zostały wysłane do NGO!',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `projects/${project.id}/offers/${user.uid}`);
      setNotice({
        type: 'error',
        text: language === 'en' ? 'Failed to submit offer.' : 'Nie udało się wysłać oferty.',
      });
    } finally {
      setSubmittingOffer(false);
    }
  };

  const handleWithdrawInterest = async () => {
    if (!project.id || !user || !profile || withdrawing) return;
    setWithdrawing(true);
    setNotice(null);

    if (isDemoMode) {
      withdrawDemoOffer(project.id);
      addDemoNotification({
        type: 'interest_withdrawn',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `Wycofano zainteresowanie projektem „${project.title}”.`,
        messageEn: `Withdrew interest from "${project.titleEn || project.title}".`,
      });
      setWithdrawing(false);
      setNotice({
        type: 'info',
        text: language === 'en' ? 'Interest withdrawn.' : 'Wycofano zainteresowanie projektem.',
      });
      return;
    }

    try {
      try {
        await deleteDoc(doc(db, 'projects', project.id, 'offers', user.uid));
      } catch (err) {
        console.warn('Offer delete skipped:', err);
      }

      await updateDoc(doc(db, 'projects', project.id), {
        interestedBusinesses: arrayRemove(user.uid),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientId: project.ownerId,
        actorId: user.uid,
        actorName: profile.organizationName || 'Partner Biznesowy',
        type: 'interest_withdrawn',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `${profile.organizationName || 'Firma'} wycofała zainteresowanie projektem „${project.title}”.`,
        messageEn: `${profile.organizationName || 'A business'} withdrew interest from "${project.titleEn || project.title}".`,
      });

      setOfferNote('');
      setNotice({
        type: 'info',
        text: language === 'en' ? 'Your interest has been withdrawn.' : 'Wycofano zgłoszenie zainteresowania.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
      setNotice({
        type: 'error',
        text: language === 'en' ? 'Could not withdraw interest.' : 'Nie udało się wycofać zainteresowania.',
      });
    } finally {
      setWithdrawing(false);
    }
  };

  const handleConfirmPartner = async (bizId: string) => {
    if (!project.id || !user || !profile) return;

    if (isDemoMode) {
      setDemoProjects((prev) =>
        prev.map((p) =>
          p.id === project.id
            ? {
                ...p,
                confirmedBusinesses: Array.from(new Set([...(p.confirmedBusinesses || []), bizId])),
                interestedBusinesses: (p.interestedBusinesses || []).filter((i) => i !== bizId),
              }
            : p
        )
      );
      addDemoNotification({
        type: 'partnership_confirmed',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `Potwierdzono partnera biznesowego w projekcie „${project.title}”.`,
        messageEn: `Confirmed a business partner for "${project.titleEn || project.title}".`,
      });
      return;
    }

    try {
      await updateDoc(doc(db, 'projects', project.id), {
        confirmedBusinesses: arrayUnion(bizId),
        interestedBusinesses: arrayRemove(bizId),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientId: bizId,
        actorId: user.uid,
        actorName: profile.organizationName || project.ownerName,
        type: 'partnership_confirmed',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `NGO ${project.ownerName} potwierdziło Twoje partnerstwo w projekcie „${project.title}”!`,
        messageEn: `${project.ownerName} confirmed your partnership on "${project.titleEn || project.title}"!`,
      });

      setNotice({
        type: 'info',
        text: language === 'en' ? 'Business partner confirmed!' : 'Partner biznesowy został potwierdzony!',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
    }
  };

  const handleStatusChange = async (nextStatus: 'in-progress' | 'completed') => {
    if (!project.id || !user || !profile) return;
    if (isDemoMode) {
      setDemoProjects((prev) => prev.map((p) => (p.id === project.id ? { ...p, status: nextStatus } : p)));
      return;
    }
    try {
      await updateDoc(doc(db, 'projects', project.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      const statusTextPl = nextStatus === 'in-progress' ? 'W realizacji' : 'Zrealizowany';
      const statusTextEn = nextStatus === 'in-progress' ? 'In Progress' : 'Completed';
      await Promise.all(
        (project.confirmedBusinesses || []).map((bizId) =>
          createNotification({
            recipientId: bizId,
            actorId: user.uid,
            actorName: profile.organizationName || project.ownerName,
            type: 'status_changed',
            projectId: project.id,
            projectTitle: project.title,
            messagePl: `Status projektu „${project.title}” zmieniono na: ${statusTextPl}.`,
            messageEn: `Project "${project.titleEn || project.title}" status changed to: ${statusTextEn}.`,
          })
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
    }
  };

  const openContractForPartner = (partnerId?: string) => {
    const resolvedPartnerId =
      partnerId ||
      (effectiveRole === 'business'
        ? project.ownerId
        : project.confirmedBusinesses?.[0] || project.interestedBusinesses?.[0] || '');

    if (!resolvedPartnerId) return;

    const loadedPartner =
      resolvedPartnerId === project.ownerId
        ? ngoOrg
        : partnerOrgs[resolvedPartnerId] ||
          ({
            uid: resolvedPartnerId,
            organizationName:
              offers.find((o) => o.businessId === resolvedPartnerId)?.businessName || 'Partner Biznesowy',
            city: '—',
            nip: '—',
            role: 'business',
          } as UserProfile);

    setSelectedContractPartner(loadedPartner || null);
    setShowContractModal(true);
  };

  const renderVerificationPill = (status?: string) => {
    if (status === 'verified') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
          <BadgeCheck className="h-3.5 w-3.5" />
          {language === 'en' ? 'Aligo Verified' : 'Zweryfikowana przez Aligo'}
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
          <Clock className="h-3.5 w-3.5" />
          {language === 'en' ? 'Verification Pending' : 'Oczekuje na weryfikację'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
        <ShieldAlert className="h-3.5 w-3.5" />
        {language === 'en' ? 'Unverified' : 'Niezweryfikowana'}
      </span>
    );
  };

  const myOffer = offers.find((o) => o.businessId === user.uid);
  const contractPartnerOffer = selectedContractPartner
    ? offers.find((o) => o.businessId === selectedContractPartner.uid)
    : offers[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {openedContract?.content && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-label={language === 'en' ? 'Saved agreement' : 'Zapisana umowa'}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            <div className="p-6 border-b flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold">{language === 'en' ? 'Saved agreement' : 'Zapisana umowa'}</h2>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => downloadContract(openedContract)}>{language === 'en' ? 'Download TXT' : 'Pobierz TXT'}</Button>
                <Button variant="ghost" onClick={() => setOpenedContract(null)} aria-label={language === 'en' ? 'Close' : 'Zamknij'}><X className="h-5 w-5" /></Button>
              </div>
            </div>
            <pre className="p-8 overflow-auto whitespace-pre-wrap break-words font-serif text-sm leading-relaxed">{openedContract.content}</pre>
          </div>
        </div>
      )}
      {showContractModal && selectedContractPartner && (
        <ContractGenerator
          project={project}
          ngoProfile={
            effectiveRole === 'business'
              ? selectedContractPartner
              : ngoOrg || profile
          }
          businessProfile={
            effectiveRole === 'business'
              ? profile
              : selectedContractPartner
          }
          offerAmount={contractPartnerOffer?.amount}
          onContractSaved={(created) => {
            if (!isDemoMode) {
              setContracts((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
            }
          }}
          onClose={() => setShowContractModal(false)}
        />
      )}

      {showChatModal && <Chat project={project} onClose={() => setShowChatModal(false)} />}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <Link to="/projects">
          <Button variant="ghost" className="gap-2 text-slate-600 hover:text-blue-600">
            <ArrowLeft className="h-4 w-4" />
            {language === 'en' ? 'Back to Directory' : 'Powrót do bazy projektów'}
          </Button>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {isOwner && project.status !== 'completed' && (
            <Link to={`/edit-project/${project.id}`}>
              <Button variant="outline" className="gap-2 rounded-full">
                <Edit className="h-4 w-4" />
                {t('dashboard.edit_btn', 'Edytuj')}
              </Button>
            </Link>
          )}
          {canChat && (
            <Button
              variant="outline"
              onClick={() => setShowChatModal(true)}
              className="gap-2 rounded-full text-blue-600 border-blue-200 hover:bg-blue-50"
            >
              <MessageSquare className="h-4 w-4" />
              {t('dashboard.chat_btn', 'Czat')}
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`mb-6 p-4 rounded-2xl border flex items-center justify-between gap-4 ${
            notice.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            {notice.type === 'error' ? <AlertCircle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
            <span>{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)} className="p-1 hover:opacity-70">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            {isSafeHttpUrl(project.imageUrl) && (
              <div className="h-72 w-full overflow-hidden">
                <img
                  src={project.imageUrl}
                  alt={title}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}

            <div className="p-8 md:p-10 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusColors[project.status]}`}>
                  {statusLabels[project.status]}
                </span>
                {categoryLabel && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                    {categoryLabel}
                  </span>
                )}
                {project.contractGenerated && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <FileText className="h-3.5 w-3.5" />
                    {language === 'en' ? 'Agreement Saved' : 'Umowa zapisana'}
                  </span>
                )}
              </div>

              <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 leading-tight">{title}</h1>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-3">
                  <Calendar className="h-5 w-5 text-blue-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">{t('project_form.deadline', 'Termin')}</p>
                    <p className="text-sm font-semibold text-slate-900">{formatDate(project.deadline)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Coins className="h-5 w-5 text-amber-500 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">{t('projects.budget', 'Budżet')}</p>
                    <p className="text-sm font-semibold text-slate-900">
                      {typeof project.contributionValue === 'number' && project.contributionValue > 0
                        ? `${project.contributionValue.toLocaleString()} PLN`
                        : '—'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Users className="h-5 w-5 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase text-slate-400">
                      {t('projects.confirmed_partner', 'Potwierdzeni partnerzy')}
                    </p>
                    <p className="text-sm font-semibold text-slate-900">{project.confirmedBusinesses?.length || 0}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
                  <Target className="h-5 w-5 text-blue-600" />
                  <h2>{t('project_form.assumptions', 'Założenia projektu')}</h2>
                </div>
                <p className="text-slate-700 leading-relaxed whitespace-pre-line">{assumptions}</p>
              </div>

              <div className="space-y-4 pt-6 border-t border-slate-100">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-lg">
                  <Sparkles className="h-5 w-5 text-emerald-600" />
                  <h2>{t('project_form.effect', 'Planowany efekt społeczny')}</h2>
                </div>
                <p className="text-slate-700 leading-relaxed whitespace-pre-line">{effect}</p>
              </div>
            </div>
          </div>

          {/* NGO Owner / Admin Partner Management & Offers */}
          {isOwner && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <HandCoins className="h-6 w-6 text-blue-600" />
                  <h2 className="text-xl font-bold text-slate-900">
                    {language === 'en' ? 'Partner Offers & Collaborations' : 'Oferty wsparcia i partnerzy'}
                  </h2>
                </div>
                <div className="flex gap-2">
                  {project.status === 'planned' && (project.confirmedBusinesses?.length || 0) > 0 && (
                    <Button
                      onClick={() => handleStatusChange('in-progress')}
                      className="bg-amber-500 hover:bg-amber-600 text-white rounded-full text-xs"
                    >
                      {language === 'en' ? 'Start Execution' : 'Rozpocznij realizację'}
                    </Button>
                  )}
                  {project.status === 'in-progress' && (
                    <Button
                      onClick={() => handleStatusChange('completed')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs"
                    >
                      {language === 'en' ? 'Mark Completed' : 'Oznacz jako zrealizowany'}
                    </Button>
                  )}
                </div>
              </div>

              {(project.interestedBusinesses?.length || 0) === 0 && (project.confirmedBusinesses?.length || 0) === 0 ? (
                <p className="text-sm text-slate-500">
                  {language === 'en'
                    ? 'No business partners have submitted an offer yet.'
                    : 'Żadna firma nie złożyła jeszcze oferty wsparcia dla tego projektu.'}
                </p>
              ) : (
                <div className="space-y-4">
                  {(project.confirmedBusinesses || []).map((bizId) => {
                    const org = partnerOrgs[bizId];
                    const offer = offers.find((o) => o.businessId === bizId);
                    return (
                      <div key={bizId} className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {org?.organizationName || offer?.businessName || 'Partner Biznesowy'}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
                              {language === 'en' ? 'Confirmed Partner' : 'Potwierdzony'}
                            </span>
                            {renderVerificationPill(org?.verificationStatus)}
                          </div>
                          {offer && (
                            <p className="text-sm text-slate-700">
                              {language === 'en' ? 'Offer' : 'Oferta'}: <strong>{offer.amount.toLocaleString()} PLN</strong> •{' '}
                              {supportTypeLabels[offer.supportType]}
                              {offer.note ? ` — "${offer.note}"` : ''}
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openContractForPartner(bizId)}
                          className="gap-2 border-emerald-300 text-emerald-700 hover:bg-emerald-100 shrink-0"
                        >
                          <FileText className="h-4 w-4" />
                          {language === 'en' ? 'Generate Contract' : 'Generuj umowę'}
                        </Button>
                      </div>
                    );
                  })}

                  {(project.interestedBusinesses || []).map((bizId) => {
                    const org = partnerOrgs[bizId];
                    const offer = offers.find((o) => o.businessId === bizId);
                    return (
                      <div key={bizId} className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {org?.organizationName || offer?.businessName || 'Partner Biznesowy'}
                            </span>
                            {renderVerificationPill(org?.verificationStatus)}
                          </div>
                          {offer ? (
                            <p className="text-sm text-slate-700">
                              {language === 'en' ? 'Proposed offer' : 'Proponowana oferta'}:{' '}
                              <strong>{offer.amount.toLocaleString()} PLN</strong> • {supportTypeLabels[offer.supportType]}
                              {offer.note ? ` — "${offer.note}"` : ''}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-500">
                              {language === 'en' ? 'Expressed interest (no amount specified)' : 'Zgłoszone zainteresowanie'}
                            </p>
                          )}
                        </div>
                        {project.status !== 'completed' && (
                          <Button
                            size="sm"
                            onClick={() => handleConfirmPartner(bizId)}
                            className="bg-blue-600 hover:bg-blue-700 text-white shrink-0"
                          >
                            {t('dashboard.confirm_partnership', 'Potwierdź partnerstwo')}
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Contract History (visible to owner, admin, and participating businesses) */}
          {(isOwner || isConfirmed || isInterested) && (
            <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <History className="h-6 w-6 text-indigo-600" />
                  <h2 className="text-xl font-bold text-slate-900">
                    {language === 'en' ? 'Saved Contracts History' : 'Historia zapisanych umów'}
                  </h2>
                </div>
                {isConfirmed && effectiveRole === 'business' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openContractForPartner(project.ownerId)}
                    className="gap-2 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  >
                    <FileText className="h-4 w-4" />
                    {t('about_platform.contract_gen', 'Umowa')}
                  </Button>
                )}
              </div>

              {contracts.length === 0 ? (
                <p className="text-sm text-slate-500">
                  {language === 'en'
                    ? 'No contracts have been saved to this project yet.'
                    : 'Nie zapisano jeszcze żadnej umowy dla tego projektu.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {contracts.map((c) => (
                    <div key={c.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">
                          {c.ngoName} ↔ {c.businessName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDate(c.createdAt)} • {c.language.toUpperCase()}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">{Number(c.amount || 0).toLocaleString()} PLN</span>
                        {c.content ? <>
                          <Button size="sm" variant="outline" onClick={() => setOpenedContract(c)}>{language === 'en' ? 'Open' : 'Otwórz'}</Button>
                          <Button size="sm" variant="outline" onClick={() => downloadContract(c)}>{language === 'en' ? 'Download TXT' : 'Pobierz TXT'}</Button>
                        </> : <span className="text-xs text-slate-500">{language === 'en' ? 'Only metadata was saved; document text is unavailable.' : 'Zapisano tylko dane umowy; treść dokumentu jest niedostępna.'}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* NGO Organization Card */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                <Heart className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">
                  {language === 'en' ? 'Organizer (NGO)' : 'Organizator (NGO)'}
                </p>
                <h3 className="font-bold text-slate-900">{ngoOrg?.organizationName || project.ownerName}</h3>
              </div>
            </div>

            <div>{renderVerificationPill(ngoOrg?.verificationStatus)}</div>

            <div className="space-y-2 text-sm text-slate-600 pt-2 border-t border-slate-100">
              {ngoOrg?.city && (
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>{ngoOrg.city}</span>
                </div>
              )}
              {ngoOrg?.nip && (
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>NIP: {ngoOrg.nip}</span>
                </div>
              )}
              {ngoOrg?.foundationDate && (
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>
                    {language === 'en' ? 'Founded:' : 'Założona:'} {ngoOrg.foundationDate}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Business Support Offer Box */}
          {canExpressInterest && (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center gap-2">
                <HandCoins className="h-5 w-5 text-emerald-600" />
                <h3 className="text-lg font-bold text-slate-900">
                  {isConfirmed
                    ? t('projects.confirmed_partner', 'Potwierdzony Partner')
                    : isInterested
                    ? language === 'en'
                      ? 'Your Support Offer'
                      : 'Twoja oferta wsparcia'
                    : t('projects.express_interest', 'Zgłoś wsparcie projektu')}
                </h3>
              </div>

              {isConfirmed ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm space-y-2">
                  <p className="font-bold">
                    {language === 'en'
                      ? 'Your company is a confirmed partner on this project!'
                      : 'Twoja firma jest potwierdzonym partnerem tego projektu!'}
                  </p>
                  {myOffer && (
                    <p>
                      {language === 'en' ? 'Agreed offer:' : 'Zadeklarowane wsparcie:'}{' '}
                      <strong>{myOffer.amount.toLocaleString()} PLN</strong>
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitOffer} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                      {language === 'en' ? 'Funding / Support Value (PLN)' : 'Deklarowana kwota wsparcia (PLN)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={offerAmount}
                      onChange={(e) => setOfferAmount(Math.max(0, Number(e.target.value)))}
                      className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500 text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                      {language === 'en' ? 'Form of Support' : 'Forma wsparcia'}
                    </label>
                    <select
                      value={supportType}
                      onChange={(e) => setSupportType(e.target.value as SupportType)}
                      className="w-full p-3 rounded-xl border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    >
                      <option value="financial">{supportTypeLabels.financial}</option>
                      <option value="in-kind">{supportTypeLabels['in-kind']}</option>
                      <option value="volunteering">{supportTypeLabels.volunteering}</option>
                      <option value="mixed">{supportTypeLabels.mixed}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                      {language === 'en' ? 'Message for NGO (optional)' : 'Wiadomość dla NGO (opcjonalnie)'}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={offerNote}
                      onChange={(e) => setOfferNote(e.target.value)}
                      placeholder={
                        language === 'en'
                          ? 'Describe how your company would like to contribute...'
                          : 'Opisz krótko zakres proponowanego wsparcia...'
                      }
                      className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={submittingOffer}
                    className="w-full gap-2 bg-blue-600 hover:bg-blue-700 rounded-xl h-11"
                  >
                    <Send className="h-4 w-4" />
                    {submittingOffer
                      ? language === 'en'
                        ? 'Submitting...'
                        : 'Wysyłanie...'
                      : isInterested
                      ? language === 'en'
                        ? 'Update Support Offer'
                        : 'Zaktualizuj ofertę'
                      : t('projects.express_interest', 'Zgłoś zainteresowanie i ofertę')}
                  </Button>

                  {isInterested && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={withdrawing}
                      onClick={handleWithdrawInterest}
                      className="w-full gap-2 text-red-600 border-red-200 hover:bg-red-50 rounded-xl"
                    >
                      <X className="h-4 w-4" />
                      {withdrawing
                        ? language === 'en'
                          ? 'Withdrawing...'
                          : 'Wycofywanie...'
                        : language === 'en'
                        ? 'Withdraw Interest'
                        : 'Wycofaj zainteresowanie'}
                    </Button>
                  )}
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

