# GIRMAIC CADENCE Security Specification

## Core Data Invariants
1. A `/users/{userId}` profile may only be created, read, or updated by its owner (`request.auth.uid == userId`) or a verified admin. Self-assigned privilege fields (`role`, `isAdmin`) are strictly forbidden.
2. Only a verified founder (`girmaiclogic2018@gmail.com` with `email_verified == true`) or an existing `/admins/{uid}` record can create, update, or delete records in `/admins/{adminId}`.
3. Separate Admin Sign-Up uses `/adminRequests/{requestId}` where `requestId == request.auth.uid` and `status` MUST be `'pending'` on create. Only an admin may change `status` to `'approved'` or `'rejected'`.
4. Every `/sessions/{sessionId}` document belongs strictly to `ownerId == request.auth.uid`, with `ownerId` and `createdAt` immutable after creation.
5. Every `/communityResources/{resourceId}` document is publicly readable only when published (or by admin) and writable strictly by verified admins.
6. All `create` and `update` operations validate exact key allowlists, field types, string/integer boundaries, ID regexes (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).

## Dirty Dozen Adversarial Payloads (All Must Return `PERMISSION_DENIED`)
1. **Self-Assigned Admin Role on User Profile**: `POST /users/{uid}` with extra field `{ "isAdmin": true }`.
2. **Unverified Founder Spoof**: Create `/admins/{uid}` with `token.email == 'girmaiclogic2018@gmail.com'` and `email_verified == false`.
3. **Self-Approved Admin Request**: Create `/adminRequests/{uid}` with `{ "status": "approved" }`.
4. **Shadow Ghost Field on Session**: Create `/sessions/{id}` containing unknown key `{ "overrideScore": 5 }`.
5. **Cross-User Session Hijack**: Create `/sessions/{id}` with `ownerId` set to another user's UID.
6. **Cross-User Profile PII Read**: `GET /users/{otherUid}` as a non-admin signed-in user.
7. **Unscoped List Scraping**: `LIST /sessions` without `where('ownerId', '==', uid)` as a non-admin user.
8. **Score Value Poisoning**: Update `/sessions/{id}` setting `clarityScore: 999` or string `"five"`.
9. **Client Timestamp Forgery**: Create `/users/{uid}` with client-supplied past/future `createdAt`.
10. **Immutable Owner Tampering**: Update `/sessions/{id}` changing `ownerId` or `createdAt`.
11. **Oversized ID Poisoning**: Create `/sessions/{150-char-junk-id}`.
12. **Non-Admin Community Resource Injection**: Create `/communityResources/{id}` as a standard user.
