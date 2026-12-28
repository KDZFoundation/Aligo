import React, { useState, useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { doc, updateDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Button } from '../components/ui/button';
import { CheckCircle2, Building2, Heart, ArrowRight, ArrowLeft, Save, AlertCircle } from 'lucide-react';
import { UserProfile } from '../types';

const isValidPolishNip = (raw: string): boolean => {
  const digits = raw.replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * weights[i];
  }
  const control = sum % 11;
  return control !== 10 && control === Number(digits[9]);
};

export default function CompleteProfile() {
  const { user, profile, loading: authLoading, isDemoMode, updateDemoProfile } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<Partial<UserProfile>>({
    nip: '',
    organizationName: '',
    street: '',
    houseNumber: '',
    postalCode: '',
    city: '',
    county: '',
    voivodeship: '',
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    completedProjectsCount: 0,
    ongoingProjectsCount: 0,
    platformProjectsCount: 0,
    foundationDate: '',
    socialActivityStartDate: '',
    industry: [],
    communicatorConsent: false,
  });

  useEffect(() => {
    if (profile) {
      setFormData({
        nip: profile.nip || '',
        organizationName: profile.organizationName || '',
        street: profile.street || '',
        houseNumber: profile.houseNumber || '',
        postalCode: profile.postalCode || '',
        city: profile.city || '',
        county: profile.county || '',
        voivodeship: profile.voivodeship || '',
        firstName: profile.firstName || '',
        lastName: profile.lastName || '',
        phone: profile.phone || '',
        email: profile.email || user?.email || '',
        completedProjectsCount: profile.completedProjectsCount ?? 0,
        ongoingProjectsCount: profile.ongoingProjectsCount ?? 0,
        platformProjectsCount: profile.platformProjectsCount ?? 0,
        foundationDate: profile.foundationDate || '',
        socialActivityStartDate: profile.socialActivityStartDate || '',
        industry: profile.industry || [],
        communicatorConsent: profile.communicatorConsent ?? false,
      });
    }
  }, [profile, user]);

  if (authLoading) {
    return <div className="p-24 text-center">{t('common.loading', 'Ładowanie...')}</div>;
  }

  if (!user || !profile) {
    return <Navigate to="/auth" />;
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else if (type === 'number') {
      setFormData((prev) => ({ ...prev, [name]: Math.max(0, Number(value)) }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleIndustryChange = (industry: string) => {
    setFormData((prev) => {
      const current = prev.industry || [];
      if (current.includes(industry)) {
        return { ...prev, industry: current.filter((i) => i !== industry) };
      } else {
        return { ...prev, industry: [...current, industry] };
      }
    });
  };

  const handleSubmit = async () => {
    setError(null);

    const nipClean = (formData.nip || '').replace(/[\s-]/g, '');
    if (nipClean && !isValidPolishNip(nipClean)) {
      setError(
        language === 'en'
          ? 'Please enter a valid 10-digit Polish Tax ID (NIP).'
          : 'Podaj prawidłowy 10-cyfrowy numer NIP (błędna suma kontrolna).'
      );
      setStep(1);
      return;
    }

    if (!formData.organizationName?.trim()) {
      setError(
        language === 'en'
          ? 'Organization name is required.'
          : 'Pełna nazwa organizacji jest wymagana.'
      );
      setStep(1);
      return;
    }

    const nextVerificationStatus =
      profile.role === 'admin'
        ? profile.verificationStatus || 'verified'
        : profile.verificationStatus === 'verified'
        ? 'verified'
        : nipClean.length === 10
        ? 'pending'
        : profile.verificationStatus || 'unverified';

    const sanitizedPayload = {
      nip: nipClean,
      organizationName: (formData.organizationName || '').trim().slice(0, 200),
      street: (formData.street || '').trim().slice(0, 150),
      houseNumber: (formData.houseNumber || '').trim().slice(0, 30),
      postalCode: (formData.postalCode || '').trim().slice(0, 20),
      city: (formData.city || '').trim().slice(0, 100),
      county: (formData.county || '').trim().slice(0, 100),
      voivodeship: (formData.voivodeship || '').trim().slice(0, 100),
      firstName: (formData.firstName || '').trim().slice(0, 100),
      lastName: (formData.lastName || '').trim().slice(0, 100),
      phone: (formData.phone || '').trim().slice(0, 30),
      email: (formData.email || user.email || '').trim().slice(0, 150),
      completedProjectsCount: Math.max(0, Number(formData.completedProjectsCount) || 0),
      ongoingProjectsCount: Math.max(0, Number(formData.ongoingProjectsCount) || 0),
      platformProjectsCount: Math.max(0, Number(formData.platformProjectsCount) || 0),
      foundationDate: formData.foundationDate || '',
      socialActivityStartDate: formData.socialActivityStartDate || '',
      industry: formData.industry || [],
      communicatorConsent: Boolean(formData.communicatorConsent),
      profileType: (step === 2 ? 'extended' : profile.profileType || 'basic') as 'basic' | 'extended',
      verificationStatus: nextVerificationStatus,
    };

    if (isDemoMode) {
      updateDemoProfile(sanitizedPayload);
      navigate('/dashboard');
      return;
    }

    setLoading(true);
    try {
      const userDocRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userDocRef, {
          ...sanitizedPayload,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        return;
      }

      try {
        await setDoc(
          doc(db, 'organizations', user.uid),
          {
            uid: user.uid,
            role: profile.role,
            verificationStatus: nextVerificationStatus,
            organizationName: sanitizedPayload.organizationName,
            nip: sanitizedPayload.nip,
            street: sanitizedPayload.street,
            houseNumber: sanitizedPayload.houseNumber,
            postalCode: sanitizedPayload.postalCode,
            city: sanitizedPayload.city,
            firstName: sanitizedPayload.firstName,
            lastName: sanitizedPayload.lastName,
            foundationDate: sanitizedPayload.foundationDate,
            socialActivityStartDate: sanitizedPayload.socialActivityStartDate,
            industry: sanitizedPayload.industry,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `organizations/${user.uid}`);
        return;
      }

      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const isNgo = profile.role === 'ngo';
  const isAdminRole = profile.role === 'admin';

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="mb-12 text-center">
        <h1 className="text-3xl font-bold text-slate-900 mb-4">
          {language === 'en' ? 'Complete Your Profile' : 'Uzupełnij swój profil'}
        </h1>
        <p className="text-slate-600">
          {language === 'en'
            ? 'We need a few organization details to connect you with partners on Aligo.'
            : 'Aby w pełni korzystać z platformy Aligo, potrzebujemy kilku informacji o Twojej działalności.'}
        </p>

        {/* Progress Bar */}
        <div className="mt-8 flex items-center justify-center gap-4">
          <div className={`flex items-center gap-2 ${step >= 1 ? 'text-blue-600' : 'text-slate-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold border-2 ${step >= 1 ? 'border-blue-600 bg-blue-50' : 'border-slate-300'}`}>
              1
            </div>
            <span className="font-medium">{language === 'en' ? 'Basic Details' : 'Dane podstawowe'}</span>
          </div>
          <div className="w-12 h-0.5 bg-slate-200"></div>
          <div className={`flex items-center gap-2 ${step >= 2 ? 'text-blue-600' : 'text-slate-400'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold border-2 ${step >= 2 ? 'border-blue-600 bg-blue-50' : 'border-slate-300'}`}>
              2
            </div>
            <span className="font-medium">{language === 'en' ? 'Extended Details' : 'Dane rozszerzone'}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-3 text-sm font-medium">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {step === 1 && (
          <div className="p-8 md:p-12 space-y-8">
            <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
              {isNgo ? <Heart className="h-8 w-8 text-blue-600" /> : <Building2 className="h-8 w-8 text-blue-600" />}
              <div>
                <h3 className="font-bold text-slate-900">
                  {language === 'en' ? 'Profile' : 'Profil'}:{' '}
                  {isAdminRole
                    ? language === 'en'
                      ? 'Platform Administrator'
                      : 'Administrator Platformy'
                    : isNgo
                    ? 'Organizacja Pozarządowa (NGO)'
                    : t('dashboard.business_role', 'Biznes')}
                </h3>
                <p className="text-sm text-slate-600">
                  {isAdminRole
                    ? language === 'en'
                      ? 'Editing details for the platform administrator account.'
                      : 'Wypełniasz dane dla konta administratora platformy.'
                    : language === 'en'
                    ? `Editing details for a ${isNgo ? 'non-profit' : 'commercial'} entity.`
                    : `Wypełniasz dane dla podmiotu typu ${isNgo ? 'non-profit' : 'komercyjnego'}.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profile.nip', 'Numer NIP')}</label>
                <input
                  type="text"
                  name="nip"
                  maxLength={15}
                  value={formData.nip}
                  onChange={handleChange}
                  placeholder={language === 'en' ? '10-digit Tax ID (NIP)' : 'Wpisz 10-cyfrowy NIP'}
                  className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {language === 'en' ? 'Organization Name' : 'Pełna nazwa organizacji'}
                </label>
                <input
                  type="text"
                  maxLength={200}
                  name="organizationName"
                  value={formData.organizationName}
                  onChange={handleChange}
                  className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Street' : 'Ulica'}</label>
                <input type="text" maxLength={150} name="street" value={formData.street} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Building / Suite' : 'Numer budynku/lokalu'}</label>
                <input type="text" maxLength={30} name="houseNumber" value={formData.houseNumber} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Postal Code' : 'Kod pocztowy'}</label>
                <input type="text" maxLength={20} name="postalCode" value={formData.postalCode} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'City' : 'Miejscowość'}</label>
                <input type="text" maxLength={100} name="city" value={formData.city} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'County' : 'Powiat'}</label>
                <input type="text" maxLength={100} name="county" value={formData.county} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Province / Region' : 'Województwo'}</label>
                <input type="text" maxLength={100} name="voivodeship" value={formData.voivodeship} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>

              <div className="md:col-span-2 pt-4 border-t border-slate-100">
                <h4 className="font-bold text-slate-900 mb-4 text-lg">{t('profile.contact_person', 'Osoba do kontaktu')}</h4>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'First Name' : 'Imię'}</label>
                <input type="text" maxLength={100} name="firstName" value={formData.firstName} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Last Name' : 'Nazwisko'}</label>
                <input type="text" maxLength={100} name="lastName" value={formData.lastName} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Phone' : 'Telefon'}</label>
                <input type="text" maxLength={30} name="phone" value={formData.phone} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{language === 'en' ? 'Contact Email' : 'E-mail kontaktowy'}</label>
                <input type="email" maxLength={150} name="email" value={formData.email} onChange={handleChange} className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>

            <div className="flex justify-between pt-8">
              <Button variant="ghost" onClick={() => navigate('/dashboard')}>
                {t('profile.cancel', 'Anuluj')}
              </Button>
              <div className="flex gap-3">
                <Button variant="outline" onClick={handleSubmit} disabled={loading}>
                  {language === 'en' ? 'Save & Finish Later' : 'Zapisz i zakończ'}
                </Button>
                <Button onClick={() => setStep(2)} className="bg-blue-600 hover:bg-blue-700 gap-2">
                  {language === 'en' ? 'Next' : 'Dalej'} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="p-8 md:p-12 space-y-8">
            <div className="flex items-center gap-4 p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <div>
                <h3 className="font-bold text-slate-900">
                  {language === 'en' ? 'Extended Details (Trust Markers)' : 'Dane rozszerzone (Znaczniki)'}
                </h3>
                <p className="text-sm text-slate-600">
                  {language === 'en'
                    ? 'These details help display transparency markers on your organization card.'
                    : 'Te informacje pozwolą nam przyznać Ci odpowiednie znaczniki wiarygodności.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                <label className="block text-sm font-bold text-slate-700 mb-2 text-center">
                  {language === 'en' ? 'Completed Projects' : 'Zrealizowane projekty społeczne'}
                </label>
                <input
                  type="number"
                  min={0}
                  name="completedProjectsCount"
                  value={formData.completedProjectsCount}
                  onChange={handleChange}
                  className="w-full p-3 text-center text-2xl font-bold rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                <label className="block text-sm font-bold text-slate-700 mb-2 text-center">
                  {language === 'en' ? 'Ongoing Projects' : 'Projekty w trakcie realizacji'}
                </label>
                <input
                  type="number"
                  min={0}
                  name="ongoingProjectsCount"
                  value={formData.ongoingProjectsCount}
                  onChange={handleChange}
                  className="w-full p-3 text-center text-2xl font-bold rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                <label className="block text-sm font-bold text-slate-700 mb-2 text-center">
                  {language === 'en' ? 'Projects via Aligo' : 'Projekty przez Aligo'}
                </label>
                <input
                  type="number"
                  min={0}
                  name="platformProjectsCount"
                  value={formData.platformProjectsCount}
                  onChange={handleChange}
                  className="w-full p-3 text-center text-2xl font-bold rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {isNgo
                    ? language === 'en'
                      ? 'Organization Founding Date'
                      : 'Data powstania organizacji'
                    : language === 'en'
                    ? 'CSR Activity Start Date'
                    : 'Data rozpoczęcia działań społecznych (CSR)'}
                </label>
                <input
                  type="date"
                  name={isNgo ? 'foundationDate' : 'socialActivityStartDate'}
                  value={isNgo ? formData.foundationDate : formData.socialActivityStartDate}
                  onChange={handleChange}
                  className="w-full p-3 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  {language === 'en' ? 'Focus Areas (select multiple)' : 'Branża (można wybrać kilka)'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {['Edukacja', 'Ekologia', 'Zdrowie', 'Kultura', 'Sport', 'Pomoc społeczna', 'Technologia'].map((ind) => (
                    <button
                      key={ind}
                      type="button"
                      onClick={() => handleIndustryChange(ind)}
                      className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                        formData.industry?.includes(ind)
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {ind}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className="relative">
                  <input
                    type="checkbox"
                    name="communicatorConsent"
                    checked={formData.communicatorConsent}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <div className={`w-12 h-6 rounded-full transition-colors ${formData.communicatorConsent ? 'bg-blue-600' : 'bg-slate-300'}`}></div>
                  <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${formData.communicatorConsent ? 'translate-x-6' : ''}`}></div>
                </div>
                <span className="text-slate-700 font-medium">
                  {language === 'en'
                    ? 'I agree to use the in-platform project messenger'
                    : 'Wyrażam zgodę na korzystanie z komunikatora wewnątrz platformy'}
                </span>
              </label>
            </div>

            <div className="flex justify-between pt-8">
              <Button variant="ghost" onClick={() => setStep(1)} className="gap-2">
                <ArrowLeft className="h-4 w-4" /> {t('common.back', 'Powrót')}
              </Button>
              <Button onClick={handleSubmit} disabled={loading} className="bg-blue-600 hover:bg-blue-700 gap-2 px-10 h-12 text-lg rounded-full">
                <Save className="h-5 w-5" /> {t('profile.save', 'Zapisz i zakończ')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
