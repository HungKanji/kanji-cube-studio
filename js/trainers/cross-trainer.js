// Cross & X-Cross Trainer: sử dụng engine Cross Lab (Worker IDA*), đếm ngược quan sát & xem lời giải 3D
import { AlgPlayer } from '../cube/player.js';
import { getScramble } from '../cube/scramble.js';
import { CrossLabClient, CROSS_COLORS, getCrossColorMeta } from '../solver/crosslab.js';
import { store } from '../core/store.js';
import { formatTime, escapeHtml } from '../core/utils.js';
import { playClick, speak } from '../core/audio.js';

export default {
  async mount(el) {
    let crossColor = 'U';
    let inspectSec = 15; // 0 | 8 | 15
    let xcrossMode = false;
    let scoring = 'stm';
    let scramble = '';
    let solution = null;
    let timerState = 'idle'; // 'idle' | 'inspecting' | 'holding' | 'ready' | 'running'
    let holdTimerId = null;
    let inspectTimerId = null;
    let inspectStart = 0;
    let runStart = 0;
    let rafId = null;
    let ignoreNextKeyup = false;
    let player = null;
    let solveSeq = 0;
    const crossLab = new CrossLabClient();

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Cross &amp; X-Cross Trainer</h3>
            <div class="muted" style="font-size:0.82rem;">Luyện nhìn trước toàn bộ Cross (≤ 8 moves) trong thời gian quan sát &amp; đối chiếu bằng Cross Lab Worker.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="crColorSel" class="input" style="width:auto;">
              <option value="auto">Cross: Tự động (tốt nhất)</option>
              ${CROSS_COLORS.map((c) => {
                const meta = getCrossColorMeta(c.id);
                return `<option value="${meta.id}" ${meta.id === crossColor ? 'selected' : ''}>Cross: ${escapeHtml(meta.fullLabel)}</option>`;
              }).join('')}
            </select>
            <select id="crInspSel" class="input" style="width:auto;">
              <option value="15">Quan sát: 15s</option>
              <option value="8">Quan sát: 8s</option>
              <option value="0">Tắt quan sát</option>
            </select>
            <select id="crScoringSel" class="input" style="width:auto;">
              <option value="stm">Ngắn nhất (STM)</option>
              <option value="ergonomic">Dễ xoay</option>
            </select>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
              <input type="checkbox" id="crXcrossCb"> Chế độ X-Cross
            </label>
            <button id="crNewBtn" type="button" class="btn btn-primary btn-sm">Scramble mới</button>
          </div>
        </div>

        <div class="scramble-box" style="margin-bottom:14px;">
          <div id="crScramText" class="scramble-text">Đang tạo scramble…</div>
        </div>

        <div id="crTimerZone" class="timer-center-card" style="min-height:200px;padding:16px;border:1px solid var(--border);border-radius:14px;background:rgba(0,0,0,0.22);">
          <div id="crHint" class="muted" style="font-size:0.84rem;">Nhấn Space để bắt đầu đếm ngược quan sát (hoặc giữ Space để chạy ngay)</div>
          <div id="crTimerDisplay" class="timer-readout idle">0.00</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
            <button id="crSolveBtn" type="button" class="btn btn-sm">💡 Xem lời giải tối ưu &amp; 3D</button>
            <a id="crOpenLabLink" class="btn btn-sm" href="#/cross">🧭 Mở trong Cross Lab</a>
          </div>
        </div>
      </div>

      <div id="crSolCard" class="card hidden">
        <div class="card-title-row">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h3 id="crSolTitle" style="margin:0;">Lời giải Cross tối ưu</h3>
            <span id="crSolColorBadge" class="badge hidden"></span>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span id="crSolMovesBadge" class="badge badge-pass mono">0 moves</span>
            <span id="crSolErgBadge" class="badge mono hidden"></span>
          </div>
        </div>
        <div id="crSolText" class="mono" style="font-size:1.05rem;color:var(--accent);margin-bottom:12px;"></div>
        <div id="crPlayerHost"></div>
      </div>
    `;

    const colorSel = el.querySelector('#crColorSel');
    const inspSel = el.querySelector('#crInspSel');
    const scoringSel = el.querySelector('#crScoringSel');
    const xcrossCb = el.querySelector('#crXcrossCb');
    const scramEl = el.querySelector('#crScramText');
    const openLabLink = el.querySelector('#crOpenLabLink');
    const timerZone = el.querySelector('#crTimerZone');
    const timerDisp = el.querySelector('#crTimerDisplay');
    const hintEl = el.querySelector('#crHint');
    const solCard = el.querySelector('#crSolCard');

    function setTimerClass(cls) {
      timerDisp.classList.remove('idle', 'inspection', 'holding', 'ready', 'running');
      timerDisp.classList.add(cls);
    }

    function cancelAllTimers() {
      if (holdTimerId) { clearTimeout(holdTimerId); holdTimerId = null; }
      if (inspectTimerId) { clearInterval(inspectTimerId); inspectTimerId = null; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      timerState = 'idle';
      ignoreNextKeyup = false;
      setTimerClass('idle');
    }

    async function loadNewScramble() {
      cancelAllTimers();
      timerDisp.textContent = '0.00';
      solCard.classList.add('hidden');
      if (player) { player.dispose(); player = null; }
      solution = null;
      scramEl.textContent = 'Đang tạo scramble…';
      scramble = await getScramble('333');
      if (!el.isConnected) return;
      scramEl.textContent = scramble;
      openLabLink.href = `#/cross?scramble=${encodeURIComponent(scramble)}`;
      hintEl.textContent = inspectSec > 0
        ? `Nhấn Space (hoặc chạm) để bắt đầu quan sát ${inspectSec}s`
        : 'Giữ Space (hoặc chạm giữ) để bắt đầu bấm giờ';
    }

    async function showSolution() {
      if (!scramble) return;
      const reqId = ++solveSeq;
      solCard.classList.remove('hidden');
      el.querySelector('#crSolTitle').textContent = xcrossMode ? 'Lời giải X-Cross tối ưu' : 'Lời giải Cross tối ưu';
      el.querySelector('#crSolText').textContent = 'Đang tìm lời giải tối ưu…';
      el.querySelector('#crSolColorBadge').classList.add('hidden');
      el.querySelector('#crSolErgBadge').classList.add('hidden');

      try {
        const res = await crossLab.solve(scramble, {
          mode: xcrossMode ? 'xcross' : 'cross',
          color: crossColor,
          scoring,
          includeDirections: crossColor === 'auto',
          cancelPrevious: true
        });
        if (reqId !== solveSeq || !el.isConnected) return;

        const primary = res.primary;
        solution = primary;
        const meta = getCrossColorMeta(primary.color);
        const prefix = primary.rotation ? `(${primary.rotation}) ` : '';
        const mvStr = primary.moves || '(Đã giải sẵn!)';

        el.querySelector('#crSolText').textContent = prefix + mvStr;
        el.querySelector('#crSolMovesBadge').textContent = `${primary.stm} STM`;

        const colBadge = el.querySelector('#crSolColorBadge');
        colBadge.textContent = meta.fullLabel;
        colBadge.classList.remove('hidden');

        const ergBadge = el.querySelector('#crSolErgBadge');
        ergBadge.textContent = `Thuận tay: ${primary.ergonomicScore}`;
        ergBadge.classList.remove('hidden');

        const host = el.querySelector('#crPlayerHost');
        if (player) { player.dispose(); player = null; }
        const setup = [scramble, primary.rotation].filter(Boolean).join(' ');
        player = new AlgPlayer(host, {
          size: 3,
          alg: primary.moves || '',
          setup,
          stages: primary.stages,
          mask: xcrossMode ? 'xcross' : 'cross'
        });
      } catch (err) {
        if (err?.aborted) return;
        el.querySelector('#crSolText').textContent = `Lỗi tìm lời giải: ${err.message}`;
      }
    }

    function startInspection() {
      timerState = 'inspecting';
      inspectStart = performance.now();
      setTimerClass('inspection');
      hintEl.textContent = 'Đang quan sát! Giữ Space rồi thả để bắt đầu giải.';
      let warned8 = false;
      let warned12 = false;
      inspectTimerId = setInterval(() => {
        const elapsed = (performance.now() - inspectStart) / 1000;
        const rem = Math.ceil(inspectSec - elapsed);
        if (rem > 0) {
          timerDisp.textContent = String(rem);
          if (inspectSec >= 12 && !warned8 && elapsed >= 8) { warned8 = true; speak('8 seconds'); }
          if (inspectSec >= 15 && !warned12 && elapsed >= 12) { warned12 = true; speak('12 seconds'); }
        } else {
          timerDisp.textContent = '+2';
        }
      }, 100);
    }

    function timerLoop() {
      if (timerState !== 'running') return;
      timerDisp.textContent = formatTime(performance.now() - runStart, store.get().precision || 2);
      rafId = requestAnimationFrame(timerLoop);
    }

    function handlePressStart() {
      if (timerState === 'running') {
        ignoreNextKeyup = true;
        const elapsed = performance.now() - runStart;
        cancelAllTimers();
        timerDisp.textContent = formatTime(elapsed, store.get().precision || 2);
        playClick(true);
        hintEl.textContent = 'Xong! Bấm "Xem lời giải tối ưu & 3D" để đối chiếu.';
        return;
      }

      if (timerState === 'idle' && inspectSec > 0) {
        ignoreNextKeyup = true;
        startInspection();
        return;
      }

      if (timerState === 'idle' || timerState === 'inspecting') {
        if (inspectTimerId) { clearInterval(inspectTimerId); inspectTimerId = null; }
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
        if (inspectSec > 0 && inspectStart > 0) {
          startInspection();
        } else {
          timerState = 'idle';
          setTimerClass('idle');
        }
      } else if (timerState === 'ready') {
        timerState = 'running';
        runStart = performance.now();
        setTimerClass('running');
        hintEl.textContent = 'Đang giải Cross… Bấm Space/chạm để dừng.';
        timerLoop();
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
        cancelAllTimers();
        timerDisp.textContent = '0.00';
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

    function onTouchStart(e) {
      if (e.target.closest('button') || e.target.closest('a')) return;
      e.preventDefault();
      handlePressStart();
    }
    function onTouchEnd(e) {
      if (e.target.closest('button') || e.target.closest('a')) return;
      e.preventDefault();
      handlePressEnd();
    }

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    timerZone.addEventListener('touchstart', onTouchStart, { passive: false });
    timerZone.addEventListener('touchend', onTouchEnd, { passive: false });

    colorSel.addEventListener('change', () => {
      crossColor = colorSel.value;
      if (!solCard.classList.contains('hidden')) showSolution();
    });
    inspSel.addEventListener('change', () => {
      inspectSec = Number(inspSel.value);
      cancelAllTimers();
      timerDisp.textContent = '0.00';
    });
    scoringSel.addEventListener('change', () => {
      scoring = scoringSel.value;
      if (!solCard.classList.contains('hidden')) showSolution();
    });
    xcrossCb.addEventListener('change', () => {
      xcrossMode = xcrossCb.checked;
      if (!solCard.classList.contains('hidden')) showSolution();
    });
    el.querySelector('#crNewBtn').addEventListener('click', loadNewScramble);
    el.querySelector('#crSolveBtn').addEventListener('click', showSolution);

    await loadNewScramble();

    this._cleanup = () => {
      solveSeq++;
      cancelAllTimers();
      if (player) { player.dispose(); player = null; }
      crossLab.dispose();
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
