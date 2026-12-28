import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Navigate, Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import {
  Heart,
  PlusCircle,
  AlertCircle,
  ArrowRight,
  TrendingUp,
  Trophy,
  FileBarChart,
  RefreshCw,
  UserCircle,
  Sparkles,
  CheckCircle2,
  X,
  ShieldCheck,
  Users,
  FolderKanban,
  Trash2,
  BadgeCheck,
  Clock,
  ShieldAlert,
  Inbox,
  Check,
  ClipboardCheck,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import OrganizationMarkers from '../components/OrganizationMarkers';
import OrganizationBadges from '../components/OrganizationBadges';
import ISO26000Info from '../components/ISO26000Info';
import CSRImpactChart from '../components/CSRImpactChart';
import { ContactInquiry, Project, ProjectOffer, UserProfile, VerificationStatus } from '../types';
import ProjectCard from '../components/ProjectCard';
import Gamification from '../components/Gamification';
import ContractGenerator from '../components/ContractGenerator';
import Chat from '../components/Chat';
import AnnualReport from '../components/AnnualReport';
import { seedUserStarterProjects, samplePartnerProfiles } from '../seed';
import { calculateBadges } from '../utils/badgeCalculator';
import { createNotification } from '../utils/notifications';

export default function Dashboard() {
  const {
    user,
    profile,
    loading: authLoading,
    setRole,
    isDemoMode,
    isAdmin,
    adminViewMode,
    setAdminViewMode,
    demoProjects,
    setDemoProjects,
    demoOffers,
    withdrawDemoOffer,
    addDemoNotification,
  } = useAuth();
  const { t, language } = useLanguage();
  const [projects, setProjects] = useState<Project[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [selectedProjectForContract, setSelectedProjectForContract] = useState<Project | null>(null);
  const [selectedContractOfferAmount, setSelectedContractOfferAmount] = useState<number | undefined>(undefined);
  const [selectedProjectForChat, setSelectedProjectForChat] = useState<Project | null>(null);
  const [showAnnualReport, setShowAnnualReport] = useState(false);
  const [partnerProfile, setPartnerProfile] = useState<UserProfile | null>(null);
  const [interestedProfiles, setInterestedProfiles] = useState<Record<string, UserProfile[]>>({});
  const [interestedOffers, setInterestedOffers] = useState<Record<string, ProjectOffer[]>>({});
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteProjectId, setConfirmDeleteProjectId] = useState<string | null>(null);
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState<string | null>(null);

  const effectiveRole: 'admin' | 'ngo' | 'business' = isAdmin
    ? adminViewMode
    : profile?.role === 'business'
    ? 'business'
    : 'ngo';

  useEffect(() => {
    if (!user || !profile) return;

    if (isDemoMode) {
      const filtered =
        effectiveRole === 'ngo'
          ? demoProjects.filter((p) => p.ownerId === user.uid)
          : demoProjects.filter(
              (p) => p.interestedBusinesses?.includes(user.uid) || p.confirmedBusinesses?.includes(user.uid)
            );
      setProjects(filtered);
      setLoadingProjects(false);

      const mapped: Record<string, UserProfile[]> = {};
      const mappedOffers: Record<string, ProjectOffer[]> = {};
      for (const p of filtered) {
        if (p.id && p.interestedBusinesses?.length) {
          mapped[p.id] = p.interestedBusinesses.map((id) => ({
            uid: id,
            organizationName: samplePartnerProfiles[id]?.organizationName || 'Partner Biznesowy Sp. z o.o.',
            role: 'business',
            verificationStatus: 'verified',
          })) as UserProfile[];
        }
        if (p.id && demoOffers[p.id]?.length) {
          mappedOffers[p.id] = demoOffers[p.id];
        }
      }
      setInterestedProfiles(mapped);
      setInterestedOffers(mappedOffers);
      return;
    }

    setLoadingProjects(true);
    let unsubscribe: () => void;

    if (effectiveRole === 'admin') {
      const qAll = query(collection(db, 'projects'));
      unsubscribe = onSnapshot(
        qAll,
        (snapshot) => {
          const projectsData = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as Project[];
          setProjects(projectsData);
          setLoadingProjects(false);
          handleInterestedProfiles(projectsData);
        },
        (err) => {
          setLoadingProjects(false);
          handleFirestoreError(err, OperationType.LIST, 'projects');
        }
      );
    } else if (effectiveRole === 'ngo') {
      const q = query(collection(db, 'projects'), where('ownerId', '==', user.uid));
      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const projectsData = snapshot.docs.map((d) => ({
            id: d.id,
            ...d.data(),
          })) as Project[];
          setProjects(projectsData);
          setLoadingProjects(false);
          handleInterestedProfiles(projectsData);
        },
        (err) => {
          setLoadingProjects(false);
          handleFirestoreError(err, OperationType.LIST, 'projects');
        }
      );
    } else {
      const qInterested = query(collection(db, 'projects'), where('interestedBusinesses', 'array-contains', user.uid));
      const qConfirmed = query(collection(db, 'projects'), where('confirmedBusinesses', 'array-contains', user.uid));

      let interestedData: Project[] = [];
      let confirmedData: Project[] = [];

      const updateBusinessProjects = () => {
        const combined = [...interestedData, ...confirmedData];
        const unique = Array.from(new Map(combined.map((p) => [p.id, p])).values());
        setProjects(unique);
        setLoadingProjects(false);
      };

      const unsubInterested = onSnapshot(
        qInterested,
        (snap) => {
          interestedData = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
          updateBusinessProjects();
        },
        (err) => {
          setLoadingProjects(false);
          handleFirestoreError(err, OperationType.LIST, 'projects');
        }
      );

      const unsubConfirmed = onSnapshot(
        qConfirmed,
        (snap) => {
          confirmedData = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Project));
          updateBusinessProjects();
        },
        (err) => {
          setLoadingProjects(false);
          handleFirestoreError(err, OperationType.LIST, 'projects');
        }
      );

      unsubscribe = () => {
        unsubInterested();
        unsubConfirmed();
      };
    }

    return () => unsubscribe();
  }, [user, profile, isDemoMode, demoProjects, demoOffers, effectiveRole]);

  useEffect(() => {
    if (!user || !isAdmin || effectiveRole !== 'admin' || isDemoMode) {
      return;
    }

    setLoadingUsers(true);
    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as UserProfile));
        setLoadingUsers(false);
      },
      (err) => {
        setLoadingUsers(false);
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );

    setLoadingInquiries(true);
    const unsubInquiries = onSnapshot(
      collection(db, 'contactInquiries'),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ContactInquiry));
        list.sort((a, b) => {
          if (a.status !== b.status) return a.status === 'new' ? -1 : 1;
          const ta = (a.createdAt as any)?.toDate ? (a.createdAt as any).toDate().getTime() : 0;
          const tb = (b.createdAt as any)?.toDate ? (b.createdAt as any).toDate().getTime() : 0;
          return tb - ta;
        });
        setInquiries(list);
        setLoadingInquiries(false);
      },
      (err) => {
        setLoadingInquiries(false);
        handleFirestoreError(err, OperationType.LIST, 'contactInquiries');
      }
    );

    return () => {
      unsubUsers();
      unsubInquiries();
    };
  }, [user, isAdmin, effectiveRole, isDemoMode]);

  const handleInterestedProfiles = async (projectsData: Project[]) => {
    const newInterestedProfiles: Record<string, UserProfile[]> = {};
    const newInterestedOffers: Record<string, ProjectOffer[]> = {};
    for (const project of projectsData) {
      if (!project.id) continue;
      if (project.interestedBusinesses && project.interestedBusinesses.length > 0) {
        const profiles: UserProfile[] = [];
        for (const bizId of project.interestedBusinesses) {
          try {
            const orgDoc = await getDoc(doc(db, 'organizations', bizId));
            if (orgDoc.exists()) {
              profiles.push(orgDoc.data() as UserProfile);
            }
          } catch (err) {
            console.warn(`Could not load partner organization ${bizId}:`, err);
          }
        }
        newInterestedProfiles[project.id] = profiles;
      }

      if ((project.ownerId === user?.uid || isAdmin) && ((project.interestedBusinesses?.length || 0) > 0 || (project.confirmedBusinesses?.length || 0) > 0)) {
        try {
          const offersSnap = await getDocs(collection(db, 'projects', project.id, 'offers'));
          newInterestedOffers[project.id] = offersSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ProjectOffer));
        } catch (err) {
          console.warn(`Could not load offers for ${project.id}:`, err);
        }
      }
    }
    setInterestedProfiles(newInterestedProfiles);
    setInterestedOffers(newInterestedOffers);
  };

  const handleStatusChange = async (projectId: string, newStatus: 'planned' | 'in-progress' | 'completed') => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (isDemoMode) {
      setDemoProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, status: newStatus, updatedAt: new Date() } : p))
      );
      if (targetProject) {
        addDemoNotification({
          type: 'status_changed',
          projectId,
          projectTitle: targetProject.title,
          messagePl: `Zmieniono status projektu „${targetProject.title}” na: ${newStatus}.`,
          messageEn: `Updated status of "${targetProject.titleEn || targetProject.title}" to: ${newStatus}.`,
        });
      }
      return;
    }

    try {
      await updateDoc(doc(db, 'projects', projectId), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      if (targetProject && user && profile) {
        const labelPl = newStatus === 'in-progress' ? 'W realizacji' : newStatus === 'completed' ? 'Zrealizowany' : 'Planowany';
        const labelEn = newStatus === 'in-progress' ? 'In Progress' : newStatus === 'completed' ? 'Completed' : 'Planned';
        await Promise.all(
          (targetProject.confirmedBusinesses || []).map((bizId) =>
            createNotification({
              recipientId: bizId,
              actorId: user.uid,
              actorName: profile.organizationName || targetProject.ownerName,
              type: 'status_changed',
              projectId,
              projectTitle: targetProject.title,
              messagePl: `Status projektu „${targetProject.title}” został zmieniony na: ${labelPl}.`,
              messageEn: `Project "${targetProject.titleEn || targetProject.title}" status changed to: ${labelEn}.`,
            })
          )
        );
      }

      if (newStatus === 'completed' && profile && user && effectiveRole !== 'admin') {
        const completedCount = projects.filter((p) => p.id === projectId || p.status === 'completed').length;
        await updateDoc(doc(db, 'users', user.uid), {
          completedProjectsCount: completedCount,
          platformProjectsCount: projects.length,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  const handleConfirmBusiness = async (projectId: string, businessId: string) => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (isDemoMode) {
      setDemoProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? {
                ...p,
                confirmedBusinesses: Array.from(new Set([...(p.confirmedBusinesses || []), businessId])),
                interestedBusinesses: (p.interestedBusinesses || []).filter((id) => id !== businessId),
              }
            : p
        )
      );
      if (targetProject) {
        addDemoNotification({
          type: 'partnership_confirmed',
          projectId,
          projectTitle: targetProject.title,
          messagePl: `Potwierdzono partnera biznesowego w projekcie „${targetProject.title}”.`,
          messageEn: `Confirmed business partner for "${targetProject.titleEn || targetProject.title}".`,
        });
      }
      return;
    }

    try {
      await updateDoc(doc(db, 'projects', projectId), {
        confirmedBusinesses: arrayUnion(businessId),
        interestedBusinesses: arrayRemove(businessId),
        updatedAt: serverTimestamp(),
      });

      if (targetProject && user && profile) {
        await createNotification({
          recipientId: businessId,
          actorId: user.uid,
          actorName: profile.organizationName || targetProject.ownerName,
          type: 'partnership_confirmed',
          projectId,
          projectTitle: targetProject.title,
          messagePl: `NGO ${targetProject.ownerName} potwierdziło Twoje partnerstwo w projekcie „${targetProject.title}”!`,
          messageEn: `${targetProject.ownerName} confirmed your partnership on "${targetProject.titleEn || targetProject.title}"!`,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  const handleWithdrawInterest = async (project: Project) => {
    if (!user || !profile || !project.id) return;
    if (isDemoMode) {
      withdrawDemoOffer(project.id);
      addDemoNotification({
        type: 'interest_withdrawn',
        projectId: project.id,
        projectTitle: project.title,
        messagePl: `Wycofano zainteresowanie projektem „${project.title}”.`,
        messageEn: `Withdrew interest from "${project.titleEn || project.title}".`,
      });
      setNotice({
        type: 'info',
        text: language === 'en' ? 'Interest withdrawn from project.' : 'Wycofano zainteresowanie projektem.',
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
      setNotice({
        type: 'info',
        text: language === 'en' ? 'Interest withdrawn.' : 'Wycofano zainteresowanie projektem.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (isDemoMode || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'projects', projectId));
      setConfirmDeleteProjectId(null);
      setNotice({
        type: 'info',
        text: language === 'en' ? 'Project removed by administrator.' : 'Projekt został usunięty przez administratora.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
    }
  };

  const handleAdminUserRoleChange = async (targetUser: UserProfile, nextRole: 'ngo' | 'business') => {
    if (!isAdmin || targetUser.role === 'admin') return;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, 'organizations', targetUser.uid),
        {
          uid: targetUser.uid,
          role: nextRole,
          organizationName: targetUser.organizationName || 'Organizacja',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setNotice({
        type: 'info',
        text:
          language === 'en'
            ? `Updated role for ${targetUser.organizationName} to ${nextRole.toUpperCase()}.`
            : `Zmieniono rolę dla ${targetUser.organizationName} na ${nextRole.toUpperCase()}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleAdminVerificationChange = async (targetUser: UserProfile, nextStatus: VerificationStatus) => {
    if (!isAdmin || !user || !profile || targetUser.role === 'admin') return;
    try {
      const userPatch: Record<string, any> = {
        verificationStatus: nextStatus,
        updatedAt: serverTimestamp(),
      };
      const orgPatch: Record<string, any> = {
        uid: targetUser.uid,
        role: targetUser.role,
        organizationName: targetUser.organizationName || 'Organizacja',
        verificationStatus: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'verified') {
        userPatch.verifiedAt = serverTimestamp();
        orgPatch.verifiedAt = serverTimestamp();
      }

      await updateDoc(doc(db, 'users', targetUser.uid), userPatch);
      await setDoc(doc(db, 'organizations', targetUser.uid), orgPatch, { merge: true });

      const labelPl =
        nextStatus === 'verified'
          ? 'Zweryfikowana przez Aligo'
          : nextStatus === 'rejected'
          ? 'Odrzucona (sprawdź dane NIP)'
          : 'Oczekuje na weryfikację';
      const labelEn =
        nextStatus === 'verified'
          ? 'Aligo Verified'
          : nextStatus === 'rejected'
          ? 'Declined (please review Tax ID)'
          : 'Pending Review';

      await createNotification({
        recipientId: targetUser.uid,
        actorId: user.uid,
        actorName: profile.organizationName || 'Aligo Admin',
        type: 'verification_updated',
        messagePl: `Status weryfikacji Twojej organizacji został zaktualizowany: ${labelPl}.`,
        messageEn: `Your organization verification status was updated: ${labelEn}.`,
      });

      setNotice({
        type: 'info',
        text:
          language === 'en'
            ? `Verification status for ${targetUser.organizationName} set to ${nextStatus}.`
            : `Ustawiono status weryfikacji dla ${targetUser.organizationName}: ${labelPl}.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleResolveInquiry = async (inquiryId: string, nextStatus: 'new' | 'resolved') => {
    if (!isAdmin || isDemoMode) return;
    try {
      await updateDoc(doc(db, 'contactInquiries', inquiryId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contactInquiries/${inquiryId}`);
    }
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    if (!isAdmin || isDemoMode) return;
    try {
      await deleteDoc(doc(db, 'contactInquiries', inquiryId));
      setConfirmDeleteInquiryId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `contactInquiries/${inquiryId}`);
    }
  };

  const toggleRole = async () => {
    if (!profile) return;
    const newRole = effectiveRole === 'ngo' ? 'business' : 'ngo';
    try {
      await setRole(newRole);
    } catch (err) {
      console.error(err);
    }
  };

  const handleGenerateContract = async (project: Project) => {
    if (!profile) return;

    const partnerId =
      effectiveRole === 'business'
        ? project.ownerId
        : project.confirmedBusinesses?.[0] || project.interestedBusinesses?.[0] || '';

    if (!partnerId) {
      setNotice({
        type: 'error',
        text:
          language === 'en'
            ? 'No confirmed partner found to generate a contract.'
            : 'Brak potwierdzonego partnera do wygenerowania umowy.',
      });
      return;
    }

    const existingOffer = (interestedOffers[project.id || ''] || []).find(
      (o) => o.businessId === (effectiveRole === 'business' ? user?.uid : partnerId)
    );
    setSelectedContractOfferAmount(existingOffer?.amount);

    if (isDemoMode) {
      const demoPartner = samplePartnerProfiles[partnerId];
      setPartnerProfile({
        uid: partnerId,
        organizationName:
          demoPartner?.organizationName ||
          (effectiveRole === 'ngo' ? 'TechCorp Solutions Sp. z o.o.' : project.ownerName),
        city: demoPartner?.city || 'Warszawa',
        street: demoPartner?.street || 'ul. Prosta',
        houseNumber: demoPartner?.houseNumber || '20',
        postalCode: demoPartner?.postalCode || '00-850',
        nip: demoPartner?.nip || '5250001122',
        firstName: demoPartner?.firstName || 'Anna',
        lastName: demoPartner?.lastName || 'Nowak',
        role: effectiveRole === 'ngo' ? 'business' : 'ngo',
      } as UserProfile);
      setSelectedProjectForContract(project);
      return;
    }

    try {
      const partnerDoc = await getDoc(doc(db, 'organizations', partnerId));
      if (partnerDoc.exists()) {
        setPartnerProfile(partnerDoc.data() as UserProfile);
        setSelectedProjectForContract(project);
      } else {
        setPartnerProfile({
          uid: partnerId,
          organizationName: effectiveRole === 'business' ? project.ownerName : 'Partner Biznesowy',
          city: '—',
          street: '',
          houseNumber: '',
          postalCode: '',
          nip: '—',
          firstName: '',
          lastName: '',
          role: effectiveRole === 'business' ? 'ngo' : 'business',
        } as UserProfile);
        setSelectedProjectForContract(project);
      }
    } catch (err) {
      console.error(err);
      setNotice({
        type: 'error',
        text: language === 'en' ? 'Could not load partner details.' : 'Nie udało się pobrać danych partnera.',
      });
    }
  };

  const handleLoadStarterProjects = async () => {
    if (!user || !profile || isDemoMode) return;
    setSeeding(true);
    try {
      const added = await seedUserStarterProjects(user.uid, profile.organizationName);
      if (added > 0) {
        setNotice({
          type: 'info',
          text:
            language === 'en'
              ? `Added ${added} starter projects to your dashboard.`
              : `Dodano ${added} przykładowe projekty do Twojego panelu.`,
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSeeding(false);
    }
  };

  if (authLoading) {
    return <div className="flex justify-center items-center h-64">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  const isProfileIncomplete = !profile.nip || !profile.organizationName;

  const displayProfile: UserProfile = {
    ...profile,
    role: effectiveRole,
    completedProjectsCount:
      effectiveRole === 'business'
        ? projects.filter((p) => p.status === 'completed' && p.confirmedBusinesses?.includes(user.uid)).length
        : projects.filter((p) => p.status === 'completed').length,
    ongoingProjectsCount:
      effectiveRole === 'business'
        ? projects.filter((p) => p.status === 'in-progress' && p.confirmedBusinesses?.includes(user.uid)).length
        : projects.filter((p) => p.status === 'in-progress').length,
    platformProjectsCount:
      effectiveRole === 'business'
        ? projects.filter((p) => p.confirmedBusinesses?.includes(user.uid)).length
        : projects.length,
    badges: profile.badges && profile.badges.length > 0 ? profile.badges : calculateBadges(profile, projects),
  };

  const totalPlatformBudget = projects.reduce((acc, p) => acc + (Number(p.contributionValue) || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {selectedProjectForContract && partnerProfile && (
        <ContractGenerator
          project={selectedProjectForContract}
          ngoProfile={effectiveRole === 'business' ? partnerProfile : profile}
          businessProfile={effectiveRole === 'business' ? profile : partnerProfile}
          offerAmount={selectedContractOfferAmount}
          onClose={() => setSelectedProjectForContract(null)}
        />
      )}

      {selectedProjectForChat && (
        <Chat project={selectedProjectForChat} onClose={() => setSelectedProjectForChat(null)} />
      )}

      {showAnnualReport && (
        <AnnualReport projects={projects} profile={displayProfile} onClose={() => setShowAnnualReport(false)} />
      )}

      {notice && (
        <div
          className={`mb-6 p-4 rounded-2xl border flex items-center justify-between gap-4 ${
            notice.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-3">
            {notice.type === 'error' ? <AlertCircle className="h-5 w-5 shrink-0" /> : <CheckCircle2 className="h-5 w-5 shrink-0" />}
            <p className="text-sm font-medium">{notice.text}</p>
          </div>
          <button onClick={() => setNotice(null)} className="p-1 hover:opacity-70">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isProfileIncomplete && effectiveRole !== 'admin' && (
        <div className="mb-8 bg-amber-50 border border-amber-200 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-amber-800">
            <AlertCircle className="h-6 w-6 shrink-0" />
            <p className="font-medium">
              {language === 'en'
                ? 'Your profile is not complete yet. Fill in your organization details to unlock all features.'
                : 'Twój profil nie jest jeszcze kompletny. Uzupełnij dane, aby w pełni korzystać z platformy.'}
            </p>
          </div>
          <Link to="/complete-profile">
            <Button className="bg-amber-600 hover:bg-amber-700 text-white border-none shrink-0">
              {language === 'en' ? 'Complete Profile' : 'Uzupełnij profil'}
            </Button>
          </Link>
        </div>
      )}

      {effectiveRole === 'business' && (
        <div className="mb-8">
          <ISO26000Info />
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
        <div>
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">
              {profile.organizationName || t('nav.profile')}
            </h1>
            {isAdmin && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin
              </span>
            )}
            <OrganizationMarkers profile={displayProfile} />
            {displayProfile.badges && <OrganizationBadges badges={displayProfile.badges} />}
          </div>
          <p className="text-slate-600 mt-2 text-lg">
            {t('dashboard.title', 'Panel sterowania')}:{' '}
            <span className="font-semibold text-blue-600">
              {effectiveRole === 'admin'
                ? t('dashboard.admin_role', 'Rola: Administrator Platformy', 'Role: Platform Administrator')
                : effectiveRole === 'ngo'
                ? t('dashboard.ngo_role', 'Organizacja Pozarządowa (NGO)')
                : t('dashboard.business_role', 'Partner Biznesowy')}
            </span>
          </p>
        </div>
        <div className="flex gap-3 flex-wrap items-center">
          {isAdmin ? (
            <div className="flex items-center bg-slate-100 p-1 rounded-full border border-slate-200">
              <button
                type="button"
                onClick={() => setAdminViewMode('admin')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  adminViewMode === 'admin' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {language === 'en' ? 'Admin' : 'Admin'}
              </button>
              <button
                type="button"
                onClick={() => setAdminViewMode('ngo')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  adminViewMode === 'ngo' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                NGO
              </button>
              <button
                type="button"
                onClick={() => setAdminViewMode('business')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  adminViewMode === 'business' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {language === 'en' ? 'Business' : 'Biznes'}
              </button>
            </div>
          ) : (
            <Button
              variant="outline"
              onClick={toggleRole}
              className="gap-2 rounded-full px-6 border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" />
              {language === 'en' ? 'Switch Role' : 'Zmień rolę'}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => setShowAnnualReport(true)}
            className="gap-2 rounded-full px-6 border-blue-200 text-blue-700 hover:bg-blue-50"
          >
            <FileBarChart className="h-4 w-4" />
            {effectiveRole === 'business'
              ? t('report.csr_title', 'Raport CSR', 'CSR Report')
              : t('report.annual_title', 'Raport Roczny', 'Annual Report')}
          </Button>
          <Link to="/profile">
            <Button variant="outline" className="gap-2 rounded-full px-6 border-slate-200 text-slate-700 hover:bg-slate-50">
              <UserCircle className="h-4 w-4" />
              {t('nav.profile', 'Mój profil')}
            </Button>
          </Link>
          {isAdmin && !isDemoMode && (
            <Link to="/admin/audit">
              <Button variant="outline" className="gap-2 rounded-full px-6 border-indigo-200 text-indigo-700 hover:bg-indigo-50">
                <ClipboardCheck className="h-4 w-4" />
                {language === 'en' ? 'Pre-Launch Audit' : 'Audyt przed publikacją'}
              </Button>
            </Link>
          )}
          {(effectiveRole === 'ngo' || effectiveRole === 'admin') && (
            <Link to="/create-project">
              <Button className="gap-2 bg-blue-600 hover:bg-blue-700 rounded-full px-6 shadow-lg shadow-blue-600/20">
                <PlusCircle className="h-4 w-4" />
                {t('dashboard.create_new_project', 'Dodaj projekt')}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {effectiveRole === 'admin' && (
        <div className="space-y-10">
          {!isDemoMode && (
            <div className="bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-indigo-600/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-2xl bg-white/15 shrink-0">
                  <ClipboardCheck className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">
                    {language === 'en'
                      ? 'Production Readiness & Pre-Launch Audit'
                      : 'Audyt gotowości produkcyjnej przed publikacją'}
                  </h2>
                  <p className="text-sm text-indigo-100 mt-1">
                    {language === 'en'
                      ? 'Verify Firestore security rules, environment configuration, NIP verification integrity, and complete the pre-launch sign-off checklist.'
                      : 'Sprawdź reguły bezpieczeństwa Firestore, konfigurację środowiska, spójność weryfikacji NIP oraz listę odbiorczą przed udostępnieniem platformy.'}
                  </p>
                </div>
              </div>
              <Link to="/admin/audit" className="shrink-0">
                <Button className="rounded-full gap-2 bg-white text-indigo-700 hover:bg-indigo-50 font-bold px-6">
                  {language === 'en' ? 'Open Audit Checklist' : 'Otwórz audyt i listę'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}

          {/* Admin Summary Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                <span>{language === 'en' ? 'Registered Users' : 'Zarejestrowane konta'}</span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{allUsers.length}</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                <span>{language === 'en' ? 'All Projects' : 'Wszystkie projekty'}</span>
                <FolderKanban className="h-4 w-4 text-blue-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{projects.length}</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                <span>{language === 'en' ? 'Completed Projects' : 'Ukończone projekty'}</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900">
                {projects.filter((p) => p.status === 'completed').length}
              </p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider mb-2">
                <span>{language === 'en' ? 'Total Budget Value' : 'Łączny budżet'}</span>
                <TrendingUp className="h-4 w-4 text-amber-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900">
                {totalPlatformBudget.toLocaleString()} PLN
              </p>
            </div>
          </div>

          {/* Admin Users Table */}
          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-indigo-600" />
                <h2 className="text-xl font-bold text-slate-900">
                  {language === 'en' ? 'Users & Organizations' : 'Użytkownicy i Organizacje'}
                </h2>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                {allUsers.length} {language === 'en' ? 'accounts' : 'kont'}
              </span>
            </div>

            {loadingUsers ? (
              <div className="p-8 text-center text-slate-500">{t('common.loading', 'Ładowanie...')}</div>
            ) : allUsers.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                {language === 'en' ? 'No users found.' : 'Brak zarejestrowanych użytkowników.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      <th className="py-3 px-6">{language === 'en' ? 'Organization' : 'Organizacja'}</th>
                      <th className="py-3 px-6">Email</th>
                      <th className="py-3 px-6">{language === 'en' ? 'Role' : 'Rola'}</th>
                      <th className="py-3 px-6">{language === 'en' ? 'Verification' : 'Weryfikacja'}</th>
                      <th className="py-3 px-6">NIP / {language === 'en' ? 'City' : 'Miasto'}</th>
                      <th className="py-3 px-6 text-right">{language === 'en' ? 'Actions' : 'Akcje'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {allUsers.map((u) => {
                      const vStatus = u.role === 'admin' ? 'verified' : u.verificationStatus || 'unverified';
                      return (
                        <tr key={u.uid} className="hover:bg-slate-50/60">
                          <td className="py-4 px-6 font-semibold text-slate-900">{u.organizationName || '—'}</td>
                          <td className="py-4 px-6 text-slate-600">{u.email}</td>
                          <td className="py-4 px-6">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                                u.role === 'admin'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : u.role === 'ngo'
                                  ? 'bg-blue-100 text-blue-700'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            {vStatus === 'verified' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                <BadgeCheck className="h-3.5 w-3.5" />
                                {language === 'en' ? 'Verified' : 'Zweryfikowana'}
                              </span>
                            ) : vStatus === 'pending' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                                <Clock className="h-3.5 w-3.5" />
                                {language === 'en' ? 'Pending' : 'Oczekuje'}
                              </span>
                            ) : vStatus === 'rejected' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                                <ShieldAlert className="h-3.5 w-3.5" />
                                {language === 'en' ? 'Rejected' : 'Odrzucona'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                                {language === 'en' ? 'Unverified' : 'Niezweryfikowana'}
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-slate-500">
                            {u.nip || '—'} {u.city ? `• ${u.city}` : ''}
                          </td>
                          <td className="py-4 px-6 text-right">
                            {u.role !== 'admin' ? (
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {vStatus !== 'verified' && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleAdminVerificationChange(u, 'verified')}
                                    className="text-xs rounded-full bg-emerald-600 hover:bg-emerald-700 text-white h-8 px-3"
                                  >
                                    {language === 'en' ? 'Verify' : 'Zweryfikuj'}
                                  </Button>
                                )}
                                {vStatus !== 'rejected' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleAdminVerificationChange(u, 'rejected')}
                                    className="text-xs rounded-full text-rose-600 border-rose-200 hover:bg-rose-50 h-8 px-3"
                                  >
                                    {language === 'en' ? 'Reject' : 'Odrzuć'}
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleAdminUserRoleChange(u, u.role === 'ngo' ? 'business' : 'ngo')
                                  }
                                  className="text-xs rounded-full h-8 px-3"
                                >
                                  {u.role === 'ngo'
                                    ? language === 'en'
                                      ? 'Set Business'
                                      : 'Zmień na Biznes'
                                    : language === 'en'
                                    ? 'Set NGO'
                                    : 'Zmień na NGO'}
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs font-semibold text-indigo-600">
                                {language === 'en' ? 'Primary Admin' : 'Główny Admin'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Admin Contact Inquiries Inbox */}
          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Inbox className="h-5 w-5 text-blue-600" />
                <h2 className="text-xl font-bold text-slate-900">
                  {language === 'en' ? 'Contact Inquiries Inbox' : 'Wiadomości z formularza kontaktowego'}
                </h2>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                {inquiries.filter((i) => i.status === 'new').length}{' '}
                {language === 'en' ? 'new' : 'nowych'}
              </span>
            </div>

            {loadingInquiries ? (
              <div className="p-8 text-center text-slate-500">{t('common.loading', 'Ładowanie...')}</div>
            ) : inquiries.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                {language === 'en' ? 'No contact inquiries yet.' : 'Brak wiadomości kontaktowych.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/60">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            inq.status === 'new'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {inq.status === 'new'
                            ? language === 'en'
                              ? 'New'
                              : 'Nowa'
                            : language === 'en'
                            ? 'Resolved'
                            : 'Rozwiązana'}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">{inq.name}</span>
                        <a href={`mailto:${inq.email}`} className="text-xs text-blue-600 underline">
                          {inq.email}
                        </a>
                      </div>
                      {inq.subject && <p className="text-sm font-semibold text-slate-800">{inq.subject}</p>}
                      <p className="text-sm text-slate-600 whitespace-pre-line">{inq.message}</p>
                    </div>
                    {inq.id && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant={inq.status === 'new' ? 'default' : 'outline'}
                          onClick={() =>
                            handleResolveInquiry(inq.id!, inq.status === 'new' ? 'resolved' : 'new')
                          }
                          className={`gap-1.5 text-xs rounded-full ${
                            inq.status === 'new' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          {inq.status === 'new'
                            ? language === 'en'
                              ? 'Resolve'
                              : 'Oznacz jako załatwione'
                            : language === 'en'
                            ? 'Reopen'
                            : 'Przywróć'}
                        </Button>
                        {confirmDeleteInquiryId === inq.id ? (
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              onClick={() => handleDeleteInquiry(inq.id!)}
                              className="h-8 px-2.5 text-xs bg-red-600 hover:bg-red-700 text-white rounded-full"
                            >
                              {language === 'en' ? 'Confirm' : 'Potwierdź'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteInquiryId(null)}
                              className="h-8 px-2 text-xs"
                            >
                              {t('profile.cancel', 'Anuluj')}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteInquiryId(inq.id!)}
                            className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-full"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Admin All Projects Management */}
          <section>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <FolderKanban className="h-6 w-6 text-blue-600" />
                {language === 'en' ? 'All Platform Projects' : 'Wszystkie projekty na platformie'}
              </h2>
            </div>

            {loadingProjects ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="h-48 bg-slate-100 animate-pulse rounded-2xl"></div>
                <div className="h-48 bg-slate-100 animate-pulse rounded-2xl"></div>
                <div className="h-48 bg-slate-100 animate-pulse rounded-2xl"></div>
              </div>
            ) : projects.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {projects.map((project) => (
                  <div key={project.id} className="flex flex-col gap-2">
                    <ProjectCard
                      project={project}
                      isOwner={true}
                      onGenerateContract={() => handleGenerateContract(project)}
                      onOpenChat={() => setSelectedProjectForChat(project)}
                      onStatusChange={(status) => handleStatusChange(project.id!, status)}
                      onConfirmBusiness={(bizId) => handleConfirmBusiness(project.id!, bizId)}
                      interestedBusinessProfiles={interestedProfiles[project.id!]}
                      interestedBusinessOffers={interestedOffers[project.id!]}
                    />
                    {project.id && (
                      <div className="flex justify-end">
                        {confirmDeleteProjectId === project.id ? (
                          <div className="flex items-center gap-2 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl">
                            <span className="text-xs font-semibold text-red-700">
                              {language === 'en' ? 'Delete project?' : 'Usunąć projekt?'}
                            </span>
                            <Button
                              size="sm"
                              onClick={() => handleDeleteProject(project.id!)}
                              className="h-7 px-2.5 text-xs bg-red-600 hover:bg-red-700 text-white"
                            >
                              {language === 'en' ? 'Confirm' : 'Potwierdź'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setConfirmDeleteProjectId(null)}
                              className="h-7 px-2 text-xs text-slate-600"
                            >
                              {t('profile.cancel', 'Anuluj')}
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmDeleteProjectId(project.id!)}
                            className="text-xs text-red-600 hover:text-red-700 hover:bg-red-50 gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {language === 'en' ? 'Remove project' : 'Usuń projekt'}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-300 text-slate-500">
                {t('dashboard.no_projects', 'Brak projektów do wyświetlenia.')}
              </div>
            )}
          </section>
        </div>
      )}

      {effectiveRole !== 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            <section>
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                  {effectiveRole === 'ngo' ? (
                    <>
                      <Heart className="h-6 w-6 text-blue-600" /> {t('dashboard.my_projects', 'Twoje Projekty')}
                    </>
                  ) : (
                    <>
                      <TrendingUp className="h-6 w-6 text-emerald-600" />{' '}
                      {t('dashboard.interested_projects', 'Obserwowane i Wspierane Projekty')}
                    </>
                  )}
                </h2>
                {effectiveRole === 'business' && (
                  <Link to="/projects">
                    <Button variant="ghost" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 gap-1">
                      {t('nav.projects', 'Przeglądaj bazę')} <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}
              </div>

              {loadingProjects ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="h-48 bg-slate-100 animate-pulse rounded-2xl"></div>
                  <div className="h-48 bg-slate-100 animate-pulse rounded-2xl"></div>
                </div>
              ) : projects.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {projects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      isOwner={(effectiveRole === 'ngo' && project.ownerId === user.uid) || isAdmin}
                      onGenerateContract={() => handleGenerateContract(project)}
                      onOpenChat={() => setSelectedProjectForChat(project)}
                      onStatusChange={(status) => handleStatusChange(project.id!, status)}
                      onConfirmBusiness={(bizId) => handleConfirmBusiness(project.id!, bizId)}
                      interestedBusinessProfiles={interestedProfiles[project.id!]}
                      interestedBusinessOffers={interestedOffers[project.id!]}
                      onWithdrawInterest={
                        effectiveRole === 'business' &&
                        project.interestedBusinesses?.includes(user.uid) &&
                        !project.confirmedBusinesses?.includes(user.uid)
                          ? () => handleWithdrawInterest(project)
                          : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 px-6 bg-white rounded-3xl border border-dashed border-slate-300">
                  <p className="text-slate-500 mb-6">
                    {effectiveRole === 'ngo'
                      ? language === 'en'
                        ? 'You do not have any projects yet. Create your first initiative or load starter examples!'
                        : 'Nie masz jeszcze żadnych projektów. Dodaj pierwszy, aby zacząć współpracę z biznesem!'
                      : language === 'en'
                      ? 'You are not following any projects yet. Browse the directory to discover social initiatives.'
                      : 'Nie obserwujesz jeszcze żadnych projektów. Przejdź do bazy, aby znaleźć interesujące inicjatywy.'}
                  </p>
                  {effectiveRole === 'ngo' ? (
                    <div className="flex flex-wrap justify-center gap-3">
                      <Link to="/create-project">
                        <Button className="bg-blue-600 hover:bg-blue-700 rounded-full px-8">
                          {t('dashboard.create_new_project', 'Dodaj pierwszy projekt')}
                        </Button>
                      </Link>
                      {!isDemoMode && (
                        <Button
                          variant="outline"
                          onClick={handleLoadStarterProjects}
                          disabled={seeding}
                          className="rounded-full px-6 gap-2 border-blue-200 text-blue-700 hover:bg-blue-50"
                        >
                          <Sparkles className="h-4 w-4" />
                          {language === 'en' ? 'Load Starter Projects' : 'Załaduj przykładowe projekty'}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Link to="/projects">
                      <Button className="bg-emerald-600 hover:bg-emerald-700 rounded-full px-8">
                        {t('nav.projects', 'Przeglądaj bazę NGO')}
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Sidebar */}
          <div className="space-y-8">
            <section className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
              <div className="flex items-center gap-2 mb-6">
                <Trophy className="h-6 w-6 text-yellow-500" />
                <h2 className="text-xl font-bold text-slate-900">
                  {language === 'en' ? 'Status & Gamification' : 'Twój Status i Grywalizacja'}
                </h2>
              </div>
              <Gamification profile={displayProfile} />
            </section>

            {effectiveRole === 'business' && (
              <section className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-2 mb-6">
                  <TrendingUp className="h-6 w-6 text-emerald-500" />
                  <h2 className="text-xl font-bold text-slate-900">
                    {language === 'en' ? 'CSR / ESG Impact' : 'Wpływ CSR / ESG'}
                  </h2>
                </div>
                <p className="text-sm text-slate-500 mb-2">
                  {language === 'en'
                    ? 'Breakdown of your engagement across corporate social responsibility pillars:'
                    : 'Rozkład Twojego zaangażowania w wymiarach społecznej odpowiedzialności:'}
                </p>
                <CSRImpactChart projects={projects} />
              </section>
            )}

            <section className="bg-gradient-to-br from-blue-600 to-blue-700 p-8 rounded-3xl text-white shadow-xl">
              <h2 className="text-xl font-bold mb-4">{t('nav.knowledge_zones', 'Strefa Wiedzy')}</h2>
              <p className="text-blue-100 text-sm mb-6 leading-relaxed">
                {language === 'en'
                  ? `Access guides, calculators, and resources for ${effectiveRole === 'ngo' ? 'fundraising' : 'CSR'}.`
                  : `Dostęp do poradników, kalkulatora SROI i materiałów ${effectiveRole === 'ngo' ? 'fundraisingu' : 'CSR'}.`}
              </p>
              <Link to="/about-platform#strefy-wiedzy">
                <Button className="w-full bg-white text-blue-600 hover:bg-blue-50 font-bold rounded-full">
                  {t('home.explore_knowledge', 'Otwórz bazę wiedzy')}
                </Button>
              </Link>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
