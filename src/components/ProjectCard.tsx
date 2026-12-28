import React, { useState } from 'react';
import { Project, ProjectOffer, UserProfile } from '../types';
import { Button } from './ui/button';
import {
  BadgeCheck,
  Calendar,
  Info,
  Send,
  Users,
  FileText,
  MessageSquare,
  Edit,
  Check,
  Coins,
  Eye,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

interface ProjectCardProps {
  key?: string | number;
  project: Project;
  onAction?: () => void;
  actionLabel?: string;
  actionDisabled?: boolean;
  onWithdrawInterest?: () => void;
  isOwner?: boolean;
  onStatusChange?: (newStatus: 'planned' | 'in-progress' | 'completed') => void;
  onGenerateContract?: () => void;
  onOpenChat?: () => void;
  onConfirmBusiness?: (businessId: string) => void;
  interestedBusinessProfiles?: UserProfile[];
  interestedBusinessOffers?: ProjectOffer[];
}

const isSafeHttpUrl = (url?: string): boolean => {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

export default function ProjectCard({
  project,
  onAction,
  actionLabel,
  actionDisabled = false,
  onWithdrawInterest,
  isOwner,
  onStatusChange,
  onGenerateContract,
  onOpenChat,
  onConfirmBusiness,
  interestedBusinessProfiles,
  interestedBusinessOffers,
}: ProjectCardProps) {
  const { t, language } = useLanguage();
  const [notifiedPartners, setNotifiedPartners] = useState(false);

  const title = language === 'en' && project.titleEn ? project.titleEn : project.title;
  const assumptions = language === 'en' && project.assumptionsEn ? project.assumptionsEn : project.assumptions;
  const effect = language === 'en' && project.effectEn ? project.effectEn : project.effect;

  const categoryMap: Record<string, string> = {
    'Ekologia': 'Ecology',
    'Edukacja': 'Education',
    'Zdrowie': 'Health',
    'Kultura': 'Culture',
    'Pomoc Społeczna': 'Social Help',
    'Inne': 'Other',
  };
  const categoryLabel =
    language === 'en'
      ? project.categoryEn || categoryMap[project.category || ''] || project.category
      : project.category;

  const statusColors = {
    'planned': 'bg-blue-100 text-blue-700 border-blue-200',
    'in-progress': 'bg-amber-100 text-amber-700 border-amber-200',
    'completed': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  };

  const statusLabels = {
    'planned': t('dashboard.status_planned', 'Planowany'),
    'in-progress': t('dashboard.status_in_progress', 'W realizacji'),
    'completed': t('dashboard.status_completed', 'Zrealizowany'),
  };

  const formatDeadline = () => {
    if (!project.deadline) return '—';
    const locale = language === 'en' ? 'en-US' : 'pl-PL';
    const d = (project.deadline as any).toDate
      ? (project.deadline as any).toDate()
      : new Date(project.deadline);
    return isNaN(d.getTime()) ? String(project.deadline) : d.toLocaleDateString(locale);
  };

  const handleNotifyBusinesses = () => {
    setNotifiedPartners(true);
    setTimeout(() => setNotifiedPartners(false), 4000);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col"
    >
      {isSafeHttpUrl(project.imageUrl) && (
        <Link to={`/projects/${project.id}`} className="block h-48 w-full overflow-hidden">
          <img
            src={project.imageUrl}
            alt={title}
            className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
            referrerPolicy="no-referrer"
          />
        </Link>
      )}
      <div className="p-6 flex-grow flex flex-col">
        <div className="flex justify-between items-start gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${statusColors[project.status]}`}>
              {statusLabels[project.status]}
            </span>
            {categoryLabel && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">
                {categoryLabel}
              </span>
            )}
            {project.contractGenerated && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                <FileText className="h-3 w-3" />
                {language === 'en' ? 'Contract' : 'Umowa'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isOwner && project.status !== 'completed' && (
              <Link to={`/edit-project/${project.id}`}>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-400 hover:text-blue-600" title={t('dashboard.edit_btn', 'Edytuj')}>
                  <Edit className="h-4 w-4" />
                </Button>
              </Link>
            )}
            <div className="flex items-center gap-1 text-slate-400 text-sm">
              <Calendar className="h-4 w-4" />
              <span>{formatDeadline()}</span>
            </div>
          </div>
        </div>

        <div className="mb-3">
          <Link to={`/projects/${project.id}`} className="group block">
            <h3 className="text-xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-1">
              {title}
            </h3>
          </Link>
          <p className="text-xs text-blue-600 font-semibold">NGO: {project.ownerName}</p>
        </div>

        <p className="text-slate-600 text-sm line-clamp-2 mb-4">{assumptions}</p>

        <div className="space-y-2.5 mb-6">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Info className="h-4 w-4 shrink-0" />
            <span className="line-clamp-1">{t('project_form.effect', 'Efekt')}: {effect}</span>
          </div>

          {typeof project.contributionValue === 'number' && project.contributionValue > 0 && (
            <div className="flex items-center gap-2 text-sm text-slate-600 font-medium">
              <Coins className="h-4 w-4 text-amber-500 shrink-0" />
              <span>{t('projects.budget', 'Budżet')}: {project.contributionValue.toLocaleString()} PLN</span>
            </div>
          )}

          {project.interestedBusinesses && project.interestedBusinesses.length > 0 && isOwner && project.status === 'planned' && (
            <div className="mt-4 p-3 bg-blue-50 rounded-xl border border-blue-100">
              <p className="text-xs font-bold text-blue-700 uppercase mb-2">{t('dashboard.interested_businesses', 'Zainteresowane firmy')}:</p>
              <div className="space-y-2">
                {project.interestedBusinesses.map((bizId) => {
                  const partnerProf = interestedBusinessProfiles?.find((p) => p.uid === bizId);
                  const partnerOffer = interestedBusinessOffers?.find((o) => o.businessId === bizId);
                  return (
                    <div key={bizId} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-semibold text-slate-800 truncate">
                            {partnerProf?.organizationName ||
                              partnerOffer?.businessName ||
                              (language === 'en' ? 'Business Partner' : 'Partner Biznesowy')}
                          </span>
                          {partnerProf?.verificationStatus === 'verified' && (
                            <BadgeCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          )}
                        </div>
                        {partnerOffer && (
                          <p className="text-[11px] text-blue-700 font-medium">
                            {partnerOffer.amount.toLocaleString()} PLN
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onConfirmBusiness?.(bizId)}
                        className="h-7 px-2 text-[10px] bg-blue-600 text-white hover:bg-blue-700 shrink-0"
                      >
                        {t('dashboard.confirm_partnership', 'Potwierdź')}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(project.status === 'in-progress' || (project.confirmedBusinesses && project.confirmedBusinesses.length > 0)) && (
            <div className="flex items-center gap-2 text-sm text-blue-600 font-medium">
              <Users className="h-4 w-4" />
              <span>
                {t('projects.confirmed_partner', 'Potwierdzeni partnerzy')}: {project.confirmedBusinesses?.length || 0}
              </span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2 mt-auto">
          {isOwner && (
            <div className="w-full flex gap-2 mb-1">
              {project.status === 'planned' && project.confirmedBusinesses && project.confirmedBusinesses.length > 0 && (
                <Button
                  onClick={() => onStatusChange?.('in-progress')}
                  className="flex-grow bg-amber-500 hover:bg-amber-600 text-white text-xs"
                >
                  {language === 'en' ? 'Start Execution' : 'Rozpocznij realizację'}
                </Button>
              )}
              {project.status === 'in-progress' && (
                <Button
                  onClick={() => onStatusChange?.('completed')}
                  className="flex-grow bg-emerald-500 hover:bg-emerald-600 text-white text-xs"
                >
                  {language === 'en' ? 'Mark as Completed' : 'Oznacz jako zrealizowany'}
                </Button>
              )}
            </div>
          )}

          {isOwner && project.status === 'planned' && (
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-2 text-blue-600 border-blue-200 hover:bg-blue-50 mb-1"
              onClick={handleNotifyBusinesses}
            >
              {notifiedPartners ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  {language === 'en' ? 'Published to Business Directory!' : 'Udostępniono w bazie dla biznesu!'}
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  {language === 'en' ? 'Promote to Business' : 'Wyślij do biznesu'}
                </>
              )}
            </Button>
          )}

          {project.id && (
            <Link to={`/projects/${project.id}`} className={onAction ? '' : 'flex-grow'}>
              <Button variant="outline" className="w-full gap-1.5 border-slate-200 text-slate-700 hover:text-blue-600 hover:border-blue-200">
                <Eye className="h-4 w-4" />
                {t('common.details', 'Szczegóły')}
              </Button>
            </Link>
          )}

          {onAction && (
            <Button onClick={onAction} disabled={actionDisabled} className="flex-grow gap-2">
              {actionLabel || t('common.details', 'Szczegóły')}
            </Button>
          )}

          {onWithdrawInterest && (
            <Button
              variant="outline"
              onClick={onWithdrawInterest}
              className="gap-1.5 text-red-600 border-red-200 hover:bg-red-50"
              title={language === 'en' ? 'Withdraw interest' : 'Wycofaj zainteresowanie'}
            >
              <X className="h-4 w-4" />
              {language === 'en' ? 'Withdraw' : 'Wycofaj'}
            </Button>
          )}

          {(project.status === 'in-progress' || project.status === 'completed') &&
            (project.confirmedBusinesses?.length || 0) > 0 &&
            onGenerateContract && (
              <Button
                variant="outline"
                onClick={onGenerateContract}
                className="gap-2 text-emerald-600 border-emerald-200 hover:bg-emerald-50 flex-grow"
              >
                <FileText className="h-4 w-4" /> {t('about_platform.contract_gen', 'Umowa')}
              </Button>
            )}

          {(project.status === 'in-progress' || project.status === 'completed') && onOpenChat && (
            <Button
              variant="outline"
              onClick={onOpenChat}
              className="gap-2 text-blue-600 border-blue-200 hover:bg-blue-50"
            >
              <MessageSquare className="h-4 w-4" /> {t('dashboard.chat_btn', 'Czat')}
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
