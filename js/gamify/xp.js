import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { toast } from '../core/ui.js';

export function xpForLevel(level) {
  return 120 + 40 * (Math.max(1, level) - 1);
}

export function addXP(amount, reason = '') {
  if (!amount || amount <= 0) return;
  const g = { ...store.get().gamify };
  let xp = (g.xp || 0) + amount;
  let lv = g.level || 1;
  let leveledUp = false;
  while (xp >= xpForLevel(lv)) {
    xp -= xpForLevel(lv);
    lv++;
    leveledUp = true;
  }
  store.update({ gamify: { xp, level: lv } });
  if (leveledUp) {
    toast(`🎉 Lên cấp ${lv}! ${reason ? `(${reason})` : ''}`, 'success', 3500);
  }
  bus.emit('gamify:updated', store.get().gamify);
}

export function addSwordPoints(delta) {
  const g = store.get().gamify;
  const next = Math.max(0, (g.swordPoints || 0) + delta);
  store.update({ gamify: { swordPoints: next } });
  bus.emit('gamify:updated', store.get().gamify);
  return next;
}

export function redeemPromoCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { ok: false, message: 'Vui lòng nhập mã' };
  const g = store.get().gamify;
  const redeemed = g.redeemedCodes || [];
  if (redeemed.includes(code)) {
    return { ok: false, message: 'Mã này đã được kích hoạt trước đó' };
  }
  if (code === 'HUNGKANJI') {
    const unlockedAchievements = { ...(g.unlockedAchievements || {}), kanji_vip: Date.now() };
    const unlockedBadges = Array.from(new Set([...(g.unlockedBadges || []), 'HùngKanji VIP 🗡️']));
    const unlockedWallpapers = Array.from(new Set([...(g.unlockedWallpapers || []), 'sao-blade']));
    store.update({
      gamify: {
        redeemedCodes: [...redeemed, code],
        unlockedAchievements,
        unlockedBadges,
        unlockedWallpapers
      }
    });
    addXP(100, 'Mã HUNGKANJI');
    return { ok: true, message: 'Đã mở khoá huy hiệu HùngKanji VIP + Hình nền Cyber Blade + 100 XP!' };
  }
  if (code === 'KENDO333') {
    store.update({
      gamify: {
        redeemedCodes: [...redeemed, code],
        unlockedBadges: Array.from(new Set([...(g.unlockedBadges || []), 'Kiếm Đạo Speedcuber ⛩️']))
      }
    });
    addXP(60, 'Mã KENDO333');
    return { ok: true, message: 'Đã mở khoá huy hiệu Kiếm Đạo Speedcuber + 60 XP!' };
  }
  return { ok: false, message: 'Mã không hợp lệ (Thử: HUNGKANJI hoặc KENDO333)' };
}
