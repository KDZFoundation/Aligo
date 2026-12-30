# Security Specification for Aligo

## Data Invariants
1. A Project must have an authenticated owner (`ownerId == request.auth.uid`) and start in `planned` status.
2. Only project owners or confirmed partners or administrators can read or send messages in `/projects/{projectId}/messages`.
3. Private user PII (`email`, `phone`, `users/{userId}`) is strictly readable and writable only by the owning user (`request.auth.uid == userId`) or verified Admin (`fundacja@d-arka.org`).
4. Clients cannot self-assign `role: 'admin'` during registration or profile updates.
5. Business users expressing interest in a project can only modify `interestedBusinesses` (adding or removing only their own UID) and cannot alter `confirmedBusinesses`, `status`, or `ownerId`.
6. Completed projects (`status == 'completed'`) are locked against non-admin updates.

Only verified NGOs publish and verified businesses submit offers (administrator exception). Identity and verification changes must be atomic across users and organizations. Project notifications use fixed event labels and must accompany the actual event in a batch. Only admins may issue verification notices.

Run `node tests/firestore-security.mjs` after setting FIRESTORE_JAR to the emulator jar and optionally JAVA_BIN to the Java executable. The suite uses loopback port 8789 and synthetic data.

## The "Dirty Dozen" Payloads

1. **Unauthenticated Demo Bypass**: Calling Firestore `setDoc('/users/any', ...)` or `addDoc('/projects', ...)` with `request.auth == null`.
2. **Identity Spoofing**: Creating a project with `ownerId` set to another NGO's UID.
3. **State Shortcutting**: A non-owner business updating a project directly to `status: 'completed'`.
4. **Ghost Field Injection**: Adding `isAdmin: true` or `verified: true` to a user profile or project document.
5. **Unauthorized Chat**: Reading or sending a message to `/projects/{projectId}/messages` when the caller is neither the project owner nor a participant.
6. **PII Leakage**: Calling `get('/users/{otherUserId}')` or `list('/users')` as another user or unauthenticated caller to scrape emails and phone numbers.
7. **Resource Poisoning**: Injecting a 2MB string into `title`, `assumptions`, or document IDs.
8. **Negative Stats**: Setting `completedProjectsCount` or `contributionValue` to `-1`.
9. **Owner Hijack**: Changing `ownerId` or `createdAt` of an existing project during an update.
10. **Other-Business Manipulation**: A business user adding or removing a competitor's UID in `interestedBusinesses` or adding itself to `confirmedBusinesses`.
11. **Shadow Admin Role**: Creating or updating `/users/{uid}` with `role: 'admin'` from a non-admin account.
12. **Timestamp Forgery / JavaScript URLs**: Setting `createdAt` to a client-forged timestamp instead of `request.time`, or storing a `javascript:` URI in `imageUrl`.
