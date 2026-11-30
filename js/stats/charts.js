// Vẽ biểu đồ Chart.js & Heatmap luyện tập hàng ngày
import { effectiveTime, formatTime } from '../core/utils.js';
import { rollingAverages } from './stats.js';
import { getEvent } from '../data/events.js';

const chartRegistry = new WeakMap();

function getThemeColors() {
  const cs = getComputedStyle(document.body);
  const rootCs = getComputedStyle(document.documentElement);
  return {
    text: cs.getPropertyValue('--text').trim() || '#eef4fb',
    muted: cs.getPropertyValue('--muted').trim() || '#93a3b8',
    border: cs.getPropertyValue('--border').trim() || 'rgba(255,255,255,0.12)',
    accent: rootCs.getPropertyValue('--accent').trim() || '#00e5a3',
    accent2: rootCs.getPropertyValue('--accent-2').trim() || '#00b8ff',
    amber: cs.getPropertyValue('--amber').trim() || '#f0b429',
    green: cs.getPropertyValue('--green').trim() || '#3fb950',
    red: cs.getPropertyValue('--red').trim() || '#f85149'
  };
}

export function destroyChart(canvas) {
  if (!canvas) return;
  const existing = chartRegistry.get(canvas);
  if (existing) {
    try {
      existing.destroy();
    } catch {
      // Bỏ qua lỗi khi huỷ chart cũ
    }
    chartRegistry.delete(canvas);
  }
}

function createChart(canvas, config) {
  if (!canvas || typeof window === 'undefined' || !window.Chart) return null;
  destroyChart(canvas);
  const instance = new window.Chart(canvas, config);
  chartRegistry.set(canvas, instance);
  return instance;
}

/**
 * Biểu đồ đường xu hướng: Single + Ao5 + Ao12
 */
export function renderTrendChart(canvas, solves, opts = {}) {
  const list = Array.isArray(solves) ? solves : [];
  const theme = getThemeColors();
  const precision = opts.precision ?? 2;

  const labels = list.map((_, i) => `#${i + 1}`);
  const singleData = list.map((s) => {
    const t = effectiveTime(s);
    return t === Infinity ? null : Number((t / 1000).toFixed(3));
  });
  const ao5Data = rollingAverages(list, 5).map((v) =>
    v === null || v === Infinity ? null : Number((v / 1000).toFixed(3))
  );
  const ao12Data = rollingAverages(list, 12).map((v) =>
    v === null || v === Infinity ? null : Number((v / 1000).toFixed(3))
  );

  return createChart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Lượt đơn (Single)',
          data: singleData,
          borderColor: theme.accent2,
          backgroundColor: 'rgba(0, 184, 255, 0.14)',
          borderWidth: 1.8,
          pointRadius: list.length > 80 ? 0 : 2.5,
          tension: 0.18,
          spanGaps: false
        },
        {
          label: 'Ao5',
          data: ao5Data,
          borderColor: theme.accent,
          borderWidth: 2.2,
          pointRadius: 0,
          tension: 0.25,
          spanGaps: false
        },
        {
          label: 'Ao12',
          data: ao12Data,
          borderColor: theme.amber,
          borderWidth: 2.2,
          pointRadius: 0,
          tension: 0.25,
          spanGaps: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: theme.text, boxWidth: 12 } },
        tooltip: {
          callbacks: {
            label(ctx) {
              if (ctx.raw === null || ctx.raw === undefined) return `${ctx.dataset.label}: DNF / —`;
              return `${ctx.dataset.label}: ${formatTime(ctx.raw * 1000, precision)}`;
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { color: theme.muted, maxTicksLimit: 10 },
          grid: { color: theme.border }
        },
        y: {
          ticks: {
            color: theme.muted,
            callback: (val) => `${Number(val).toFixed(1)}s`
          },
          grid: { color: theme.border }
        }
      }
    }
  });
}

/**
 * Biểu đồ Histogram phân bố thời gian giải
 */
export function renderHistogramChart(canvas, solves) {
  const list = Array.isArray(solves) ? solves : [];
  const theme = getThemeColors();
  const timesSec = list
    .map(effectiveTime)
    .filter((t) => t !== Infinity && Number.isFinite(t))
    .map((t) => t / 1000);

  let labels = [];
  let counts = [];

  if (timesSec.length > 0) {
    const min = Math.min(...timesSec);
    const max = Math.max(...timesSec);
    const span = Math.max(0.5, max - min);
    const steps = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60];
    let step = steps.find((s) => span / s <= 12) || 60;
    if (timesSec.length <= 3) step = Math.max(0.5, step);

    const start = Math.floor(min / step) * step;
    const end = Math.ceil((max + 0.0001) / step) * step;
    const binCount = Math.max(1, Math.min(18, Math.round((end - start) / step)));

    counts = new Array(binCount).fill(0);
    labels = [];
    for (let i = 0; i < binCount; i++) {
      const a = start + i * step;
      const b = a + step;
      labels.push(`${a.toFixed(step < 1 ? 2 : 1)}–${b.toFixed(step < 1 ? 2 : 1)}s`);
    }
    for (const v of timesSec) {
      let idx = Math.floor((v - start) / step);
      if (idx < 0) idx = 0;
      if (idx >= binCount) idx = binCount - 1;
      counts[idx]++;
    }
  } else {
    labels = ['Chưa có dữ liệu'];
    counts = [0];
  }

  return createChart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Số lượt giải',
          data: counts,
          backgroundColor: theme.accent,
          borderRadius: 6,
          maxBarThickness: 38
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          ticks: { color: theme.muted, maxRotation: 35, minRotation: 0 },
          grid: { display: false }
        },
        y: {
          beginAtZero: true,
          ticks: { color: theme.muted, precision: 0 },
          grid: { color: theme.border }
        }
      }
    }
  });
}

