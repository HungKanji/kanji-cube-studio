import { ensureFirebase } from './firebase.js';

let heartbeatTimer = null;
let activeUid = null;
let visibilityBound = false;

export function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

export function isOnline(lastSeen) {
  const ms = toMillis(lastSeen);
  if (!ms) return false;
  return Date.now() - ms < 120 * 1000;
}

export function formatLastSeen(lastSeen) {
  const ms = toMillis(lastSeen);
  if (!ms) return 'Chưa rõ';
  const diff = Date.now() - ms;
  if (diff < 120 * 1000) return 'Đang online';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'Hôm qua';
  return `${days} ngày trước`;
}

export async function pingPresence(uid = activeUid) {
  if (!uid) return;
  try {
    const fb = await ensureFirebase();
    if (!fb.configured || !fb.db || !fb.fns) return;
    const { doc, updateDoc, serverTimestamp } = fb.fns;
    await updateDoc(doc(fb.db, 'users', uid), {
      lastSeen: serverTimestamp()
    });
  } catch {
    // Bỏ qua lỗi mạng tạm thời khi heartbeat
  }
}

function onVisibilityChange() {
  if (!document.hidden && activeUid) {
    pingPresence(activeUid);
  }
}

export function startPresence(uid) {
  if (!uid) return;
  if (activeUid === uid && heartbeatTimer) return;
  stopPresence();
  activeUid = uid;
  pingPresence(uid);
  heartbeatTimer = setInterval(() => {
    if (!document.hidden) pingPresence(uid);
  }, 60 * 1000);
  if (!visibilityBound) {
    document.addEventListener('visibilitychange', onVisibilityChange);
    visibilityBound = true;
  }
}

export function stopPresence() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  activeUid = null;
  if (visibilityBound) {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    visibilityBound = false;
  }
}
