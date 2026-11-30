import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';
import { fetchUserProfile } from './profile.js';
import { getScramble } from '../cube/scramble.js';
import { store } from '../core/store.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(len = 6) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export async function hashRoomPassword(password) {
  const s = String(password || '').trim();
  if (!s) return '';
  if (window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(`kanjicube:${s}`);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback đơn giản nếu môi trường không có crypto.subtle
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function formatRoundsCount(format = 'bo5') {
  if (format === 'bo3') return 3;
  if (format === 'bo10') return 10;
  return 5;
}

export async function buildRoundScrambles(eventId, count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(await getScramble(eventId));
  }
  return out;
}

export async function createRoom({
  name,
  mode = '1v1',
  event = '333',
  format = 'bo5',
  ranked = true,
  password = ''
}) {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập để tạo phòng.');

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');

  const prof = await fetchUserProfile(me.uid).catch(() => null);
  const myMeta = {
    uid: me.uid,
    displayName: prof?.displayName || me.displayName || 'Cuber',
    avatar: prof?.avatar || store.get().profile?.avatar || '',
    elo: prof?.elo ?? store.get().gamify?.elo ?? 1000,
    team: mode === '2v2' ? 'A' : null,
    ready: false
  };

  const totalRounds = formatRoundsCount(format);
  const maxPlayers = mode === '1v1' ? 2 : 4;
  const scrambles = await buildRoundScrambles(event, totalRounds);
  const code = generateRoomCode(6);
  const passwordHash = await hashRoomPassword(password);

  const { collection, addDoc, serverTimestamp } = fb.fns;
  const docRef = await addDoc(collection(fb.db, 'rooms'), {
    code,
    name: String(name || '').trim() || `Phòng ${myMeta.displayName}`,
    hostUid: me.uid,
    mode,
    maxPlayers,
    event,
    format,
    totalRounds,
    ranked: Boolean(ranked),
    hasPassword: Boolean(passwordHash),
    passwordHash,
    status: 'waiting',
    round: 1,
    scrambles,
    players: [me.uid],
    playerMeta: { [me.uid]: myMeta },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  return { roomId: docRef.id, code };
}

export async function subscribeActiveRooms(onRooms) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    onRooms([]);
    return () => {};
  }
  const { collection, query, orderBy, limit, onSnapshot } = fb.fns;
  let q;
  try {
    q = query(collection(fb.db, 'rooms'), orderBy('createdAt', 'desc'), limit(40));
  } catch {
    q = query(collection(fb.db, 'rooms'), limit(40));
  }
  return onSnapshot(q, (snap) => {
    const list = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((r) => r.status !== 'finished');
    onRooms(list);
  });
}

export async function findRoomByCode(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return null;
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');
  const { collection, query, where, getDocs } = fb.fns;
  const snap = await getDocs(query(collection(fb.db, 'rooms'), where('code', '==', clean)));
  if (snap.empty) return null;
  const rooms = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return rooms.find((r) => r.status === 'waiting') || rooms.find((r) => r.status === 'playing') || rooms[0];
}

