// Trang Mô Phỏng & Giải Tối Ưu Pyraminx (#/pyraminx)
import { Pyraminx, PYRA_COLORS, tokenizePyraAlg, parsePyraMove } from '../puzzles/pyraminx.js';
import { solvePyraminx, initPyraSolver } from '../puzzles/pyra-solver.js';
import { renderPyraminxNet } from '../puzzles/pyra-net.js';
import { getScramble } from '../cube/scramble.js';
import { toast, copyToClipboard } from '../core/ui.js';

const MANUAL_BODY_MOVES = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"];
const MANUAL_TIP_MOVES = ['u', "u'", 'l', "l'", 'r', "r'", 'b', "b'"];

let playTimer = null;

function stopPlaybackTimer() {
  if (playTimer !== null) {
    clearTimeout(playTimer);
    playTimer = null;
  }
}

export default {
  mount(el) {
    stopPlaybackTimer();

    let basePyra = new Pyraminx();
    let solution = null; // { bodyMoves, tipMoves, fullMoves, totalMoves, ... }
    let cursor = 0;
    let playing = false;
    let speed = 1;

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h2 style="margin:0;">🔺 Pyraminx — Mô phỏng 36 mặt &amp; Giải tối ưu</h2>
            <p class="muted" style="margin:4px 0 0;font-size:0.84rem;">
              Thuật toán Meet-in-the-Middle tìm lời giải tối ưu phần thân (≤ 11 bước) và cân chỉnh 4 đỉnh độc lập.
            </p>
          </div>
          <span id="pyraStateBadge" class="badge badge-pass">✓ Đã giải</span>
        </div>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <label for="pyraScramInput" class="muted" style="font-size:0.84rem;">
            Nhập chuỗi scramble WCA (gồm <code>U, L, R, B</code>, đỉnh <code>u, l, r, b</code> và dấu <code>'</code>):
          </label>
          <textarea id="pyraScramInput" class="input mono" rows="2" placeholder="Ví dụ: U L' R B' U' R L u r' b"></textarea>

          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn" id="pyraRandBtn">🎲 Scramble ngẫu nhiên</button>
            <button type="button" class="btn btn-danger" id="pyraClearBtn">🗑 Xoá</button>
            <button type="button" class="btn btn-primary" id="pyraSolveBtn">⚡ Giải tối ưu</button>
            <span id="pyraSolveMeta" class="muted" style="font-size:0.8rem;"></span>
          </div>
          <div id="pyraErrBox" class="muted hidden" style="font-size:0.82rem;color:#ff8078;"></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-title-row">
            <h3 style="margin:0;">Lưới phẳng 2D (36 tam giác)</h3>
            <span id="pyraStepBadge" class="badge">Trạng thái ban đầu</span>
          </div>

          <div id="pyraNetHost" style="padding:8px 0;"></div>

          <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:6px;font-size:0.76rem;" class="muted">
            <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PYRA_COLORS.F};vertical-align:middle;margin-right:4px;"></i>F: Xanh lá</span>
            <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PYRA_COLORS.L};vertical-align:middle;margin-right:4px;"></i>L: Đỏ</span>
            <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PYRA_COLORS.R};vertical-align:middle;margin-right:4px;"></i>R: Xanh dương</span>
            <span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PYRA_COLORS.D};vertical-align:middle;margin-right:4px;"></i>D: Vàng</span>
          </div>

          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
            <div class="muted" style="font-size:0.78rem;margin-bottom:6px;">Xoay thử thủ công (cộng vào scramble):</div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px;" id="pyraBodyPad"></div>
            <div style="display:flex;flex-wrap:wrap;gap:5px;" id="pyraTipPad"></div>
          </div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h3 style="margin:0;">Lời giải tối ưu</h3>
              <span id="pyraTotalBadge" class="badge badge-accent">0 bước</span>
            </div>
            <button type="button" class="btn btn-sm" id="pyraCopyBtn" disabled>📋 Sao chép</button>
          </div>

          <div id="pyraNoSolHint" class="muted" style="font-size:0.86rem;padding:12px 0;">
            Nhập hoặc tạo scramble ngẫu nhiên rồi bấm <strong>Giải tối ưu</strong> để xem từng bước giải.
          </div>

          <div id="pyraSolPanel" class="hidden">
            <div style="display:grid;gap:10px;margin-bottom:12px;">
              <div style="padding:10px 12px;border-radius:10px;background:rgba(0,0,0,0.24);border:1px solid var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                  <strong style="font-size:0.86rem;">Phần thân</strong>
                  <span id="pyraBodyCount" class="badge badge-accent">0 bước</span>
                </div>
                <div id="pyraBodyAlg" class="mono" style="font-size:0.9rem;word-break:break-word;"></div>
              </div>

              <div style="padding:10px 12px;border-radius:10px;background:rgba(0,0,0,0.24);border:1px solid var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                  <strong style="font-size:0.86rem;">Phần đỉnh</strong>
                  <span id="pyraTipCount" class="badge">0 bước</span>
                </div>
                <div id="pyraTipAlg" class="mono" style="font-size:0.9rem;word-break:break-word;"></div>
              </div>
            </div>

            <div class="muted" style="font-size:0.78rem;margin-bottom:4px;">Trình phát từng bước (bấm vào từng nước đi để nhảy tới):</div>
            <div class="move-pills" id="pyraPills"></div>

            <div class="player-controls" style="margin-top:10px;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" id="pyraFirstBtn" title="Về trạng thái scramble">|&lt;</button>
                <button type="button" class="btn btn-sm" id="pyraPrevBtn" title="Lùi 1 bước">&lt;</button>
                <button type="button" class="btn btn-primary btn-sm" id="pyraPlayBtn">▶ Phát</button>
                <button type="button" class="btn btn-sm" id="pyraNextBtn" title="Tiến 1 bước">&gt;</button>
                <button type="button" class="btn btn-sm" id="pyraLastBtn" title="Tới trạng thái đã giải">&gt;|</button>
              </div>
              <div style="display:flex;align-items:center;gap:8px;font-size:0.82rem;">
                <span class="muted">Tốc độ:</span>
                <input type="range" id="pyraSpeedRange" min="0.25" max="4" step="0.25" value="1" style="width:96px;">
                <span id="pyraSpeedVal" class="mono">1x</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const scramInput = el.querySelector('#pyraScramInput');
    const errBox = el.querySelector('#pyraErrBox');
    const stateBadge = el.querySelector('#pyraStateBadge');
    const stepBadge = el.querySelector('#pyraStepBadge');
    const netHost = el.querySelector('#pyraNetHost');
    const solveMeta = el.querySelector('#pyraSolveMeta');
    const totalBadge = el.querySelector('#pyraTotalBadge');
    const copyBtn = el.querySelector('#pyraCopyBtn');
    const noSolHint = el.querySelector('#pyraNoSolHint');
    const solPanel = el.querySelector('#pyraSolPanel');
    const bodyCountEl = el.querySelector('#pyraBodyCount');
    const bodyAlgEl = el.querySelector('#pyraBodyAlg');
    const tipCountEl = el.querySelector('#pyraTipCount');
    const tipAlgEl = el.querySelector('#pyraTipAlg');
    const pillsEl = el.querySelector('#pyraPills');
    const playBtn = el.querySelector('#pyraPlayBtn');
    const speedRange = el.querySelector('#pyraSpeedRange');
    const speedVal = el.querySelector('#pyraSpeedVal');

    // Khởi tạo nút xoay thủ công
    const bodyPad = el.querySelector('#pyraBodyPad');
    const tipPad = el.querySelector('#pyraTipPad');
    const appendManualMove = (mv) => {
      const cur = scramInput.value.trim();
      scramInput.value = cur ? `${cur} ${mv}` : mv;
      applyScrambleFromInput();
    };
    for (const mv of MANUAL_BODY_MOVES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm mono';
      btn.textContent = mv;
      btn.addEventListener('click', () => appendManualMove(mv));
      bodyPad.appendChild(btn);
    }
    for (const mv of MANUAL_TIP_MOVES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm mono';
      btn.textContent = mv;
      btn.addEventListener('click', () => appendManualMove(mv));
      tipPad.appendChild(btn);
    }

    function pausePlayback() {
      playing = false;
      stopPlaybackTimer();
      playBtn.textContent = '▶ Phát';
    }

    function getCurrentViewPyra() {
      const view = basePyra.clone();
      if (solution && cursor > 0) {
        view.apply(solution.fullMoves.slice(0, cursor));
      }
      return view;
    }

    function renderView() {
      const viewPyra = getCurrentViewPyra();
      netHost.innerHTML = renderPyraminxNet(viewPyra, { maxWidth: 370 });

      const solved = viewPyra.isSolved();
      stateBadge.className = `badge ${solved ? 'badge-pass' : 'badge-warn'}`;
      stateBadge.textContent = solved ? '✓ Đã giải' : 'Chưa giải';

      if (!solution) {
        stepBadge.textContent = scramInput.value.trim() ? 'Trạng thái sau scramble' : 'Trạng thái chuẩn';
        stepBadge.className = 'badge';
      } else {
        const total = solution.fullMoves.length;
        stepBadge.textContent = cursor === 0
          ? `Bước 0 / ${total} (Scramble)`
          : `Bước ${cursor} / ${total}${solved ? ' • Hoàn tất' : ''}`;
        stepBadge.className = `badge ${solved ? 'badge-pass' : 'badge-accent'}`;
      }

      renderPills();
    }

    function renderPills() {
      if (!solution) {
        pillsEl.innerHTML = '';
        return;
      }
      pillsEl.innerHTML = '';
      const startPill = document.createElement('span');
      startPill.className = `move-pill ${cursor === 0 ? 'active' : 'done'}`;
      startPill.textContent = '0. Scramble';
      startPill.addEventListener('click', () => jumpTo(0));
      pillsEl.appendChild(startPill);

      const bodyLen = solution.bodyMoves.length;
      solution.fullMoves.forEach((mv, idx) => {
        const stepNum = idx + 1;
        const isTip = idx >= bodyLen;
        const pill = document.createElement('span');
        let cls = 'move-pill';
        if (stepNum < cursor) cls += ' done';
        else if (stepNum === cursor) cls += ' active';
        pill.className = cls;
        pill.title = isTip ? 'Xoay đỉnh' : 'Xoay phần thân';
        pill.textContent = `${stepNum}. ${mv}`;
        if (isTip) {
          pill.style.borderStyle = 'dashed';
        }
        pill.addEventListener('click', () => jumpTo(stepNum));
        pillsEl.appendChild(pill);
      });
    }

    function clearSolution() {
      pausePlayback();
      solution = null;
      cursor = 0;
      totalBadge.textContent = '0 bước';
      copyBtn.disabled = true;
      noSolHint.classList.remove('hidden');
      solPanel.classList.add('hidden');
      solveMeta.textContent = '';
    }

    function jumpTo(step) {
      if (!solution) return;
      pausePlayback();
      cursor = Math.max(0, Math.min(solution.fullMoves.length, step));
      renderView();
    }

    function stepForward() {
      if (!solution) return;
      if (cursor >= solution.fullMoves.length) {
        pausePlayback();
        return;
      }
      cursor++;
      renderView();
    }

    function stepBack() {
      if (!solution || cursor <= 0) return;
      pausePlayback();
      cursor--;
      renderView();
    }

    function scheduleNextTick() {
      stopPlaybackTimer();
      if (!playing || !solution) return;
      if (cursor >= solution.fullMoves.length) {
        pausePlayback();
        return;
      }
      const delay = Math.max(110, Math.round(580 / speed));
      playTimer = setTimeout(() => {
        if (!playing || !solution) return;
        if (cursor < solution.fullMoves.length) {
          cursor++;
          renderView();
          if (cursor < solution.fullMoves.length) {
            scheduleNextTick();
          } else {
            pausePlayback();
          }
        } else {
          pausePlayback();
        }
      }, delay);
    }

    function togglePlay() {
      if (!solution || solution.fullMoves.length === 0) return;
      if (playing) {
        pausePlayback();
      } else {
        if (cursor >= solution.fullMoves.length) {
          cursor = 0;
          renderView();
        }
        playing = true;
        playBtn.textContent = '⏸ Tạm dừng';
        scheduleNextTick();
      }
    }

    function applyScrambleFromInput() {
      pausePlayback();
      const raw = scramInput.value.trim();
      try {
        const tokens = tokenizePyraAlg(raw);
        for (const tok of tokens) parsePyraMove(tok);
        const nextPyra = new Pyraminx().apply(tokens);
        basePyra = nextPyra;
        errBox.classList.add('hidden');
        errBox.textContent = '';
        clearSolution();
        renderView();
        return true;
      } catch (e) {
        errBox.textContent = e.message;
        errBox.classList.remove('hidden');
        stateBadge.className = 'badge badge-fail';
        stateBadge.textContent = '⚠ Lỗi ký hiệu';
        return false;
      }
    }

    function runSolve() {
      if (!applyScrambleFromInput()) {
        toast('Scramble chưa hợp lệ, vui lòng kiểm tra lại.', 'error');
        return;
      }
      const t0 = performance.now();
      const stats = initPyraSolver();
      const res = solvePyraminx(basePyra);
      const solveMs = (performance.now() - t0).toFixed(1);

      solution = res;
      cursor = 0;
      noSolHint.classList.add('hidden');
      solPanel.classList.remove('hidden');
      copyBtn.disabled = res.totalMoves === 0;

      totalBadge.textContent = `${res.totalMoves} bước`;
      bodyCountEl.textContent = `${res.bodyMoves.length} bước`;
      bodyAlgEl.textContent = res.bodyMoves.length ? res.bodyAlg : 'Đã hoàn chỉnh (0 bước)';
      tipCountEl.textContent = `${res.tipMoves.length} bước`;
      tipAlgEl.textContent = res.tipMoves.length ? res.tipAlg : 'Không cần chỉnh đỉnh (0 bước)';

      solveMeta.textContent = `Tìm thấy trong ${solveMs} ms (bảng MITM ${stats.states.toLocaleString('vi-VN')} trạng thái)`;
      renderView();
    }

    scramInput.addEventListener('input', applyScrambleFromInput);

    el.querySelector('#pyraRandBtn').addEventListener('click', async () => {
      const scr = await getScramble('pyram');
      scramInput.value = scr;
      applyScrambleFromInput();
    });

    el.querySelector('#pyraClearBtn').addEventListener('click', () => {
      scramInput.value = '';
      basePyra = new Pyraminx();
      errBox.classList.add('hidden');
      errBox.textContent = '';
      clearSolution();
      renderView();
    });

    el.querySelector('#pyraSolveBtn').addEventListener('click', runSolve);

    copyBtn.addEventListener('click', () => {
      if (!solution || !solution.alg) return;
      copyToClipboard(solution.alg, copyBtn);
    });

    el.querySelector('#pyraFirstBtn').addEventListener('click', () => jumpTo(0));
    el.querySelector('#pyraPrevBtn').addEventListener('click', stepBack);
    el.querySelector('#pyraNextBtn').addEventListener('click', () => {
      pausePlayback();
      stepForward();
    });
    el.querySelector('#pyraLastBtn').addEventListener('click', () => {
      if (solution) jumpTo(solution.fullMoves.length);
    });
    playBtn.addEventListener('click', togglePlay);

    speedRange.addEventListener('input', () => {
      speed = Number(speedRange.value) || 1;
      speedVal.textContent = `${speed}x`;
    });

    // Hiển thị net chuẩn ban đầu
    renderView();
  },

  unmount() {
    stopPlaybackTimer();
  }
};
