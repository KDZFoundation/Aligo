import React, { useState } from 'react';
import { Calculator, TrendingUp, Users, Coins, Sparkles } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

export default function CSRCalculator() {
  const { t, language } = useLanguage();
  const [sponsorshipValue, setSponsorshipValue] = useState<number>(25000);
  const [beneficiaries, setBeneficiaries] = useState<number>(250);
  const [mediaReach, setMediaReach] = useState<number>(15000);

  const safeValue = Math.max(0, sponsorshipValue || 0);
  const safeBeneficiaries = Math.max(0, beneficiaries || 0);
  const safeReach = Math.max(0, mediaReach || 0);

  // SROI estimate: combined direct social value + media awareness equivalent
  const estimatedSocialValue = safeBeneficiaries * 350 + safeReach * 1.2;
  const sroiRatio = safeValue > 0 ? (estimatedSocialValue / safeValue).toFixed(2) : '0.00';
  const taxReliefEstimate = Math.round(safeValue * 0.19); // CIT 19% reference deduction
  const esgMultiplier = Math.min(5.0, Math.max(1.0, Number((1 + safeBeneficiaries / 200 + safeReach / 25000).toFixed(2))));

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        <div className="bg-emerald-100 text-emerald-700 p-3 rounded-2xl">
          <Calculator className="h-6 w-6" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-slate-900">
            {t('csr.calculator_title', 'Kalkulator Wpływu CSR i ROI')}
          </h3>
          <p className="text-sm text-slate-500">
            {language === 'en'
              ? 'Estimate Social Return on Investment (SROI) and ESG impact for your corporate partnership.'
              : 'Oszacuj społeczny zwrot z inwestycji (SROI) oraz wpływ ESG dla Twojego partnerstwa biznesowego.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <Coins className="h-4 w-4 text-amber-500" />
            {t('csr.sponsorship_value', 'Wartość Sponsoringu (PLN)')}
          </label>
          <input
            type="number"
            min={0}
            step={500}
            value={sponsorshipValue}
            onChange={(e) => setSponsorshipValue(Number(e.target.value))}
            className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none font-semibold"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-blue-500" />
            {t('csr.beneficiaries', 'Liczba Beneficjentów')}
          </label>
          <input
            type="number"
            min={0}
            step={10}
            value={beneficiaries}
            onChange={(e) => setBeneficiaries(Number(e.target.value))}
            className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none font-semibold"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-purple-500" />
            {t('csr.reach', 'Zasięg Medialny (osoby)')}
          </label>
          <input
            type="number"
            min={0}
            step={500}
            value={mediaReach}
            onChange={(e) => setMediaReach(Number(e.target.value))}
            className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none font-semibold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-100">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1">
            {t('csr.sroi_index', 'Wskaźnik SROI (Return on Investment)')}
          </p>
          <p className="text-3xl font-black text-emerald-900">{sroiRatio}x</p>
          <p className="text-xs text-emerald-700 mt-1">
            {language === 'en'
              ? `~${Math.round(estimatedSocialValue).toLocaleString()} PLN estimated social value`
              : `~${Math.round(estimatedSocialValue).toLocaleString()} PLN szacowanej wartości społecznej`}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-blue-50 border border-blue-100">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-1">
            {t('csr.tax_deduction', 'Maksymalne Odliczenie CIT/PIT (100%)')}
          </p>
          <p className="text-3xl font-black text-blue-900">{taxReliefEstimate.toLocaleString()} PLN</p>
          <p className="text-xs text-blue-700 mt-1">
            {language === 'en' ? 'Estimated 19% CIT tax savings' : 'Szacowana oszczędność podatkowa (19% CIT)'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-purple-50 border border-purple-100">
          <p className="text-xs font-bold uppercase tracking-wider text-purple-700 mb-1 flex items-center gap-1">
            <Sparkles className="h-3.5 w-3.5" />
            {t('csr.esg_score', 'Mnożnik Wpływu ESG')}
          </p>
          <p className="text-3xl font-black text-purple-900">{esgMultiplier} / 5.0</p>
          <p className="text-xs text-purple-700 mt-1">
            {language === 'en' ? 'ISO 26000 alignment score' : 'Wskaźnik zgodności z normą ISO 26000'}
          </p>
        </div>
      </div>
    </div>
  );
}
