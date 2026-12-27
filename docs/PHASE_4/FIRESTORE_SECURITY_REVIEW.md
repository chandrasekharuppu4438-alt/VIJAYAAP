# Firestore Security Rules Review (`firestore.rules`)

| Collection | Read Access | Write Access | Key Guards |
| :--- | :--- | :--- | :--- |
| `/{document=**}` | Deny all | Deny all | Global default-deny safety net |
| `/users/{uid}` | Owner or Admin | Owner (non-Admin role) or Admin | `isValidUserProfile`, `hasOnly`, verified email |
| `/admins/{uid}` | Owner or Admin | Admin only | Prevents client role self-escalation |
| `/scenarios/{id}` | Owner or Admin | Owner (`isVerified()`) / Admin | `isValidScenario`, numeric bounds, immutable `ownerId` |
| `/riskReviews/{reviewId}` | Owner or Admin | Owner (non-resolved) / Admin | `isValidRiskReview`, `diff().affectedKeys().hasOnly(...)` |
| `/datasetUploads/{uploadId}` | Owner or Admin | Owner (`pending_review`) / Admin | `isValidDatasetManifest`, immutable `sha256` |
| `/districtOverrides/{districtId}` | Verified (`isPublished` or Admin) | Admin only | `isValidDistrictOverride`, `isValidDistrictSlug` |

**Note:** Firebase Admin SDK server-side operations bypass Firestore rules by design; all Admin SDK writes/reads must remain gated by `requireFirebaseAuth` + `requireAdmin` in Express.
