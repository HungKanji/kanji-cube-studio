import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';
import { fetchUserProfile } from './profile.js';
import { buildRoundScrambles, generateRoomCode } from './rooms.js';
import { toMillis } from './presence.js';
import { store } from '../core/store.js';

/**
 * Ghép cặp nhanh Ranked 1v1 BO5 cùng event & |elo - opp.elo| <= 200.
 * Trả về { cancel } để người dùng huỷ bất kỳ lúc nào.
 */
export async function startMatchmaking({ event = '333', onStatus, onMatched, onError }) {
  const me = getCurrentUser();
  if (!me) {
    const err = new Error('Vui lòng đăng nhập để ghép trận nhanh.');
    if (onError) onError(err);
    throw err;
  }
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    const err = new Error('Firebase chưa được cấu hình.');
    if (onError) onError(err);
    throw err;
  }

  const {
    doc,
    collection,
    query,
    where,
    getDocs,
    setDoc,
    deleteDoc,
    onSnapshot,
    runTransaction,
    serverTimestamp
  } = fb.fns;

  const myProf = await fetchUserProfile(me.uid).catch(() => null);
  const myElo = Number(myProf?.elo ?? store.get().gamify?.elo ?? 1000);
  const myMeta = {
    uid: me.uid,
    displayName: myProf?.displayName || me.displayName || 'Cuber',
    avatar: myProf?.avatar || store.get().profile?.avatar || '',
    elo: myElo,
    team: null,
    ready: false
  };

  let cancelled = false;
  let matched = false;
  let unsubSelf = null;
  let rescanTimer = null;

  const cleanup = async (removeQueue = true) => {
    if (unsubSelf) {
      unsubSelf();
      unsubSelf = null;
    }
    if (rescanTimer) {
      clearInterval(rescanTimer);
      rescanTimer = null;
    }
    if (removeQueue) {
      await deleteDoc(doc(fb.db, 'queue', me.uid)).catch(() => {});
    }
  };

  async function tryClaimOpponent() {
    if (cancelled || matched) return false;
    const q = query(
      collection(fb.db, 'queue'),
      where('event', '==', event),
      where('status', '==', 'waiting')
    );
    const snap = await getDocs(q);
    const now = Date.now();
    const candidates = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => {
        if (c.uid === me.uid) return false;
        const ageMs = now - toMillis(c.updatedAt || c.createdAt);
        if (ageMs > 120 * 1000) return false;
        return Math.abs(Number(c.elo ?? 1000) - myElo) <= 200;
      })
      .sort((a, b) => Math.abs((a.elo ?? 1000) - myElo) - Math.abs((b.elo ?? 1000) - myElo));

    for (const opp of candidates) {
      if (cancelled || matched) return false;
      try {
        const scrambles = await buildRoundScrambles(event, 5);
        const roomRef = doc(collection(fb.db, 'rooms'));
        const oppRef = doc(fb.db, 'queue', opp.uid);

        const createdRoomId = await runTransaction(fb.db, async (tx) => {
          const oppSnap = await tx.get(oppRef);
          if (!oppSnap.exists()) return null;
          const oppData = oppSnap.data();
          if (oppData.status !== 'waiting') return null;

          const oppMeta = {
            uid: opp.uid,
            displayName: oppData.displayName || 'Đối thủ',
            avatar: oppData.avatar || '',
            elo: Number(oppData.elo ?? 1000),
            team: null,
            ready: false
          };

          tx.set(roomRef, {
            code: generateRoomCode(6),
            name: `Ranked 1v1 • ${myMeta.displayName} vs ${oppMeta.displayName}`,
            hostUid: opp.uid,
            mode: '1v1',
            maxPlayers: 2,
            event,
            format: 'bo5',
            totalRounds: 5,
            ranked: true,
            hasPassword: false,
            passwordHash: '',
            status: 'waiting',
            round: 1,
            scrambles,
            players: [opp.uid, me.uid],
            playerMeta: {
              [opp.uid]: oppMeta,
              [me.uid]: myMeta
            },
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          tx.update(oppRef, {
            status: 'matched',
            roomId: roomRef.id,
            matchedWith: me.uid,
            updatedAt: serverTimestamp()
          });

          return roomRef.id;
        });

        if (createdRoomId) {
          matched = true;
          await cleanup(true);
          if (onMatched) onMatched(createdRoomId);
          return true;
        }
      } catch {
        // Thử ứng viên tiếp theo nếu transaction xung đột
      }
    }
    return false;
  }

  if (onStatus) onStatus('Đang tìm đối thủ phù hợp (±200 ELO)...');

  const foundNow = await tryClaimOpponent();
  if (!foundNow && !cancelled) {
    const myQueueRef = doc(fb.db, 'queue', me.uid);
    await setDoc(myQueueRef, {
      uid: me.uid,
      displayName: myMeta.displayName,
      avatar: myMeta.avatar,
      elo: myElo,
      event,
      status: 'waiting',
      roomId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    unsubSelf = onSnapshot(myQueueRef, async (snap) => {
      if (cancelled || matched || !snap.exists()) return;
      const data = snap.data();
      if (data.status === 'matched' && data.roomId) {
        matched = true;
        await cleanup(true);
        if (onMatched) onMatched(data.roomId);
      }
    });

    rescanTimer = setInterval(async () => {
      if (cancelled || matched) return;
      await setDoc(myQueueRef, { updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      await tryClaimOpponent();
    }, 4500);
  }

  return {
    cancel: async () => {
      cancelled = true;
      await cleanup(true);
    }
  };
}
