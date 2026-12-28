# Security Summary

**Reviewed Files**: 28
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Database Access Bypass | `firestore.rules` | 10–32 | A hardcoded demo bypass (`isDemo('demo-user-123')`) evaluated to `true` for any unauthenticated caller, allowing anyone to overwrite user profiles, modify or delete projects, and read or spoof chat messages. | High | Fixed | Removed the demo bypass completely, required verified Firebase Authentication (`request.auth != null && request.auth.token.email_verified == true`), and deployed updated rules. |
| Missing Schema & Role Validation | `firestore.rules` | 13–32 | Firestore rules lacked schema checks, field allowlists, string length limits, and role restrictions, allowing clients to self-assign `role: 'admin'`, inject arbitrary fields, or hijack project ownership. | High | Fixed | Added entity validators (`isValidUser`, `isValidOrganization`, `isValidProject`, `isValidMessage`), strict `affectedKeys().hasOnly(...)` update branches, immutable `ownerId`/`createdAt`, and size limits. |
| Personal Contact Data Exposure | `firestore.rules` & `src/pages/CompleteProfile.tsx` | 13–17 | Public `allow read: if true` on `/users/{userId}` exposed personal emails and phone numbers of all registered accounts to unauthenticated visitors. | High | Fixed | Restricted `/users/{userId}` reads strictly to the account owner or verified admin, and moved non-sensitive partner card details into `/organizations/{orgId}` for authenticated discovery and contract generation. |
| Disconnected Auth & Demo Isolation | `src/contexts/AuthContext.tsx` | 30–88 | Client context ignored real Firebase Auth state (`onAuthStateChanged`) and hardcoded a fake `demo-user-123` session, leaving Google Sign-In ineffective and forcing unsafe database rules. | High | Fixed | Connected `AuthContext` to real Firebase `onAuthStateChanged` + `signOut`, and isolated Demo Mode strictly to local in-memory state with zero unauthenticated database writes. |
| Unsafe Image URLs | `src/components/ProjectCard.tsx` | 57–65 | Project banner URLs were rendered directly into `<img src>` without verifying the URL scheme. | Medium | Fixed | Added `http://` / `https://` protocol validation in `CreateProject`, `EditProject`, `ProjectCard`, and `firestore.rules`. |
| Unauthenticated Chat & Composite Index | `src/components/Chat.tsx` | 24–65 | Messages were stored in a flat `/messages` collection readable by anyone (`allow read: if true`) without verifying project membership. | High | Fixed | Scoped chat messages under `/projects/{projectId}/messages` and enforced project participant verification (`ownerId`, `interestedBusinesses`, or `confirmedBusinesses`) on every read and write. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firebase Security Rules Linting | `eslint.config.js` & `firestore.rules` | ESLint Firebase Security Rules plugin (`@firebase/eslint-plugin-security-rules`) validates rule syntax and security patterns with zero errors. |
| Safe React Rendering | `src/components/*.tsx`, `src/pages/*.tsx` | All user-supplied text (project titles, assumptions, chat messages, organization names) is rendered via React's auto-escaped JSX bindings without raw HTML injection. |
| API Keys & Environment | `src/firebase.ts`, `.env.example` | Uses scoped Firebase web client config and keeps `GEMINI_API_KEY` out of client source code. |
| Input Validation & Boundaries | `src/pages/CompleteProfile.tsx`, `src/pages/CreateProject.tsx` | Validates Polish 10-digit NIP checksum, non-negative budgets/counters, URL schemes, and string length limits aligned with Firestore rules. |
| Serialized Login Provisioning & Admin Verification | `src/contexts/AuthContext.tsx`, `src/pages/Auth.tsx`, `firestore.rules` | Deduplicates concurrent sign-in document creation per UID to prevent write races and restricts `admin` role provisioning strictly to verified `fundacja@d-arka.org`. |

---

## PoC Verification

### Unauthenticated Firestore Write & Role Escalation Bypass

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Sign-In Enforcement & Role Escalation |
| Impact | High |
| Affected File | `firestore.rules:10-32` |
| Test Scenario | Unauthenticated request (`request.auth == null`) attempting to write `{ uid: "attacker", role: "admin", email: "attacker@example.com" }` to `/users/attacker` or overwrite `/projects/demo-proj-1`. |

#### How It Was Fixed
Removed `isDemo('demo-user-123')` from `firestore.rules`, added `isVerifiedUser()` and `isOwner()` checks requiring `request.auth != null`, and restricted client writes on `/users/{userId}` to `role in ['ngo', 'business']`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated write arrives at `match /users/{userId}` (`allow create` / `allow update`) | Enters user rule check |
| 2 | Evaluates `isVerifiedUser()` (`request.auth != null && request.auth.token.email_verified == true`) at `firestore.rules:20-22` | Evaluates to `false` |
| 3 | Even if signed in, `incoming().role in ['ngo', 'business']` at `firestore.rules:143` rejects `role: 'admin'` | **Handled Safely (PERMISSION_DENIED)** |

#### Conclusion
**Fix Verified** - Unauthenticated callers can no longer write to any collection, and authenticated users cannot escalate their own role to `admin`.

---

### Private User Contact Data (PII) Leakage

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted Profile Read Access |
| Impact | High |
| Affected File | `firestore.rules:13-17` |
| Test Scenario | Unauthenticated or non-owner user calling `getDoc('/users/other-uid')` or `getDocs('/users')` to harvest private emails and phone numbers. |

#### How It Was Fixed
Restricted `allow get` on `/users/{userId}` to `isOwner(userId) || isAdmin()` and `allow list` to `isAdmin()`, while isolating partner-visible registry fields into `/organizations/{orgId}`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-owner read request arrives at `match /users/{userId}` | Enters user read check |
| 2 | Evaluates `isOwner(userId) || isAdmin()` at `firestore.rules:135-136` | Evaluates to `false` |
| 3 | Partner discovery reads `/organizations/{orgId}` instead, which excludes `email` and `phone` | **Handled Safely (PII Isolated)** |

#### Conclusion
**Fix Verified** - Personal emails and phone numbers in `/users` can only be read by the account owner or a verified administrator.

---

### Unauthorized Project Chat Access & Spoofing

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Participant Authorization |
| Impact | High |
| Affected File | `firestore.rules:29-32` & `src/components/Chat.tsx` |
| Test Scenario | Non-participant user reading messages or sending `{ senderId: "other-ngo-1", text: "spoofed" }` into another project's chat. |

#### How It Was Fixed
Moved chat messages to `/projects/{projectId}/messages/{messageId}` and enforced `isProjectParticipant(projectId)` alongside `incoming().senderId == request.auth.uid` and `incoming().createdAt == request.time`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Chat write arrives at `match /projects/{projectId}/messages/{messageId}` | Enters message create check |
| 2 | Evaluates `incoming().senderId == request.auth.uid` and `isProjectParticipant(projectId)` at `firestore.rules:218-227` | Rejects spoofed `senderId` or non-participant |
| 3 | Final result | **Handled Safely (PERMISSION_DENIED)** |

#### Conclusion
**Fix Verified** - Only verified participants of a project can read or send messages, and sender identity cannot be spoofed.
