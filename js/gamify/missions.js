import { MISSION_POOL } from '../data/missions.js';
import { store } from '../core/store.js';
import { todayKey } from '../core/utils.js';
import { bus } from '../core/bus.js';
import { toast } from '../core/ui.js';
import { addXP } from './xp.js';

export function getDailyMissions() {
  const today = todayKey();
  const saved = store.get().gamify?.dailyMissions;
  if (saved && saved.date === today && Array.isArray(saved.items) && saved.items.length === 3) {
    return saved;
  }
  const pool = MISSION_POOL.slice().sort(() => Math.random() - 0.5).slice(0, 3);
  const next = {
    date: today,
    items: pool.map((m) => ({ ...m, progress: 0, claimed: false }))
  };
  store.update({ gamify: { dailyMissions: next } });
  return next;
}

function advanceMission(type, amount = 1) {
  const dm = getDailyMissions();
  let changed = false;
  const items = dm.items.map((m) => {
    if (m.type !== type || m.claimed) return m;
    const prog = Math.min(m.target, (m.progress || 0) + amount);
    changed = true;
    if (prog >= m.target && !m.claimed) {
      toast(`✅ Hoàn thành nhiệm vụ: ${m.title} (+${m.xp} XP)`, 'success', 3200);
      addXP(m.xp, 'Nhiệm vụ ngày');
      return { ...m, progress: prog, claimed: true };
    }
    return { ...m, progress: prog };
  });
  if (changed) {
    store.update({ gamify: { dailyMissions: { date: dm.date, items } } });
    bus.emit('missions:updated', items);
  }
}

export function initMissionHooks() {
  bus.on('solve:recorded', (solve) => {
    advanceMission('solve', 1);
    if (solve && solve.event === '333') advanceMission('solve333', 1);
  });
  bus.on('pllAttack:finished', () => advanceMission('pll_attack', 1));
  bus.on('bot:finished', ({ won }) => { if (won) advanceMission('bot_win', 1); });
  bus.on('alg:learned', () => advanceMission('alg_learn', 1));
}
