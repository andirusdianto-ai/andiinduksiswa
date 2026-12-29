# Security Specification — Buku Induk Siswa

## 1. Data Invariants
1. **Default-Deny Baseline**: Any path not explicitly matched is denied (`allow read, write: if false;`).
2. **Ownership & Admin RBAC**: Every domain record (`academic_years`, `students`, `activities`, `notifications`, `annual_recaps`) must have an immutable `ownerId` matching `request.auth.uid` on creation. Read/list/update/delete are permitted only for the record owner or a verified admin (`andi.rusdianto12@guru.smk.belajar.id` with `email_verified == true` or doc in `/admins/{uid}`).
3. **PII Isolation**: `/users/{userId}` can only be read (`get`) by the owning user or an admin; `list` is restricted strictly to admins. Users cannot self-assign `role: 'admin'`.
4. **Strict Schema Blueprint & Keys**: Every `create` validates required keys (`hasAll`) and allowed keys (`hasOnly`). Every `update` validates the full resulting document via `isValid[Entity](incoming())`, splits mutations into named action branches with `affectedKeys().hasOnly(...)`, preserves immutable fields (`id`, `ownerId`, `createdAt`), and enforces `updatedAt == request.time`.
5. **Domain Enum & Size Guards**: Every string field checks `is string` and explicit `.size()` bounds. `jurusan` is strictly `DKV | KPR | TSM`; `tingkat` is `1 | 2 | 3`; `keteranganAwal` / `keteranganAkhir` are strictly `0 | SMK | SANTRI | PINDAH SEKOLAH | DITERIMA SEKOLAH`.
6. **Path Variable Hardening**: Every single-document target (`get`, `create`, `update`, `delete`) enforces `isValidId(docId)`.
7. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.

## 2. Dirty Dozen Payloads (Must All Be Denied)
1. **Shadow Field Injection on Student Create**: Adding `isVerified: true` alongside required student fields.
2. **Identity Spoofing on Student Create**: Setting `ownerId` to another user's UID.
3. **Unverified Admin Email Spoof**: Accessing another user's students with admin email when `email_verified == false`.
4. **Self-Assigned Admin Role on User Profile Create**: Writing `role: "admin"` on `/users/{uid}` as a non-admin user.
5. **Blanket List Without Owner Scope**: Querying `/students` without `where('ownerId', '==', uid)` as a non-admin.
6. **Invalid Status Enum**: Writing `keteranganAkhir: "DROP_OUT"` instead of allowed enum values.
7. **Invalid Major Enum**: Writing `jurusan: "TKJ"` instead of `DKV | KPR | TSM`.
8. **ID Poisoning**: Creating a document at `/students/` with a 200-character or symbol-containing ID.
9. **Immutable Owner Tampering on Update**: Updating `ownerId` on an existing student.
10. **Forged Timestamp on Create**: Supplying a client timestamp instead of `serverTimestamp()` (`request.time`).
11. **Value Poisoning on Notification Read Toggle**: Updating `isRead` along with altering `message` or `title` or supplying a string for `isRead`.
12. **PII Leak Attempt**: Reading `/users/{otherUid}` as a non-admin user.
