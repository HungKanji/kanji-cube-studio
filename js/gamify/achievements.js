import { ACHIEVEMENTS } from '../data/achievements.js';
import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { bus } from '../core/bus.js';
import { toast } from '../core/ui.js';
import { effectiveTime } from '../core/utils.js';
import { addXP } from './xp.js';

export function unlockAchievement(id) {
  const g = store.get().gamify;
  const map = { ...(g.unlockedAchievements || {}) };
  if (map[id]) return false;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return false;
  map[id] = Date.now();
  store.update({ gamify: { unlockedAchievements: map } });
  toast(`🏆 Thành tựu mới: ${ach.icon} ${ach.name} (+${ach.xp} XP)`, 'success', 3800);
  addXP(ach.xp, ach.name);
  return true;
}

export function evaluateGradeAchievements() {
  const sp = store.get().gamify?.swordPoints || 0;
  if (sp >= 135) unlockAchievement('grade_1kyu');
  if (sp >= 190) unlockAchievement('grade_shodan');
  if (sp >= 480) unlockAchievement('grade_kensei');
}

export async function evaluateSolveAchievements() {
  const solves = await db.getAll('solves');
  const count = solves.length;
  if (count >= 1) unlockAchievement('first_solve');
  if (count >= 10) unlockAchievement('solves_10');
  if (count >= 100) unlockAchievement('solves_100');
  if (count >= 500) unlockAchievement('solves_500');
  if (count >= 1000) unlockAchievement('solves_1000');
  if (count >= 10000) unlockAchievement('solves_10000');

  const eventsSet = new Set(solves.map((s) => s.event));
  if (eventsSet.size >= 3) unlockAchievement('multi_event');

  const s333 = solves.filter((s) => s.event === '333' && s.penalty !== 'DNF');
  const best333 = s333.length ? Math.min(...s333.map((s) => effectiveTime(s))) : Infinity;
  if (best333 < 60000) unlockAchievement('sub_60');
  if (best333 < 30000) unlockAchievement('sub_30');
  if (best333 < 20000) unlockAchievement('sub_20');
  if (best333 < 15000) unlockAchievement('sub_15');
  if (best333 < 10000) unlockAchievement('sub_10');
  if (best333 < 7000) unlockAchievement('sub_7');

  const days = new Set(solves.map((s) => new Date(s.createdAt).toISOString().slice(0, 10)));
  let streak = 0;
  const d = new Date();
  while (days.has(d.toISOString().slice(0, 10))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  if (streak >= 7) unlockAchievement('streak_7');
  if (streak >= 30) unlockAchievement('streak_30');
}

export function evaluateAlgAchievements() {
  const status = store.get().algStatus || {};
  const keys = Object.keys(status).filter((k) => status[k] === 'learned');
  const pllCount = keys.filter((k) => k.startsWith('pll:')).length;
  const ollCount = keys.filter((k) => k.startsWith('oll:')).length;
  const f2lCount = keys.filter((k) => k.startsWith('f2l:')).length;
  if (pllCount >= 21) unlockAchievement('pll_master');
  if (ollCount >= 57) unlockAchievement('oll_master');
  if (f2lCount >= 41) unlockAchievement('f2l_master');
  if (pllCount >= 21 && ollCount >= 57 && f2lCount >= 41) unlockAchievement('cfop_full');
}

export function initGamifyHooks() {
  bus.on('solve:recorded', async (solve) => {
    addXP(2, 'Solve');
    await evaluateSolveAchievements();
    if (solve && solve.isPB) addXP(20, 'PB mới');
  });
  bus.on('pllAttack:finished', (entry) => {
    addXP(10, 'PLL Attack');
    unlockAchievement('pll_attack_done');
    if (entry && entry.total < 60000) unlockAchievement('pll_attack_60');
    if (entry && entry.total < 45000) unlockAchievement('pll_attack_45');
    if (entry && entry.total < 30000) unlockAchievement('pll_attack_30');
  });
  bus.on('bot:finished', ({ won }) => {
    if (won) {
      addXP(15, 'Thắng đấu tập Bot 3D');
      unlockAchievement('bot_first_win');
      const g = store.get().gamify;
      if ((g.aiWins || 0) >= 10) unlockAchievement('bot_10_wins');
      if ((g.aiStreak || 0) >= 5) unlockAchievement('bot_streak_5');
    }
    evaluateGradeAchievements();
  });
  bus.on('gamify:updated', () => {
    evaluateGradeAchievements();
  });
  bus.on('alg:learned', () => {
    evaluateAlgAchievements();
  });
}
