import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { Project, UserProfile, UserRole, ChatMessage, ProjectOffer, ProjectContract, AppNotification, SupportType, NotificationType } from '../types';
import { sampleProjects } from '../seed';

export const ADMIN_EMAIL = 'fundacja@d-arka.org';

export const isAdminEmail = (email?: string | null): boolean =>
  (email || '').trim().toLowerCase() === ADMIN_EMAIL;

const ALLOWED_USER_KEYS = new Set([
  'uid',
  'email',
  'role',
  'profileType',
  'verificationStatus',
  'verifiedAt',
  'nip',
  'organizationName',
  'street',
  'houseNumber',
  'postalCode',
  'city',
  'county',
  'voivodeship',
  'firstName',
  'lastName',
  'phone',
  'completedProjectsCount',
  'ongoingProjectsCount',
  'platformProjectsCount',
  'foundationDate',
  'socialActivityStartDate',
  'industry',
  'communicatorConsent',
  'badges',
  'createdAt',
  'updatedAt',
]);

let pendingLoginRole: 'ngo' | 'business' | null = null;

export const setPendingLoginRole = (role: 'ngo' | 'business' | null) => {
  pendingLoginRole = role;
};

export interface ProvisionResult {
  isNew: boolean;
  profile: UserProfile;
}

const provisioningPromises = new Map<string, Promise<ProvisionResult>>();

const isTimestampValue = (val: any): boolean =>
  Boolean(val && typeof val === 'object' && typeof val.toDate === 'function');

