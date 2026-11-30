import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';
import { fetchUserProfile } from './profile.js';

export async function searchUsersByName(keyword) {
  const qText = String(keyword || '').trim().toLowerCase();
  if (!qText) return [];
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return [];

  const { collection, query, where, limit, getDocs } = fb.fns;
  const col = collection(fb.db, 'users');
  const results = new Map();

  try {
    const q = query(
      col,
      where('displayNameLower', '>=', qText),
      where('displayNameLower', '<=', qText + '\uf8ff'),
      limit(20)
    );
    const snap = await getDocs(q);
    snap.forEach((d) => results.set(d.id, { uid: d.id, ...d.data() }));
  } catch {
    // Bỏ qua nếu chưa index
  }

  // Fallback nhẹ nếu user doc cũ chưa có displayNameLower
  if (results.size < 5) {
    try {
      const snapAll = await getDocs(query(col, limit(80)));
      snapAll.forEach((d) => {
        const data = d.data();
        const nm = String(data.displayName || '').toLowerCase();
        if (nm.includes(qText)) {
          results.set(d.id, { uid: d.id, ...data });
        }
      });
    } catch {
      // ignore
    }
  }

  const me = getCurrentUser();
  return [...results.values()].filter((u) => !me || u.uid !== me.uid).slice(0, 20);
}

