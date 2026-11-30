// Tiện ích định dạng thời gian, ID, tải file, bảo mật HTML

export function formatTime(ms, precision = 2) {
  if (ms === Infinity || ms === 'DNF') return 'DNF';
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
  const neg = ms < 0;
  const abs = Math.abs(ms);

  if (precision === 3) {
    const totalMs = Math.round(abs);
    const remMs = totalMs % 1000;
    const totalSec = Math.floor(totalMs / 1000);
    const sec = totalSec % 60;
    const min = Math.floor(totalSec / 60);
    const msStr = String(remMs).padStart(3, '0');
    const out = min > 0
      ? `${min}:${String(sec).padStart(2, '0')}.${msStr}`
      : `${sec}.${msStr}`;
    return neg ? `-${out}` : out;
  }

  const totalCs = Math.round(abs / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  const csStr = String(cs).padStart(2, '0');
  const out = min > 0
    ? `${min}:${String(sec).padStart(2, '0')}.${csStr}`
    : `${sec}.${csStr}`;
  return neg ? `-${out}` : out;
}

export function formatSolveTime(solve, precision = 2) {
  if (!solve) return '—';
  if (solve.penalty === 'DNF') return 'DNF';
  const ms = solve.time + (solve.penalty === '+2' ? 2000 : 0);
  return formatTime(ms, precision) + (solve.penalty === '+2' ? '+' : '');
}

export function effectiveTime(solve) {
  if (!solve || solve.penalty === 'DNF') return Infinity;
  return solve.time + (solve.penalty === '+2' ? 2000 : 0);
}

export function parseTimeInput(str) {
  const s = String(str || '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'dnf') return { time: 0, penalty: 'DNF' };
  const hasPlus = s.endsWith('+');
  const clean = hasPlus ? s.slice(0, -1).trim() : s;
  let ms = 0;
  if (clean.includes(':')) {
    const parts = clean.split(':');
    if (parts.length !== 2) return null;
    const m = Number(parts[0]);
    const sec = Number(parts[1]);
    if (!Number.isFinite(m) || !Number.isFinite(sec) || m < 0 || sec < 0) return null;
    ms = Math.round((m * 60 + sec) * 1000);
  } else {
    const val = Number(clean);
    if (!Number.isFinite(val) || val <= 0) return null;
    // Nếu không có dấu chấm và >= 100 thì hiểu là định dạng csTimer (1234 -> 12.34s)
    ms = clean.includes('.') || val < 100 ? Math.round(val * 1000) : Math.round(val * 10);
  }
  return { time: ms, penalty: hasPlus ? '+2' : 'OK' };
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function debounce(fn, wait = 200) {
  let timer = null;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadFile(filename, content, mime = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
