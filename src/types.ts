export type UserRole = 'ngo' | 'business' | 'admin';
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface Badge {
  id: string;
  type: 'stakeholders' | 'volunteers' | 'employee_volunteering' | 'payroll' | 'sponsoring' | 'donations' | 'crm' | 'charity' | 'csr_eco' | 'csr_social';
  label: string;
  value?: string | number;
  level?: 'gold' | 'silver' | 'platinum' | 'none';
}

export interface UserProfile {
  uid: string;
  email: string;
  role: UserRole;
  profileType: 'basic' | 'extended';
  verificationStatus?: VerificationStatus;
  verifiedAt?: any;
  
  // Basic Info
  nip: string;
  organizationName: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  county: string;
  voivodeship: string;
  firstName: string;
  lastName: string;
  phone: string;
  
  // Extended Info (NGO & Business)
  completedProjectsCount?: number;
  ongoingProjectsCount?: number;
  platformProjectsCount?: number;
  foundationDate?: string; // For NGO
  socialActivityStartDate?: string; // For Business
  industry?: string[];
  communicatorConsent?: boolean;
  
  // Gamification
  badges?: Badge[];
  
  createdAt: any;
  updatedAt?: any;
}

export type ProjectStatus = 'planned' | 'in-progress' | 'completed';

export interface Project {
  id?: string;
  title: string;
  titleEn?: string;
  assumptions: string;
  assumptionsEn?: string;
  effect: string;
  effectEn?: string;
  deadline: string;
  status: ProjectStatus;
  ownerId: string;
  ownerName: string;
  category?: 'Edukacja' | 'Ekologia' | 'Pomoc Społeczna' | 'Kultura' | 'Zdrowie' | 'Inne';
  categoryEn?: string;
  contributionValue?: number;
  imageUrl?: string;
  
  // Engagement
  interestedBusinesses?: string[]; // Array of business UIDs
  confirmedBusinesses?: string[]; // Array of business UIDs
  negativeFeedbackCount?: number;
  
  // Contract
  contractGenerated?: boolean;
  contractDate?: any;
  
  createdAt: any;
  updatedAt?: any;
}

export type SupportType = 'financial' | 'in-kind' | 'volunteering' | 'mixed';

export interface ProjectOffer {
  id?: string;
  projectId: string;
  businessId: string;
  businessName: string;
  amount: number;
  supportType: SupportType;
  note?: string;
  createdAt: any;
  updatedAt?: any;
}

export interface ProjectContract {
  /** Full text snapshot; absent in historical metadata-only records. */
  content?: string;
  id?: string;
  projectId: string;
  ngoId: string;
  ngoName: string;
  businessId: string;
  businessName: string;
  amount: number;
  title: string;
  generatedBy: string;
  language: 'pl' | 'en';
  createdAt: any;
}

export interface ContactInquiry {
  id?: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt: any;
  updatedAt?: any;
}

export type NotificationType =
  | 'interest_expressed'
  | 'interest_withdrawn'
  | 'partnership_confirmed'
  | 'status_changed'
  | 'contract_saved'
  | 'verification_updated';

export interface AppNotification {
  id?: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  projectId?: string;
  projectTitle?: string;
  messagePl: string;
  messageEn: string;
  read: boolean;
  createdAt: any;
}

export interface ProjectInterest {
  projectId: string;
  businessId: string;
  businessName: string;
  description: string;
  createdAt: any;
}

export interface ChatMessage {
  id?: string;
  projectId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: any;
}

export interface AnnualReport {
  year: number;
  organizationName: string;
  totalProjects: number;
  completedProjects: number;
  ongoingProjects: number;
  totalSupportValue?: number;
  csrImpactDescription?: string;
  generatedAt: any;
}

export type AuditCheckStatus = 'pass' | 'warn' | 'fail';
export type AuditCategory = 'security' | 'environment' | 'workflows';

export interface AuditCheckResult {
  id: string;
  category: AuditCategory;
  status: AuditCheckStatus;
  titlePl: string;
  titleEn: string;
  detailPl: string;
  detailEn: string;
  remediationPl?: string;
  remediationEn?: string;
  actionPath?: string;
}

export interface AdminAuditChecklist {
  checkedIds: string[];
  lastAuditScore?: number;
  notes?: string;
  updatedBy: string;
  updatedAt: any;
}