export async function sendFriendRequest(targetUser) {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập để kết bạn.');
  if (!targetUser?.uid || targetUser.uid === me.uid) throw new Error('Người dùng không hợp lệ.');

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');

  const { collection, query, where, getDocs, addDoc, serverTimestamp } = fb.fns;
  const reqCol = collection(fb.db, 'friendRequests');

  // Kiểm tra đã tồn tại request giữa 2 người chưa
  const [outSnap, inSnap] = await Promise.all([
    getDocs(query(reqCol, where('from', '==', me.uid), where('to', '==', targetUser.uid))),
    getDocs(query(reqCol, where('from', '==', targetUser.uid), where('to', '==', me.uid)))
  ]);
  const existing = [...outSnap.docs, ...inSnap.docs].find((d) => {
    const st = d.data().status;
    return st === 'pending' || st === 'accepted';
  });
  if (existing) {
    const st = existing.data().status;
    throw new Error(st === 'accepted' ? 'Hai bạn đã là bạn bè.' : 'Đã có lời mời kết bạn đang chờ.');
  }

  const myProf = await fetchUserProfile(me.uid).catch(() => null);
  await addDoc(reqCol, {
    from: me.uid,
    to: targetUser.uid,
    fromName: myProf?.displayName || me.displayName || 'Cuber',
    fromAvatar: myProf?.avatar || '',
    toName: targetUser.displayName || 'Cuber',
    toAvatar: targetUser.avatar || '',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function respondFriendRequest(requestId, accept) {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập.');
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');
  const { doc, updateDoc, serverTimestamp } = fb.fns;
  await updateDoc(doc(fb.db, 'friendRequests', requestId), {
    status: accept ? 'accepted' : 'declined',
    updatedAt: serverTimestamp()
  });
}

export async function removeFriendRelation(requestId) {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập.');
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');
  const { doc, deleteDoc } = fb.fns;
  await deleteDoc(doc(fb.db, 'friendRequests', requestId));
}

/**
 * Lắng nghe realtime danh sách bạn bè & lời mời kết bạn (từ collection friendRequests).
 * Tương thích hoàn toàn với rule chỉ cho user tự ghi doc của chính mình.
 */
export async function subscribeFriendsAndRequests(onChange) {
  const me = getCurrentUser();
  if (!me) {
    onChange({ friends: [], incoming: [], outgoing: [] });
    return () => {};
  }
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    onChange({ friends: [], incoming: [], outgoing: [] });
    return () => {};
  }

  const { collection, query, where, onSnapshot } = fb.fns;
  const reqCol = collection(fb.db, 'friendRequests');

  let fromDocs = [];
  let toDocs = [];
  const profileCache = new Map();

  async function emitMerged() {
    const incoming = [];
    const outgoing = [];
    const friendEntries = [];

    for (const d of toDocs) {
      if (d.status === 'pending') incoming.push(d);
      else if (d.status === 'accepted') friendEntries.push({ reqId: d.id, uid: d.from, fallbackName: d.fromName, fallbackAvatar: d.fromAvatar });
    }
    for (const d of fromDocs) {
      if (d.status === 'pending') outgoing.push(d);
      else if (d.status === 'accepted') friendEntries.push({ reqId: d.id, uid: d.to, fallbackName: d.toName, fallbackAvatar: d.toAvatar });
    }

    // Dedup theo friend uid
    const uniqueMap = new Map();
    for (const f of friendEntries) {
      if (!uniqueMap.has(f.uid)) uniqueMap.set(f.uid, f);
    }

    const friends = await Promise.all(
      [...uniqueMap.values()].map(async (entry) => {
        let prof = profileCache.get(entry.uid);
        if (!prof) {
          prof = await fetchUserProfile(entry.uid).catch(() => null);
          if (prof) profileCache.set(entry.uid, prof);
        } else {
          // Refresh nhẹ online status
          fetchUserProfile(entry.uid).then((fresh) => {
            if (fresh) profileCache.set(entry.uid, fresh);
          }).catch(() => {});
        }
        return {
          reqId: entry.reqId,
          uid: entry.uid,
          displayName: prof?.displayName || entry.fallbackName || 'Cuber',
          avatar: prof?.avatar || entry.fallbackAvatar || '',
          elo: prof?.elo ?? 1000,
          swordPoints: prof?.swordPoints ?? 0,
          lastSeen: prof?.lastSeen || null
        };
      })
    );

    onChange({ friends, incoming, outgoing });
  }

  const unsub1 = onSnapshot(query(reqCol, where('from', '==', me.uid)), (snap) => {
    fromDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    emitMerged();
  });
  const unsub2 = onSnapshot(query(reqCol, where('to', '==', me.uid)), (snap) => {
    toDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    emitMerged();
  });

  return () => {
    unsub1();
    unsub2();
  };
}

export async function getAcceptedFriendUids() {
  const me = getCurrentUser();
  if (!me) return [];
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return [];
  const { collection, query, where, getDocs } = fb.fns;
  const reqCol = collection(fb.db, 'friendRequests');
  const [s1, s2] = await Promise.all([
    getDocs(query(reqCol, where('from', '==', me.uid), where('status', '==', 'accepted'))),
    getDocs(query(reqCol, where('to', '==', me.uid), where('status', '==', 'accepted')))
  ]);
  const set = new Set();
  s1.forEach((d) => set.add(d.data().to));
  s2.forEach((d) => set.add(d.data().from));
  return [...set];
}

export async function sendRoomInvite({ toUid, roomId, roomCode, event }) {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập.');
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');
  const { collection, addDoc, serverTimestamp } = fb.fns;
  await addDoc(collection(fb.db, 'invites'), {
    from: me.uid,
    fromName: me.displayName || 'Cuber',
    to: toUid,
    roomId,
    roomCode,
    event: event || '333',
    createdAt: serverTimestamp()
  });
}

export async function subscribeIncomingInvites(onInvites) {
  const me = getCurrentUser();
  if (!me) {
    onInvites([]);
    return () => {};
  }
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    onInvites([]);
    return () => {};
  }
  const { collection, query, where, onSnapshot } = fb.fns;
  return onSnapshot(query(collection(fb.db, 'invites'), where('to', '==', me.uid)), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    onInvites(list);
  });
}

export async function dismissInvite(inviteId) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  await fb.fns.deleteDoc(fb.fns.doc(fb.db, 'invites', inviteId)).catch(() => {});
}
