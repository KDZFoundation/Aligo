import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Button } from '../components/ui/button';
import { ArrowLeft, Save, Info, Target, Sparkles, Coins, Tag, Image as ImageIcon } from 'lucide-react';
import { Project } from '../types';

const CATEGORIES: NonNullable<Project['category']>[] = [
  'Ekologia',
  'Edukacja',
  'Zdrowie',
  'Kultura',
  'Pomoc Społeczna',
  'Inne',
];

const CATEGORY_EN: Record<string, string> = {
  'Ekologia': 'Ecology',
  'Edukacja': 'Education',
  'Zdrowie': 'Health',
  'Kultura': 'Culture',
  'Pomoc Społeczna': 'Social Help',
  'Inne': 'Other',
};

export default function CreateProject() {
  const { user, profile, loading: authLoading, isDemoMode, setDemoProjects } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showEnglishFields, setShowEnglishFields] = useState(language === 'en');
  const [formData, setFormData] = useState({
    title: '',
    titleEn: '',
    assumptions: '',
    assumptionsEn: '',
    effect: '',
    effectEn: '',
    deadline: '',
    category: 'Ekologia' as NonNullable<Project['category']>,
    contributionValue: 10000,
    imageUrl: '',
  });

  if (authLoading) {
    return <div className="p-12 text-center">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  if (profile.role !== 'admin' && (profile.role !== 'ngo' || profile.verificationStatus !== 'verified')) {
    return <Navigate to="/profile" replace />;
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'contributionValue' ? Math.max(0, Number(value)) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (formData.imageUrl.trim() && !/^https?:\/\//i.test(formData.imageUrl.trim())) {
      setError(
        language === 'en'
          ? 'Image URL must start with http:// or https://'
          : 'Adres URL zdjęcia musi zaczynać się od http:// lub https://'
      );
      return;
    }

    setLoading(true);

    const payload: Omit<Project, 'id' | 'createdAt'> = {
      title: formData.title.trim().slice(0, 200),
      ...(formData.titleEn.trim() ? { titleEn: formData.titleEn.trim().slice(0, 200) } : {}),
      assumptions: formData.assumptions.trim().slice(0, 5000),
      ...(formData.assumptionsEn.trim() ? { assumptionsEn: formData.assumptionsEn.trim().slice(0, 5000) } : {}),
      effect: formData.effect.trim().slice(0, 5000),
      ...(formData.effectEn.trim() ? { effectEn: formData.effectEn.trim().slice(0, 5000) } : {}),
      deadline: formData.deadline,
      status: 'planned',
      category: formData.category,
      categoryEn: CATEGORY_EN[formData.category],
      contributionValue: Number(formData.contributionValue) || 0,
      imageUrl: formData.imageUrl.trim(),
      ownerId: user.uid,
      ownerName: profile.organizationName || 'NGO',
      interestedBusinesses: [],
      confirmedBusinesses: [],
    };

    if (isDemoMode) {
      setDemoProjects((prev) => [
        {
          ...payload,
          id: `demo-proj-${Date.now()}`,
          createdAt: new Date(),
        },
        ...prev,
      ]);
      setLoading(false);
      navigate('/dashboard');
      return;
    }

    try {
      await addDoc(collection(db, 'projects'), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      navigate('/dashboard');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'projects');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <Button variant="ghost" onClick={() => navigate('/dashboard')} className="mb-8 gap-2 text-slate-600">
        <ArrowLeft className="h-4 w-4" /> {t('common.back', 'Powrót do panelu')}
      </Button>

      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="bg-blue-600 p-8 text-white">
          <h1 className="text-3xl font-bold mb-2">{t('create_project.title', 'Dodaj nowy projekt')}</h1>
          <p className="text-blue-100">
            {language === 'en'
              ? 'Define project objectives and budget to attract corporate CSR partners.'
              : 'Zdefiniuj cele, kategorię i budżet projektu, aby przyciągnąć partnerów biznesowych.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 md:p-12 space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-500" /> {t('project_form.title_label', 'Tytuł projektu')}
            </label>
            <input
              required
              maxLength={200}
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder={language === 'en' ? 'e.g. Community Urban Garden' : 'np. Budowa ogrodu społecznego'}
              className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <Tag className="h-4 w-4 text-blue-500" /> {t('project_form.category', 'Kategoria')}
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {language === 'en' ? CATEGORY_EN[cat] : cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <Coins className="h-4 w-4 text-amber-500" /> {t('project_form.value', 'Szacowana wartość / Budżet (PLN)')}
              </label>
              <input
                type="number"
                min={0}
                name="contributionValue"
                value={formData.contributionValue}
                onChange={handleChange}
                className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <Target className="h-4 w-4 text-blue-500" /> {t('project_form.assumptions', 'Założenia projektu')}
            </label>
            <textarea
              required
              maxLength={5000}
              name="assumptions"
              value={formData.assumptions}
              onChange={handleChange}
              rows={4}
              placeholder={
                language === 'en'
                  ? 'Describe goals, target beneficiaries, and planned activities...'
                  : 'Opisz główne cele, grupę docelową i planowane działania...'
              }
              className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-500" /> {t('project_form.effect', 'Planowany efekt')}
            </label>
            <textarea
              required
              maxLength={5000}
              name="effect"
              value={formData.effect}
              onChange={handleChange}
              rows={3}
              placeholder={
                language === 'en'
                  ? 'What measurable impact will this project achieve?'
                  : 'Co uda się osiągnąć dzięki realizacji tego projektu?'
              }
              className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                {t('project_form.deadline', 'Termin realizacji')}
              </label>
              <input
                required
                type="date"
                name="deadline"
                value={formData.deadline}
                onChange={handleChange}
                className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-blue-500" /> {t('project_form.image_url', 'Adres URL zdjęcia (opcjonalnie)')}
              </label>
              <input
                type="url"
                maxLength={500}
                name="imageUrl"
                value={formData.imageUrl}
                onChange={handleChange}
                placeholder="https://..."
                className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowEnglishFields((v) => !v)}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-2"
            >
              <span>{showEnglishFields ? '▾' : '▸'}</span>
              {language === 'en'
                ? 'English Version Fields (optional, for international partners)'
                : 'Wersja angielska projektu (opcjonalnie, dla partnerów międzynarodowych)'}
            </button>

            {showEnglishFields && (
              <div className="mt-4 p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {language === 'en' ? 'Project Title (English)' : 'Tytuł projektu (EN)'}
                  </label>
                  <input
                    maxLength={200}
                    type="text"
                    name="titleEn"
                    value={formData.titleEn}
                    onChange={handleChange}
                    placeholder="e.g. Community Urban Garden"
                    className="w-full p-3 rounded-xl border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {language === 'en' ? 'Project Assumptions & Goals (English)' : 'Założenia i cele projektu (EN)'}
                  </label>
                  <textarea
                    maxLength={5000}
                    name="assumptionsEn"
                    value={formData.assumptionsEn}
                    onChange={handleChange}
                    rows={3}
                    placeholder="Describe goals, target beneficiaries, and planned activities in English..."
                    className="w-full p-3 rounded-xl border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    {language === 'en' ? 'Expected Social Impact (English)' : 'Planowany efekt (EN)'}
                  </label>
                  <textarea
                    maxLength={5000}
                    name="effectEn"
                    value={formData.effectEn}
                    onChange={handleChange}
                    rows={2}
                    placeholder="What measurable impact will this project achieve?"
                    className="w-full p-3 rounded-xl border border-slate-300 bg-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-6 border-t border-slate-100 flex justify-end">
            <Button
              type="submit"
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 gap-2 px-10 h-12 text-lg rounded-full"
            >
              <Save className="h-5 w-5" /> {t('project_form.save_btn', 'Opublikuj projekt')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
