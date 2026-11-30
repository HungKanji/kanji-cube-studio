import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';
import { computeBestsFromSolves } from './profile.js';
import { db } from '../core/db.js';
import { store } from '../core/store.js';

const BATCH_LIMIT = 400;

export async function pushLocalSolvesToCloud({ onProgress } = {}) {
  const user = getCurrentUser();
  if (!user) throw new Error('Vui lòng đăng nhập trước khi đồng bộ Cloud.');

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    throw new Error('Firebase chưa được cấu hình.');
  }

  const solves = await db.getAll('solves');
  const { doc, writeBatch, updateDoc, serverTimestamp } = fb.fns;

  let pushed = 0;
  for (let i = 0; i < solves.length; i += BATCH_LIMIT) {
    const chunk = solves.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(fb.db);
    for (const s of chunk) {
      if (!s?.id) continue;
      const ref = doc(fb.db, 'users', user.uid, 'solves', String(s.id));
      batch.set(ref, {
        id: String(s.id),
        event: s.event || '333',
        sessionId: s.sessionId || 'default',
        time: Number(s.time) || 0,
        penalty: s.penalty || 'OK',
        scramble: String(s.scramble || ''),
        note: String(s.note || ''),
        createdAt: Number(s.createdAt) || Date.now(),
        syncedAt: serverTimestamp()
      }, { merge: true });
    }
    await batch.commit();
    pushed += chunk.length;
    if (onProgress) onProgress({ pushed, total: solves.length });
  }

  const bests = computeBestsFromSolves(solves);
  await updateDoc(doc(fb.db, 'users', user.uid), {
    bests,
    totalSolves: solves.length,
    lastSyncAt: serverTimestamp()
  });

  store.update({ lastCloudSyncAt: Date.now() });
  return { pushed, bests };
}

export async function pullCloudSolvesToLocal() {
  const user = getCurrentUser();
  if (!user) throw new Error('Vui lòng đăng nhập để tải dữ liệu Cloud.');

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    throw new Error('Firebase chưa được cấu hình.');
  }

  const { collection, getDocs } = fb.fns;
  const snap = await getDocs(collection(fb.db, 'users', user.uid, 'solves'));
  const cloudSolves = [];
  snap.forEach((d) => {
    const v = d.data();
    cloudSolves.push({
      id: v.id || d.id,
      event: v.event || '333',
      sessionId: v.sessionId || 'default',
      time: Number(v.time) || 0,
      penalty: v.penalty || 'OK',
      scramble: v.scramble || '',
      note: v.note || '',
      createdAt: Number(v.createdAt) || Date.now()
    });
  });

  if (cloudSolves.length > 0) {
    await db.bulkPut('solves', cloudSolves);
  }
  return { pulled: cloudSolves.length };
}

export async function syncNow({ onProgress } = {}) {
  const pullRes = await pullCloudSolvesToLocal();
  const pushRes = await pushLocalSolvesToCloud({ onProgress });
  return { pulled: pullRes.pulled, pushed: pushRes.pushed, bests: pushRes.bests };
}
