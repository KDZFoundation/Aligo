import { addDoc, collection, doc, serverTimestamp, type WriteBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { NotificationType } from '../types';

export interface CreateNotificationInput {
  recipientId: string;
  actorId: string;
  actorName: string;
  type: NotificationType;
  projectId?: string;
  projectTitle?: string;
  messagePl: string;
  messageEn: string;
}

// Firestore verifies each event against the other writes in the batch.
export function queueEvent(batch: WriteBatch, type: Exclude<NotificationType,'verification_updated'>,
  actorId: string, recipientId: string, projectId: string, projectTitle: string, contractId?: string) {
  if (actorId === recipientId) return;
  const target = collection(db, 'notifications');
  batch.set(contractId ? doc(target, contractId) : doc(target), {
    actorId, recipientId, projectId, projectTitle, actorName: 'Aligo', type,
    messagePl: type, messageEn: type, read: false, createdAt: serverTimestamp(),
  });
}

const labels = {
  interest_expressed: ['Zapisano ofertę wsparcia', 'Support offer saved'],
  interest_withdrawn: ['Wycofano zainteresowanie', 'Interest withdrawn'],
  partnership_confirmed: ['Potwierdzono partnerstwo', 'Partnership confirmed'],
  status_changed: ['Zmieniono status projektu', 'Project status changed'],
  contract_saved: ['Zapisano umowę', 'Agreement saved'],
};

export function notificationText(n: CreateNotificationInput, language: string) {
  const text = language === 'en' ? n.messageEn : n.messagePl;
  if (text !== n.type || n.type === 'verification_updated') return text;
  return labels[n.type][language === 'en' ? 1 : 0] + ' — ' + n.projectTitle;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  if (!input.recipientId || !input.actorId || input.recipientId === input.actorId) {
    return;
  }
  if (!VALID_ID_REGEX.test(input.recipientId) || !VALID_ID_REGEX.test(input.actorId)) {
    return;
  }

  const payload: Record<string, any> = {
    recipientId: input.recipientId,
    actorId: input.actorId,
    actorName: (input.actorName || 'Aligo User').trim().slice(0, 200),
    type: input.type,
    messagePl: input.messagePl.trim().slice(0, 500),
    messageEn: input.messageEn.trim().slice(0, 500),
    read: false,
    createdAt: serverTimestamp(),
  };

  if (input.projectId && VALID_ID_REGEX.test(input.projectId)) {
    payload.projectId = input.projectId;
  }
  if (input.projectTitle && input.projectTitle.trim()) {
    payload.projectTitle = input.projectTitle.trim().slice(0, 200);
  }

  try {
    await addDoc(collection(db, 'notifications'), payload);
  } catch (err) {
    // Notifications are non-blocking side effects; log silently if recipient or network rejects
    console.warn('Notification dispatch skipped:', err);
  }
}
