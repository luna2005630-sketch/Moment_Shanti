# Moment Shanti Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be read, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`), and `id` must equal `userId`.
2. A username reservation at `/usernames/{loginId}` stores zero PII (`ownerUid`, `createdAt` only). Only `get` is permitted for duplicate checks (no `list` scraping); `create` requires `ownerUid == request.auth.uid`; `delete` requires `existing().ownerUid == request.auth.uid`.
3. A daily log at `/users/{userId}/dailyLogs/{kstDate}` belongs to its parent `/users/{userId}` document (`exists(...)` verified) and requires `userId == request.auth.uid`, valid `YYYY-MM-DD` date ID, and bounded condition fields.
4. A practice record at `/users/{userId}/practiceRecords/{recordId}` belongs to its parent `/users/{userId}` document (`exists(...)` verified) and requires `userId == request.auth.uid`, valid `recordId`, bounded arrays/strings, and server timestamps (`request.time`).
5. `createdAt` is immutable on update and validated against `request.time` on create; `updatedAt` is always validated against `request.time`.
6. No blanket reads (`allow read: if isSignedIn()`), no `list` on `/users` or `/usernames`, and strict `keys().hasAll(...) && keys().hasOnly(...)` on create plus `affectedKeys().hasOnly(...)` on update.

## 2. Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read of `/users/{uid}`.
2. Cross-user read (`get`) of `/users/{otherUid}` (PII leak attempt).
3. `list` query on `/users` or `/usernames` (account enumeration attempt).
4. Creating `/users/{uid}` with `id != request.auth.uid` (Identity spoofing).
5. Creating `/users/{uid}` with extra shadow field `isAdmin: true` (Ghost field injection).
6. Updating `/users/{uid}` changing immutable `id`, `loginId`, or `createdAt`.
7. Updating `/users/{uid}` with client-forged `updatedAt` instead of `request.time`.
8. Injecting oversized 2KB string into `medicalNote` or `name` (Resource exhaustion).
9. Creating `/usernames/{loginId}` with `ownerUid != request.auth.uid`.
10. Deleting another user's `/usernames/{loginId}` reservation.
11. Creating `/users/{uid}/dailyLogs/invalid-date` (Path variable poisoning).
12. Creating `/users/{uid}/practiceRecords/{recordId}` with `recordedItems.size() > 30` (Unbounded array attack).
