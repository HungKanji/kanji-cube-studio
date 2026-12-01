// PLL Attack & OLL Attack Trainer (port đầy đủ từ pll-attack-trainer + hỗ trợ tuỳ chọn)
import { PLL_DATA, ATTACK_ORDER } from '../data/pll.js';
import { OLL_DATA } from '../data/oll.js';
import { llDiagram, analyzeLL } from '../cube/diagrams.js';
import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { bus } from '../core/bus.js';
import { formatTime, escapeHtml } from '../core/utils.js';
import { confirmDialog, showModal, toast } from '../core/ui.js';
import { playClick } from '../core/audio.js';

const KV_HISTORY_KEY = 'pllAttackHistory';
const KV_OPTIONS_KEY = 'pllAttackOptions';

function calcMean(arr) {
  if (!arr.length) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function calcWcaAverage(arr, n) {
  if (arr.length < n) return null;
  const slice = arr.slice(-n).sort((a, b) => a - b);
  let sum = 0;
  for (let i = 1; i < slice.length - 1; i++) sum += slice[i];
  return sum / (n - 2);
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default {
  async mount(el) {
    let historyList = await db.getKV(KV_HISTORY_KEY, []);
    if (!Array.isArray(historyList)) historyList = [];

    let options = await db.getKV(KV_OPTIONS_KEY, {
      mode: 'pll', // 'pll' | 'oll' | 'subset'
      subsetIds: ATTACK_ORDER.slice(0, 6),
      splits: true,
      showAlg: true,
      shuffle: false
    });

    let timerState = 'idle'; // 'idle' | 'holding' | 'ready' | 'running'
    let holdTimerId = null;
    let rafId = null;
    let runStartTime = 0;
    let splitStartTime = 0;
    let ignoreNextKeyup = false;

    const attackState = {
      order: [],
      currentIndex: 0,
      splits: [],
      completedRun: false
    };

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Time Attack (PLL / OLL)</h3>
            <div class="muted" style="font-size:0.82rem;">Giữ Space (hoặc chạm giữ) để sẵn sàng → Thả để bắt đầu → Bấm Space/chạm để qua case &amp; ghi split → Esc để huỷ.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="atkModeSel" class="input" style="width:auto;">
              <option value="pll">PLL Attack (21 cases)</option>
              <option value="oll">OLL Attack (57 cases)</option>
              <option value="subset">Tuỳ chọn subset PLL</option>
            </select>
            <button id="atkPickSubsetBtn" type="button" class="btn btn-sm hidden">Chọn cases</button>
            <button id="atkBtBtn" type="button" class="btn btn-sm">📡 Timer BT</button>
            <button id="atkResetBtn" type="button" class="btn btn-sm">↺ Đặt lại lượt</button>
          </div>
        </div>

        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="atkOptSplits"> Ghi thời gian từng split
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="atkOptShowAlg"> Hiện công thức khi chạy
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="atkOptShuffle"> Xáo thứ tự ngẫu nhiên
          </label>
          <span id="atkProgressBadge" class="badge badge-accent" style="margin-left:auto;">0 / 21</span>
        </div>

        <div id="atkTimerZone" class="timer-center-card" style="min-height:300px;padding:18px;border:1px solid var(--border);border-radius:14px;background:rgba(0,0,0,0.22);">
          <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;justify-content:center;">
            <div id="atkCurrentSvg"></div>
            <div style="text-align:left;min-width:190px;">
              <div id="atkCurrentName" style="font-size:1.8rem;font-weight:800;line-height:1.1;">—</div>
              <div id="atkCurrentGroup" class="muted" style="font-size:0.86rem;margin-top:4px;">—</div>
              <div id="atkCurrentAlg" class="mono" style="margin-top:8px;font-size:0.95rem;color:var(--accent);max-width:340px;"></div>
            </div>
          </div>

          <div id="atkTimerDisplay" class="timer-readout idle" style="margin:14px 0;">0.00</div>
          <div class="muted" style="font-size:0.78rem;">Mẹo: Chạm giữ trực tiếp vào khung đồng hồ này trên điện thoại / máy tính bảng</div>
        </div>

        <div id="atkStrip" class="attack-strip" style="margin-top:14px;"></div>
      </div>

      <div id="atkLastResult" class="card hidden"></div>

      <div class="grid-2">
        <div class="card">
          <div class="card-title-row">
            <h3>Thống kê Attack</h3>
          </div>
          <div id="atkStatsGrid" class="stat-tiles"></div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <h3>Lịch sử lượt chạy</h3>
            <button id="atkClearHistBtn" type="button" class="btn btn-danger btn-sm">Xoá lịch sử</button>
          </div>
          <div id="atkHistoryList" class="solve-list-scroll" style="max-height:280px;"></div>
        </div>
      </div>
    `;

    const modeSel = el.querySelector('#atkModeSel');
    const subsetBtn = el.querySelector('#atkPickSubsetBtn');
    const optSplitsEl = el.querySelector('#atkOptSplits');
    const optShowAlgEl = el.querySelector('#atkOptShowAlg');
    const optShuffleEl = el.querySelector('#atkOptShuffle');
    const timerZone = el.querySelector('#atkTimerZone');
    const timerDisp = el.querySelector('#atkTimerDisplay');
    const progressBadge = el.querySelector('#atkProgressBadge');
    const lastResEl = el.querySelector('#atkLastResult');

    modeSel.value = options.mode || 'pll';
    optSplitsEl.checked = !!options.splits;
    optShowAlgEl.checked = !!options.showAlg;
    optShuffleEl.checked = !!options.shuffle;
    subsetBtn.classList.toggle('hidden', modeSel.value !== 'subset');

    function getCaseById(id) {
      const ov = store.get().algOverrides || {};
      const pll = PLL_DATA.find((x) => x.id === id);
      if (pll) {
        const alg = ov[`pll:${id}`]?.alg || pll.alg;
        return { ...pll, cat: 'pll', alg };
      }
      const oll = OLL_DATA.find((x) => x.id === id);
      if (oll) {
        const alg = ov[`oll:${id}`]?.alg || oll.alg;
        return { ...oll, cat: 'oll', alg };
      }
      return null;
    }

    function getBaseOrder() {
      if (options.mode === 'oll') return OLL_DATA.map((x) => x.id);
      if (options.mode === 'subset') {
        const valid = (options.subsetIds || []).filter((id) => PLL_DATA.some((p) => p.id === id));
        return valid.length ? valid : ATTACK_ORDER.slice(0, 6);
      }
      return ATTACK_ORDER.slice();
    }

    function setTimerClass(cls) {
      timerDisp.classList.remove('idle', 'holding', 'ready', 'running');
      timerDisp.classList.add(cls);
    }

    function cancelTimer() {
      if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      timerState = 'idle';
      ignoreNextKeyup = false;
      setTimerClass('idle');
    }

    function prepareOrder() {
      const base = getBaseOrder();
      attackState.order = options.shuffle ? shuffleArray(base) : base;
      attackState.currentIndex = 0;
      attackState.splits = [];
      attackState.completedRun = false;
      renderProgress();
    }

    function renderProgress() {
      if (!attackState.order.length) return;
      const idx = Math.min(attackState.currentIndex, attackState.order.length - 1);
      const doneCount = attackState.completedRun
        ? attackState.order.length
        : (timerState === 'running' ? attackState.currentIndex : 0);

      progressBadge.textContent = `${doneCount} / ${attackState.order.length}`;

      const currentId = attackState.order[idx];
      const item = getCaseById(currentId);
      const type = item?.cat === 'oll' ? 'oll' : 'pll';

      el.querySelector('#atkCurrentSvg').innerHTML = item ? llDiagram(item.alg, { type, size: 124 }) : '';
      el.querySelector('#atkCurrentName').textContent = currentId;
      el.querySelector('#atkCurrentGroup').textContent = item ? item.group : '';

      const algEl = el.querySelector('#atkCurrentAlg');
      if (options.showAlg && item) {
        let disp = item.alg;
        if (type === 'pll') {
          try { disp = analyzeLL(item.alg, 'pll').displayAlg; } catch { /* giữ nguyên */ }
        }
        algEl.textContent = disp;
        algEl.classList.remove('hidden');
      } else {
        algEl.textContent = '';
        algEl.classList.add('hidden');
      }

      const strip = el.querySelector('#atkStrip');
      strip.innerHTML = '';
      for (let i = 0; i < attackState.order.length; i++) {
        const id = attackState.order[i];
        const cItem = getCaseById(id);
        const cType = cItem?.cat === 'oll' ? 'oll' : 'pll';
        const isDone = attackState.completedRun || (timerState === 'running' && i < attackState.currentIndex);
        const isCurrent = !attackState.completedRun && i === attackState.currentIndex;

        const node = document.createElement('div');
        node.className = 'strip-item' + (isDone ? ' done' : '') + (isCurrent ? ' current' : '');
        node.innerHTML = (cItem ? llDiagram(cItem.alg, { type: cType, size: 38 }) : '') +
          `<span style="font-size:0.68rem;font-weight:700;margin-top:2px;">${escapeHtml(id.replace('OLL ', 'O'))}</span>` +
          (isDone ? '<span class="strip-check">✓</span>' : '');
        strip.appendChild(node);
      }
    }

    function getSplitPBMap(mode) {
      const pb = {};
      for (const h of historyList) {
        if ((h.mode || 'pll') !== mode) continue;
        for (const s of (h.splits || [])) {
          if (pb[s.id] === undefined || s.time < pb[s.id]) pb[s.id] = s.time;
        }
      }
      return pb;
    }

    function renderLastResult(entry) {
      lastResEl.classList.remove('hidden');
      const precision = store.get().precision || 2;
      if (!entry.splits || !entry.splits.length) {
        lastResEl.innerHTML = `
          <div class="card-title-row">
            <h3>Kết quả lượt vừa xong</h3>
            <strong class="mono" style="font-size:1.25rem;color:var(--green);">${formatTime(entry.total, precision)}s</strong>
          </div>
          <p class="muted" style="margin:0;">Đã hoàn thành (tắt ghi split).</p>
        `;
        return;
      }

      let maxTime = -1;
      let maxId = '';
      for (const s of entry.splits) {
        if (s.time > maxTime) { maxTime = s.time; maxId = s.id; }
      }
      const pbMap = getSplitPBMap(entry.mode || 'pll');
      const rows = entry.splits.map((s) => {
        const isSlow = s.id === maxId && s.time === maxTime;
        const pb = pbMap[s.id];
        return `
          <tr class="${isSlow ? 'slowest-row' : ''}" style="${isSlow ? 'background:rgba(248,81,73,0.12);' : ''}">
            <td><strong>${escapeHtml(s.id)}</strong> ${isSlow ? '<span class="badge badge-fail">Chậm nhất</span>' : ''}</td>
            <td class="mono">${formatTime(s.time, precision)}s</td>
            <td class="mono">${pb !== undefined ? formatTime(pb, precision) + 's' : '—'}</td>
          </tr>
        `;
      }).join('');

      lastResEl.innerHTML = `
        <div class="card-title-row">
          <h3>Kết quả lượt vừa xong</h3>
          <strong class="mono" style="font-size:1.3rem;color:var(--green);">Tổng: ${formatTime(entry.total, precision)}s</strong>
        </div>
        <div class="table-wrap" style="max-height:320px;overflow-y:auto;">
          <table class="data-table">
            <thead><tr><th>Case</th><th>Thời gian</th><th>PB split</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    function renderStatsAndHistory() {
      const precision = store.get().precision || 2;
      const curMode = options.mode || 'pll';
      const filtered = historyList.filter((h) => (h.mode || 'pll') === curMode);
      const totals = filtered.map((h) => h.total);
      const best = totals.length ? Math.min(...totals) : null;
      const ao5 = calcWcaAverage(totals, 5);
      const ao12 = calcWcaAverage(totals, 12);
      const mean = calcMean(totals);

      const tiles = [
        { label: 'Tốt nhất (Best)', val: best !== null ? formatTime(best, precision) + 's' : '—' },
        { label: 'ao5', val: ao5 !== null ? formatTime(ao5, precision) + 's' : '—' },
        { label: 'ao12', val: ao12 !== null ? formatTime(ao12, precision) + 's' : '—' },
        { label: 'Trung bình', val: mean !== null ? formatTime(mean, precision) + 's' : '—' },
        { label: `Số lượt (${curMode.toUpperCase()})`, val: String(totals.length) }
      ];

      el.querySelector('#atkStatsGrid').innerHTML = tiles.map((t) => `
        <div class="stat-tile">
          <div class="stat-tile-label">${escapeHtml(t.label)}</div>
          <div class="stat-tile-val">${escapeHtml(t.val)}</div>
        </div>
      `).join('');

      const listEl = el.querySelector('#atkHistoryList');
      if (!filtered.length) {
        listEl.innerHTML = '<div class="muted">Chưa có lượt chạy nào cho chế độ này.</div>';
        return;
      }

      listEl.innerHTML = '';
      for (let i = historyList.length - 1; i >= 0; i--) {
        const h = historyList[i];
        if ((h.mode || 'pll') !== curMode) continue;
        const row = document.createElement('div');
        row.className = 'solve-row';
        const d = new Date(h.date);
        const dStr = Number.isNaN(d.getTime()) ? h.date : d.toLocaleString('vi-VN');
        row.innerHTML = `
          <div>
            <strong class="mono">${formatTime(h.total, precision)}s</strong>
            <div class="muted" style="font-size:0.74rem;">${escapeHtml(dStr)}${h.splits?.length ? ` • ${h.splits.length} splits` : ''}</div>
          </div>
          <div style="display:flex;gap:6px;">
            ${h.splits?.length ? '<button type="button" class="btn btn-sm" data-act="view">Split</button>' : ''}
            <button type="button" class="btn btn-danger btn-sm" data-act="del">Xoá</button>
          </div>
        `;
        const viewBtn = row.querySelector('[data-act="view"]');
        if (viewBtn) viewBtn.addEventListener('click', (e) => { e.stopPropagation(); renderLastResult(h); });
        row.querySelector('[data-act="del"]').addEventListener('click', async (e) => {
          e.stopPropagation();
          historyList.splice(i, 1);
          await db.setKV(KV_HISTORY_KEY, historyList);
          renderStatsAndHistory();
        });
        listEl.appendChild(row);
      }
    }

    async function finishRun(totalMs) {
      cancelTimer();
      const precision = store.get().precision || 2;
      timerDisp.textContent = formatTime(totalMs, precision);
      attackState.currentIndex = attackState.order.length;
      attackState.completedRun = true;

      const entry = {
        mode: options.mode || 'pll',
        date: new Date().toISOString(),
        total: totalMs,
        splits: options.splits ? attackState.splits.slice() : []
      };
      historyList.push(entry);
      await db.setKV(KV_HISTORY_KEY, historyList);
      bus.emit('pllAttack:finished', entry);
      playClick(true);
      renderProgress();
      renderLastResult(entry);
      renderStatsAndHistory();
    }

    function onSplitOrStop(now) {
      if (options.splits) {
        const splitMs = now - splitStartTime;
        const caseId = attackState.order[attackState.currentIndex];
        attackState.splits.push({ id: caseId, time: splitMs });
        splitStartTime = now;
        if (attackState.currentIndex + 1 >= attackState.order.length) {
          finishRun(now - runStartTime);
        } else {
          playClick(false);
          attackState.currentIndex++;
          renderProgress();
        }
      } else {
        finishRun(now - runStartTime);
      }
    }

    function timerLoop() {
      if (timerState !== 'running') return;
      timerDisp.textContent = formatTime(performance.now() - runStartTime, store.get().precision || 2);
      rafId = requestAnimationFrame(timerLoop);
    }

    function handlePressStart() {
      if (timerState === 'running') {
        ignoreNextKeyup = true;
        onSplitOrStop(performance.now());
        return;
      }
      if (timerState === 'idle') {
        if (attackState.completedRun) prepareOrder();
        timerState = 'holding';
        setTimerClass('holding');
        const threshold = store.get().holdThreshold ?? 300;
        holdTimerId = setTimeout(() => {
          if (timerState === 'holding') {
            timerState = 'ready';
            setTimerClass('ready');
            timerDisp.textContent = '0.00';
          }
        }, threshold);
      }
    }

    function handlePressEnd() {
      if (ignoreNextKeyup) { ignoreNextKeyup = false; return; }
      if (timerState === 'holding') {
        clearTimeout(holdTimerId);
        holdTimerId = null;
        timerState = 'idle';
        setTimerClass('idle');
      } else if (timerState === 'ready') {
        timerState = 'running';
        runStartTime = performance.now();
        splitStartTime = runStartTime;
        setTimerClass('running');
        attackState.currentIndex = 0;
        attackState.splits = [];
        attackState.completedRun = false;
        renderProgress();
        timerLoop();
      }
    }

    function handleEscape() {
      if (timerState !== 'idle') {
        cancelTimer();
        timerDisp.textContent = '0.00';
        prepareOrder();
      }
    }

    function isEditableTarget(target) {
      return target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
    }

    function onKeyDown(e) {
      if (isEditableTarget(e.target)) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        if (e.repeat) return;
        handlePressStart();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        handleEscape();
      }
    }

    function onKeyUp(e) {
      if (isEditableTarget(e.target)) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handlePressEnd();
      }
    }

    function onTouchStart(e) { e.preventDefault(); handlePressStart(); }
    function onTouchEnd(e) { e.preventDefault(); handlePressEnd(); }
    function onTouchCancel() { handleEscape(); }

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    timerZone.addEventListener('touchstart', onTouchStart, { passive: false });
    timerZone.addEventListener('touchend', onTouchEnd, { passive: false });
    timerZone.addEventListener('touchcancel', onTouchCancel);

    async function saveOpts() {
      await db.setKV(KV_OPTIONS_KEY, options);
    }

    modeSel.addEventListener('change', async () => {
      cancelTimer();
      options.mode = modeSel.value;
      subsetBtn.classList.toggle('hidden', options.mode !== 'subset');
      await saveOpts();
      timerDisp.textContent = '0.00';
      lastResEl.classList.add('hidden');
      prepareOrder();
      renderStatsAndHistory();
    });

    optSplitsEl.addEventListener('change', async () => {
      options.splits = optSplitsEl.checked;
      await saveOpts();
    });

    optShowAlgEl.addEventListener('change', async () => {
      options.showAlg = optShowAlgEl.checked;
      await saveOpts();
      renderProgress();
    });

    optShuffleEl.addEventListener('change', async () => {
      options.shuffle = optShuffleEl.checked;
      await saveOpts();
      if (timerState === 'idle') prepareOrder();
    });

    el.querySelector('#atkResetBtn').addEventListener('click', () => {
      cancelTimer();
      timerDisp.textContent = '0.00';
      lastResEl.classList.add('hidden');
      prepareOrder();
    });

    subsetBtn.addEventListener('click', () => {
      const selected = new Set(options.subsetIds || []);
      const body = document.createElement('div');
      body.innerHTML = `
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <button type="button" class="btn btn-sm" id="subAll">Chọn hết</button>
          <button type="button" class="btn btn-sm" id="subNone">Bỏ hết</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;">
          ${ATTACK_ORDER.map((id) => `
            <label style="display:flex;align-items:center;gap:6px;padding:6px;border:1px solid var(--border);border-radius:8px;cursor:pointer;">
              <input type="checkbox" value="${id}" ${selected.has(id) ? 'checked' : ''}> <strong>${id}</strong>
            </label>
          `).join('')}
        </div>
      `;
      const footer = document.createElement('div');
      footer.className = 'modal-actions';
      footer.innerHTML = `<button type="button" class="btn btn-primary" id="subSave">Áp dụng</button>`;
      const modal = showModal({ title: 'Chọn subset PLL Attack', body, footer, size: 'md' });
      body.querySelector('#subAll').addEventListener('click', () => body.querySelectorAll('input').forEach((c) => { c.checked = true; }));
      body.querySelector('#subNone').addEventListener('click', () => body.querySelectorAll('input').forEach((c) => { c.checked = false; }));
      footer.querySelector('#subSave').addEventListener('click', async () => {
        const picked = [...body.querySelectorAll('input:checked')].map((c) => c.value);
        if (!picked.length) { toast('Chọn ít nhất 1 PLL', 'warn'); return; }
        options.subsetIds = picked;
        await saveOpts();
        modal.close();
        prepareOrder();
      });
    });

    el.querySelector('#atkClearHistBtn').addEventListener('click', async () => {
      if (!historyList.length) return;
      const ok = await confirmDialog('Bạn có chắc muốn xoá toàn bộ lịch sử Attack?', 'Xoá lịch sử');
      if (!ok) return;
      historyList = [];
      await db.setKV(KV_HISTORY_KEY, historyList);
      lastResEl.classList.add('hidden');
      renderStatsAndHistory();
    });

    prepareOrder();
    renderStatsAndHistory();

    const atkBtBtn = el.querySelector('#atkBtBtn');
    const syncAtkBtBtn = async () => {
      try {
        const { bluetoothManager } = await import('../bluetooth/manager.js');
        const st = bluetoothManager.getStatus();
        if (atkBtBtn) {
          const ok = st.connected && st.mode === 'timer';
          atkBtBtn.className = `btn btn-sm ${ok ? 'btn-primary' : ''}`;
          atkBtBtn.textContent = ok ? `📡 ${st.deviceName}` : '📡 Timer BT';
        }
      } catch {}
    };
    syncAtkBtBtn();

    atkBtBtn?.addEventListener('click', async () => {
      try {
        const { openBluetoothModal } = await import('../bluetooth/manager.js');
        openBluetoothModal({
          onConnected: () => syncAtkBtBtn(),
          onClose: () => syncAtkBtBtn()
        });
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    const offBtConnect = bus.on('bluetooth:connect', () => syncAtkBtBtn());
    const offBtDisconnect = bus.on('bluetooth:disconnect', () => syncAtkBtBtn());
    const offBtTimer = bus.on('bt:timer', (ev) => {
      const stName = String(ev?.state || '').toUpperCase();
      const ms = Number.isFinite(ev?.timeMs) ? ev.timeMs : ev?.time;
      if (stName === 'HANDS_ON' && timerState === 'idle') {
        if (attackState.completedRun) prepareOrder();
        if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
        timerState = 'holding';
        setTimerClass('holding');
        timerDisp.textContent = '0.00';
      } else if (stName === 'GET_SET' && (timerState === 'idle' || timerState === 'holding')) {
        if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
        timerState = 'ready';
        setTimerClass('ready');
        timerDisp.textContent = '0.00';
        playClick(true);
      } else if ((stName === 'IDLE' || stName === 'HANDS_OFF') && (timerState === 'holding' || timerState === 'ready')) {
        if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
        timerState = 'idle';
        setTimerClass('idle');
      } else if (stName === 'RUNNING' && timerState !== 'running') {
        if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
        if (attackState.completedRun) prepareOrder();
        timerState = 'running';
        runStartTime = performance.now();
        splitStartTime = runStartTime;
        setTimerClass('running');
        attackState.currentIndex = 0;
        attackState.splits = [];
        attackState.completedRun = false;
        renderProgress();
        timerLoop();
      } else if (stName === 'STOPPED' && timerState === 'running') {
        const finalTotal = Number.isFinite(ms) && ms > 0 ? ms : (performance.now() - runStartTime);
        if (options.splits && attackState.currentIndex < attackState.order.length) {
          const prevSum = attackState.splits.reduce((s, x) => s + x.time, 0);
          const rem = Math.max(1, finalTotal - prevSum);
          attackState.splits.push({ id: attackState.order[attackState.currentIndex], time: rem });
        }
        finishRun(finalTotal);
      }
    });

    this._cleanup = () => {
      cancelTimer();
      offBtConnect();
      offBtDisconnect();
      offBtTimer();
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      timerZone.removeEventListener('touchstart', onTouchStart);
      timerZone.removeEventListener('touchend', onTouchEnd);
      timerZone.removeEventListener('touchcancel', onTouchCancel);
    };
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
  }
};
