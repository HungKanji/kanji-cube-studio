// Luyện từng case (PLL / OLL / F2L / COLL / CMLL / 2-Look) với Smart Practice SRS & scramble chuẩn
import { PLL_DATA } from '../data/pll.js';
import { OLL_DATA } from '../data/oll.js';
import { F2L_DATA } from '../data/f2l.js';
import { COLL_DATA } from '../data/coll.js';
import { CMLL_DATA } from '../data/cmll.js';
import { TWOLOOK_OLL, TWOLOOK_PLL } from '../data/twolook.js';
import { llDiagram, analyzeLL } from '../cube/diagrams.js';
import { renderCubeSnapshot } from '../cube/snapshot.js';
import { AlgPlayer } from '../cube/player.js';
import { invertAlg } from '../cube/notation.js';
import { store } from '../core/store.js';
import { formatTime, escapeHtml } from '../core/utils.js';
import { confirmDialog, showModal, toast } from '../core/ui.js';
import { playClick, beep } from '../core/audio.js';

const AUFS = ['', 'U', "U'", 'U2'];
const Y_ROTS = ['', 'y', "y'", 'y2'];

function getPoolData(setId) {
  const ov = store.get().algOverrides || {};
  const mapList = (arr, cat, forcedType = null) => arr.map((x) => ({
    ...x,
    cat,
    key: `${cat}:${x.id}`,
    diagramType: forcedType || x.diagramType || cat,
    displayAlg: ov[`${cat}:${x.id}`]?.alg || x.alg
  }));

  if (setId === 'pll') return mapList(PLL_DATA, 'pll', 'pll');
  if (setId === 'oll') return mapList(OLL_DATA, 'oll', 'oll');
  if (setId === 'f2l') return mapList(F2L_DATA, 'f2l', 'f2l');
  if (setId === 'coll') return mapList(COLL_DATA, 'coll', 'coll');
  if (setId === 'cmll') return mapList(CMLL_DATA, 'cmll', 'coll');
  return [
    ...mapList(TWOLOOK_OLL, 'twolook', 'oll'),
    ...mapList(TWOLOOK_PLL, 'twolook', 'pll')
  ];
}

