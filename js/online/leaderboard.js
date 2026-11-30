import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';

export function getSeasonInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0..11
  const quarter = Math.floor(month / 3) + 1;
  const endMonth = quarter * 3; // 3, 6, 9, 12
  const end = new Date(year, endMonth, 1, 0, 0, 0);
  const diffMs = Math.max(0, end.getTime() - now.getTime());
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return {
    seasonName: `Mùa ${year}.Q${quarter}`,
    remainingText: `${days} ngày ${hours} giờ ${mins} phút`
  };
}

/**
 * Tải bảng xếp hạng (Global / Friends) từ Firestore `users` (leaderboardOptIn == true).
 */
export async function fetchLeaderboard({
  scope = 'global',
  sortBy = 'elo',
  eventId = '333',
  friendUids = []
} = {}) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    return { configured: false, rows: [], meRow: null };
  }

  const { collection, query, where, orderBy, limit, getDocs } = fb.fns;
  const col = collection(fb.db, 'users');

  let docs = [];
  try {
    if (sortBy === 'elo' || sortBy === 'swordPoints') {
      const q = query(
        col,
        where('leaderboardOptIn', '==', true),
        orderBy(sortBy, 'desc'),
        limit(120)
      );
      const snap = await getDocs(q);
      snap.forEach((d) => docs.push({ uid: d.id, ...d.data() }));
    } else {
      const q = query(col, where('leaderboardOptIn', '==', true), limit(150));
      const snap = await getDocs(q);
      snap.forEach((d) => docs.push({ uid: d.id, ...d.data() }));
    }
  } catch (err) {
    const snap = await getDocs(query(col, where('leaderboardOptIn', '==', true), limit(150)));
    snap.forEach((d) => docs.push({ uid: d.id, ...d.data() }));
  }

  const me = getCurrentUser();
  if (scope === 'friends') {
    const allowed = new Set([...friendUids, ...(me ? [me.uid] : [])]);
    docs = docs.filter((u) => allowed.has(u.uid));
  }

  if (sortBy === 'elo') {
    docs.sort((a, b) => (b.elo ?? 1000) - (a.elo ?? 1000));
  } else if (sortBy === 'swordPoints') {
    docs.sort((a, b) => (b.swordPoints ?? 0) - (a.swordPoints ?? 0));
  } else if (sortBy === 'event_single') {
    docs = docs
      .filter((u) => Number.isFinite(u.bests?.[eventId]?.bestSingle))
      .sort((a, b) => a.bests[eventId].bestSingle - b.bests[eventId].bestSingle);
  } else if (sortBy === 'event_ao5') {
    docs = docs
      .filter((u) => Number.isFinite(u.bests?.[eventId]?.bestAo5))
      .sort((a, b) => a.bests[eventId].bestAo5 - b.bests[eventId].bestAo5);
  }

  const ranked = docs.map((u, idx) => ({ ...u, rank: idx + 1 }));
  const meRow = me ? ranked.find((r) => r.uid === me.uid) || null : null;

  return { configured: true, rows: ranked, meRow };
}
