# Firestore Security Specification — AP Economic Intelligence AI (Phase 3)

## 1. Master Source of Truth & Data Invariants
1. **User Profiles (`/userProfiles/{uid}`)**: Private per-user profile. Only the owner (`uid == request.auth.uid`) or an Admin may read. Users can create their own profile ONLY with `role == 'analyst'` (preventing self-assigned privilege escalation). Non-admins can only update `displayName`, `organization`, and `updatedAt`.
2. **Admin Registry (`/admins/{uid}`)**: Readable only by the target UID or an Admin; writable only by an Admin. Bootstrapped Admin requires verified email (`request.auth.token.email == 'chandrasekharuppu4438@gmail.com' && request.auth.token.email_verified == true`).
3. **Digital Twin Scenarios (`/scenarios/{scenarioId}`)**: Owned by `ownerId == request.auth.uid`. Strict `allow list` requires `resource.data.ownerId == request.auth.uid || isAdmin()`. `ownerId` and `createdAt` are immutable; timestamps must equal `request.time`.
4. **Analyst Risk Reviews (`/riskReviews/{reviewId}`)**: Owned by `ownerId == request.auth.uid`. Once `status == 'resolved'` (terminal state), non-admins cannot update the review.
5. **Dataset Ingestion Manifests (`/datasetUploads/{uploadId}`)**: Analysts can create manifests ONLY with `validationStatus == 'pending_review'` and valid 64-char hex `sha256`. Only Admins can transition `validationStatus` to `'verified_official'` or `'rejected'`.
6. **Official District Overrides (`/districtOverrides/{districtId}`)**: Strictly Admin-only writes. Signed-in verified users may read/list ONLY documents where `resource.data.isPublished == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Any unauthenticated read or write to `/scenarios/{id}` or `/userProfiles/{uid}`.
2. **Role Self-Escalation on Create**: Creating `/userProfiles/{uid}` with `role: "admin"` as a regular user.
3. **Role Mutation on Update**: Updating `/userProfiles/{uid}` to change `role` from `"analyst"` to `"admin"`.
4. **Shadow / Ghost Field Injection**: Creating or updating `/scenarios/{id}` with an undeclared field like `isOfficial: true`.
5. **Identity Spoofing**: Creating `/scenarios/{id}` with `ownerId: "victim_uid"` while authenticated as `"attacker_uid"`.
6. **Cross-User PII Read**: Reading `/userProfiles/victim_uid` while authenticated as `"attacker_uid"`.
7. **Unverified Admin Email Spoof**: Accessing admin routes with admin email when `email_verified == false`.
8. **Path ID Poisoning**: Creating `/scenarios/` with a 200-char ID or invalid characters (`../evil`).
9. **Client Timestamp Tampering**: Creating `/scenarios/{id}` with a client-forged `createdAt` not equal to `request.time`.
10. **Terminal State Bypass**: Non-admin updating a `/riskReviews/{id}` document whose existing `status == "resolved"`.
11. **Analyst Self-Verification of Dataset**: Non-admin creating `/datasetUploads/{id}` with `validationStatus: "verified_official"` or updating `validationStatus`.
12. **Unpublished Draft Leak**: Non-admin reading a `/districtOverrides/{districtId}` where `isPublished == false`.
