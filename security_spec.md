# JD Deutsch Firestore Security Specification

## 1. Data Invariants

1. **Global Catalog Ownership & Visibility**:
   - Anyone (guests and signed-in learners) may `get`/`list` **published** items in `/catalogBooks/{bookId}` and `/catalogMedia/{mediaId}` where `resource.data.isPublished == true`.
   - Lessons under `/catalogBooks/{bookId}/lessons/{lessonId}` inherit parent publication visibility via `get(/databases/$(database)/documents/catalogBooks/$(bookId)).data.isPublished == true` (Master Gate).
   - Only verified admins (`isAdmin()`) may create, update, or delete global books, lessons, or media items, or view unpublished drafts.
2. **PII Isolation**:
   - `/users/{userId}` stores email (PII) and is strictly readable only by `isOwner(userId)` or `isAdmin()`. Never readable by blanket `isSignedIn()`.
   - `/users/{userId}/public/{docId}` contains zero PII (displayName, initials, avatarColor, xp, streak).
3. **Self-Assigned Role Prevention**:
   - Users can only register with `role == 'learner'` on `/users/{userId}` creation. They cannot write to `/admins/{uid}` and cannot change their own `role`.
   - Admin identity requires either an existing `/admins/{uid}` document OR verified email matching `jddeutsch2810@gmail.com` with `request.auth.token.email_verified == true`.
4. **Strict Ownership for User Data**:
   - All subcollections under `/users/{userId}/` (`state`, `folders`, `playlists`, `quizHistory`, `srs`) require `isOwner(userId) || isAdmin()`, with `ownerUid == userId` enforced on every write and immutable on update.
5. **Temporal & Structural Integrity**:
   - Every document ID matches `^[a-zA-Z0-9_-]+$` and `size <= 128`.
   - Every write enforces strict schema validation (`isValid[Entity]`), `hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update, bounded array/string sizes, and `request.time` timestamps.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Role Escalation on Registration**: Learner attempts `POST /users/{uid}` with `{ role: 'admin', ... }`. Expected: `PERMISSION_DENIED`.
2. **Cross-User PII Read**: Signed-in user A attempts `GET /users/{userB}`. Expected: `PERMISSION_DENIED`.
3. **Admin Spoof (Unverified Email)**: User with `email: 'jddeutsch2810@gmail.com'` and `email_verified: false` attempts `POST /catalogBooks/b1`. Expected: `PERMISSION_DENIED`.
4. **Learner Catalog Poisoning**: Signed-in learner attempts `POST /catalogBooks/evil` or `DELETE /catalogMedia/m1`. Expected: `PERMISSION_DENIED`.
5. **Draft Leakage**: Guest or learner queries `/catalogBooks` without `where('isPublished', '==', true)`. Expected: `PERMISSION_DENIED`.
6. **Shadow Field Injection**: User attempts `POST /users/{uid}/folders/f1` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Admin attempts `POST /catalogBooks/invalid$id!with*badchars`. Expected: `PERMISSION_DENIED`.
8. **Cross-User Folder Hijack**: User A attempts `POST /users/{userB}/folders/f1` with `ownerUid: userA`. Expected: `PERMISSION_DENIED`.
9. **Immutable Owner Rewrite**: User A updates `/users/{userA}/folders/f1` trying to change `ownerUid` to `userB`. Expected: `PERMISSION_DENIED`.
10. **Forged Timestamp**: User A creates `/users/{userA}/quizHistory/q1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
11. **Oversized String DoS**: User A updates `/users/{userA}/folders/f1` with a 5000-char `name`. Expected: `PERMISSION_DENIED`.
12. **Orphan Lesson Write**: Admin attempts `POST /catalogBooks/nonexistent/lessons/l1` when parent book does not exist. Expected: `PERMISSION_DENIED`.
