import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '../components/ui/button';
import { ArrowRight, ShieldCheck, FileText, Heart, Building2, AlertTriangle, Mail } from 'lucide-react';
import CSRCalculator from '../components/CSRCalculator';
import ISO26000Info from '../components/ISO26000Info';
import { PRIVACY_POLICY, TERMS_OF_SERVICE, LegalDocument } from '../data/legalDocs';

type InfoPageType = 'ngo-zone' | 'business-zone' | 'privacy' | 'terms' | 'not-found';

function LegalDocumentView({
  doc,
  type,
  language,
}: {
  doc: LegalDocument;
  type: 'privacy' | 'terms';
  language: 'pl' | 'en';
}) {
  const Icon = type === 'privacy' ? ShieldCheck : FileText;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">{doc.title}</h1>
            <p className="text-xs font-medium text-slate-500 mt-1">
              {doc.effectiveDateLabel} <span className="text-slate-700 font-semibold">{doc.effectiveDate}</span>
            </p>
          </div>
        </div>
        <p className="text-slate-600 leading-relaxed">{doc.subtitle}</p>
      </div>

      <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 text-sm text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="leading-relaxed">{doc.controllerNote}</p>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link to={type === 'privacy' ? '/terms' : '/privacy'}>
            <Button variant="outline" size="sm" className="rounded-full text-xs">
              {type === 'privacy'
                ? language === 'en'
                  ? 'Read Terms of Service'
                  : 'Zobacz Regulamin'
                : language === 'en'
                ? 'Read Privacy Policy'
                : 'Zobacz Politykę prywatności'}
            </Button>
          </Link>
          <Link to="/contact">
            <Button variant="outline" size="sm" className="rounded-full text-xs gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              {language === 'en' ? 'Contact' : 'Kontakt'}
            </Button>
          </Link>
        </div>
      </div>

      <nav
        aria-label={language === 'en' ? 'Document sections' : 'Spis treści'}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          {language === 'en' ? 'Contents' : 'Spis treści'}
        </p>
        <ul className="grid sm:grid-cols-2 gap-2 text-sm">
          {doc.sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="text-blue-600 hover:text-blue-800 hover:underline transition-colors"
              >
                {section.heading}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <article className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-8">
        {doc.sections.map((section) => (
          <section key={section.id} id={section.id} className="scroll-mt-24 space-y-3">
            <h2 className="text-xl font-bold text-slate-900">{section.heading}</h2>
            {section.paragraphs.map((paragraph, idx) => (
              <p key={idx} className="text-slate-600 leading-relaxed text-[15px]">
                {paragraph}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-2 text-slate-600 leading-relaxed text-[15px]">
                {section.bullets.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </article>
    </div>
  );
}

export default function InfoPage({ type }: { type: InfoPageType }) {
  const { t, language } = useLanguage();
  const langKey: 'pl' | 'en' = language === 'en' ? 'en' : 'pl';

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
    return <LegalDocumentView doc={PRIVACY_POLICY[langKey]} type="privacy" language={langKey} />;
  }

  if (type === 'terms') {
    return <LegalDocumentView doc={TERMS_OF_SERVICE[langKey]} type="terms" language={langKey} />;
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