export async function joinRoom(roomId, password = '') {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập để vào phòng.');

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');

  const { doc, getDoc, updateDoc, arrayUnion, serverTimestamp } = fb.fns;
  const ref = doc(fb.db, 'rooms', roomId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('Phòng không tồn tại hoặc đã bị đóng.');

  const room = snap.data();
  if ((room.players || []).includes(me.uid)) return { id: roomId, ...room };

  if (room.status !== 'waiting') {
    throw new Error('Phòng đang thi đấu hoặc đã kết thúc.');
  }
  if ((room.players || []).length >= (room.maxPlayers || 2)) {
    throw new Error('Phòng đã đủ người chơi.');
  }
  if (room.hasPassword) {
    const hash = await hashRoomPassword(password);
    if (!hash || hash !== room.passwordHash) {
      throw new Error('Mật khẩu phòng không chính xác.');
    }
  }

  const prof = await fetchUserProfile(me.uid).catch(() => null);
  const meta = room.playerMeta || {};
  let team = null;
  if (room.mode === '2v2') {
    const countA = Object.values(meta).filter((m) => m.team === 'A').length;
    const countB = Object.values(meta).filter((m) => m.team === 'B').length;
    team = countA <= countB ? 'A' : 'B';
  }

  await updateDoc(ref, {
    players: arrayUnion(me.uid),
    [`playerMeta.${me.uid}`]: {
      uid: me.uid,
      displayName: prof?.displayName || me.displayName || 'Cuber',
      avatar: prof?.avatar || store.get().profile?.avatar || '',
      elo: prof?.elo ?? store.get().gamify?.elo ?? 1000,
      team,
      ready: false
    },
    updatedAt: serverTimestamp()
  });

  return { id: roomId, ...room };
}

export async function leaveRoom(roomId) {
  const me = getCurrentUser();
  if (!me) return;
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  const { doc, getDoc, updateDoc, deleteDoc, arrayRemove, serverTimestamp } = fb.fns;
  const ref = doc(fb.db, 'rooms', roomId);
  const snap = await getDoc(ref).catch(() => null);
  if (!snap || !snap.exists()) return;
  const room = snap.data();
  const remaining = (room.players || []).filter((id) => id !== me.uid);

  if (remaining.length === 0 && room.hostUid === me.uid) {
    await deleteDoc(ref).catch(() => {});
    return;
  }

  const patch = {
    players: arrayRemove(me.uid),
    updatedAt: serverTimestamp()
  };
  if (room.hostUid === me.uid && remaining.length > 0) {
    patch.hostUid = remaining[0];
  }
  await updateDoc(ref, patch).catch(() => {});
}

export async function setPlayerReady(roomId, ready) {
  const me = getCurrentUser();
  if (!me) return;
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  const { doc, updateDoc, serverTimestamp } = fb.fns;
  await updateDoc(doc(fb.db, 'rooms', roomId), {
    [`playerMeta.${me.uid}.ready`]: Boolean(ready),
    updatedAt: serverTimestamp()
  });
}

export async function switchPlayerTeam(roomId, team) {
  const me = getCurrentUser();
  if (!me) return;
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  const { doc, updateDoc, serverTimestamp } = fb.fns;
  await updateDoc(doc(fb.db, 'rooms', roomId), {
    [`playerMeta.${me.uid}.team`]: team === 'B' ? 'B' : 'A',
    updatedAt: serverTimestamp()
  });
}

export async function startMatch(roomId) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  const { doc, updateDoc, serverTimestamp } = fb.fns;
  await updateDoc(doc(fb.db, 'rooms', roomId), {
    status: 'playing',
    round: 1,
    startedAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export async function submitRoundResult(roomId, round, { time, penalty = 'OK', effectiveMs, suspicious = false }) {
  const me = getCurrentUser();
  if (!me) throw new Error('Chưa đăng nhập.');
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');

  const { doc, setDoc, serverTimestamp } = fb.fns;
  const docId = `${round}_${me.uid}`;
  await setDoc(doc(fb.db, 'rooms', roomId, 'results', docId), {
    round: Number(round),
    uid: me.uid,
    time: Number(time) || 0,
    penalty,
    effectiveMs: effectiveMs === Infinity ? null : Number(effectiveMs),
    dnf: effectiveMs === Infinity || penalty === 'DNF',
    suspicious: Boolean(suspicious),
    createdAt: serverTimestamp()
  });
}

export async function sendRoomChat(roomId, text) {
  const me = getCurrentUser();
  if (!me) return;
  const clean = String(text || '').trim().slice(0, 300);
  if (!clean) return;
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  const { collection, addDoc, serverTimestamp } = fb.fns;
  await addDoc(collection(fb.db, 'rooms', roomId, 'chat'), {
    uid: me.uid,
    displayName: me.displayName || store.get().profile?.name || 'Cuber',
    text: clean,
    createdAt: serverTimestamp()
  });
}

export async function subscribeRoomBundle(roomId, { onRoom, onResults, onChat, onError }) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    if (onError) onError(new Error('Firebase chưa được cấu hình.'));
    return () => {};
  }
  const { doc, collection, query, orderBy, limit, onSnapshot } = fb.fns;

  const u1 = onSnapshot(doc(fb.db, 'rooms', roomId), (snap) => {
    onRoom(snap.exists() ? { id: snap.id, ...snap.data() } : null);
  }, onError);

  const u2 = onSnapshot(collection(fb.db, 'rooms', roomId, 'results'), (snap) => {
    onResults(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });

  let chatQ;
  try {
    chatQ = query(collection(fb.db, 'rooms', roomId, 'chat'), orderBy('createdAt', 'asc'), limit(80));
  } catch {
    chatQ = query(collection(fb.db, 'rooms', roomId, 'chat'), limit(80));
  }
  const u3 = onSnapshot(chatQ, (snap) => {
    onChat(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  });

  return () => {
    u1();
    u2();
    u3();
  };
}

function effMsOfResult(r) {
  if (!r) return Infinity;
  if (r.dnf || r.penalty === 'DNF' || r.effectiveMs === null || r.effectiveMs === undefined) return Infinity;
  return Number(r.effectiveMs);
}

/**
 * Tính toán điểm từng ván & kết quả chung cuộc cho 1v1, 2v2, FFA.
 */
export function computeMatchOutcome(room, results = []) {
  const players = room?.players || [];
  const meta = room?.playerMeta || {};
  const totalRounds = room?.totalRounds || 5;
  const mode = room?.mode || '1v1';

  const byRound = new Map();
  for (const r of results) {
    const rnd = Number(r.round);
    if (!byRound.has(rnd)) byRound.set(rnd, new Map());
    byRound.get(rnd).set(r.uid, r);
  }

  const playerPoints = {};
  const playerTotals = {};
  const playerValidCount = {};
  for (const uid of players) {
    playerPoints[uid] = 0;
    playerTotals[uid] = 0;
    playerValidCount[uid] = 0;
  }

  const teamPoints = { A: 0, B: 0 };
  const roundSummaries = [];

  for (let r = 1; r <= totalRounds; r++) {
    const rMap = byRound.get(r) || new Map();
    const submittedCount = players.filter((uid) => rMap.has(uid)).length;
    const completed = players.length > 0 && submittedCount >= players.length;

    let winnerLabel = '—';
    let roundWinnerUids = [];

    if (completed) {
      if (mode === '2v2') {
        const teamA = players.filter((uid) => (meta[uid]?.team || 'A') === 'A');
        const teamB = players.filter((uid) => meta[uid]?.team === 'B');
        const calcTeam = (uids) => {
          let dnfCount = 0;
          let sum = 0;
          for (const uid of uids) {
            const ms = effMsOfResult(rMap.get(uid));
            if (ms === Infinity) dnfCount++;
            else sum += ms;
          }
          return { dnfCount, sum, avg: uids.length ? sum / uids.length : Infinity };
        };
        const a = calcTeam(teamA);
        const b = calcTeam(teamB);
        if (a.dnfCount < b.dnfCount || (a.dnfCount === b.dnfCount && a.sum < b.sum)) {
          teamPoints.A += 1;
          winnerLabel = 'Đội A';
          roundWinnerUids = teamA;
        } else if (b.dnfCount < a.dnfCount || (b.dnfCount === a.dnfCount && b.sum < a.sum)) {
          teamPoints.B += 1;
          winnerLabel = 'Đội B';
          roundWinnerUids = teamB;
        } else {
          winnerLabel = 'Hoà';
        }
      } else {
        let bestMs = Infinity;
        for (const uid of players) {
          const ms = effMsOfResult(rMap.get(uid));
          if (ms < Infinity) {
            playerTotals[uid] += ms;
            playerValidCount[uid] += 1;
          }
          if (ms < bestMs) {
            bestMs = ms;
            roundWinnerUids = [uid];
          } else if (ms === bestMs && ms < Infinity) {
            roundWinnerUids.push(uid);
          }
        }
        if (bestMs < Infinity && roundWinnerUids.length === 1) {
          const wUid = roundWinnerUids[0];
          playerPoints[wUid] = (playerPoints[wUid] || 0) + 1;
          winnerLabel = meta[wUid]?.displayName || 'Người thắng';
        } else if (bestMs < Infinity && roundWinnerUids.length > 1) {
          for (const wUid of roundWinnerUids) {
            playerPoints[wUid] = (playerPoints[wUid] || 0) + 0.5;
          }
          winnerLabel = 'Hoà ván';
        } else {
          winnerLabel = 'Cùng DNF';
        }
      }
    }

    roundSummaries.push({
      round: r,
      completed,
      winnerLabel,
      winnerUids: roundWinnerUids,
      resultsMap: rMap
    });
  }

  const clinchTarget = Math.floor(totalRounds / 2) + 1;
  let shouldFinish = false;
  let winnerUids = [];
  let isDraw = false;

  const completedRounds = roundSummaries.filter((x) => x.completed).length;

  if (mode === '2v2') {
    if (teamPoints.A >= clinchTarget || teamPoints.B >= clinchTarget || completedRounds >= totalRounds) {
      shouldFinish = true;
      if (teamPoints.A > teamPoints.B) {
        winnerUids = players.filter((u) => (meta[u]?.team || 'A') === 'A');
      } else if (teamPoints.B > teamPoints.A) {
        winnerUids = players.filter((u) => meta[u]?.team === 'B');
      } else {
        isDraw = true;
      }
    }
  } else if (mode === '1v1') {
    const maxPts = Math.max(0, ...players.map((u) => playerPoints[u] || 0));
    if (maxPts >= clinchTarget || completedRounds >= totalRounds) {
      shouldFinish = true;
      const top = players.filter((u) => (playerPoints[u] || 0) === maxPts);
      if (top.length === 1) winnerUids = top;
      else {
        // Tie-break bằng tổng thời gian trung bình nhỏ hơn
        const sorted = [...top].sort((a, b) => {
          const avgA = playerValidCount[a] ? playerTotals[a] / playerValidCount[a] : Infinity;
          const avgB = playerValidCount[b] ? playerTotals[b] / playerValidCount[b] : Infinity;
          return avgA - avgB;
        });
        const bestAvg = playerValidCount[sorted[0]] ? playerTotals[sorted[0]] / playerValidCount[sorted[0]] : Infinity;
        const secondAvg = sorted[1] && playerValidCount[sorted[1]] ? playerTotals[sorted[1]] / playerValidCount[sorted[1]] : Infinity;
        if (bestAvg < secondAvg) winnerUids = [sorted[0]];
        else isDraw = true;
      }
    }
  } else {
    // FFA: chơi đủ totalRounds
    if (completedRounds >= totalRounds) {
      shouldFinish = true;
      const maxPts = Math.max(0, ...players.map((u) => playerPoints[u] || 0));
      const top = players.filter((u) => (playerPoints[u] || 0) === maxPts);
      if (top.length === 1) winnerUids = top;
      else {
        const sorted = [...top].sort((a, b) => {
          const avgA = playerValidCount[a] ? playerTotals[a] / playerValidCount[a] : Infinity;
          const avgB = playerValidCount[b] ? playerTotals[b] / playerValidCount[b] : Infinity;
          return avgA - avgB;
        });
        winnerUids = [sorted[0]];
      }
    }
  }

  return {
    mode,
    totalRounds,
    completedRounds,
    playerPoints,
    teamPoints,
    roundSummaries,
    shouldFinish,
    winnerUids,
    isDraw
  };
}

export async function advanceRoundOrFinishIfHost(room, results) {
  const me = getCurrentUser();
  if (!me || !room || room.status !== 'playing') return;
  const activeActor = room.hostUid && (room.players || []).includes(room.hostUid)
    ? room.hostUid
    : (room.players || [])[0];
  if (activeActor !== me.uid) return;

  const outcome = computeMatchOutcome(room, results);
  const currentRoundSummary = outcome.roundSummaries.find((x) => x.round === room.round);
  if (!currentRoundSummary?.completed) return;

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return;
  const { doc, updateDoc, serverTimestamp } = fb.fns;
  const ref = doc(fb.db, 'rooms', room.id);

  if (outcome.shouldFinish) {
    await updateDoc(ref, {
      status: 'finished',
      winnerUids: outcome.winnerUids,
      finishedAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } else if (room.round < room.totalRounds) {
    await updateDoc(ref, {
      round: room.round + 1,
      updatedAt: serverTimestamp()
    });
  }
}

/**
 * Mỗi người chơi tự cập nhật doc `users/{myUid}` của chính mình khi trận đấu kết thúc.
 * ELO K=32, ⚔ +4 thắng / -2 thua (min 0), XP +80 thắng / +30 tham gia.
 */
export async function settleMyMatchStats(room, outcome) {
  const me = getCurrentUser();
  if (!me || !room || room.status !== 'finished') return null;
  const settleKey = `kanjiCube.settledRoom.${room.id}.${me.uid}`;
  if (localStorage.getItem(settleKey)) return null;
  if (!(room.players || []).includes(me.uid)) return null;

  localStorage.setItem(settleKey, '1');

  const meta = room.playerMeta || {};
  const myMeta = meta[me.uid] || {};
  const myElo = Number(myMeta.elo ?? 1000);

  const others = (room.players || []).filter((id) => id !== me.uid);
  const avgOppElo = others.length
    ? others.reduce((acc, id) => acc + Number(meta[id]?.elo ?? 1000), 0) / others.length
    : myElo;

  const won = (outcome.winnerUids || []).includes(me.uid);
  const actual = outcome.isDraw ? 0.5 : (won ? 1 : 0);
  const expected = 1 / (1 + Math.pow(10, (avgOppElo - myElo) / 400));
  const eloDelta = room.ranked ? Math.round(32 * (actual - expected)) : 0;
  const swordDelta = room.ranked ? (won ? 4 : (outcome.isDraw ? 0 : -2)) : 0;
  const xpGain = won ? 80 : 30;

  const fb = await ensureFirebase();
  if (fb.configured && fb.db && fb.fns) {
    const prof = await fetchUserProfile(me.uid).catch(() => null);
    const curElo = Number(prof?.elo ?? myElo);
    const curSword = Number(prof?.swordPoints ?? 0);
    const curXp = Number(prof?.xp ?? 0);
    const curWins = Number(prof?.wins ?? 0);
    const curLosses = Number(prof?.losses ?? 0);
    const curStreak = Number(prof?.streak ?? 0);
    const curBestStreak = Number(prof?.bestStreak ?? 0);

    const nextElo = Math.max(100, curElo + eloDelta);
    const nextSword = Math.max(0, curSword + swordDelta);
    const nextXp = curXp + xpGain;
    const nextLevel = Math.max(1, Math.floor(Math.sqrt(nextXp / 100)) + 1);
    const nextWins = curWins + (won ? 1 : 0);
    const nextLosses = curLosses + (!won && !outcome.isDraw ? 1 : 0);
    const nextStreak = won ? curStreak + 1 : (outcome.isDraw ? curStreak : 0);
    const nextBestStreak = Math.max(curBestStreak, nextStreak);

    await fb.fns.updateDoc(fb.fns.doc(fb.db, 'users', me.uid), {
      elo: nextElo,
      swordPoints: nextSword,
      xp: nextXp,
      level: nextLevel,
      wins: nextWins,
      losses: nextLosses,
      streak: nextStreak,
      bestStreak: nextBestStreak,
      updatedAt: fb.fns.serverTimestamp()
    }).catch(() => {});

    store.update({
      gamify: {
        elo: nextElo,
        swordPoints: nextSword,
        xp: nextXp,
        level: nextLevel
      }
    });

    return { eloDelta, swordDelta, xpGain, nextElo, nextSword, won };
  }
  return null;
}
