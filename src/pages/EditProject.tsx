import React, { useState, useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Button } from '../components/ui/button';
import { ArrowLeft, Save, Info, Target, Sparkles, Tag, Coins, Image as ImageIcon } from 'lucide-react';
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

export default function EditProject() {
  const { id } = useParams<{ id: string }>();
  const { user, profile, loading: authLoading, isDemoMode, isAdmin, demoProjects, setDemoProjects } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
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
    status: 'planned' as Project['status'],
    category: 'Ekologia' as NonNullable<Project['category']>,
    contributionValue: 0,
    imageUrl: '',
  });

  useEffect(() => {
    const hydrateFromProject = (data: Project) => {
      if (data.ownerId !== user?.uid && !isAdmin) {
        navigate('/dashboard');
        return;
      }

      let formattedDate = '';
      if (data.deadline) {
        if (typeof data.deadline === 'string') {
          formattedDate = data.deadline.split('T')[0];
        } else if ((data.deadline as any).toDate) {
          formattedDate = (data.deadline as any).toDate().toISOString().split('T')[0];
        }
      }

      setFormData({
        title: data.title || '',
        titleEn: data.titleEn || '',
        assumptions: data.assumptions || '',
        assumptionsEn: data.assumptionsEn || '',
        effect: data.effect || '',
        effectEn: data.effectEn || '',
        deadline: formattedDate,
        status: data.status || 'planned',
        category: data.category || 'Ekologia',
        contributionValue: data.contributionValue || 0,
        imageUrl: data.imageUrl || '',
      });
      if (data.titleEn || data.assumptionsEn || data.effectEn) {
        setShowEnglishFields(true);
      }
    };

    const fetchProject = async () => {
      if (!id || !user) return;

      if (isDemoMode) {
        const found = demoProjects.find((p) => p.id === id);
        if (found) {
          hydrateFromProject(found);
        } else {
          navigate('/dashboard');
        }
        setFetching(false);
        return;
      }

      try {
        const docRef = doc(db, 'projects', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          hydrateFromProject(docSnap.data() as Project);
        } else {
          navigate('/dashboard');
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `projects/${id}`);
      } finally {
        setFetching(false);
      }
    };

    if (user) {
      fetchProject();
    }
  }, [id, user, navigate, isDemoMode, isAdmin, demoProjects]);

  if (authLoading) {
    return <div className="max-w-3xl mx-auto px-4 py-12 text-center">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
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
    if (!id) return;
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

    const updates = {
      title: formData.title.trim().slice(0, 200),
      titleEn: formData.titleEn.trim().slice(0, 200),
      assumptions: formData.assumptions.trim().slice(0, 5000),
      assumptionsEn: formData.assumptionsEn.trim().slice(0, 5000),
      effect: formData.effect.trim().slice(0, 5000),
      effectEn: formData.effectEn.trim().slice(0, 5000),
      deadline: formData.deadline,
      status: formData.status,
      category: formData.category,
      categoryEn: CATEGORY_EN[formData.category],
      contributionValue: Number(formData.contributionValue) || 0,
      imageUrl: formData.imageUrl.trim(),
    };

    if (isDemoMode) {
      setDemoProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates, updatedAt: new Date() } : p))
      );
      setLoading(false);
      navigate('/dashboard');
      return;
    }

    try {
      const docRef = doc(db, 'projects', id);
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      navigate('/dashboard');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${id}`);
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return <div className="max-w-3xl mx-auto px-4 py-12 text-center">{t('common.loading', 'Ładowanie...')}</div>;
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <Button variant="ghost" onClick={() => navigate('/dashboard')} className="mb-8 gap-2 text-slate-600">
        <ArrowLeft className="h-4 w-4" /> {t('common.back', 'Powrót do panelu')}
      </Button>

      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="bg-blue-600 p-8 text-white">
          <h1 className="text-3xl font-bold mb-2">{t('edit_project.title', 'Edytuj projekt')}</h1>
          <p className="text-blue-100">
            {language === 'en' ? 'Update your project details.' : 'Zaktualizuj informacje o swoim projekcie.'}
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
              <label className="block text-sm font-semibold text-slate-700 mb-2">Status</label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="planned">{t('dashboard.status_planned', 'Planowany')}</option>
                <option value="in-progress">{t('dashboard.status_in_progress', 'W trakcie')}</option>
                <option value="completed">{t('dashboard.status_completed', 'Zakończony')}</option>
              </select>
            </div>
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

          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowEnglishFields((v) => !v)}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-2"
            >
              <span>{showEnglishFields ? '▾' : '▸'}</span>
              {language === 'en'
                ? 'English Version Fields (optional)'
                : 'Wersja angielska projektu (opcjonalnie)'}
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
              <Save className="h-5 w-5" /> {t('profile.save', 'Zapisz zmiany')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
