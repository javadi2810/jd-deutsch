/**
 * Security Rules Verification Spec for JD Deutsch
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run in Firebase Emulator Suite when testing locally with @firebase/rules-unit-testing.
 */

export const DIRTY_DOZEN_CASES = [
  { name: 'Role escalation on registration', path: 'users/u1', op: 'create', payload: { role: 'admin' }, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user PII read', path: 'users/u2', op: 'get', actor: 'u1', expected: 'PERMISSION_DENIED' },
  { name: 'Admin spoof with unverified email', path: 'catalogBooks/b1', op: 'create', actor: { email: 'jddeutsch2810@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
  { name: 'Learner catalog poisoning', path: 'catalogBooks/evil', op: 'create', actor: 'u1', expected: 'PERMISSION_DENIED' },
  { name: 'Draft leakage on list query', path: 'catalogBooks', op: 'list', filter: null, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field injection in folder', path: 'users/u1/folders/f1', op: 'create', payload: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { name: 'ID poisoning with invalid chars', path: 'catalogBooks/invalid$id!', op: 'create', actor: 'admin', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user folder hijack', path: 'users/u2/folders/f1', op: 'create', actor: 'u1', expected: 'PERMISSION_DENIED' },
  { name: 'Immutable owner rewrite on folder', path: 'users/u1/folders/f1', op: 'update', payload: { ownerUid: 'u2' }, expected: 'PERMISSION_DENIED' },
  { name: 'Forged timestamp on quizHistory', path: 'users/u1/quizHistory/q1', op: 'create', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Oversized folder name DoS', path: 'users/u1/folders/f1', op: 'update', payload: { name: 'a'.repeat(5000) }, expected: 'PERMISSION_DENIED' },
  { name: 'Orphan lesson write without parent book', path: 'catalogBooks/missing/lessons/l1', op: 'create', actor: 'admin', expected: 'PERMISSION_DENIED' },
] as const;
