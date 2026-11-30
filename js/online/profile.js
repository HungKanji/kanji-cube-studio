import { ensureFirebase } from './firebase.js';
import { getCurrentUser, sanitizeDisplayName } from './auth.js';
import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { effectiveTime, formatTime, downloadFile } from '../core/utils.js';
import { getEvent } from '../data/events.js';
import { KENDO_GRADES, getRankInfo } from '../data/ranks.js';

export { KENDO_GRADES };

export function getRankTier(swordPoints = 0) {
  return getRankInfo(swordPoints).tier;
}

export function getNextRankTier(swordPoints = 0) {
  return getRankInfo(swordPoints).nextTier;
}

export function computeWcaAo5(slice) {
  if (!Array.isArray(slice) || slice.length < 5) return Infinity;
  const times = slice.map(effectiveTime);
  const dnfs = times.filter((x) => x === Infinity).length;
  if (dnfs >= 2) return Infinity;
  const sorted = [...times].sort((a, b) => a - b);
  return (sorted[1] + sorted[2] + sorted[3]) / 3;
}

export function computeBestsFromSolves(solves = []) {
  const byEvent = new Map();
  const ordered = [...solves].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  for (const s of ordered) {
    const ev = s.event || '333';
    if (!byEvent.has(ev)) byEvent.set(ev, []);
    byEvent.get(ev).push(s);
  }
  const bests = {};
  for (const [ev, list] of byEvent.entries()) {
    let bestSingle = Infinity;
    let bestAo5 = Infinity;
    for (let i = 0; i < list.length; i++) {
      const t = effectiveTime(list[i]);
      if (t < bestSingle) bestSingle = t;
      if (i >= 4) {
        const ao5 = computeWcaAo5(list.slice(i - 4, i + 1));
        if (ao5 < bestAo5) bestAo5 = ao5;
      }
    }
    bests[ev] = {
      count: list.length,
      bestSingle: Number.isFinite(bestSingle) ? Math.round(bestSingle) : null,
      bestAo5: Number.isFinite(bestAo5) ? Math.round(bestAo5) : null
    };
  }
  return bests;
}

export async function getLocalProfileSnapshot() {
  const st = store.get();
  const p = st.profile || {};
  const g = st.gamify || {};
  let solves = [];
  try {
    solves = await db.getAll('solves');
  } catch {
    solves = [];
  }
  const bests = computeBestsFromSolves(solves);
  return {
    uid: getCurrentUser()?.uid || 'local',
    displayName: p.name || 'HùngKanji',
    avatar: p.avatar || '',
    cover: p.coverUrl || '',
    motto: p.motto || 'Nhẫn nại từng bước xoay — Vững vàng như kiếm gỗ',
    method: p.method || 'CFOP',
    sub: p.sub || 'Sub-15',
    mainCube: p.mainCube || 'Tornado V4 Flagship',
    favEvent: p.favEvent || '333',
    handedness: p.handedness || 'Phải',
    country: 'VN',
    elo: g.elo ?? 1000,
    swordPoints: g.swordPoints ?? 0,
    xp: g.xp ?? 0,
    level: g.level ?? 1,
    trust: g.trust ?? 100,
    wins: g.aiWins ?? 0,
    losses: g.aiLosses ?? 0,
    streak: g.aiStreak ?? 0,
    bestStreak: g.aiBestStreak ?? 0,
    bests,
    totalSolves: solves.length,
    leaderboardOptIn: true,
    isLocal: true
  };
}

export async function fetchUserProfile(uid) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return null;
  const { doc, getDoc } = fb.fns;
  const snap = await getDoc(doc(fb.db, 'users', uid));
  if (!snap.exists()) return null;
  return { uid, ...snap.data() };
}

