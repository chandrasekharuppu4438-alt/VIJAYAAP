import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf-8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
  entities: Record<string, { required?: string[] }>;
  firestore: Record<string, { schema: { $ref: string } }>;
};

describe('Firestore Security Rules & Blueprint Synchronicity (Eight Pillars)', () => {
  it('enforces rules_version 2 and default-deny global safety net first', () => {
    expect(rulesText).toContain("rules_version = '2';");
    const safetyIdx = rulesText.indexOf('match /{document=**}');
    const firstCollectionIdx = rulesText.indexOf('match /userProfiles/{uid}');
    expect(safetyIdx).toBeGreaterThan(-1);
    expect(firstCollectionIdx).toBeGreaterThan(safetyIdx);
    expect(rulesText).toContain('allow read, write: if false;');
  });

  it('covers every collection declared in firebase-blueprint.json', () => {
    for (const collectionPath of Object.keys(blueprint.firestore)) {
      expect(rulesText).toContain(`match ${collectionPath}`);
    }
  });

  it('blocks email spoofing, blanket list reads, shadow fields, and timestamp forgery', () => {
    // Email verification required for admin & standard writes
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    // No blanket allow list: if isSignedIn();
    expect(rulesText).not.toMatch(/allow\s+list:\s*if\s+isSignedIn\(\)\s*;/);
    // Strict key allowlisting & temporal integrity
    expect(rulesText).toContain('hasAll(');
    expect(rulesText).toContain('hasOnly(');
    expect(rulesText).toContain('affectedKeys().hasOnly(');
    expect(rulesText).toContain('incoming().createdAt == request.time');
    expect(rulesText).toContain('incoming().updatedAt == request.time');
    // Terminal state lock on riskReviews
    expect(rulesText).toContain("existing().status != 'resolved'");
    // Non-admin dataset uploads restricted to pending_review
    expect(rulesText).toContain("incoming().validationStatus == 'pending_review'");
    // Published-only guard on districtOverrides
    expect(rulesText).toContain('existing().isPublished == true');
  });
});
