import type { User } from 'firebase/auth';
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
} from 'firebase/firestore';
import {
  FOUNDER_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase.ts';
import type {
  AdminRecord,
  AdminRequestRecord,
  CloudSessionRecord,
  CommunityResourceRecord,
  SavedSession,
  UserProfileRecord,
} from '../types.ts';
import { DEFAULT_COMMUNITY_RESOURCES } from '../data/communityDefaults.ts';

const PENDING_SYNC_KEY = 'girmaic_pending_sync_v1';
const COMMUNITY_CACHE_KEY = 'girmaic_community_cache_v1';

function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `id-${Date.now()}`;
}

function clampStr(val: string | null | undefined, max: number, fallback: string): string {
  const cleaned = (val || '').trim();
  if (!cleaned) return fallback.slice(0, max);
  return cleaned.slice(0, max);
}

function clampInt(val: number | undefined, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function loadPendingSyncQueue(): SavedSession[] {
  try {
    const raw = window.localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePendingSyncQueue(items: SavedSession[]): void {
  try {
    window.localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
}

export function queueSessionForSync(session: SavedSession): void {
  const existing = loadPendingSyncQueue();
  if (existing.some((s) => s.id === session.id)) return;
  savePendingSyncQueue([session, ...existing]);
}

export function loadCachedCommunityResources(): CommunityResourceRecord[] {
  try {
    const raw = window.localStorage.getItem(COMMUNITY_CACHE_KEY);
    if (!raw) return DEFAULT_COMMUNITY_RESOURCES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_COMMUNITY_RESOURCES;
  } catch {
    return DEFAULT_COMMUNITY_RESOURCES;
  }
}

export async function upsertUserProfileOnSignIn(
  user: User,
  defaults: {
    preferredLanguage: string;
    preferredTrack: string;
    simpleMode: boolean;
    country?: string;
    localSessionCount?: number;
  }
): Promise<UserProfileRecord> {
  const uid = safeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data() as UserProfileRecord;
      const updatePayload: Record<string, unknown> = {
        displayName: clampStr(user.displayName || existing.displayName, 120, 'Learner'),
        preferredLanguage: clampStr(defaults.preferredLanguage || existing.preferredLanguage, 16, 'en'),
        preferredTrack: clampStr(defaults.preferredTrack || existing.preferredTrack, 40, 'job'),
        simpleMode: defaults.simpleMode,
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) {
        updatePayload.photoUrl = clampStr(user.photoURL, 600, '');
      }
      if (defaults.country?.trim()) {
        updatePayload.country = clampStr(defaults.country, 80, '');
      }
      await updateDoc(ref, updatePayload);
      return { ...existing, ...updatePayload } as UserProfileRecord;
    }

    const createPayload: Record<string, unknown> = {
      uid,
      displayName: clampStr(user.displayName, 120, 'Global Learner'),
      email: clampStr(user.email, 180, 'user@example.com'),
      preferredLanguage: clampStr(defaults.preferredLanguage, 16, 'am'),
      preferredTrack: clampStr(defaults.preferredTrack, 40, 'job'),
      simpleMode: Boolean(defaults.simpleMode),
      totalSessions: clampInt(defaults.localSessionCount, 0, 100000, 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      createPayload.photoUrl = clampStr(user.photoURL, 600, '');
    }
    if (defaults.country?.trim()) {
      createPayload.country = clampStr(defaults.country, 80, '');
    }
    await setDoc(ref, createPayload);
    return createPayload as unknown as UserProfileRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: {
    preferredLanguage?: string;
    preferredTrack?: string;
    simpleMode?: boolean;
    totalSessions?: number;
    country?: string;
  }
): Promise<void> {
  const safeUid = safeId(uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.preferredLanguage) payload.preferredLanguage = clampStr(updates.preferredLanguage, 16, 'en');
  if (updates.preferredTrack) payload.preferredTrack = clampStr(updates.preferredTrack, 40, 'job');
  if (typeof updates.simpleMode === 'boolean') payload.simpleMode = updates.simpleMode;
  if (typeof updates.totalSessions === 'number') {
    payload.totalSessions = clampInt(updates.totalSessions, 0, 100000, 0);
  }
  if (updates.country !== undefined) payload.country = clampStr(updates.country, 80, '');
  try {
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function verifyOrBootstrapAdmin(user: User): Promise<boolean> {
  const uid = safeId(user.uid);
  const isVerifiedFounder =
    user.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase() && user.emailVerified;

  try {
    const adminRef = doc(db, 'admins', uid);
    const snap = await getDoc(adminRef);
    if (snap.exists()) return true;

    if (isVerifiedFounder) {
      await setDoc(adminRef, {
        uid,
        email: clampStr(user.email, 180, FOUNDER_EMAIL),
        displayName: clampStr(user.displayName, 120, 'Girma Haile Bunaro'),
        title: 'Founder & Visionary Administrator',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    }
    return false;
  } catch (err) {
    if (isVerifiedFounder) {
      return true;
    }
    console.warn('Admin verification check returned non-admin:', err);
    return false;
  }
}

export async function submitAdminRequest(
  user: User,
  organization: string,
  reason: string
): Promise<AdminRequestRecord> {
  const uid = safeId(user.uid);
  const path = `adminRequests/${uid}`;
  const payload: AdminRequestRecord = {
    uid,
    email: clampStr(user.email, 180, 'applicant@example.com'),
    displayName: clampStr(user.displayName, 120, 'Applicant'),
    organization: clampStr(organization, 120, 'Community Organization'),
    reason: clampStr(reason, 600, 'Requesting admin access to publish community interview resources.'),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'adminRequests', uid), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadMyAdminRequest(uid: string): Promise<AdminRequestRecord | null> {
  const safeUid = safeId(uid);
  try {
    const snap = await getDoc(doc(db, 'adminRequests', safeUid));
    return snap.exists() ? (snap.data() as AdminRequestRecord) : null;
  } catch {
    return null;
  }
}

export async function saveCloudSession(user: User, session: SavedSession): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queueSessionForSync(session);
    return false;
  }
  const sessionId = safeId(session.id);
  const ownerId = safeId(user.uid);
  const path = `sessions/${sessionId}`;

  const payload: CloudSessionRecord = {
    sessionId,
    ownerId,
    ownerName: clampStr(user.displayName || user.email, 120, 'Global Learner'),
    track: clampStr(session.track, 40, 'job'),
    role: clampStr(session.role, 140, 'Interview Practice'),
    level: session.level === 'mid' || session.level === 'staff' ? session.level : 'senior',
    languageCode: clampStr(session.languageCode, 16, 'en'),
    languageName: clampStr(session.languageName, 80, 'English'),
    coachName: clampStr(session.coachName, 80, 'Coach'),
    mode: session.mode === 'offline' ? 'offline' : 'online',
    headlineVerdict: clampStr(session.feedback.headlineVerdict, 400, 'Practice completed'),
    overallSummary: clampStr(session.feedback.overallSummary, 1200, 'Session saved successfully.'),
    durationSec: clampInt(session.metrics.totalDurationSec, 0, 86400, 0),
    averageWpm: clampInt(session.metrics.averageWpm, 0, 400, 0),
    fillerTotal: clampInt(session.metrics.fillerTotal, 0, 5000, 0),
    clarityScore: clampInt(session.feedback.scores.clarity, 1, 5, 3),
    structureScore: clampInt(session.feedback.scores.structure, 1, 5, 3),
    pacingScore: clampInt(session.feedback.scores.pacing, 1, 5, 3),
    depthScore: clampInt(session.feedback.scores.depth, 1, 5, 3),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'sessions', sessionId), payload);
    return true;
  } catch (err) {
    console.warn('Cloud session write queued offline:', err);
    queueSessionForSync(session);
    return false;
  }
}

export async function syncPendingSessions(user: User): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const queue = loadPendingSyncQueue();
  if (queue.length === 0) return 0;

  const remaining: SavedSession[] = [];
  let syncedCount = 0;

  for (const sess of queue) {
    const ok = await saveCloudSession(user, sess);
    if (ok) {
      syncedCount += 1;
    } else {
      remaining.push(sess);
    }
  }
  savePendingSyncQueue(remaining);
  return syncedCount;
}

export async function loadUserCloudSessions(uid: string): Promise<CloudSessionRecord[]> {
  const safeUid = safeId(uid);
  const path = 'sessions';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', safeUid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CloudSessionRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadPublishedCommunityResources(): Promise<CommunityResourceRecord[]> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return loadCachedCommunityResources();
  }
  try {
    const q = query(
      collection(db, 'communityResources'),
      where('published', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    const fetched = snap.docs.map((d) => d.data() as CommunityResourceRecord);
    if (fetched.length > 0) {
      try {
        window.localStorage.setItem(COMMUNITY_CACHE_KEY, JSON.stringify(fetched));
      } catch {
        // ignore quota errors
      }
      return fetched;
    }
    return loadCachedCommunityResources();
  } catch {
    return loadCachedCommunityResources();
  }
}

export async function loadAdminDashboardData(): Promise<{
  users: UserProfileRecord[];
  sessions: CloudSessionRecord[];
  requests: AdminRequestRecord[];
  resources: CommunityResourceRecord[];
  admins: AdminRecord[];
}> {
  try {
    const [usersSnap, sessionsSnap, reqSnap, resSnap, adminsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(50))),
      getDocs(query(collection(db, 'sessions'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'adminRequests'), limit(50))),
      getDocs(query(collection(db, 'communityResources'), limit(50))),
      getDocs(query(collection(db, 'admins'), limit(30))),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfileRecord),
      sessions: sessionsSnap.docs.map((d) => d.data() as CloudSessionRecord),
      requests: reqSnap.docs.map((d) => d.data() as AdminRequestRecord),
      resources: resSnap.docs.map((d) => d.data() as CommunityResourceRecord),
      admins: adminsSnap.docs.map((d) => d.data() as AdminRecord),
    };
  } catch (err) {
    // Fallback without orderBy if index is building
    try {
      const [usersSnap, sessionsSnap, reqSnap, resSnap, adminsSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'sessions'), limit(50))),
        getDocs(query(collection(db, 'adminRequests'), limit(50))),
        getDocs(query(collection(db, 'communityResources'), limit(50))),
        getDocs(query(collection(db, 'admins'), limit(30))),
      ]);
      return {
        users: usersSnap.docs.map((d) => d.data() as UserProfileRecord),
        sessions: sessionsSnap.docs.map((d) => d.data() as CloudSessionRecord),
        requests: reqSnap.docs.map((d) => d.data() as AdminRequestRecord),
        resources: resSnap.docs.map((d) => d.data() as CommunityResourceRecord),
        admins: adminsSnap.docs.map((d) => d.data() as AdminRecord),
      };
    } catch (innerErr) {
      handleFirestoreError(innerErr ?? err, OperationType.LIST, 'admin-dashboard');
    }
  }
}