export async function updateMyProfile(patch) {
  const cleanName = patch.displayName !== undefined
    ? sanitizeDisplayName(patch.displayName, store.get().profile?.name || 'HùngKanji')
    : undefined;

  const localPatch = {};
  if (cleanName !== undefined) localPatch.name = cleanName;
  if (patch.motto !== undefined) localPatch.motto = String(patch.motto).slice(0, 180);
  if (patch.bio !== undefined && patch.motto === undefined) localPatch.motto = String(patch.bio).slice(0, 180);
  if (patch.method !== undefined) localPatch.method = String(patch.method).slice(0, 32);
  if (patch.sub !== undefined) localPatch.sub = String(patch.sub).slice(0, 24);
  if (patch.mainCube !== undefined) localPatch.mainCube = String(patch.mainCube).slice(0, 48);
  if (patch.favEvent !== undefined) localPatch.favEvent = String(patch.favEvent);
  if (patch.handedness !== undefined) localPatch.handedness = String(patch.handedness);
  if (patch.avatar !== undefined) localPatch.avatar = patch.avatar;
  if (patch.cover !== undefined) localPatch.coverUrl = patch.cover;

  store.update({ profile: localPatch });

  const user = getCurrentUser();
  if (!user) return { synced: false };

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return { synced: false };

  const cloudPatch = {
    updatedAt: fb.fns.serverTimestamp()
  };
  if (cleanName !== undefined) {
    cloudPatch.displayName = cleanName;
    cloudPatch.displayNameLower = cleanName.toLowerCase();
  }
  if (localPatch.motto !== undefined) cloudPatch.bio = localPatch.motto;
  if (patch.method !== undefined) cloudPatch.method = localPatch.method;
  if (patch.sub !== undefined) cloudPatch.sub = localPatch.sub;
  if (patch.mainCube !== undefined) cloudPatch.mainCube = localPatch.mainCube;
  if (patch.favEvent !== undefined) cloudPatch.favEvent = localPatch.favEvent;
  if (patch.handedness !== undefined) cloudPatch.handedness = localPatch.handedness;
  if (patch.avatar !== undefined) cloudPatch.avatar = localPatch.avatar;
  if (patch.cover !== undefined) cloudPatch.cover = localPatch.coverUrl;
  if (patch.leaderboardOptIn !== undefined) cloudPatch.leaderboardOptIn = Boolean(patch.leaderboardOptIn);

  await fb.fns.updateDoc(fb.fns.doc(fb.db, 'users', user.uid), cloudPatch);
  if (cleanName && fb.fns.updateProfile) {
    await fb.fns.updateProfile(user, { displayName: cleanName }).catch(() => {});
  }
  return { synced: true };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Vẽ thẻ Profile PNG 1000x540 để người dùng tải về chia sẻ.
 */
export async function generateProfileCardBlob(profile) {
  const W = 1000;
  const H = 540;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Nền tối công nghệ cao
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#070b12');
  bg.addColorStop(0.55, '#0e1726');
  bg.addColorStop(1, '#091420');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Vòng sáng accent
  const glow1 = ctx.createRadialGradient(180, 120, 20, 180, 120, 340);
  glow1.addColorStop(0, 'rgba(0, 229, 163, 0.25)');
  glow1.addColorStop(1, 'rgba(0, 229, 163, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(860, 420, 20, 860, 420, 320);
  glow2.addColorStop(0, 'rgba(0, 184, 255, 0.22)');
  glow2.addColorStop(1, 'rgba(0, 184, 255, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Viền kiếm đạo tối giản & đường cắt katana trang trí
  drawRoundedRect(ctx, 20, 20, W - 40, H - 40, 20);
  ctx.fillStyle = 'rgba(11, 16, 26, 0.85)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(0, 229, 163, 0.58)';
  ctx.stroke();

  // Đường lưỡi kiếm chéo góc phải trên -> trái dưới
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 229, 163, 0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W - 220, 20);
  ctx.lineTo(W - 20, 220);
  ctx.moveTo(W - 180, 20);
  ctx.lineTo(W - 20, 180);
  ctx.stroke();
  ctx.restore();

  // Avatar tròn
  const ax = 128;
  const ay = 148;
  const ar = 66;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  let drewAvatar = false;
  if (profile.avatar) {
    try {
      const img = await loadImage(profile.avatar);
      ctx.drawImage(img, ax - ar, ay - ar, ar * 2, ar * 2);
      drewAvatar = true;
    } catch {
      drewAvatar = false;
    }
  }
  if (!drewAvatar) {
    const ag = ctx.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar);
    ag.addColorStop(0, '#00e5a3');
    ag.addColorStop(1, '#00b8ff');
    ctx.fillStyle = ag;
    ctx.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
    ctx.fillStyle = '#051310';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((profile.displayName || 'HK').slice(0, 2).toUpperCase(), ax, ay);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(ax, ay, ar + 3, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#00e5a3';
  ctx.stroke();

  // Tên & thông tin chính
  const sp = profile.swordPoints ?? 0;
  const tier = getRankTier(sp);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#eef4fb';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(profile.displayName || 'HùngKanji', 224, 124);

  ctx.fillStyle = tier.color;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${tier.icon} ${tier.name}  •  ⚔ ${sp} Điểm Kiếm  •  ELO ${profile.elo ?? 1000}`, 224, 162);

  ctx.fillStyle = '#93a3b8';
  ctx.font = '19px sans-serif';
  const mottoLine = (profile.motto || profile.bio || 'Nhẫn nại từng bước xoay').slice(0, 58);
  ctx.fillText(`“${mottoLine}”`, 224, 198);

  // Brand tag góc phải
  ctx.textAlign = 'right';
  ctx.fillStyle = '#00e5a3';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('KANJICUBE STUDIO • HÙNGKANJI', W - 56, 72);
  ctx.fillStyle = '#93a3b8';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Lv.${profile.level ?? 1}  •  Thượng võ ${profile.trust ?? 100}%  •  Tay ${profile.handedness || 'Phải'}`, W - 56, 100);

  // 4 ô thông số chính
  const ev = getEvent(profile.favEvent || '333');
  const favBest = profile.bests?.[ev.id] || {};
  const boxes = [
    { label: 'Phương pháp & Mục tiêu', val: `${profile.method || 'CFOP'} • ${profile.sub || 'Sub-15'}` },
    { label: 'Cube & setup', val: (profile.mainCube || '3x3 Speedcube').slice(0, 22) },
    { label: `PB Single (${ev.short})`, val: favBest.bestSingle ? formatTime(favBest.bestSingle, 2) : '—' },
    { label: `PB Ao5 (${ev.short})`, val: favBest.bestAo5 ? formatTime(favBest.bestAo5, 2) : '—' }
  ];

  const boxW = 216;
  const boxH = 112;
  const gap = 16;
  const startX = 56;
  const startY = 268;
  boxes.forEach((b, i) => {
    const bx = startX + i * (boxW + gap);
    drawRoundedRect(ctx, bx, startY, boxW, boxH, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#93a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText(b.label, bx + 16, startY + 34);

    ctx.fillStyle = '#eef4fb';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(b.val, bx + 16, startY + 78);
  });

  // Footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#93a3b8';
  ctx.font = '16px sans-serif';
  ctx.fillText(`Thắng/Thua: ${profile.wins ?? 0}W - ${profile.losses ?? 0}L  •  Chuỗi tốt nhất: ${profile.bestStreak ?? 0}`, 56, 466);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#00b8ff';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('Speedcubing Pro Platform • VN', W - 56, 466);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export async function downloadProfileCardPng(profile) {
  const blob = await generateProfileCardBlob(profile);
  if (!blob) throw new Error('Không tạo được ảnh thẻ Profile');
  const safeName = (profile.displayName || 'cubercard').replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadFile(`kanjicube-${safeName}.png`, blob, 'image/png');
}
