// Trang Thống kê & Nhập/Xuất dữ liệu (#/stats)
import { db } from '../core/db.js';
import { store } from '../core/store.js';
import { EVENTS, getEvent } from '../data/events.js';
import {
  escapeHtml,
  formatTime,
  formatSolveTime,
  downloadFile
} from '../core/utils.js';
import { toast, confirmDialog } from '../core/ui.js';
import { computeStats } from '../stats/stats.js';
import {
  renderTrendChart,
  renderHistogramChart,
  renderEventDistributionChart,
  renderMatchWLDChart,
  renderHeatmap,
  destroyChart
} from '../stats/charts.js';
import {
  exportAppJSON,
  importAppJSON,
  exportCSV,
  importCsTimerToDB
} from '../stats/import-export.js';
import { openSolveDetailModal } from '../timer/timer-view.js';
import { openShareCardModal } from '../timer/share-card.js';

function formatUsageTime(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h} giờ ${m} phút`;
  if (m > 0) return `${m} phút ${rem}s`;
  return `${rem} giây`;
}

export default {
  async mount(el) {
    let allSolves = [];
    let allSessions = [];
    let matchHistory = [];
    let activeTab = 'overview'; // 'overview' | 'history'
    let selectedEvent = 'ALL';
    let selectedSessionId = 'ALL';
    let timeRange = 'ALL'; // 'ALL' | 'TODAY' | '7D' | '30D'
    let penaltyFilter = 'ALL';
    let searchQuery = '';
    let historyPage = 1;
    const PAGE_SIZE = 50;

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h2 style="margin:0;">Thống Kê &amp; Phân Tích</h2>
            <div class="muted" style="font-size:0.84rem;">Theo dõi tiến độ WCA, sơ đồ xu hướng, heatmap luyện tập và sao lưu dữ liệu</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button id="stExpJsonBtn" type="button" class="btn btn-sm btn-primary">⬇ Xuất JSON</button>
            <button id="stExpCsvBtn" type="button" class="btn btn-sm">⬇ Xuất CSV</button>
            <label class="btn btn-sm" style="cursor:pointer;">
              ⬆ Nhập JSON App
              <input id="stImpJsonInp" type="file" accept=".json,application/json" class="hidden">
            </label>
            <label class="btn btn-sm" style="cursor:pointer;">
              ⬆ Nhập csTimer
              <input id="stImpCsInp" type="file" accept=".json,.txt,application/json,text/plain" class="hidden">
            </label>
          </div>
        </div>

        <div class="tabs-bar" style="margin-bottom:10px;">
          <button type="button" class="tab-chip active" data-tab="overview">📊 Tổng quan &amp; Sơ đồ</button>
          <button type="button" class="tab-chip" data-tab="history">📜 Lịch sử lượt giải</button>
        </div>

        <div id="stEventPills" class="tabs-bar" style="margin-bottom:10px;"></div>
        <div id="stRangePills" class="tabs-bar" style="margin-bottom:0;align-items:center;">
          <span class="muted" style="font-size:0.8rem;margin-right:4px;">Khoảng thời gian:</span>
          <button type="button" class="tab-chip active" data-range="ALL">Tất cả</button>
          <button type="button" class="tab-chip" data-range="TODAY">Hôm nay</button>
          <button type="button" class="tab-chip" data-range="7D">7 ngày</button>
          <button type="button" class="tab-chip" data-range="30D">30 ngày</button>
        </div>
      </div>

      <div id="stOverviewPane"></div>
      <div id="stHistoryPane" class="hidden"></div>
    `;

    const pillsEl = el.querySelector('#stEventPills');
    const rangePillsEl = el.querySelector('#stRangePills');
    const overviewPane = el.querySelector('#stOverviewPane');
    const historyPane = el.querySelector('#stHistoryPane');

    function destroyAllCharts() {
      el.querySelectorAll('canvas').forEach((c) => destroyChart(c));
    }

    async function loadData() {
      const [solves, sessions, matches] = await Promise.all([
        db.getAll('solves'),
        db.getAll('sessions'),
        db.getKV('matchHistory', [])
      ]);
      allSolves = solves.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      allSessions = sessions;
      matchHistory = Array.isArray(matches) ? matches : [];
    }

    function getRangeCutoffMs(range) {
      if (range === 'TODAY') {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        return start.getTime();
      }
      if (range === '7D') return Date.now() - 7 * 24 * 60 * 60 * 1000;
      if (range === '30D') return Date.now() - 30 * 24 * 60 * 60 * 1000;
      return null;
    }

    function getFilteredSolves() {
      const cutoff = getRangeCutoffMs(timeRange);
      return allSolves.filter((s) => {
        if (selectedEvent !== 'ALL' && (s.event || '333') !== selectedEvent) return false;
        if (selectedSessionId !== 'ALL' && s.sessionId !== selectedSessionId) return false;
        if (cutoff !== null && (!Number.isFinite(s.createdAt) || s.createdAt < cutoff)) return false;
        return true;
      });
    }

    function renderEventPills() {
      const presentEvents = new Set(allSolves.map((s) => s.event || '333'));
      const baseEvents = ['333', '222', '444', '555', '333oh', 'pyram', 'skewb', 'minx', 'clock', 'sq1'];
      const orderedIds = [...new Set([...baseEvents, ...presentEvents])].filter(
        (id) => baseEvents.includes(id) || presentEvents.has(id)
      );

      pillsEl.innerHTML = [
        `<button type="button" class="tab-chip ${selectedEvent === 'ALL' ? 'active' : ''}" data-ev="ALL">Tất cả (${allSolves.length})</button>`,
        ...orderedIds.map((id) => {
          const ev = getEvent(id);
          const count = allSolves.filter((s) => (s.event || '333') === id).length;
          return `<button type="button" class="tab-chip ${selectedEvent === id ? 'active' : ''}" data-ev="${id}">${escapeHtml(ev.short)}${count ? ` (${count})` : ''}</button>`;
        })
      ].join('');

      pillsEl.querySelectorAll('[data-ev]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedEvent = btn.getAttribute('data-ev');
          selectedSessionId = 'ALL';
          historyPage = 1;
          renderEventPills();
          renderActiveTab();
        });
      });
    }

    function computeMatchSummary() {
      const g = store.get().gamify || {};
      let wins = Number(g.aiWins || 0);
      let losses = Number(g.aiLosses || 0);
      let draws = 0;

      // Cộng thêm lịch sử trận đấu online 1v1 / 2v2 / Bot nếu có
      for (const m of matchHistory) {
        const res = String(m?.result || m?.outcome || '').toLowerCase();
        if (res === 'win' || res === 'w') wins++;
        else if (res === 'loss' || res === 'lose' || res === 'l') losses++;
        else if (res === 'draw' || res === 'tie' || res === 'd') draws++;
      }
      return { wins, losses, draws, total: wins + losses + draws };
    }

    function renderOverview() {
      destroyAllCharts();
      const cfg = store.get();
      const precision = cfg.precision === 3 ? 3 : 2;
      const filtered = getFilteredSolves();
      const stats = computeStats(filtered);

      // Thống kê toàn cục cho các thẻ tổng quan
      const distinctEvents = new Set(allSolves.map((s) => s.event || '333')).size;
      const eventCounts = new Map();
      for (const s of allSolves) {
        const ev = s.event || '333';
        eventCounts.set(ev, (eventCounts.get(ev) || 0) + 1);
      }
      let topEventName = 'Chưa có';
      let topEventCount = 0;
      for (const [evId, c] of eventCounts.entries()) {
        if (c > topEventCount) {
          topEventCount = c;
          topEventName = `${getEvent(evId).short} (${c})`;
        }
      }

      const sessionsForEv = selectedEvent === 'ALL'
        ? allSessions
        : allSessions.filter((s) => s.event === selectedEvent);

      const matchSummary = computeMatchSummary();
      const fmt = (v) => (v === null || v === undefined ? '—' : formatTime(v, precision));

      overviewPane.innerHTML = `
        <div class="grid-3" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:14px;">
          <div class="card" style="margin-bottom:0;">
            <div class="muted" style="font-size:0.8rem;">⏱ Thời gian sử dụng</div>
            <div style="font-size:1.45rem;font-weight:800;margin-top:4px;color:var(--accent);">${escapeHtml(formatUsageTime(cfg.gamify?.usageSeconds || 0))}</div>
          </div>
          <div class="card" style="margin-bottom:0;">
            <div class="muted" style="font-size:0.8rem;">🧮 Tổng số lượt giải</div>
            <div style="font-size:1.45rem;font-weight:800;margin-top:4px;">${allSolves.length} <span class="muted" style="font-size:0.82rem;">(đang lọc: ${filtered.length})</span></div>
          </div>
          <div class="card" style="margin-bottom:0;">
            <div class="muted" style="font-size:0.8rem;">🧊 Số nội dung đã chơi</div>
            <div style="font-size:1.45rem;font-weight:800;margin-top:4px;">${distinctEvents} <span class="muted" style="font-size:0.82rem;">/ ${EVENTS.length}</span></div>
          </div>
          <div class="card" style="margin-bottom:0;">
            <div class="muted" style="font-size:0.8rem;">⭐ Nội dung chơi nhiều nhất</div>
            <div style="font-size:1.35rem;font-weight:800;margin-top:4px;color:var(--accent-2);">${escapeHtml(topEventName)}</div>
          </div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <h3>Bảng chỉ số chuẩn WCA</h3>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <select id="stSesFilter" class="input" style="width:auto;padding:5px 10px;font-size:0.84rem;">
                <option value="ALL">Tất cả các phiên (${sessionsForEv.length})</option>
                ${sessionsForEv.map((s) => `<option value="${s.id}" ${s.id === selectedSessionId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
              </select>
              <span class="badge badge-accent">Tỷ lệ đạt: ${stats.successRate.toFixed(1)}%</span>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Best</th>
                  <th>Worst</th>
                  <th>Mean</th>
                  <th>Median</th>
                  <th>StdDev</th>
                  <th>Mo3</th>
                  <th>Ao5</th>
                  <th>Ao12</th>
                  <th>Ao25</th>
                  <th>Ao50</th>
                  <th>Ao100</th>
                  <th>Ao1000</th>
                  <th>Best Mo3</th>
                  <th>Best Ao5</th>
                  <th>Best Ao12</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td class="mono" style="color:var(--accent);font-weight:700;">${escapeHtml(fmt(stats.best))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.worst))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.mean))}</td>
                  <td class="mono" style="font-weight:700;">${escapeHtml(fmt(stats.median))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.stdDev))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.mo3))}</td>
                  <td class="mono" style="font-weight:700;">${escapeHtml(fmt(stats.ao5))}</td>
                  <td class="mono" style="font-weight:700;">${escapeHtml(fmt(stats.ao12))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.ao25))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.ao50))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.ao100))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.ao1000))}</td>
                  <td class="mono">${escapeHtml(fmt(stats.bestMo3))}</td>
                  <td class="mono" style="color:var(--green);font-weight:700;">${escapeHtml(fmt(stats.bestAo5))}</td>
                  <td class="mono" style="color:var(--green);font-weight:700;">${escapeHtml(fmt(stats.bestAo12))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-title-row"><h3>📈 Xu hướng thời gian (Single / Ao5 / Ao12)</h3></div>
            <div style="height:260px;"><canvas id="stTrendCanvas"></canvas></div>
          </div>
          <div class="card">
            <div class="card-title-row"><h3>📊 Phân bố thời gian (Histogram)</h3></div>
            <div style="height:260px;"><canvas id="stHistCanvas"></canvas></div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-title-row"><h3>🍩 Phân bố theo nội dung</h3></div>
            <div style="height:230px;"><canvas id="stEventDistCanvas"></canvas></div>
          </div>
          <div class="card">
            <div class="card-title-row">
              <h3>⚔ Đấu 1v1 / 2v2 / Bot AI</h3>
              <span class="badge">Tổng: ${matchSummary.total} trận</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 180px;gap:12px;align-items:center;">
              <div style="height:200px;"><canvas id="stMatchCanvas"></canvas></div>
              <div style="display:flex;flex-direction:column;gap:8px;font-size:0.86rem;">
                <div class="stat-tile"><div class="stat-tile-label">Thắng</div><div class="stat-tile-val" style="color:var(--green);">${matchSummary.wins}</div></div>
                <div class="stat-tile"><div class="stat-tile-label">Thua</div><div class="stat-tile-val" style="color:var(--red);">${matchSummary.losses}</div></div>
                <div class="stat-tile"><div class="stat-tile-label">Hoà • Elo</div><div class="stat-tile-val">${matchSummary.draws} • ${cfg.gamify?.elo ?? 1000}</div></div>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <h3>🟩 Heatmap luyện tập hàng ngày</h3>
            <span class="muted" style="font-size:0.8rem;">26 tuần gần nhất (${filtered.length} lượt theo bộ lọc)</span>
          </div>
          <div id="stHeatmapHost"></div>
        </div>
      `;

      overviewPane.querySelector('#stSesFilter')?.addEventListener('change', (e) => {
        selectedSessionId = e.target.value;
        renderOverview();
      });

      renderTrendChart(overviewPane.querySelector('#stTrendCanvas'), filtered, { precision });
      renderHistogramChart(overviewPane.querySelector('#stHistCanvas'), filtered);
      renderEventDistributionChart(overviewPane.querySelector('#stEventDistCanvas'), allSolves);
      renderMatchWLDChart(overviewPane.querySelector('#stMatchCanvas'), matchSummary);
      renderHeatmap(overviewPane.querySelector('#stHeatmapHost'), filtered, { weeks: 26 });
    }

    function renderHistory() {
      const cfg = store.get();
      const precision = cfg.precision === 3 ? 3 : 2;
      const sessionsForEv = selectedEvent === 'ALL'
        ? allSessions
        : allSessions.filter((s) => s.event === selectedEvent);
      const sesMap = new Map(allSessions.map((s) => [s.id, s]));

      const q = searchQuery.trim().toLowerCase();
      const filtered = getFilteredSolves()
        .filter((s) => {
          if (penaltyFilter !== 'ALL' && (s.penalty || 'OK') !== penaltyFilter) return false;
          if (q) {
            const scr = (s.scramble || '').toLowerCase();
            const cmt = (s.comment || '').toLowerCase();
            if (!scr.includes(q) && !cmt.includes(q)) return false;
          }
          return true;
        })
        .slice()
        .reverse(); // Mới nhất trước

      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (historyPage > totalPages) historyPage = totalPages;
      const start = (historyPage - 1) * PAGE_SIZE;
      const pageItems = filtered.slice(start, start + PAGE_SIZE);

      historyPane.innerHTML = `
        <div class="card">
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <input id="stHistSearch" type="text" class="input" style="flex:1;min-width:200px;" placeholder="Tìm theo scramble hoặc ghi chú..." value="${escapeHtml(searchQuery)}">
            <select id="stHistSes" class="input" style="width:auto;min-width:160px;">
              <option value="ALL">Tất cả phiên</option>
              ${sessionsForEv.map((s) => `<option value="${s.id}" ${s.id === selectedSessionId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
            </select>
            <select id="stHistPen" class="input" style="width:auto;">
              <option value="ALL" ${penaltyFilter === 'ALL' ? 'selected' : ''}>Mọi penalty</option>
              <option value="OK" ${penaltyFilter === 'OK' ? 'selected' : ''}>OK</option>
              <option value="+2" ${penaltyFilter === '+2' ? 'selected' : ''}>+2</option>
              <option value="DNF" ${penaltyFilter === 'DNF' ? 'selected' : ''}>DNF</option>
            </select>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Thời gian</th>
                  <th>Nội dung</th>
                  <th>Phiên</th>
                  <th>Scramble</th>
                  <th>Ghi chú</th>
                  <th>Thời điểm</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="stHistBody">
                ${pageItems.length ? pageItems.map((s, idx) => {
                  const sesName = sesMap.get(s.sessionId)?.name || '—';
                  const ev = getEvent(s.event || '333');
                  const dt = s.createdAt ? new Date(s.createdAt).toLocaleString('vi-VN') : '—';
                  const penCls = s.penalty === 'DNF' ? 'color:var(--red)' : s.penalty === '+2' ? 'color:var(--amber)' : 'color:var(--accent)';
                  return `
                    <tr data-sid="${s.id}" style="cursor:pointer;">
                      <td class="mono muted">${filtered.length - (start + idx)}</td>
                      <td class="mono" style="font-weight:700;${penCls}">${escapeHtml(formatSolveTime(s, precision))}</td>
                      <td><span class="badge">${escapeHtml(ev.short)}</span></td>
                      <td>${escapeHtml(sesName)}</td>
                      <td class="mono muted" style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.scramble || '')}</td>
                      <td class="muted" style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.comment || '')}</td>
                      <td class="muted" style="font-size:0.78rem;white-space:nowrap;">${escapeHtml(dt)}</td>
                      <td style="white-space:nowrap;">
                        <div style="display:flex;gap:6px;justify-content:flex-end;">
                          <button type="button" class="btn btn-sm" data-share-id="${s.id}" title="Chia sẻ thẻ PNG">📤 Chia sẻ</button>
                          <button type="button" class="btn btn-sm btn-danger" data-del-id="${s.id}" title="Xoá lượt giải">✕</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="8" class="muted" style="text-align:center;padding:24px;">Không có lượt giải nào phù hợp bộ lọc.</td></tr>`}
              </tbody>
            </table>
          </div>

          ${totalPages > 1 ? `
            <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-top:12px;">
              <button id="stPrevPage" type="button" class="btn btn-sm" ${historyPage <= 1 ? 'disabled' : ''}>◀ Trước</button>
              <span class="muted" style="font-size:0.84rem;">Trang ${historyPage} / ${totalPages} (${filtered.length} lượt)</span>
              <button id="stNextPage" type="button" class="btn btn-sm" ${historyPage >= totalPages ? 'disabled' : ''}>Tiếp ▶</button>
            </div>
          ` : ''}
        </div>
      `;

      const searchInp = historyPane.querySelector('#stHistSearch');
      searchInp.addEventListener('input', () => {
        searchQuery = searchInp.value;
        historyPage = 1;
        renderHistory();
      });

      historyPane.querySelector('#stHistSes').addEventListener('change', (e) => {
        selectedSessionId = e.target.value;
        historyPage = 1;
        renderHistory();
      });

      historyPane.querySelector('#stHistPen').addEventListener('change', (e) => {
        penaltyFilter = e.target.value;
        historyPage = 1;
        renderHistory();
      });

      historyPane.querySelector('#stPrevPage')?.addEventListener('click', () => {
        if (historyPage > 1) { historyPage--; renderHistory(); }
      });
      historyPane.querySelector('#stNextPage')?.addEventListener('click', () => {
        if (historyPage < totalPages) { historyPage++; renderHistory(); }
      });

      historyPane.querySelectorAll('tr[data-sid]').forEach((tr) => {
        tr.addEventListener('click', async (e) => {
          const shareBtn = e.target.closest('[data-share-id]');
          const delBtn = e.target.closest('[data-del-id]');
          const sid = tr.getAttribute('data-sid');
          const solve = allSolves.find((x) => x.id === sid);
          if (!solve) return;

          if (shareBtn) {
            e.stopPropagation();
            openShareCardModal(solve, { precision });
            return;
          }

          if (delBtn) {
            e.stopPropagation();
            const ok = await confirmDialog('Xoá lượt giải này?', 'Xoá lượt giải');
            if (!ok) return;
            await db.delete('solves', sid);
            allSolves = allSolves.filter((x) => x.id !== sid);
            renderEventPills();
            renderHistory();
            toast('Đã xoá lượt giải', 'info', 1600);
            return;
          }

          openSolveDetailModal(solve, {
            sessions: allSessions,
            precision,
            onUpdate: async (updated) => {
              await db.put('solves', updated);
              renderHistory();
            },
            onDelete: async (target) => {
              await db.delete('solves', target.id);
              allSolves = allSolves.filter((x) => x.id !== target.id);
              renderEventPills();
              renderHistory();
            },
            onMoveSession: async (target, nextSesId) => {
              target.sessionId = nextSesId;
              await db.put('solves', target);
              renderHistory();
              toast('Đã chuyển phiên', 'success');
            }
          });
        });
      });
    }

    function renderActiveTab() {
      overviewPane.classList.toggle('hidden', activeTab !== 'overview');
      historyPane.classList.toggle('hidden', activeTab !== 'history');
      if (activeTab === 'overview') renderOverview();
      else renderHistory();
    }

    el.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        el.querySelectorAll('[data-tab]').forEach((b) =>
          b.classList.toggle('active', b.getAttribute('data-tab') === activeTab)
        );
        renderActiveTab();
      });
    });

    rangePillsEl.querySelectorAll('[data-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        timeRange = btn.getAttribute('data-range');
        historyPage = 1;
        rangePillsEl.querySelectorAll('[data-range]').forEach((b) =>
          b.classList.toggle('active', b.getAttribute('data-range') === timeRange)
        );
        renderActiveTab();
      });
    });

    // Xuất / Nhập dữ liệu
    el.querySelector('#stExpJsonBtn').addEventListener('click', async () => {
      try {
        const json = await exportAppJSON();
        downloadFile(`kanjicube-backup-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
        toast('Đã xuất file JSON toàn bộ dữ liệu', 'success');
      } catch (err) {
        toast(err.message || 'Lỗi xuất JSON', 'error');
      }
    });

    el.querySelector('#stExpCsvBtn').addEventListener('click', () => {
      const filtered = getFilteredSolves();
      if (!filtered.length) return toast('Không có lượt giải để xuất CSV', 'warn');
      const csv = exportCSV(filtered, store.get().precision === 3 ? 3 : 2);
      downloadFile(`kanjicube-solves-${selectedEvent.toLowerCase()}.csv`, csv, 'text/csv;charset=utf-8');
      toast(`Đã xuất ${filtered.length} lượt giải ra CSV`, 'success');
    });

    el.querySelector('#stImpJsonInp').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const res = await importAppJSON(text);
        await loadData();
        renderEventPills();
        renderActiveTab();
        toast(`Đã nhập ${res.solvesCount} lượt giải và ${res.sessionsCount} phiên`, 'success');
      } catch (err) {
        toast(err.message || 'File JSON không hợp lệ', 'error');
      }
    });

    el.querySelector('#stImpCsInp').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const res = await importCsTimerToDB(text);
        await loadData();
        renderEventPills();
        renderActiveTab();
        toast(`Đã nhập từ csTimer: ${res.solvesCount} lượt giải (${res.sessionsCount} phiên)`, 'success');
      } catch (err) {
        toast(err.message || 'Không đọc được file csTimer JSON', 'error');
      }
    });

    this._cleanup = () => {
      destroyAllCharts();
    };

    await loadData();
    renderEventPills();
    renderActiveTab();
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
  }
};