export async function approveAdminRequest(req: AdminRequestRecord): Promise<void> {
  const uid = safeId(req.uid);
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: clampStr(req.email, 180, 'admin@example.com'),
      displayName: clampStr(req.displayName, 120, 'Administrator'),
      title: clampStr(req.organization, 100, 'Community Admin'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'adminRequests', uid), {
      status: 'approved',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function rejectAdminRequest(reqUid: string): Promise<void> {
  const uid = safeId(reqUid);
  try {
    await updateDoc(doc(db, 'adminRequests', uid), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `adminRequests/${uid}`);
  }
}

export async function createCommunityResource(
  adminUser: User,
  data: {
    title: string;
    category: string;
    languageCode: string;
    summary: string;
    spokenTip: string;
    published?: boolean;
  }
): Promise<CommunityResourceRecord> {
  const resourceId = safeId(`res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const authorId = safeId(adminUser.uid);
  const payload: CommunityResourceRecord = {
    resourceId,
    title: clampStr(data.title, 140, 'Community Guidance'),
    category: clampStr(data.category, 60, 'General Knowledge'),
    languageCode: clampStr(data.languageCode, 16, 'en'),
    summary: clampStr(data.summary, 600, 'Helpful guidance for the global community.'),
    spokenTip: clampStr(data.spokenTip, 400, data.summary.slice(0, 380)),
    authorId,
    authorName: clampStr(adminUser.displayName, 120, 'GIRMAIC Admin'),
    published: data.published !== false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'communityResources', resourceId), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `communityResources/${resourceId}`);
  }
}

export async function toggleCommunityResourcePublished(
  resourceId: string,
  published: boolean
): Promise<void> {
  const id = safeId(resourceId);
  try {
    await updateDoc(doc(db, 'communityResources', id), {
      published,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `communityResources/${id}`);
  }
}

export async function deleteCommunityResource(resourceId: string): Promise<void> {
  const id = safeId(resourceId);
  try {
    await deleteDoc(doc(db, 'communityResources', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communityResources/${id}`);
  }
}
