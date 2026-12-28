import React, { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Project, SupportType } from '../types';
import ProjectCard from '../components/ProjectCard';
import { Search, Filter, AlertCircle, CheckCircle2, HandCoins, Send, X } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Navigate } from 'react-router-dom';
import { createNotification } from '../utils/notifications';

const CATEGORIES = ['Ekologia', 'Edukacja', 'Zdrowie', 'Kultura', 'Pomoc Społeczna', 'Inne'];
const CATEGORY_EN: Record<string, string> = {
  'Ekologia': 'Ecology',
  'Edukacja': 'Education',
  'Zdrowie': 'Health',
  'Kultura': 'Culture',
  'Pomoc Społeczna': 'Social Help',
  'Inne': 'Other',
};

export default function ProjectMarketplace() {
  const {
    user,
    profile,
    loading: authLoading,
    isDemoMode,
    isAdmin,
    adminViewMode,
    demoProjects,
    setDemoProjects,
    upsertDemoOffer,
    withdrawDemoOffer,
    addDemoNotification,
  } = useAuth();
  const { t, language } = useLanguage();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [notice, setNotice] = useState<string | null>(null);

  // Offer Modal State
  const [offerModalProject, setOfferModalProject] = useState<Project | null>(null);
  const [offerAmount, setOfferAmount] = useState<number>(0);
  const [supportType, setSupportType] = useState<SupportType>('financial');
  const [offerNote, setOfferNote] = useState('');
  const [submittingOffer, setSubmittingOffer] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (isDemoMode) {
      setProjects(demoProjects.filter((p) => p.status === 'planned' || p.status === 'in-progress'));
      setLoading(false);
      return;
    }
    fetchProjects();
  }, [user, isDemoMode, demoProjects]);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'projects'), where('status', 'in', ['planned', 'in-progress']));
      const querySnapshot = await getDocs(q);
      const projectsData = querySnapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Project[];
      setProjects(projectsData);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'projects');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return <div className="p-12 text-center">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  const openInterestModal = (project: Project) => {
    setOfferModalProject(project);
    setOfferAmount(project.contributionValue || 0);
    setSupportType('financial');
    setOfferNote('');
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !offerModalProject?.id || submittingOffer) return;

    const projectId = offerModalProject.id;
    const cleanAmount = Math.max(0, Number(offerAmount) || 0);
    const cleanNote = offerNote.trim().slice(0, 1000);
    setSubmittingOffer(true);

    if (isDemoMode) {
      upsertDemoOffer(projectId, cleanAmount, supportType, cleanNote);
      addDemoNotification({
        type: 'interest_expressed',
        projectId,
        projectTitle: offerModalProject.title,
        messagePl: `Zgłoszono ofertę wsparcia (${cleanAmount.toLocaleString('pl-PL')} PLN) dla projektu „${offerModalProject.title}”.`,
        messageEn: `Submitted support offer (${cleanAmount.toLocaleString('en-US')} PLN) for "${offerModalProject.titleEn || offerModalProject.title}".`,
      });
      setSubmittingOffer(false);
      setOfferModalProject(null);
      setNotice(t('projects.interest_registered', 'Zgłoszono zainteresowanie i ofertę wsparcia!'));
      setTimeout(() => setNotice(null), 4000);
      return;
    }

    try {
      const offerRef = doc(db, 'projects', projectId, 'offers', user.uid);
      const existingOfferSnap = await getDoc(offerRef);
      const offerPayload: Record<string, any> = {
        projectId,
        businessId: user.uid,
        businessName: (profile.organizationName || 'Partner Biznesowy').slice(0, 200),
        amount: cleanAmount,
        supportType,
        updatedAt: serverTimestamp(),
      };
      if (cleanNote) {
        offerPayload.note = cleanNote;
      }

      if (existingOfferSnap.exists()) {
        offerPayload.createdAt = existingOfferSnap.data().createdAt;
        await updateDoc(offerRef, offerPayload);
      } else {
        offerPayload.createdAt = serverTimestamp();
        await setDoc(offerRef, offerPayload);
      }

      const projectRef = doc(db, 'projects', projectId);
      await updateDoc(projectRef, {
        interestedBusinesses: arrayUnion(user.uid),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientId: offerModalProject.ownerId,
        actorId: user.uid,
        actorName: profile.organizationName || 'Partner Biznesowy',
        type: 'interest_expressed',
        projectId,
        projectTitle: offerModalProject.title,
        messagePl: `${profile.organizationName || 'Firma'} zgłosiła zainteresowanie projektem „${offerModalProject.title}” (oferta: ${cleanAmount.toLocaleString('pl-PL')} PLN).`,
        messageEn: `${profile.organizationName || 'A business'} expressed interest in "${offerModalProject.titleEn || offerModalProject.title}" (offer: ${cleanAmount.toLocaleString('en-US')} PLN).`,
      });

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, interestedBusinesses: Array.from(new Set([...(p.interestedBusinesses || []), user.uid])) }
            : p
        )
      );
      setOfferModalProject(null);
      setNotice(t('projects.interest_registered', 'Zgłoszono zainteresowanie i ofertę wsparcia!'));
      setTimeout(() => setNotice(null), 4000);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
    } finally {
      setSubmittingOffer(false);
    }
  };

  const handleWithdrawInterest = async (project: Project) => {
    if (!user || !profile || !project.id) return;
    const projectId = project.id;

    if (isDemoMode) {
      withdrawDemoOffer(projectId);
      addDemoNotification({
        type: 'interest_withdrawn',
        projectId,
        projectTitle: project.title,
        messagePl: `Wycofano zainteresowanie projektem „${project.title}”.`,
        messageEn: `Withdrew interest from "${project.titleEn || project.title}".`,
      });
      setNotice(language === 'en' ? 'Interest withdrawn.' : 'Wycofano zainteresowanie projektem.');
      setTimeout(() => setNotice(null), 4000);
      return;
    }

    try {
      try {
        await deleteDoc(doc(db, 'projects', projectId, 'offers', user.uid));
      } catch (err) {
        console.warn('Offer delete skipped:', err);
      }

      await updateDoc(doc(db, 'projects', projectId), {
        interestedBusinesses: arrayRemove(user.uid),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        recipientId: project.ownerId,
        actorId: user.uid,
        actorName: profile.organizationName || 'Partner Biznesowy',
        type: 'interest_withdrawn',
        projectId,
        projectTitle: project.title,
        messagePl: `${profile.organizationName || 'Firma'} wycofała zainteresowanie projektem „${project.title}”.`,
        messageEn: `${profile.organizationName || 'A business'} withdrew interest from "${project.titleEn || project.title}".`,
      });

      setProjects((prev) =>
        prev.map((p) =>
          p.id === projectId
            ? { ...p, interestedBusinesses: (p.interestedBusinesses || []).filter((id) => id !== user.uid) }
            : p
        )
      );
      setNotice(language === 'en' ? 'Interest withdrawn.' : 'Wycofano zainteresowanie projektem.');
      setTimeout(() => setNotice(null), 4000);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      (p.title || '').toLowerCase().includes(q) ||
      (p.titleEn || '').toLowerCase().includes(q) ||
      (p.assumptions || '').toLowerCase().includes(q) ||
      (p.assumptionsEn || '').toLowerCase().includes(q) ||
      (p.ownerName || '').toLowerCase().includes(q);

    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    const matchesStatus = selectedStatus === 'all' || p.status === selectedStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Offer Modal */}
      {offerModalProject && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-blue-600 text-white">
                  <HandCoins className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-900 text-lg">
                    {language === 'en' ? 'Submit Support Offer' : 'Złóż ofertę wsparcia'}
                  </h2>
                  <p className="text-xs text-slate-500 truncate max-w-[260px]">
                    {language === 'en' && offerModalProject.titleEn
                      ? offerModalProject.titleEn
                      : offerModalProject.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfferModalProject(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitOffer} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  {language === 'en' ? 'Funding / Support Value (PLN)' : 'Deklarowana kwota wsparcia (PLN)'}
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={offerAmount}
                  onChange={(e) => setOfferAmount(Math.max(0, Number(e.target.value)))}
                  className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  {language === 'en' ? 'Support Type' : 'Forma wsparcia'}
                </label>
                <select
                  value={supportType}
                  onChange={(e) => setSupportType(e.target.value as SupportType)}
                  className="w-full p-3 rounded-xl border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                >
                  <option value="financial">{language === 'en' ? 'Financial Support' : 'Wsparcie finansowe'}</option>
                  <option value="in-kind">{language === 'en' ? 'In-kind / Equipment' : 'Wsparcie rzeczowe / sprzęt'}</option>
                  <option value="volunteering">{language === 'en' ? 'Employee Volunteering' : 'Wolontariat pracowniczy'}</option>
                  <option value="mixed">{language === 'en' ? 'Mixed (Financial + Volunteering)' : 'Mieszane (finansowe + wolontariat)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  {language === 'en' ? 'Note to NGO (optional)' : 'Wiadomość dla NGO (opcjonalnie)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={offerNote}
                  onChange={(e) => setOfferNote(e.target.value)}
                  placeholder={
                    language === 'en'
                      ? 'Specify timeline, scope, or team involvement...'
                      : 'Opisz szczegóły proponowanej współpracy...'
                  }
                  className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setOfferModalProject(null)}>
                  {t('profile.cancel', 'Anuluj')}
                </Button>
                <Button type="submit" disabled={submittingOffer} className="bg-blue-600 hover:bg-blue-700 gap-2">
                  <Send className="h-4 w-4" />
                  {submittingOffer
                    ? language === 'en'
                      ? 'Submitting...'
                      : 'Wysyłanie...'
                    : language === 'en'
                    ? 'Submit Offer'
                    : 'Wyślij zgłoszenie'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="mb-12">
        <h1 className="text-4xl font-bold text-slate-900 mb-4">{t('projects.title', 'Baza projektów NGO')}</h1>
        <p className="text-lg text-slate-600">
          {t('projects.subtitle', 'Przeglądaj inicjatywy organizacji pozarządowych i znajdź partnerów do realizacji celów CSR Twojej firmy.')}
        </p>
      </div>

      {notice && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span className="font-medium text-sm">{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} className="p-1 hover:opacity-70">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-grow">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
          <input
            type="text"
            placeholder={t('projects.search_placeholder', 'Szukaj po tytule lub nazwie organizacji...')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 rounded-2xl border border-slate-200 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm bg-white"
          />
        </div>
        <Button
          variant={showFilters ? 'default' : 'outline'}
          onClick={() => setShowFilters((v) => !v)}
          className="gap-2 h-12 px-6 rounded-2xl border-slate-200"
        >
          <Filter className="h-5 w-5" /> {language === 'en' ? 'Filters' : 'Filtry'}
        </Button>
      </div>

      {showFilters && (
        <div className="mb-8 p-6 bg-white rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              {t('project_form.category', 'Kategoria')}
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">{t('projects.filter_category', 'Wszystkie kategorie')}</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {language === 'en' ? CATEGORY_EN[cat] : cat}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Status</label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">{t('projects.filter_status', 'Wszystkie statusy')}</option>
              <option value="planned">{t('dashboard.status_planned', 'Planowany')}</option>
              <option value="in-progress">{t('dashboard.status_in_progress', 'W realizacji')}</option>
            </select>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-slate-100 animate-pulse rounded-2xl"></div>
          ))}
        </div>
      ) : filteredProjects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredProjects.map((project) => {
            const isConfirmed = project.confirmedBusinesses?.includes(user.uid);
            const isInterested = project.interestedBusinesses?.includes(user.uid);
            const isOwnProject = project.ownerId === user.uid;
            const effectiveRole = isAdmin ? adminViewMode : profile.role;
            const canExpressInterest = effectiveRole === 'business' && !isOwnProject;

            return (
              <ProjectCard
                key={project.id}
                project={project}
                actionLabel={
                  !canExpressInterest
                    ? undefined
                    : isConfirmed
                    ? t('projects.confirmed_partner', 'Potwierdzony Partner')
                    : isInterested
                    ? t('projects.interest_registered', 'Zgłoszono zainteresowanie')
                    : t('projects.express_interest', 'Jestem zainteresowany')
                }
                actionDisabled={Boolean(isConfirmed || isInterested)}
                onAction={
                  canExpressInterest
                    ? () => {
                        if (!isConfirmed && !isInterested && project.id) {
                          openInterestModal(project);
                        }
                      }
                    : undefined
                }
                onWithdrawInterest={
                  canExpressInterest && isInterested && !isConfirmed
                    ? () => handleWithdrawInterest(project)
                    : undefined
                }
              />
            );
          })}
        </div>
      ) : (
        <div className="text-center py-24 bg-slate-50 rounded-3xl border border-dashed border-slate-300">
          <AlertCircle className="h-12 w-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-slate-900 mb-2">
            {language === 'en' ? 'No matching projects found' : 'Nie znaleziono projektów'}
          </h3>
          <p className="text-slate-500">
            {language === 'en'
              ? 'Try adjusting your search or filter criteria.'
              : 'Spróbuj zmienić kryteria wyszukiwania lub filtry.'}
          </p>
        </div>
      )}
    </div>
  );
}
