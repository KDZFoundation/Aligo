import { deleteField, doc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import type { UserProfile, VerificationStatus } from '../types';

const keys = ['role','organizationName','nip','street','houseNumber','postalCode','city','firstName','lastName'] as const;

export function changedIdentity(profile: UserProfile, updates: Partial<UserProfile>) {
  return keys.some(k => k in updates && profile[k] !== updates[k]);
}

export function organizationCard(profile: Partial<UserProfile>) {
  return {
    uid: profile.uid,
    ...Object.fromEntries(keys.filter(k => profile[k] !== undefined).map(k => [k, profile[k]])),
    verificationStatus: profile.verificationStatus || 'unverified',
    ...(profile.verificationStatus === 'verified' && profile.verifiedAt ? {verifiedAt:profile.verifiedAt} : {}),
    updatedAt: serverTimestamp(),
    industry: profile.industry || [], foundationDate: profile.foundationDate || '',
    socialActivityStartDate: profile.socialActivityStartDate || '',
  };
}

export function saveIdentity(profile: UserProfile, updates: Partial<UserProfile>, status: VerificationStatus, approve = false) {
  const ref = doc(db, 'users', profile.uid);
  return runTransaction(db, async tx => {
    const current = (await tx.get(ref)).data() as UserProfile;
    if (!current || keys.some(k => current[k] !== profile[k]) ||
        current.verificationStatus !== profile.verificationStatus) {
      throw new Error('Dane profilu zmieniły się. Odśwież stronę.');
    }
    const next = { ...current, ...updates, verificationStatus: status };
    if (approve && status === 'verified') next.verifiedAt = serverTimestamp();
    tx.update(ref, {
      ...updates, verificationStatus: status, updatedAt: serverTimestamp(),
      ...(status !== 'verified' ? { verifiedAt: deleteField() } :
        approve ? { verifiedAt: next.verifiedAt } : {}),
    });
    tx.set(doc(db,'organizations',profile.uid), organizationCard(next));
  });
}