export const ensureUserProfile = async (
  firebaseUser: FirebaseUser,
  preferredRole?: 'ngo' | 'business'
): Promise<ProvisionResult> => {
  const existingInFlight = provisioningPromises.get(firebaseUser.uid);
  if (existingInFlight) {
    return existingInFlight;
  }

  const runProvisioning = async (): Promise<ProvisionResult> => {
    const isDesignatedAdmin = isAdminEmail(firebaseUser.email) && firebaseUser.emailVerified;
    const chosenRole = preferredRole || pendingLoginRole || 'ngo';
    pendingLoginRole = null;

    const targetRole: UserRole = isDesignatedAdmin ? 'admin' : chosenRole;
    const userDocRef = doc(db, 'users', firebaseUser.uid);
    const orgDocRef = doc(db, 'organizations', firebaseUser.uid);

    let userSnap;
    try {
      userSnap = await getDoc(userDocRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
      throw err;
    }

    if (!userSnap.exists()) {
      const orgName =
        firebaseUser.displayName ||
        (targetRole === 'admin'
          ? 'Administrator Aligo'
          : targetRole === 'ngo'
          ? 'Nowa Organizacja NGO'
          : 'Nowy Partner Biznesowy');
      const firstName = firebaseUser.displayName?.split(' ')[0] || '';
      const lastName = firebaseUser.displayName?.split(' ').slice(1).join(' ') || '';

      const newUserPayload = {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        role: targetRole,
        profileType: 'basic' as const,
        nip: '',
        organizationName: orgName,
        street: '',
        houseNumber: '',
        postalCode: '',
        city: '',
        county: '',
        voivodeship: '',
        firstName,
        lastName,
        phone: '',
        completedProjectsCount: 0,
        ongoingProjectsCount: 0,
        platformProjectsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userDocRef, newUserPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
        throw err;
      }

      try {
        await setDoc(orgDocRef, {
          uid: firebaseUser.uid,
          role: targetRole,
          organizationName: orgName,
          nip: '',
          street: '',
          houseNumber: '',
          postalCode: '',
          city: '',
          firstName,
          lastName,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `organizations/${firebaseUser.uid}`);
        throw err;
      }

      return {
        isNew: true,
        profile: newUserPayload as unknown as UserProfile,
      };
    }

    const existingData = userSnap.data() as Record<string, any>;
    const needsAdminPromotion = isDesignatedAdmin && existingData.role !== 'admin';
    const hasDisallowedKeys = Object.keys(existingData).some((k) => !ALLOWED_USER_KEYS.has(k));
    const hasValidCreatedAt = isTimestampValue(existingData.createdAt);

    const effectiveRole: UserRole = isDesignatedAdmin
      ? 'admin'
      : existingData.role === 'ngo' || existingData.role === 'business' || existingData.role === 'admin'
      ? existingData.role
      : chosenRole;

    if (hasDisallowedKeys || !hasValidCreatedAt) {
      const normalizedDoc: Record<string, any> = {
        uid: firebaseUser.uid,
        email: (existingData.email || existingData.contactEmail || firebaseUser.email || '').slice(0, 150),
        role: effectiveRole,
        profileType: existingData.profileType === 'extended' ? 'extended' : 'basic',
        nip: String(existingData.nip || '').slice(0, 20),
        organizationName: String(existingData.organizationName || firebaseUser.displayName || 'Organizacja').slice(0, 200),
        street: String(existingData.street || '').slice(0, 150),
        houseNumber: String(existingData.houseNumber || existingData.buildingNumber || '').slice(0, 30),
        postalCode: String(existingData.postalCode || existingData.zipCode || '').slice(0, 20),
        city: String(existingData.city || '').slice(0, 100),
        county: String(existingData.county || '').slice(0, 100),
        voivodeship: String(existingData.voivodeship || '').slice(0, 100),
        firstName: String(existingData.firstName || existingData.contactFirstName || '').slice(0, 100),
        lastName: String(existingData.lastName || existingData.contactLastName || '').slice(0, 100),
        phone: String(existingData.phone || existingData.contactPhone || '').slice(0, 30),
        completedProjectsCount: Math.max(0, Number(existingData.completedProjectsCount) || 0),
        ongoingProjectsCount: Math.max(0, Number(existingData.ongoingProjectsCount) || 0),
        platformProjectsCount: Math.max(0, Number(existingData.platformProjectsCount) || 0),
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (typeof existingData.foundationDate === 'string' && existingData.foundationDate) {
        normalizedDoc.foundationDate = existingData.foundationDate.slice(0, 30);
      }
      if (typeof existingData.socialActivityStartDate === 'string' && existingData.socialActivityStartDate) {
        normalizedDoc.socialActivityStartDate = existingData.socialActivityStartDate.slice(0, 30);
      }
      if (Array.isArray(existingData.industry)) {
        normalizedDoc.industry = existingData.industry.filter((x) => typeof x === 'string').slice(0, 20);
      } else if (Array.isArray(existingData.industries)) {
        normalizedDoc.industry = existingData.industries.filter((x) => typeof x === 'string').slice(0, 20);
      }
      if (typeof existingData.communicatorConsent === 'boolean') {
        normalizedDoc.communicatorConsent = existingData.communicatorConsent;
      }
      if (Array.isArray(existingData.badges)) {
        normalizedDoc.badges = existingData.badges.slice(0, 30);
      }
      if (
        existingData.verificationStatus === 'unverified' ||
        existingData.verificationStatus === 'pending' ||
        existingData.verificationStatus === 'verified' ||
        existingData.verificationStatus === 'rejected'
      ) {
        normalizedDoc.verificationStatus = existingData.verificationStatus;
      }
      if (isTimestampValue(existingData.verifiedAt)) {
        normalizedDoc.verifiedAt = existingData.verifiedAt;
      }

      try {
        await setDoc(userDocRef, normalizedDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        throw err;
      }
    } else if (needsAdminPromotion) {
      try {
        await updateDoc(userDocRef, {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        throw err;
      }
    }

    try {
      const orgSnap = await getDoc(orgDocRef);
      if (!orgSnap.exists() || (isDesignatedAdmin && orgSnap.data()?.role !== 'admin')) {
        await setDoc(orgDocRef, {
          uid: firebaseUser.uid,
          role: effectiveRole,
          organizationName: String(existingData.organizationName || firebaseUser.displayName || 'Organizacja').slice(0, 200),
          nip: String(existingData.nip || '').slice(0, 20),
          street: String(existingData.street || '').slice(0, 150),
          houseNumber: String(existingData.houseNumber || existingData.buildingNumber || '').slice(0, 30),
          postalCode: String(existingData.postalCode || existingData.zipCode || '').slice(0, 20),
          city: String(existingData.city || '').slice(0, 100),
          firstName: String(existingData.firstName || existingData.contactFirstName || '').slice(0, 100),
          lastName: String(existingData.lastName || existingData.contactLastName || '').slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Organization card sync warning:', err);
    }

    return {
      isNew: false,
      profile: {
        ...existingData,
        role: effectiveRole,
      } as UserProfile,
    };
  };

  const promise = runProvisioning().finally(() => {
    provisioningPromises.delete(firebaseUser.uid);
  });
  provisioningPromises.set(firebaseUser.uid, promise);
  return promise;
};

interface AuthUser {
  uid: string;
  email: string;
}

interface AuthContextType {
  user: AuthUser | null;
  profile: UserProfile | null;
  loading: boolean;
  isDemoMode: boolean;
  isAdmin: boolean;
  adminViewMode: 'admin' | 'ngo' | 'business';
  setAdminViewMode: (mode: 'admin' | 'ngo' | 'business') => void;
  demoProjects: Project[];
  demoMessages: Record<string, ChatMessage[]>;
  demoOffers: Record<string, ProjectOffer[]>;
  demoContracts: Record<string, ProjectContract[]>;
  demoNotifications: AppNotification[];
  setRole: (role: 'ngo' | 'business') => Promise<void>;
  enterDemoMode: (role: 'ngo' | 'business') => void;
  logout: () => Promise<void>;
  updateDemoProfile: (updates: Partial<UserProfile>) => void;
  setDemoProjects: React.Dispatch<React.SetStateAction<Project[]>>;
  addDemoMessage: (projectId: string, text: string) => void;
  upsertDemoOffer: (projectId: string, amount: number, supportType: SupportType, note?: string) => void;
  withdrawDemoOffer: (projectId: string) => void;
  addDemoContract: (contract: Omit<ProjectContract, 'id' | 'createdAt'>) => ProjectContract;
  addDemoNotification: (input: {
    type: NotificationType;
    projectId?: string;
    projectTitle?: string;
    messagePl: string;
    messageEn: string;
  }) => void;
  markDemoNotificationRead: (id: string) => void;
  markAllDemoNotificationsRead: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isDemoMode: false,
  isAdmin: false,
  adminViewMode: 'admin',
  setAdminViewMode: () => {},
  demoProjects: [],
  demoMessages: {},
  demoOffers: {},
  demoContracts: {},
  demoNotifications: [],
  setRole: async () => {},
  enterDemoMode: () => {},
  logout: async () => {},
  updateDemoProfile: () => {},
  setDemoProjects: () => {},
  addDemoMessage: () => {},
  upsertDemoOffer: () => {},
  withdrawDemoOffer: () => {},
  addDemoContract: () => ({
    id: '',
    projectId: '',
    ngoId: '',
    ngoName: '',
    businessId: '',
    businessName: '',
    amount: 0,
    title: '',
    generatedBy: '',
    language: 'pl',
    createdAt: new Date(),
  }),
  addDemoNotification: () => {},
  markDemoNotificationRead: () => {},
  markAllDemoNotificationsRead: () => {},
});

export const useAuth = () => useContext(AuthContext);

const DEMO_USER_ID = 'demo-user-123';
const DEMO_STORAGE_KEY = 'aligo_demo_role';

const buildDemoProfile = (role: 'ngo' | 'business'): UserProfile => ({
  uid: DEMO_USER_ID,
  email: 'demo@aligo.pl',
  role,
  profileType: 'extended',
  verificationStatus: 'verified',
  nip: '5251234567',
  organizationName: role === 'ngo' ? 'Demo NGO' : 'Demo Business',
  firstName: 'Jan',
  lastName: 'Kowalski',
  phone: '+48 600 100 200',
  street: 'ul. Marszałkowska',
  houseNumber: '10/12',
  postalCode: '00-001',
  city: 'Warszawa',
  county: 'Warszawa',
  voivodeship: 'Mazowieckie',
  foundationDate: role === 'ngo' ? '2018-05-10' : undefined,
  socialActivityStartDate: role === 'business' ? '2020-01-15' : undefined,
  industry: ['Ekologia', 'Edukacja'],
  communicatorConsent: true,
  completedProjectsCount: 1,
  ongoingProjectsCount: 1,
  platformProjectsCount: 3,
  createdAt: new Date().toISOString(),
});

const buildInitialDemoProjects = (): Project[] =>
  sampleProjects.map((p) => ({
    ...p,
    createdAt: new Date(),
  }));

const buildInitialDemoOffers = (): Record<string, ProjectOffer[]> => ({
  'demo-proj-6': [
    {
      id: 'business-partner-1',
      projectId: 'demo-proj-6',
      businessId: 'business-partner-1',
      businessName: 'TechCorp Solutions Sp. z o.o.',
      amount: 20000,
      supportType: 'financial',
      note: 'Deklarujemy wsparcie zakupu materiałów izolacyjnych do boksów.',
      createdAt: new Date(Date.now() - 86400 * 1000),
      updatedAt: new Date(Date.now() - 86400 * 1000),
    },
  ],
  'demo-proj-4': [
    {
      id: DEMO_USER_ID,
      projectId: 'demo-proj-4',
      businessId: DEMO_USER_ID,
      businessName: 'Demo Business',
      amount: 4000,
      supportType: 'mixed',
      note: 'Wsparcie finansowe oraz zaangażowanie wolontariuszy.',
      createdAt: new Date(Date.now() - 43200 * 1000),
      updatedAt: new Date(Date.now() - 43200 * 1000),
    },
  ],
});

const buildInitialDemoNotifications = (): AppNotification[] => [
  {
    id: 'demo-notif-1',
    recipientId: DEMO_USER_ID,
    actorId: 'business-partner-1',
    actorName: 'TechCorp Solutions Sp. z o.o.',
    type: 'interest_expressed',
    projectId: 'demo-proj-6',
    projectTitle: 'Schronisko dla Zwierząt - Modernizacja',
    messagePl: 'TechCorp Solutions Sp. z o.o. złożył ofertę wsparcia (20 000 PLN) dla projektu „Schronisko dla Zwierząt - Modernizacja”.',
    messageEn: 'TechCorp Solutions Sp. z o.o. submitted a support offer (20,000 PLN) for "Animal Shelter Modernization".',
    read: false,
    createdAt: new Date(Date.now() - 3600 * 1000),
  },
  {
    id: 'demo-notif-2',
    recipientId: DEMO_USER_ID,
    actorId: 'other-ngo-2',
    actorName: 'Stowarzyszenie Nowe Technologie',
    type: 'partnership_confirmed',
    projectId: 'demo-proj-2',
    projectTitle: 'Koduj z Pasją - Warsztaty IT dla Młodzieży',
    messagePl: 'Potwierdzono partnerstwo w projekcie „Koduj z Pasją - Warsztaty IT dla Młodzieży”.',
    messageEn: 'Partnership confirmed for "Code with Passion - Youth IT Workshops".',
    read: true,
    createdAt: new Date(Date.now() - 86400 * 1000),
  },
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [adminViewMode, setAdminViewMode] = useState<'admin' | 'ngo' | 'business'>('admin');
  const [demoProjects, setDemoProjects] = useState<Project[]>(buildInitialDemoProjects);
  const [demoOffers, setDemoOffers] = useState<Record<string, ProjectOffer[]>>(buildInitialDemoOffers);
  const [demoContracts, setDemoContracts] = useState<Record<string, ProjectContract[]>>({});
  const [demoNotifications, setDemoNotifications] = useState<AppNotification[]>(buildInitialDemoNotifications);
  const [demoMessages, setDemoMessages] = useState<Record<string, ChatMessage[]>>({
    'demo-proj-2': [
      {
        id: 'demo-msg-1',
        projectId: 'demo-proj-2',
        senderId: 'other-ngo-2',
        senderName: 'Stowarzyszenie Nowe Technologie',
        text: 'Dzień dobry! Dziękujemy za zainteresowanie warsztatami IT dla młodzieży.',
        createdAt: new Date(Date.now() - 3600 * 1000),
      },
    ],
    'demo-proj-10': [
      {
        id: 'demo-msg-2',
        projectId: 'demo-proj-10',
        senderId: 'business-partner-1',
        senderName: 'TechCorp Solutions Sp. z o.o.',
        text: 'Chętnie wesprzemy zakup zestawów treningowych AED dla lokalnych szkół.',
        createdAt: new Date(Date.now() - 7200 * 1000),
      },
    ],
  });

  useEffect(() => {
    let profileUnsub: (() => void) | null = null;

    const authUnsub = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      if (profileUnsub) {
        profileUnsub();
        profileUnsub = null;
      }

      if (firebaseUser) {
        localStorage.removeItem(DEMO_STORAGE_KEY);
        setIsDemoMode(false);
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
        });

        const userDocRef = doc(db, 'users', firebaseUser.uid);
        profileUnsub = onSnapshot(
          userDocRef,
          async (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data() as UserProfile;
              if (isAdminEmail(firebaseUser.email) && firebaseUser.emailVerified && data.role !== 'admin') {
                try {
                  const res = await ensureUserProfile(firebaseUser);
                  setProfile(res.profile);
                } catch (err) {
                  console.error('Error promoting admin profile:', err);
                  setProfile(data);
                }
              } else {
                setProfile(data);
              }
              setLoading(false);
            } else {
              try {
                const res = await ensureUserProfile(firebaseUser);
                setProfile(res.profile);
              } catch (err) {
                console.error('Error initializing user profile:', err);
              } finally {
                setLoading(false);
              }
            }
          },
          (error) => {
            setLoading(false);
            handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
          }
        );
      } else {
        const savedDemoRole = localStorage.getItem(DEMO_STORAGE_KEY);
        if (savedDemoRole === 'ngo' || savedDemoRole === 'business') {
          setIsDemoMode(true);
          setUser({ uid: DEMO_USER_ID, email: 'demo@aligo.pl' });
          setProfile(buildDemoProfile(savedDemoRole));
        } else {
          setIsDemoMode(false);
          setUser(null);
          setProfile(null);
        }
        setAdminViewMode('admin');
        setLoading(false);
      }
    });

    return () => {
      authUnsub();
      if (profileUnsub) profileUnsub();
    };
  }, []);

  const enterDemoMode = (role: 'ngo' | 'business') => {
    localStorage.setItem(DEMO_STORAGE_KEY, role);
    setIsDemoMode(true);
    setUser({ uid: DEMO_USER_ID, email: 'demo@aligo.pl' });
    setProfile(buildDemoProfile(role));
    setDemoProjects(buildInitialDemoProjects());
    setDemoOffers(buildInitialDemoOffers());
    setDemoContracts({});
    setDemoNotifications(buildInitialDemoNotifications());
    setLoading(false);
  };

  const setRole = async (role: 'ngo' | 'business') => {
    if (!user || !profile) return;

    if (profile.role === 'admin') {
      setAdminViewMode(role);
      return;
    }

    if (isDemoMode) {
      localStorage.setItem(DEMO_STORAGE_KEY, role);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              role,
              organizationName:
                prev.organizationName === 'Demo NGO' || prev.organizationName === 'Demo Business'
                  ? role === 'ngo'
                    ? 'Demo NGO'
                    : 'Demo Business'
                  : prev.organizationName,
            }
          : null
      );
      return;
    }

    const userDocRef = doc(db, 'users', user.uid);
    const orgDocRef = doc(db, 'organizations', user.uid);
    try {
      await updateDoc(userDocRef, {
        role,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      return;
    }

    try {
      await setDoc(
        orgDocRef,
        {
          uid: user.uid,
          role,
          organizationName: profile.organizationName || 'Organizacja',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `organizations/${user.uid}`);
    }
  };

  const updateDemoProfile = (updates: Partial<UserProfile>) => {
    if (!isDemoMode) return;
    setProfile((prev) => (prev ? { ...prev, ...updates } : null));
  };

  const addDemoMessage = (projectId: string, text: string) => {
    if (!isDemoMode || !user || !profile) return;
    const msg: ChatMessage = {
      id: `demo-msg-${Date.now()}`,
      projectId,
      senderId: user.uid,
      senderName: profile.organizationName || 'Demo User',
      text,
      createdAt: new Date(),
    };
    setDemoMessages((prev) => ({
      ...prev,
      [projectId]: [...(prev[projectId] || []), msg],
    }));
  };

  const upsertDemoOffer = (projectId: string, amount: number, supportType: SupportType, note?: string) => {
    if (!isDemoMode || !user || !profile) return;
    const now = new Date();
    const offer: ProjectOffer = {
      id: user.uid,
      projectId,
      businessId: user.uid,
      businessName: profile.organizationName || 'Demo Business',
      amount: Math.max(0, Number(amount) || 0),
      supportType,
      note: note?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    setDemoOffers((prev) => {
      const existing = prev[projectId] || [];
      const others = existing.filter((o) => o.businessId !== user.uid);
      return { ...prev, [projectId]: [...others, offer] };
    });
    setDemoProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              interestedBusinesses: Array.from(new Set([...(p.interestedBusinesses || []), user.uid])),
            }
          : p
      )
    );
  };

  const withdrawDemoOffer = (projectId: string) => {
    if (!isDemoMode || !user) return;
    setDemoOffers((prev) => ({
      ...prev,
      [projectId]: (prev[projectId] || []).filter((o) => o.businessId !== user.uid),
    }));
    setDemoProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              interestedBusinesses: (p.interestedBusinesses || []).filter((id) => id !== user.uid),
            }
          : p
      )
    );
  };

  const addDemoContract = (contract: Omit<ProjectContract, 'id' | 'createdAt'>): ProjectContract => {
    const newContract: ProjectContract = {
      ...contract,
      id: `demo-contract-${Date.now()}`,
      createdAt: new Date(),
    };
    setDemoContracts((prev) => ({
      ...prev,
      [contract.projectId]: [newContract, ...(prev[contract.projectId] || [])],
    }));
    setDemoProjects((prev) =>
      prev.map((p) =>
        p.id === contract.projectId
          ? { ...p, contractGenerated: true, contractDate: new Date() }
          : p
      )
    );
    return newContract;
  };

  const addDemoNotification = (input: {
    type: NotificationType;
    projectId?: string;
    projectTitle?: string;
    messagePl: string;
    messageEn: string;
  }) => {
    if (!isDemoMode || !user || !profile) return;
    const notif: AppNotification = {
      id: `demo-notif-${Date.now()}`,
      recipientId: user.uid,
      actorId: user.uid,
      actorName: profile.organizationName || 'Demo User',
      type: input.type,
      projectId: input.projectId,
      projectTitle: input.projectTitle,
      messagePl: input.messagePl,
      messageEn: input.messageEn,
      read: false,
      createdAt: new Date(),
    };
    setDemoNotifications((prev) => [notif, ...prev]);
  };

  const markDemoNotificationRead = (id: string) => {
    setDemoNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllDemoNotificationsRead = () => {
    setDemoNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const logout = async () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setIsDemoMode(false);
    setAdminViewMode('admin');
    if (auth.currentUser) {
      await signOut(auth);
    }
    setUser(null);
    setProfile(null);
  };

  const isAdmin = !isDemoMode && (profile?.role === 'admin' || isAdminEmail(user?.email));

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isDemoMode,
        isAdmin,
        adminViewMode,
        setAdminViewMode,
        demoProjects,
        demoMessages,
        demoOffers,
        demoContracts,
        demoNotifications,
        setRole,
        enterDemoMode,
        logout,
        updateDemoProfile,
        setDemoProjects,
        addDemoMessage,
        upsertDemoOffer,
        withdrawDemoOffer,
        addDemoContract,
        addDemoNotification,
        markDemoNotificationRead,
        markAllDemoNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
