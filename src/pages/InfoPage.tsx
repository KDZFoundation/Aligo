import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '../components/ui/button';
import { ArrowRight, ShieldCheck, FileText, Heart, Building2, Euro, AlertTriangle } from 'lucide-react';
import CSRCalculator from '../components/CSRCalculator';
import ISO26000Info from '../components/ISO26000Info';

type InfoPageType = 'ngo-zone' | 'business-zone' | 'privacy' | 'terms' | 'funding' | 'not-found';

export default function InfoPage({ type }: { type: InfoPageType }) {
  const { t, language } = useLanguage();

  if (type === 'ngo-zone') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center">
            <Heart className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">{t('footer.ngo_zone', 'Strefa NGO')}</h1>
            <p className="text-slate-600">{t('home.for_ngo')}</p>
          </div>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-lg mb-2">{t('home.ngo_feat1')}</h3>
            <p className="text-sm text-slate-600">
              {language === 'en'
                ? 'Publish verified social projects with clear budgets, impact goals, and timelines.'
                : 'Publikuj zweryfikowane projekty społeczne z określonym budżetem, celem i harmonogramem.'}
            </p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-lg mb-2">{t('home.ngo_feat2')}</h3>
            <p className="text-sm text-slate-600">
              {language === 'en'
                ? 'Communicate directly with interested companies and generate partnership contracts.'
                : 'Rozmawiaj z zainteresowanymi firmami przez czat projektowy i generuj umowy partnerskie.'}
            </p>
          </div>
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-lg mb-2">{t('home.ngo_feat3')}</h3>
            <p className="text-sm text-slate-600">
              {language === 'en'
                ? 'Earn trust markers and badges for completed initiatives and stakeholder impact.'
                : 'Zdobywaj znaczniki wiarygodności i odznaki za zrealizowane projekty i liczbę interesariuszy.'}
            </p>
          </div>
        </div>
        <div>
          <Link to="/dashboard">
            <Button className="bg-blue-600 hover:bg-blue-700 rounded-full px-8 gap-2">
              {t('home.enter_platform')} <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (type === 'business-zone') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <Building2 className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">{t('footer.business_zone', 'Strefa Biznes')}</h1>
            <p className="text-slate-600">{t('home.for_business')}</p>
          </div>
        </div>
        <ISO26000Info />
        <CSRCalculator />
        <div>
          <Link to="/projects">
            <Button className="bg-emerald-600 hover:bg-emerald-700 rounded-full px-8 gap-2">
              {t('nav.projects')} <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (type === 'privacy') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold text-slate-900">{t('footer.privacy', 'Polityka prywatności')}</h1>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4 text-slate-600 leading-relaxed">
          <p>
            {language === 'en'
              ? 'Administrator of personal data processed via the Aligo platform is Fundacja D-ARKA (Ogrodniki 10E, 82-316 Milejewo, KRS: 0000874086).'
              : 'Administratorem danych osobowych przetwarzanych w ramach platformy Aligo jest Fundacja D-ARKA z siedzibą w Ogrodnikach 10E, 82-316 Milejewo (KRS: 0000874086).'}
          </p>
          <p>
            {language === 'en'
              ? 'Personal contact details (email, phone) are strictly isolated to your private account profile and are never exposed publicly. Organization registry details (name, NIP, city) are used solely to facilitate NGO-Business partnerships and generate cooperation agreements.'
              : 'Dane kontaktowe (adres e-mail, numer telefonu) są ściśle chronione i widoczne wyłącznie dla właściciela konta. Dane rejestrowe podmiotu (nazwa, NIP, miasto) służą nawiązywaniu partnerstw NGO–Biznes oraz generowaniu umów współpracy.'}
          </p>
          <p>
            {language === 'en'
              ? 'Contact for data protection inquiries: dariusz@d-arka.pl.'
              : 'Kontakt w sprawach ochrony danych osobowych: dariusz@d-arka.pl.'}
          </p>
        </div>
      </div>
    );
  }

  if (type === 'terms') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="flex items-center gap-3">
          <FileText className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold text-slate-900">{t('footer.terms', 'Regulamin serwisu')}</h1>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4 text-slate-600 leading-relaxed">
          <p>
            {language === 'en'
              ? '1. Aligo is a digital collaboration platform operated by Fundacja D-ARKA connecting NGOs and business entities.'
              : '1. Aligo jest platformą cyfrową prowadzoną przez Fundację D-ARKA, umożliwiającą nawiązywanie współpracy między organizacjami pozarządowymi (NGO) a podmiotami biznesowymi.'}
          </p>
          <p>
            {language === 'en'
              ? '2. Users are responsible for providing accurate organization details (including Tax ID / NIP) and publishing lawful social initiatives.'
              : '2. Użytkownicy zobowiązują się do podawania prawdziwych danych rejestrowych (w tym NIP) oraz publikowania projektów zgodnych z prawem i celami statutowymi.'}
          </p>
          <p>
            {language === 'en'
              ? '3. Agreements generated through Aligo serve as templates for bilateral cooperation between the participating NGO and Business.'
              : '3. Umowy generowane w systemie Aligo stanowią wzory dokumentów do bezpośredniego zawarcia pomiędzy stronami współpracy.'}
          </p>
        </div>
      </div>
    );
  }

  if (type === 'funding') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-6">
        <div className="flex items-center gap-3">
          <Euro className="h-8 w-8 text-blue-600" />
          <h1 className="text-3xl font-bold text-slate-900">{t('footer.funding', 'Informacje o dofinansowaniu')}</h1>
        </div>
        <div className="bg-white rounded-3xl border border-slate-200 p-8 space-y-4 text-slate-600 leading-relaxed">
          <p className="font-semibold text-slate-900">{t('footer.eu_note')}</p>
          <p>
            {language === 'en'
              ? 'The Aligo initiative supports capacity building for non-governmental organizations and promotes cross-sector social innovation in line with European Social Fund Plus objectives.'
              : 'Inicjatywa Aligo wspiera rozwój potencjału organizacji pozarządowych oraz promuje międzysektorowe innowacje społeczne zgodnie z celami Europejskiego Funduszu Społecznego Plus.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-6">
      <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
        <AlertTriangle className="h-8 w-8" />
      </div>
      <h1 className="text-3xl font-bold text-slate-900">
        {language === 'en' ? 'Page Not Found' : 'Nie znaleziono strony'}
      </h1>
      <p className="text-slate-600">
        {language === 'en'
          ? 'The requested page does not exist or has been moved.'
          : 'Strona o podanym adresie nie istnieje lub została przeniesiona.'}
      </p>
      <Link to="/">
        <Button className="bg-blue-600 hover:bg-blue-700 rounded-full px-8">
          {t('nav.home', 'Strona główna')}
        </Button>
      </Link>
    </div>
  );
}