function calcMean(arr) {
  if (!arr.length) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

export default {
  mount(el) {
    let activeSet = 'pll';
    let smartSRS = true;
    let preCountdown = false;
    let currentItem = null;
    let currentScramble = '';
    let solvedRevealed = false;
    let timerState = 'idle';
    let holdTimerId = null;
    let countdownTimerId = null;
    let rafId = null;
    let runStartTime = 0;
    let ignoreNextKeyup = false;
    let activeModalPlayer = null;
    const lastPracticedAt = new Map();

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Luyện Từng Case (Single Case + SRS)</h3>
            <div class="muted" style="font-size:0.82rem;">Scramble ngược công thức + AUF ngẫu nhiên. Dừng đồng hồ để xem hình &amp; công thức.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="ctSetSel" class="input" style="width:auto;">
              <option value="pll">PLL (21)</option>
              <option value="oll">OLL (57)</option>
              <option value="f2l">F2L (41)</option>
              <option value="coll">COLL (40)</option>
              <option value="cmll">CMLL (42)</option>
              <option value="twolook">2-Look (16)</option>
            </select>
            <button id="ctSelectCasesBtn" type="button" class="btn btn-sm">Chọn cases</button>
            <button id="ctNextBtn" type="button" class="btn btn-primary btn-sm">Scramble mới [Enter]</button>
          </div>
        </div>

        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="ctSrsToggle" checked> Smart Practice SRS (ưu tiên case chậm, đang học, lâu chưa ôn)
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="ctCountdownToggle"> Đếm ngược 3s trước khi chạy
          </label>
          <span id="ctPoolBadge" class="badge badge-accent" style="margin-left:auto;">Đang luyện: 21/21</span>
        </div>

        <div id="ctScramBox" class="scramble-box" style="margin-bottom:14px;">
          <div class="muted" style="font-size:0.74rem;margin-bottom:4px;">Scramble setup:</div>
          <div id="ctScramText" class="scramble-text">—</div>
        </div>

        <div id="ctTimerZone" class="timer-center-card" style="min-height:240px;padding:18px;border:1px solid var(--border);border-radius:14px;background:rgba(0,0,0,0.22);">
          <div id="ctTimerDisplay" class="timer-readout idle">0.00</div>

          <div id="ctHiddenPrompt" class="muted" style="font-size:0.88rem;">
            Giữ Space (hoặc chạm giữ) để bắt đầu — Dừng đồng hồ để hiện đáp án
          </div>

          <div id="ctRevealBox" class="hidden" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;justify-content:center;width:100%;">
            <div id="ctRevealVisual"></div>
            <div style="text-align:left;max-width:380px;">
              <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <strong id="ctRevealName" style="font-size:1.35rem;"></strong>
                <span id="ctRevealGroup" class="badge"></span>
              </div>
              <div id="ctRevealAlg" class="mono" style="margin:8px 0;color:var(--accent);font-size:0.95rem;"></div>
              <button id="ctWatch3dBtn" type="button" class="btn btn-sm">▶ Xem 3D</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3>Thống kê theo Case</h3>
          <button id="ctClearStatsBtn" type="button" class="btn btn-danger btn-sm">Xoá thống kê bộ này</button>
        </div>
        <div id="ctStatsWrap" class="table-wrap" style="max-height:360px;overflow-y:auto;"></div>
      </div>
    `;

    const setSel = el.querySelector('#ctSetSel');
    const srsCb = el.querySelector('#ctSrsToggle');
    const countdownCb = el.querySelector('#ctCountdownToggle');
    const poolBadge = el.querySelector('#ctPoolBadge');
    const scramText = el.querySelector('#ctScramText');
    const timerZone = el.querySelector('#ctTimerZone');
    const timerDisp = el.querySelector('#ctTimerDisplay');
    const hiddenPrompt = el.querySelector('#ctHiddenPrompt');
    const revealBox = el.querySelector('#ctRevealBox');

    function getSelectedPool() {
      const all = getPoolData(activeSet);
      const selMap = store.get().algSelected || {};
      // Mặc định chọn tất cả các case chưa có key trong selMap (trừ khi đã tắt thủ công)
      const picked = all.filter((x) => selMap[x.key] !== false && (selMap[x.id] !== false));
      return { all, picked };
    }

    function pickCase(pool) {
      if (!pool.length) return null;
      if (pool.length === 1) return pool[0];

      const candidates = currentItem ? pool.filter((x) => x.id !== currentItem.id) : pool;
      if (!smartSRS) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      const st = store.get();
      const stats = st.caseStats || {};
      const statuses = st.algStatus || {};
      const now = Date.now();

      const weights = candidates.map((c) => {
        const times = stats[c.key] || [];
        const mean = calcMean(times);
        const status = statuses[c.key] || '';
        const lastAt = lastPracticedAt.get(c.key) || 0;
        const ageBonus = lastAt ? Math.min(3, (now - lastAt) / 60000) : 2.5;
        let w = 1 + ageBonus;
        if (status === 'learning') w += 3.0;
        else if (status === '') w += 1.5;
        if (mean !== null) w += Math.min(4, mean / 1500);
        else w += 2.0; // Chưa tập bao giờ -> ưu tiên
        return w;
      });

      const totalW = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * totalW;
      for (let i = 0; i < candidates.length; i++) {
        r -= weights[i];
        if (r <= 0) return candidates[i];
      }
      return candidates[candidates.length - 1];
    }

    function nextScramble(forceNew = true) {
      const { all, picked } = getSelectedPool();
      poolBadge.textContent = `Đang luyện: ${picked.length}/${all.length}`;

      if (!picked.length) {
        currentItem = null;
        currentScramble = '';
        scramText.textContent = 'Hãy chọn ít nhất 1 case trong nút "Chọn cases".';
        renderReveal();
        return;
      }

      if (forceNew || !currentItem || !picked.some((p) => p.id === currentItem.id)) {
        currentItem = pickCase(picked);
        let baseAlg = currentItem.displayAlg;
        if (currentItem.diagramType === 'pll') {
          try { baseAlg = analyzeLL(baseAlg, 'pll').displayAlg; } catch { /* giữ nguyên */ }
        }
        const inv = invertAlg(baseAlg.replace(/[()]/g, ''));
        const auf = AUFS[Math.floor(Math.random() * AUFS.length)];
        const yRot = activeSet === 'f2l' ? Y_ROTS[Math.floor(Math.random() * Y_ROTS.length)] : '';
        currentScramble = [inv, auf, yRot].filter(Boolean).join(' ');
        solvedRevealed = false;
        timerDisp.textContent = '0.00';
      }

      scramText.textContent = currentScramble;
      renderReveal();
    }

    function renderReveal() {
      if (!currentItem || !solvedRevealed) {
        revealBox.classList.add('hidden');
        hiddenPrompt.classList.remove('hidden');
        return;
      }

      hiddenPrompt.classList.add('hidden');
      revealBox.classList.remove('hidden');

      const visEl = el.querySelector('#ctRevealVisual');
      if (currentItem.diagramType === 'f2l') {
        try {
          const url = renderCubeSnapshot(invertAlg(currentItem.displayAlg), { mask: 'f2l' });
          visEl.innerHTML = `<img src="${url}" width="110" height="110" style="border-radius:10px;">`;
        } catch { visEl.innerHTML = ''; }
      } else {
        visEl.innerHTML = llDiagram(currentItem.displayAlg, { type: currentItem.diagramType, size: 118 });
      }

      el.querySelector('#ctRevealName').textContent = currentItem.id;
      el.querySelector('#ctRevealGroup').textContent = currentItem.group;
      el.querySelector('#ctRevealAlg').textContent = currentItem.displayAlg;
    }

    function renderStatsTable() {
      const precision = store.get().precision || 2;
      const all = getPoolData(activeSet);
      const stats = store.get().caseStats || {};
      const rows = all.map((c) => {
        const times = stats[c.key] || [];
        const mean = calcMean(times);
        const best = times.length ? Math.min(...times) : null;
        const last = times.length ? times[times.length - 1] : null;
        return `
          <tr>
            <td><strong>${escapeHtml(c.id)}</strong></td>
            <td class="mono">${times.length}</td>
            <td class="mono">${last !== null ? formatTime(last, precision) + 's' : '—'}</td>
            <td class="mono">${mean !== null ? formatTime(mean, precision) + 's' : '—'}</td>
            <td class="mono">${best !== null ? formatTime(best, precision) + 's' : '—'}</td>
          </tr>
        `;
      }).join('');

      el.querySelector('#ctStatsWrap').innerHTML = `
        <table class="data-table">
          <thead><tr><th>Case</th><th>Số lần</th><th>Gần nhất</th><th>Trung bình</th><th>Tốt nhất</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }

    function setTimerClass(cls) {
      timerDisp.classList.remove('idle', 'holding', 'ready', 'running');
      timerDisp.classList.add(cls);
    }

    function cancelTimer() {
      if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
      if (countdownTimerId) { clearInterval(countdownTimerId); countdownTimerId = null; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      timerState = 'idle';
      ignoreNextKeyup = false;
      setTimerClass('idle');
    }

    function timerLoop() {
      if (timerState !== 'running') return;
      timerDisp.textContent = formatTime(performance.now() - runStartTime, store.get().precision || 2);
      rafId = requestAnimationFrame(timerLoop);
    }

    function startRunning() {
      timerState = 'running';
      runStartTime = performance.now();
      setTimerClass('running');
      solvedRevealed = false;
      renderReveal();
      timerLoop();
    }

    function stopTimer(now) {
      cancelTimer();
      const elapsed = now - runStartTime;
      timerDisp.textContent = formatTime(elapsed, store.get().precision || 2);
      if (currentItem) {
        const nextStats = { ...(store.get().caseStats || {}) };
        nextStats[currentItem.key] = [...(nextStats[currentItem.key] || []), elapsed];
        store.update({ caseStats: nextStats });
        lastPracticedAt.set(currentItem.key, Date.now());
      }
      playClick(true);
      solvedRevealed = true;
      renderReveal();
      renderStatsTable();
    }

    function handlePressStart() {
      if (!currentItem) return;
      if (timerState === 'running') {
        ignoreNextKeyup = true;
        stopTimer(performance.now());
        return;
      }
      if (timerState === 'countdown') {
        ignoreNextKeyup = true;
        cancelTimer();
        timerDisp.textContent = '0.00';
        return;
      }
      if (timerState === 'idle') {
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
        if (!preCountdown) {
          startRunning();
          return;
        }
        timerState = 'countdown';
        setTimerClass('holding');
        solvedRevealed = false;
        renderReveal();
        let left = 3;
        timerDisp.textContent = String(left);
        beep(660, 0.06);
        countdownTimerId = setInterval(() => {
          if (timerState !== 'countdown') {
            clearInterval(countdownTimerId);
            countdownTimerId = null;
            return;
          }
          left--;
          if (left > 0) {
            timerDisp.textContent = String(left);
            beep(660, 0.06);
          } else {
            clearInterval(countdownTimerId);
            countdownTimerId = null;
            beep(1040, 0.09);
            startRunning();
          }
        }, 1000);
      }
    }

    function isEditable(t) {
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    }

    function onKeyDown(e) {
      if (isEditable(e.target)) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
        if (e.repeat) return;
        handlePressStart();
      } else if (e.code === 'Escape' && timerState !== 'idle') {
        e.preventDefault();
        cancelTimer();
        timerDisp.textContent = '0.00';
      } else if (e.code === 'Enter' && timerState === 'idle') {
        e.preventDefault();
        nextScramble(true);
      }
    }

    function onKeyUp(e) {
      if (isEditable(e.target)) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handlePressEnd();
      }
    }

    function onTouchStart(e) { e.preventDefault(); handlePressStart(); }
    function onTouchEnd(e) { e.preventDefault(); handlePressEnd(); }

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    timerZone.addEventListener('touchstart', onTouchStart, { passive: false });
    timerZone.addEventListener('touchend', onTouchEnd, { passive: false });

    setSel.addEventListener('change', () => {
      cancelTimer();
      activeSet = setSel.value;
      currentItem = null;
      nextScramble(true);
      renderStatsTable();
    });

    srsCb.addEventListener('change', () => { smartSRS = srsCb.checked; });
    countdownCb.addEventListener('change', () => { preCountdown = countdownCb.checked; });
    el.querySelector('#ctNextBtn').addEventListener('click', () => { cancelTimer(); nextScramble(true); });

    el.querySelector('#ctWatch3dBtn').addEventListener('click', () => {
      if (!currentItem) return;
      const body = document.createElement('div');
      body.innerHTML = `<div id="ctModalPlayer"></div>`;
      showModal({
        title: `Mô phỏng 3D: ${currentItem.id}`,
        body,
        size: 'lg',
        onClose: () => { if (activeModalPlayer) { activeModalPlayer.dispose(); activeModalPlayer = null; } }
      });
      activeModalPlayer = new AlgPlayer(body.querySelector('#ctModalPlayer'), {
        size: 3,
        alg: currentItem.displayAlg,
        mask: currentItem.cat === 'cmll' ? 'cmll' : (currentItem.diagramType === 'f2l' ? 'f2l' : 'full')
      });
    });

    el.querySelector('#ctSelectCasesBtn').addEventListener('click', () => {
      const all = getPoolData(activeSet);
      const selMap = store.get().algSelected || {};
      const statusMap = store.get().algStatus || {};
      const body = document.createElement('div');
      body.innerHTML = `
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" class="btn btn-sm" id="csAll">Chọn hết</button>
          <button type="button" class="btn btn-sm" id="csNone">Bỏ hết</button>
          <button type="button" class="btn btn-sm" id="csLearning">Chỉ case Đang học</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px;">
          ${all.map((c) => {
            const checked = selMap[c.key] !== false && selMap[c.id] !== false;
            return `
              <label style="display:flex;align-items:center;gap:6px;padding:6px;border:1px solid var(--border);border-radius:8px;cursor:pointer;font-size:0.84rem;">
                <input type="checkbox" data-key="${escapeHtml(c.key)}" ${checked ? 'checked' : ''}>
                <span>${escapeHtml(c.id)}</span>
              </label>
            `;
          }).join('')}
        </div>
      `;
      const footer = document.createElement('div');
      footer.className = 'modal-actions';
      footer.innerHTML = `<button type="button" class="btn btn-primary" id="csSave">Lưu lựa chọn</button>`;
      const modal = showModal({ title: `Chọn cases luyện (${activeSet.toUpperCase()})`, body, footer, size: 'lg' });

      body.querySelector('#csAll').addEventListener('click', () => body.querySelectorAll('input').forEach((c) => { c.checked = true; }));
      body.querySelector('#csNone').addEventListener('click', () => body.querySelectorAll('input').forEach((c) => { c.checked = false; }));
      body.querySelector('#csLearning').addEventListener('click', () => {
        body.querySelectorAll('input').forEach((c) => {
          const k = c.getAttribute('data-key');
          c.checked = statusMap[k] === 'learning';
        });
      });

      footer.querySelector('#csSave').addEventListener('click', () => {
        const nextSel = { ...(store.get().algSelected || {}) };
        body.querySelectorAll('input').forEach((c) => {
          nextSel[c.getAttribute('data-key')] = c.checked;
        });
        store.update({ algSelected: nextSel });
        modal.close();
        nextScramble(true);
      });
    });

    el.querySelector('#ctClearStatsBtn').addEventListener('click', async () => {
      const ok = await confirmDialog(`Xoá toàn bộ thời gian luyện của bộ ${activeSet.toUpperCase()}?`, 'Xoá thống kê');
      if (!ok) return;
      const nextStats = { ...(store.get().caseStats || {}) };
      for (const c of getPoolData(activeSet)) delete nextStats[c.key];
      store.update({ caseStats: nextStats });
      renderStatsTable();
      toast('Đã xoá thống kê bộ hiện tại', 'info');
    });

    nextScramble(true);
    renderStatsTable();

    this._cleanup = () => {
      cancelTimer();
      if (activeModalPlayer) { activeModalPlayer.dispose(); activeModalPlayer = null; }
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      timerZone.removeEventListener('touchstart', onTouchStart);
      timerZone.removeEventListener('touchend', onTouchEnd);
    };
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
  }
};
