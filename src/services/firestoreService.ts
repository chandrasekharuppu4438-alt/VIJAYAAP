import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { TwinScenarioParams } from '../utils/analytics';

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  organization: string;
  role: 'analyst' | 'researcher' | 'admin';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CloudScenarioRecord {
  id: string;
  ownerId: string;
  label: string;
  districtId: string;
  districtName: string;
  scenarioPreset: TwinScenarioParams['scenarioPreset'];
  industrialBoostPct: number;
  agriProductivityBoostPct: number;
  infraConnectivityBoost: number;
  populationGrowthPct: number;
  gddp2034Cr: number;
  gddp2047Cr: number;
  pci2047Rs: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CloudRiskReviewRecord {
  id: string;
  ownerId: string;
  districtId: string;
  districtName: string;
  status: 'acknowledged' | 'escalated' | 'resolved';
  analystNote: string;
  riskScoreAtReview: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CloudDatasetManifest {
  id: string;
  ownerId: string;
  datasetType: 'districts_26' | 'livestock_13' | 'crosswalk_13_26' | 'geojson_26';
  sourceName: string;
  publisher: string;
  referenceYear: string;
  sourceUrl: string;
  sha256: string;
  recordCount: number;
  validationStatus: 'pending_review' | 'verified_official' | 'rejected';
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CloudDistrictOverride {
  districtId: string;
  gddpCurrentCr: number;
  nddpCurrentCr: number;
  perCapitaIncomeRs: number;
  populationLakhs: number;
  mandals: number;
  agricultureSharePct: number;
  industrySharePct: number;
  servicesSharePct: number;
  sourceRef: string;
  referenceYear: string;
  isPublished: boolean;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
}

export async function computeSha256Hex(content: string): Promise<string> {
  const bytes = new TextEncoder().encode(content);
  const hashBuffer = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  isBootstrappedAdmin: boolean
): Promise<CloudUserProfile> {
  const path = `userProfiles/${uid}`;
  const ref = doc(db, 'userProfiles', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as CloudUserProfile;
    }
    const safeName = clampString(displayName || 'AP Analyst', 100) || 'AP Analyst';
    const role: CloudUserProfile['role'] = isBootstrappedAdmin ? 'admin' : 'analyst';
    const payload = {
      uid: sanitizeId(uid),
      displayName: safeName,
      organization: 'AP Economic Intelligence Workspace',
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      uid: payload.uid,
      displayName: payload.displayName,
      organization: payload.organization,
      role: payload.role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserScenarios(uid: string): Promise<CloudScenarioRecord[]> {
  const path = 'scenarios';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CloudScenarioRecord, 'id'>) }));
  } catch (error) {
    // Fallback without composite index if index is still building
    if (error instanceof Error && error.message.includes('requires an index')) {
      try {
        const simpleQ = query(collection(db, path), where('ownerId', '==', uid), limit(25));
        const snap = await getDocs(simpleQ);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CloudScenarioRecord, 'id'>) }));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveScenarioToCloud(input: {
  ownerId: string;
  label: string;
  districtId: string;
  districtName: string;
  params: TwinScenarioParams;
  gddp2034Cr: number;
  gddp2047Cr: number;
  pci2047Rs: number;
}): Promise<CloudScenarioRecord> {
  const id = sanitizeId(`sc_${input.districtId}_${Date.now()}`);
  const path = `scenarios/${id}`;
  const payload = {
    ownerId: sanitizeId(input.ownerId),
    label: clampString(input.label, 120) || `${input.districtName} Scenario`,
    districtId: input.districtId,
    districtName: clampString(input.districtName, 80),
    scenarioPreset: input.params.scenarioPreset,
    industrialBoostPct: Number(input.params.industrialBoostPct),
    agriProductivityBoostPct: Number(input.params.agriProductivityBoostPct),
    infraConnectivityBoost: Number(input.params.infraConnectivityBoost),
    populationGrowthPct: Number(input.params.populationGrowthPct),
    gddp2034Cr: Math.max(1, Math.round(input.gddp2034Cr)),
    gddp2047Cr: Math.max(1, Math.round(input.gddp2047Cr)),
    pci2047Rs: Math.max(1, Math.round(input.pci2047Rs)),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'scenarios', id), payload);
    return { id, ...payload, createdAt: undefined, updatedAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteScenarioFromCloud(scenarioId: string): Promise<void> {
  const path = `scenarios/${scenarioId}`;
  try {
    await deleteDoc(doc(db, 'scenarios', scenarioId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserRiskReviews(uid: string): Promise<CloudRiskReviewRecord[]> {
  const path = 'riskReviews';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CloudRiskReviewRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertRiskReview(input: {
  ownerId: string;
  districtId: string;
  districtName: string;
  status: 'acknowledged' | 'escalated' | 'resolved';
  analystNote: string;
  riskScoreAtReview: number;
  existingReviewId?: string;
}): Promise<CloudRiskReviewRecord> {
  const id = input.existingReviewId
    ? sanitizeId(input.existingReviewId)
    : sanitizeId(`rev_${input.ownerId.slice(0, 12)}_${input.districtId}`);
  const path = `riskReviews/${id}`;
  const ref = doc(db, 'riskReviews', id);
  const safeNote = clampString(input.analystNote, 500);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        status: input.status,
        analystNote: safeNote,
        riskScoreAtReview: Number(input.riskScoreAtReview.toFixed(1)),
        updatedAt: serverTimestamp(),
      });
    } else {
      const initialStatus = input.status === 'resolved' ? 'acknowledged' : input.status;
      await setDoc(ref, {
        ownerId: sanitizeId(input.ownerId),
        districtId: input.districtId,
        districtName: clampString(input.districtName, 80),
        status: initialStatus,
        analystNote: safeNote,
        riskScoreAtReview: Number(input.riskScoreAtReview.toFixed(1)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id,
      ownerId: input.ownerId,
      districtId: input.districtId,
      districtName: input.districtName,
      status: input.status,
      analystNote: safeNote,
      riskScoreAtReview: Number(input.riskScoreAtReview.toFixed(1)),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listDatasetManifests(
  uid: string,
  isAdminUser: boolean
): Promise<CloudDatasetManifest[]> {
  const path = 'datasetUploads';
  try {
    const q = isAdminUser
      ? query(collection(db, path), limit(25))
      : query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CloudDatasetManifest, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDatasetManifest(input: {
  ownerId: string;
  datasetType: CloudDatasetManifest['datasetType'];
  sourceName: string;
  publisher: string;
  referenceYear: string;
  sourceUrl: string;
  sha256: string;
  recordCount: number;
  notes: string;
}): Promise<CloudDatasetManifest> {
  const id = sanitizeId(`ds_${input.datasetType}_${Date.now()}`);
  const path = `datasetUploads/${id}`;
  const payload = {
    ownerId: sanitizeId(input.ownerId),
    datasetType: input.datasetType,
    sourceName: clampString(input.sourceName, 140),
    publisher: clampString(input.publisher, 120),
    referenceYear: clampString(input.referenceYear, 30),
    sourceUrl: clampString(input.sourceUrl, 300),
    sha256: input.sha256.toLowerCase(),
    recordCount: Math.max(1, Math.min(100000, Math.round(input.recordCount))),
    validationStatus: 'pending_review' as const,
    notes: clampString(input.notes, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'datasetUploads', id), payload);
    return { id, ...payload, createdAt: undefined, updatedAt: undefined };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reviewDatasetManifest(
  uploadId: string,
  validationStatus: 'verified_official' | 'rejected',
  notes: string
): Promise<void> {
  const path = `datasetUploads/${uploadId}`;
  try {
    await updateDoc(doc(db, 'datasetUploads', uploadId), {
      validationStatus,
      notes: clampString(notes, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listPublishedDistrictOverrides(): Promise<CloudDistrictOverride[]> {
  const path = 'districtOverrides';
  try {
    const q = query(collection(db, path), where('isPublished', '==', true), limit(26));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudDistrictOverride);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishDistrictOverride(
  override: Omit<CloudDistrictOverride, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const id = override.districtId;
  const path = `districtOverrides/${id}`;
  const ref = doc(db, 'districtOverrides', id);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        gddpCurrentCr: override.gddpCurrentCr,
        nddpCurrentCr: override.nddpCurrentCr,
        perCapitaIncomeRs: override.perCapitaIncomeRs,
        populationLakhs: override.populationLakhs,
        mandals: override.mandals,
        agricultureSharePct: override.agricultureSharePct,
        industrySharePct: override.industrySharePct,
        servicesSharePct: override.servicesSharePct,
        sourceRef: clampString(override.sourceRef, 160),
        referenceYear: clampString(override.referenceYear, 30),
        isPublished: override.isPublished,
        updatedBy: sanitizeId(override.updatedBy),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...override,
        sourceRef: clampString(override.sourceRef, 160),
        referenceYear: clampString(override.referenceYear, 30),
        updatedBy: sanitizeId(override.updatedBy),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
