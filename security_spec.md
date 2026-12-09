# Security Specification — Maktabah Local-First Firestore Rules

## 1. Data Invariants
1. All workspace documents (`/workspaces/{workspaceId}`) must have a valid `ownerUid` matching `request.auth.uid`, valid `id` matching `{workspaceId}`, and `email_verified == true`.
2. Subcollection documents (`santri`, `kitab`, `peminjaman`, `pengaturan`) require parent workspace membership/ownership (`ownerUid == request.auth.uid`, `request.auth.token.email in workspace.memberEmails`, or verified super admin) via `get()` on `/workspaces/{workspaceId}`.
3. Document IDs (`workspaceId`, `santriId`, `kitabId`, `peminjamanId`, `configId`, `userId`) must pass `isValidId()` (`^[a-zA-Z0-9_-]+$`, `1..128` chars).
4. Users (`/users/{userId}`) contain PII (`email`) and are strictly isolated: readable/writable only by `request.auth.uid == userId` or verified super admin; users cannot self-escalate `role` to `admin` unless verified super admin.
5. Every string field has strict `.size()` bounds and every array (`kitabList`, `memberEmails`, `daftarShift`, `daftarKasir`) has bounded size.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/workspaces/default/santri/s1` (`request.auth == null`).
2. Unverified email spoof (`email: peminjamanlbm@gmail.com`, `email_verified: false`).
3. Shadow field injection (`{ id: 's1', ..., isAdmin: true }`) rejected by `keys().hasOnly(...)`.
4. ID poisoning (`/workspaces/default/santri/` with 500-char or invalid-char ID) rejected by `isValidId()`.
5. Ownership hijack (`ownerUid` changed on update or set to another user's UID on create).
6. Reading another user's `/users/{otherUid}` document (PII leak prevention).
7. Self-assigning `role: 'admin'` in `/users/{uid}` when email is not bootstrapped super admin.
8. Oversized string DoS (`nama` > 160 chars or `logoUrl` > 350000 chars).
9. Invalid status enum on `Peminjaman` (`status: 'hapus'`) or `Santri` (`status: 'hacked'`).
10. Unbounded array injection (`kitabList` with 50 items).
11. Negative stock or negative fine (`dendaTazir: -1000`, `totalStok: -5`).
12. Cross-workspace write by a non-member non-owner user.