const PALETTE = [
  '#00e5a3', '#00b8ff', '#f0b429', '#a78bfa', '#f85149',
  '#3fb950', '#fb7185', '#38bdf8', '#f97316', '#e879f9'
];

/**
 * Biểu đồ tròn phân bố số lượt theo nội dung (Event)
 */
export function renderEventDistributionChart(canvas, solves) {
  const list = Array.isArray(solves) ? solves : [];
  const theme = getThemeColors();
  const countsMap = new Map();
  for (const s of list) {
    const evId = s.event || '333';
    countsMap.set(evId, (countsMap.get(evId) || 0) + 1);
  }
  const entries = [...countsMap.entries()].sort((a, b) => b[1] - a[1]);
  const labels = entries.length
    ? entries.map(([id]) => getEvent(id).short || id)
    : ['Trống'];
  const data = entries.length ? entries.map(([, c]) => c) : [1];
  const colors = entries.length
    ? entries.map((_, i) => PALETTE[i % PALETTE.length])
    : ['rgba(255,255,255,0.08)'];

  return createChart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'right',
          labels: { color: theme.text, boxWidth: 12, font: { size: 11 } }
        }
      }
    }
  });
}

/**
 * Biểu đồ tròn Thắng / Thua / Hoà cho 1v1, 2v2 & Bot AI
 */
export function renderMatchWLDChart(canvas, { wins = 0, losses = 0, draws = 0 } = {}) {
  const theme = getThemeColors();
  const total = wins + losses + draws;
  return createChart(canvas, {
    type: 'doughnut',
    data: {
      labels: total > 0 ? ['Thắng', 'Thua', 'Hoà'] : ['Chưa có trận'],
      datasets: [
        {
          data: total > 0 ? [wins, losses, draws] : [1],
          backgroundColor: total > 0
            ? [theme.green, theme.red, theme.amber]
            : ['rgba(255,255,255,0.08)'],
          borderWidth: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { color: theme.text, boxWidth: 12 }
        }
      }
    }
  });
}

function localDateKey(ts) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Heatmap luyện tập kiểu GitHub (mặc định 26 tuần gần nhất)
 */
export function renderHeatmap(container, solves, opts = {}) {
  if (!container) return;
  const weeks = opts.weeks || 26;
  const list = Array.isArray(solves) ? solves : [];

  const counts = new Map();
  let maxDayCount = 0;
  for (const s of list) {
    if (!s.createdAt) continue;
    const key = localDateKey(s.createdAt);
    const next = (counts.get(key) || 0) + 1;
    counts.set(key, next);
    if (next > maxDayCount) maxDayCount = next;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Căn lùi về Chủ nhật đầu tiên của cửa sổ weeks tuần
  const totalDays = weeks * 7;
  const start = new Date(today);
  start.setDate(today.getDate() - (totalDays - 1) - today.getDay());

  const grid = document.createElement('div');
  grid.className = 'heatmap-grid';
  grid.style.gridAutoFlow = 'column';

  const endMs = today.getTime();
  const cursor = new Date(start);
  while (cursor.getTime() <= endMs) {
    const key = localDateKey(cursor.getTime());
    const c = counts.get(key) || 0;
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell';
    let alpha = 0;
    if (c > 0) {
      const ratio = maxDayCount > 1 ? c / maxDayCount : 1;
      if (ratio <= 0.25) alpha = 0.28;
      else if (ratio <= 0.5) alpha = 0.5;
      else if (ratio <= 0.75) alpha = 0.75;
      else alpha = 0.96;
      cell.style.background = `color-mix(in srgb, var(--accent) ${Math.round(alpha * 100)}%, transparent)`;
    }
    cell.title = `${key}: ${c} lượt giải`;
    grid.appendChild(cell);
    cursor.setDate(cursor.getDate() + 1);
  }

  container.innerHTML = '';
  container.appendChild(grid);

  const legend = document.createElement('div');
  legend.className = 'muted';
  legend.style.cssText = 'display:flex;align-items:center;justify-content:space-between;font-size:0.75rem;margin-top:6px;gap:8px;flex-wrap:wrap;';
  legend.innerHTML = `
    <span>${counts.size} ngày có luyện tập trong ${weeks} tuần qua</span>
    <span style="display:inline-flex;align-items:center;gap:4px;">
      Ít
      <span class="heatmap-cell" style="display:inline-block;"></span>
      <span class="heatmap-cell" style="display:inline-block;background:color-mix(in srgb, var(--accent) 30%, transparent);"></span>
      <span class="heatmap-cell" style="display:inline-block;background:color-mix(in srgb, var(--accent) 55%, transparent);"></span>
      <span class="heatmap-cell" style="display:inline-block;background:color-mix(in srgb, var(--accent) 80%, transparent);"></span>
      <span class="heatmap-cell" style="display:inline-block;background:var(--accent);"></span>
      Nhiều
    </span>
  `;
  container.appendChild(legend);
}
