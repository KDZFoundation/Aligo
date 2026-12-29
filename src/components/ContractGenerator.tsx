import React, { useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Project, ProjectContract, UserProfile } from '../types';
import { Button } from './ui/button';
import { CheckCircle2, FileText, Printer, Save, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { createNotification } from '../utils/notifications';

interface ContractGeneratorProps {
  project: Project;
  ngoProfile: UserProfile;
  businessProfile: UserProfile;
  offerAmount?: number;
  onContractSaved?: (contract: ProjectContract) => void;
  onClose: () => void;
}

export default function ContractGenerator({
  project,
  ngoProfile,
  businessProfile,
  offerAmount,
  onContractSaved,
  onClose,
}: ContractGeneratorProps) {
  const { t, language } = useLanguage();
  const { user, profile, isDemoMode, addDemoContract, addDemoNotification } = useAuth();
  const contentRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const dateLocale = language === 'en' ? 'en-US' : 'pl-PL';
  const today = new Date().toLocaleDateString(dateLocale);

  const title = language === 'en' && project.titleEn ? project.titleEn : project.title;
  const assumptions = language === 'en' && project.assumptionsEn ? project.assumptionsEn : project.assumptions;
  const effect = language === 'en' && project.effectEn ? project.effectEn : project.effect;
  const resolvedAmount = Math.max(0, Number(offerAmount ?? project.contributionValue ?? 0) || 0);

  const deadlineDate = (() => {
    const d = (project.deadline as any)?.toDate ? (project.deadline as any).toDate() : new Date(project.deadline);
    return isNaN(d.getTime()) ? String(project.deadline) : d.toLocaleDateString(dateLocale);
  })();

  const handlePrint = () => {
    window.print();
  };

  const handleSaveContract = async () => {
    if (!project.id || !user || !profile || saving || saved) return;
    const content = contentRef.current?.innerText.trim();
    if (!content || content.length > 100000) {
      setSaveError(language === 'en' ? 'Contract text is empty or too long.' : 'Treść umowy jest pusta lub zbyt długa.');
      return;
    }
    setSaving(true);
    setSaveError(null);

    const contractBase = {
      content,
      projectId: project.id,
      ngoId: project.ownerId,
      ngoName: (ngoProfile.organizationName || project.ownerName || 'NGO').slice(0, 200),
      businessId: businessProfile.uid,
      businessName: (businessProfile.organizationName || 'Business Partner').slice(0, 200),
      amount: resolvedAmount,
      title: (title || project.title).slice(0, 200),
      generatedBy: user.uid,
      language: (language === 'en' ? 'en' : 'pl') as 'pl' | 'en',
    };

    if (isDemoMode) {
      const created = addDemoContract(contractBase);
      addDemoNotification({
        type: 'contract_saved',
        projectId: project.id,
        projectTitle: contractBase.title,
        messagePl: `Zapisano umowę partnerską w historii projektu „${project.title}”.`,
        messageEn: `Partnership agreement saved to history for "${project.titleEn || project.title}".`,
      });
      setSaved(true);
      setSaving(false);
      onContractSaved?.(created);
      return;
    }

    try {
      const docRef = await addDoc(collection(db, 'projects', project.id, 'contracts'), {
        ...contractBase,
        createdAt: serverTimestamp(),
      });

      setSaved(true);
      onContractSaved?.({ ...contractBase, id: docRef.id, createdAt: new Date() });

      const isConfirmedBiz = project.confirmedBusinesses?.includes(user.uid);
      const isProjectOwner = project.ownerId === user.uid;
      if (isProjectOwner || isConfirmedBiz || profile.role === 'admin') {
        await updateDoc(doc(db, 'projects', project.id), {
          contractGenerated: true,
          contractDate: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const recipientId = user.uid === project.ownerId ? businessProfile.uid : project.ownerId;
      await createNotification({
        recipientId,
        actorId: user.uid,
        actorName: profile.organizationName || 'Aligo Partner',
        type: 'contract_saved',
        projectId: project.id,
        projectTitle: contractBase.title,
        messagePl: `${profile.organizationName || 'Partner'} zapisał(a) umowę w historii projektu „${project.title}”.`,
        messageEn: `${profile.organizationName || 'Partner'} saved an agreement to project history for "${project.titleEn || project.title}".`,
      });

    } catch (err: any) {
      console.error('Save contract error:', err);
      setSaveError(
        language === 'en'
          ? 'Saving the contract or updating the project failed. Check the history before trying again.'
          : 'Zapis umowy lub aktualizacja projektu nie powiodły się. Przed ponowieniem sprawdź historię.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto print:static print:bg-white print:p-0 print:block">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl flex flex-col max-h-[90vh] print:max-h-none print:shadow-none print:rounded-none">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex flex-wrap justify-between items-center gap-3 bg-slate-50 rounded-t-3xl print:hidden">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-xl text-white">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {t('contract.modal_title', 'Generator Umowy Współpracy', 'Partnership Agreement Generator')}
              </h2>
              <p className="text-sm text-slate-500">
                {t('contract.project_label', 'Projekt', 'Project')}: {title}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {project.id && (
              <Button
                onClick={handleSaveContract}
                disabled={saving || saved}
                className={`gap-2 ${
                  saved
                    ? 'bg-emerald-600 hover:bg-emerald-600 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {saved ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {language === 'en' ? 'Saved to History' : 'Zapisano w historii'}
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    {saving
                      ? language === 'en'
                        ? 'Saving...'
                        : 'Zapisywanie...'
                      : language === 'en'
                      ? 'Save to History'
                      : 'Zapisz w historii'}
                  </>
                )}
              </Button>
            )}
            <Button variant="outline" onClick={handlePrint} className="gap-2">
              <Printer className="h-4 w-4" /> {t('contract.print_btn', 'Drukuj / PDF', 'Print / PDF')}
            </Button>
            <Button variant="ghost" onClick={onClose} className="p-2 h-auto">
              <X className="h-6 w-6 text-slate-400" />
            </Button>
          </div>
        </div>

        {saveError && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium print:hidden">
            {saveError}
          </div>
        )}

        {/* Contract Content */}
        <div className="flex-grow overflow-y-auto p-8 sm:p-12 bg-white print:p-0 print:overflow-visible" id="contract-content" ref={contentRef}>
          <div className="max-w-[210mm] mx-auto text-slate-900 font-serif leading-relaxed space-y-8">
            <div className="text-right mb-12">
              <p>
                {t('contract.location', 'Miejscowość', 'Location')}: {ngoProfile.city || 'Warszawa'},{' '}
                {t('contract.date', 'Data', 'Date')}: {today}
              </p>
            </div>

            <div className="text-center mb-12">
              <h1 className="text-2xl font-bold uppercase underline">
                {t('contract.doc_title', 'Umowa o Współpracę Partnerską', 'Partnership Cooperation Agreement')}
              </h1>
              <p className="mt-2 text-sm text-slate-500 font-sans">
                {t('contract.doc_subtitle', '(wygenerowana za pośrednictwem platformy Aligo)', '(generated via Aligo platform)')}
              </p>
            </div>

            <div className="space-y-6">
              <p>{t('contract.parties_intro', 'Zawarta pomiędzy:', 'Concluded between:')}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-12">
                <div>
                  <h3 className="font-bold border-b border-slate-200 pb-2 mb-3">
                    {t('contract.party_ngo', 'Zleceniobiorca (NGO):', 'Contractor (NGO):')}
                  </h3>
                  <p className="font-bold">{ngoProfile.organizationName}</p>
                  <p>
                    {ngoProfile.street} {ngoProfile.houseNumber}
                  </p>
                  <p>
                    {ngoProfile.postalCode} {ngoProfile.city}
                  </p>
                  <p>
                    {t('profile.nip', 'NIP')}: {ngoProfile.nip || '—'}
                  </p>
                  <p>
                    {t('contract.rep_by', 'Reprezentowany przez', 'Represented by')}: {ngoProfile.firstName} {ngoProfile.lastName}
                  </p>
                </div>
                <div>
                  <h3 className="font-bold border-b border-slate-200 pb-2 mb-3">
                    {t('contract.party_biz', 'Zleceniodawca (Biznes):', 'Client (Business):')}
                  </h3>
                  <p className="font-bold">{businessProfile.organizationName}</p>
                  <p>
                    {businessProfile.street} {businessProfile.houseNumber}
                  </p>
                  <p>
                    {businessProfile.postalCode} {businessProfile.city}
                  </p>
                  <p>
                    {t('profile.nip', 'NIP')}: {businessProfile.nip || '—'}
                  </p>
                  <p>
                    {t('contract.rep_by', 'Reprezentowany przez', 'Represented by')}: {businessProfile.firstName}{' '}
                    {businessProfile.lastName}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-center">{t('contract.sec1_title', '§ 1. Przedmiot Umowy', '§ 1. Subject of the Agreement')}</h3>
              <p>
                {t(
                  'contract.sec1_p1',
                  `Przedmiotem niniejszej umowy jest realizacja projektu pt. "${title}", którego szczegółowe założenia zostały określone w załączniku do niniejszej umowy oraz na platformie Aligo.`,
                  `The subject of this agreement is the execution of the project titled "${title}", whose detailed objectives have been specified in the appendix to this agreement and on the Aligo platform.`
                )}
              </p>
              <p>
                <strong>{t('contract.main_goals', 'Główne założenia projektu', 'Main project assumptions')}:</strong> {assumptions}
              </p>
              <p>
                <strong>{t('contract.expected_effect', 'Planowany efekt', 'Expected impact')}:</strong> {effect}
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-center">{t('contract.sec2_title', '§ 2. Zobowiązania Stron', '§ 2. Obligations of the Parties')}</h3>
              <p>
                1.{' '}
                {t(
                  'contract.sec2_p1',
                  `Zleceniobiorca zobowiązuje się do należytej realizacji projektu zgodnie z harmonogramem i terminem końcowym ustalonym na dzień: ${deadlineDate}.`,
                  `The Contractor agrees to execute the project duly in accordance with the schedule and final deadline set for: ${deadlineDate}.`
                )}
              </p>
              <p>
                2.{' '}
                {t(
                  'contract.sec2_p2',
                  'Zleceniodawca zobowiązuje się do wsparcia projektu w formie ustalonej pomiędzy stronami za pośrednictwem platformy Aligo.',
                  'The Client agrees to support the project in the form agreed between parties via the Aligo platform.'
                )}
                {resolvedAmount > 0 && (
                  <>
                    {' '}
                    {language === 'en'
                      ? `Declared support value: ${resolvedAmount.toLocaleString('en-US')} PLN.`
                      : `Deklarowana wartość wsparcia: ${resolvedAmount.toLocaleString('pl-PL')} PLN.`}
                  </>
                )}
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-center">{t('contract.sec3_title', '§ 3. Postanowienia Końcowe', '§ 3. Final Provisions')}</h3>
              <p>
                1.{' '}
                {t(
                  'contract.sec3_p1',
                  'Wszelkie zmiany niniejszej umowy wymagają formy pisemnej pod rygorem nieważności.',
                  'Any amendments to this agreement must be in written form under penalty of invalidity.'
                )}
              </p>
              <p>
                2.{' '}
                {t(
                  'contract.sec3_p2',
                  'W sprawach nieuregulowanych niniejszą umową mają zastosowanie przepisy Kodeksu Cywilnego.',
                  'In matters not regulated by this agreement, relevant civil code provisions shall apply.'
                )}
              </p>
              <p>
                3.{' '}
                {t(
                  'contract.sec3_p3',
                  'Umowę sporządzono w dwóch jednobrzmiących egzemplarzach, po jednym dla każdej ze stron.',
                  'This agreement has been prepared in two identical copies, one for each party.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-12 pt-24">
              <div className="text-center border-t border-slate-400 pt-4">
                <p className="text-sm font-bold">{t('contract.sig_ngo', 'Podpis Zleceniobiorcy', 'Contractor Signature')}</p>
              </div>
              <div className="text-center border-t border-slate-400 pt-4">
                <p className="text-sm font-bold">{t('contract.sig_biz', 'Podpis Zleceniodawcy', 'Client Signature')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-100 bg-slate-50 rounded-b-3xl flex justify-center print:hidden">
          <p className="text-xs text-slate-400 italic">
            {t(
              'contract.generated_note',
              'Dokument wygenerowany automatycznie przez system Aligo - Fundacja D-ARKA',
              'Document automatically generated by the Aligo system - D-ARKA Foundation'
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

