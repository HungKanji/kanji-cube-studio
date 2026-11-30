// Hệ thống Đẳng cấp Kiếm đạo (10 bậc Kyū / Dan) & ELO K=32
export const KENDO_GRADES = [
  { id: '6kyu', name: '6 Kyū', min: 0, max: 11, color: '#94a3b8', icon: '🪵' },
  { id: '5kyu', name: '5 Kyū', min: 12, max: 29, color: '#cbd5e1', icon: '🪵' },
  { id: '4kyu', name: '4 Kyū', min: 30, max: 54, color: '#60a5fa', icon: '🪵' },
  { id: '3kyu', name: '3 Kyū', min: 55, max: 89, color: '#38bdf8', icon: '🪵' },
  { id: '2kyu', name: '2 Kyū', min: 90, max: 134, color: '#2dd4bf', icon: '🪵' },
  { id: '1kyu', name: '1 Kyū', min: 135, max: 189, color: '#34d399', icon: '🪵' },
  { id: '1dan', name: 'Shodan · 1 Dan', min: 190, max: 259, color: '#fbbf24', icon: '🗡' },
  { id: '2dan', name: 'Nidan · 2 Dan', min: 260, max: 349, color: '#f97316', icon: '🗡' },
  { id: '3dan', name: 'Sandan · 3 Dan', min: 350, max: 479, color: '#f43f5e', icon: '🗡' },
  { id: 'kensei', name: 'Kiếm Thánh HùngKanji', min: 480, max: Infinity, color: '#00e5a3', icon: '⛩' }
];

export function getRankInfo(points = 0) {
  const pts = Math.max(0, Math.floor(points));
  let idx = 0;
  for (let i = 0; i < KENDO_GRADES.length; i++) {
    if (pts >= KENDO_GRADES[i].min) idx = i;
  }
  const tier = KENDO_GRADES[idx];
  const nextTier = KENDO_GRADES[idx + 1] || null;
  const progress = nextTier
    ? Math.min(100, Math.round(((pts - tier.min) / (nextTier.min - tier.min)) * 100))
    : 100;

  return {
    tier,
    nextTier,
    fullName: tier.name,
    swordPoints: pts,
    progress,
    neededForNext: nextTier ? Math.max(0, nextTier.min - pts) : 0
  };
}

export function calcEloUpdate(myElo, oppAvgElo, score /* 1 win, 0.5 draw, 0 loss */, k = 32) {
  const expected = 1 / (1 + Math.pow(10, (oppAvgElo - myElo) / 400));
  return Math.round(myElo + k * (score - expected));
}

export function getCurrentSeasonInfo() {
  const msPerSeason = 30 * 24 * 60 * 60 * 1000;
  const epoch = new Date('2026-01-01T00:00:00Z').getTime();
  const now = Date.now();
  const elapsed = Math.max(0, now - epoch);
  const seasonNum = Math.floor(elapsed / msPerSeason) + 1;
  const remMs = msPerSeason - (elapsed % msPerSeason);
  const days = Math.floor(remMs / (24 * 60 * 60 * 1000));
  const hours = Math.floor((remMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return {
    season: seasonNum,
    daysLeft: days,
    hoursLeft: hours,
    label: `Kỳ thăng đẳng ${seasonNum} • còn ${days} ngày ${hours} giờ`
  };
}
