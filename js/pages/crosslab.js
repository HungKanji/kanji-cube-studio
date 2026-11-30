// Phòng thí nghiệm Cross (Cross Lab #/cross): Cross tối ưu, Cross+1 F2L, X-Cross, XX-Cross, So sánh 6 màu & Điểm thuận tay
import { Cube } from '../cube/sim.js';
import { AlgPlayer } from '../cube/player.js';
import { invertAlg } from '../cube/notation.js';
import { getScramble } from '../cube/scramble.js';
import { ColorInput } from '../solver/color-input.js';
import { solveKociemba } from '../solver/kociemba.js';
import { validateFacelets, normalizeFaceletsToCanonical } from '../solver/validate.js';
import {
  CrossLabClient,
  CROSS_COLORS,
  CROSS_MODES,
  SCORING_MODES,
  getCrossColorMeta
} from '../solver/crosslab.js';
import { showModal, toast, copyToClipboard } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

function injectStylesOnce() {
  if (document.getElementById('kanjiCrossLabCss')) return;
  const style = document.createElement('style');
  style.id = 'kanjiCrossLabCss';
  style.textContent = `
    .cl-seg-group { display: flex; flex-wrap: wrap; gap: 6px; }
    .cl-chip {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 12px; border-radius: 10px;
      border: 1px solid var(--border); background: var(--surface-2);
      color: var(--text); font-size: 0.83rem; font-weight: 600;
      cursor: pointer; transition: border-color 0.14s, background 0.14s, transform 0.08s;
    }
    .cl-chip:hover { border-color: var(--accent); transform: translateY(-1px); }
    .cl-chip.active {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent) 16%, transparent);
      color: var(--accent);
    }
    .cl-dot {
      width: 13px; height: 13px; border-radius: 4px;
      border: 1px solid rgba(128,128,128,0.55); flex-shrink: 0;
    }
    .cl-sol-box {
      padding: 12px 14px; border-radius: 12px;
      border: 1px solid var(--border); background: rgba(0, 0, 0, 0.28);
      font-size: 1.05rem; line-height: 1.6; word-break: break-word;
    }
    body.theme-light .cl-sol-box { background: rgba(0, 0, 0, 0.05); }
    .cl-stage-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 10px; margin-top: 12px;
    }
    .cl-stage-item {
      padding: 10px 12px; border-radius: 10px;
      border: 1px solid var(--border); background: rgba(0,0,0,0.18);
    }
    body.theme-light .cl-stage-item { background: rgba(0,0,0,0.04); }
    tr.cl-row-shortest {
      background: color-mix(in srgb, var(--accent) 9%, transparent);
    }
    tr.cl-row-pinned {
      box-shadow: inset 3px 0 0 var(--accent);
    }
  `;
  document.head.appendChild(style);
}

export default {
  async mount(el, params = {}) {
    injectStylesOnce();

    let inputTab = 'scramble'; // 'scramble' | 'color'
    let mode = 'cross'; // 'cross' | 'c1' | 'xcross' | 'xxcross'
    let scoring = 'stm'; // 'stm' | 'ergonomic'
    let colorPin = 'auto'; // 'auto' | 'U' | 'D' | 'F' | 'B' | 'R' | 'L'
    let currentScramble = (params?.query?.scramble || '').trim();
    let currentFacelets = SOLVED_FACELETS;
    let lastResult = null; // { primary, directions, sourceType, sourceScramble, sourceFacelets }

    const client = new CrossLabClient();
    let colorInput = null;
    let activeModal = null;
    let modalPlayer = null;
    let solveCounter = 0;

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h2 style="margin:0;">🧭 Cross Lab — Phân tích Cross &amp; X-Cross</h2>
            <div class="muted" style="font-size:0.82rem;margin-top:2px;">
              Tìm lời giải tối ưu cho 6 hướng màu, so sánh độ ngắn (STM) và độ thuận tay khi giải thực chiến.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn btn-sm" id="clCopyLinkBtn">🔗 Sao chép link</button>
            <button type="button" class="btn btn-primary btn-sm" id="clSolveBtn">⚡ Phân tích ngay</button>
          </div>
        </div>

        <div class="tabs-bar" id="clInputTabs">
          <button type="button" class="tab-chip active" data-tab="scramble">⌨ Nhập Scramble</button>
          <button type="button" class="tab-chip" data-tab="color">🎨 Tô màu</button>
        </div>

        <div id="clPaneScramble">
          <div style="display:flex;flex-direction:column;gap:8px;">
            <textarea id="clScramInp" class="input mono" rows="2" placeholder="Nhập chuỗi scramble WCA (ví dụ: R U2 F' L2 D B' R2 U'...)"></textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" id="clRandBtn">🎲 Scramble ngẫu nhiên</button>
                <button type="button" class="btn btn-sm" id="clClearBtn">✕ Xoá</button>
              </div>
              <span id="clScramErr" style="font-size:0.8rem;color:#ff8078;"></span>
            </div>
          </div>
        </div>

        <div id="clPaneColor" class="hidden">
          <div id="clColorHost"></div>
        </div>
      </div>

      <!-- Tuỳ chọn thuật toán & hướng màu -->
      <div class="card">
        <div class="grid-2">
          <div>
            <div class="muted" style="font-size:0.78rem;margin-bottom:6px;font-weight:700;">CHẾ ĐỘ GIẢI</div>
            <div class="cl-seg-group" id="clModeGroup">
              ${CROSS_MODES.map((m) => `
                <button type="button" class="cl-chip ${m.id === mode ? 'active' : ''}" data-mode="${m.id}" title="${escapeHtml(m.desc)}">
                  ${escapeHtml(m.label)}
                </button>
              `).join('')}
            </div>
          </div>

          <div>
            <div class="muted" style="font-size:0.78rem;margin-bottom:6px;font-weight:700;">TIÊU CHÍ CHẤM ĐIỂM</div>
            <div class="cl-seg-group" id="clScoringGroup">
              ${SCORING_MODES.map((s) => `
                <button type="button" class="cl-chip ${s.id === scoring ? 'active' : ''}" data-scoring="${s.id}" title="${escapeHtml(s.desc)}">
                  ${escapeHtml(s.label)}
                </button>
              `).join('')}
            </div>
          </div>
        </div>

        <div style="margin-top:12px;">
          <div class="muted" style="font-size:0.78rem;margin-bottom:6px;font-weight:700;">HƯỚNG MÀU CROSS</div>
          <div class="cl-seg-group" id="clColorGroup">
            <button type="button" class="cl-chip active" data-color="auto">✨ Tự động (tốt nhất)</button>
            ${CROSS_COLORS.map((c) => {
              const meta = getCrossColorMeta(c.id);
              return `
                <button type="button" class="cl-chip" data-color="${c.id}" title="Ghim màu ${escapeHtml(meta.fullLabel)}">
                  <span class="cl-dot" style="background:${meta.hex};"></span>
                  <span>Ghim ${escapeHtml(meta.label)}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- Trạng thái đang tính -->
      <div id="clLoadingCard" class="card hidden">
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="badge badge-warn">⏳ Đang tính…</span>
          <span id="clLoadingText" class="muted" style="font-size:0.86rem;">Đang phân tích 6 hướng màu trong Worker…</span>
        </div>
      </div>

      <!-- Kết quả chính -->
      <div id="clResultCard" class="card hidden">
        <div class="card-title-row">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span id="clResColorDot" class="cl-dot" style="width:16px;height:16px;"></span>
            <h3 id="clResTitle" style="margin:0;">Kết quả</h3>
            <span id="clResStatusBadge" class="badge badge-pass">Tối ưu</span>
            <span id="clResStmBadge" class="badge badge-accent mono">0 STM</span>
            <span id="clResErgBadge" class="badge mono">Điểm: 0</span>
            <span id="clResSlotBadge" class="badge hidden"></span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" id="clCopySolBtn">📋 Sao chép lời giải</button>
            <button type="button" class="btn btn-gold btn-sm" id="clTryNowBtn">▶ Thử ngay</button>
          </div>
        </div>

        <div id="clResRotNote" class="muted" style="font-size:0.82rem;margin-bottom:8px;"></div>
        <div id="clResMoves" class="cl-sol-box mono"></div>
        <div id="clResStages" class="cl-stage-grid hidden"></div>
      </div>

      <!-- Bảng so sánh 6 hướng màu -->
      <div id="clCompareCard" class="card hidden">
        <div class="card-title-row">
          <h3 style="margin:0;">Bảng so sánh 6 hướng màu</h3>
          <span class="muted" style="font-size:0.8rem;">Bấm "Ghim màu" để chuyển hướng hoặc "Thử ngay" để xem 3D</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Màu Cross</th>
                <th>Xoay chuẩn</th>
                <th>Số bước</th>
                <th>Thuận tay</th>
                <th>Lời giải</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody id="clCompareBody"></tbody>
          </table>
        </div>
      </div>
    `;

    const scramInp = el.querySelector('#clScramInp');
    const scramErr = el.querySelector('#clScramErr');
    const paneScram = el.querySelector('#clPaneScramble');
    const paneColor = el.querySelector('#clPaneColor');
    const loadingCard = el.querySelector('#clLoadingCard');
    const loadingText = el.querySelector('#clLoadingText');
    const resultCard = el.querySelector('#clResultCard');
    const compareCard = el.querySelector('#clCompareCard');
    const compareBody = el.querySelector('#clCompareBody');

    if (currentScramble) {
      scramInp.value = currentScramble;
    }

    function syncScrambleToFacelets(scram) {
      scramErr.textContent = '';
      const cube = new Cube(3).apply(scram);
      currentFacelets = cube.toFacelets();
      if (colorInput) colorInput.setFacelets(currentFacelets);
      return cube;
    }

    colorInput = new ColorInput(el.querySelector('#clColorHost'), {
      initialFacelets: currentFacelets,
      onChange: (facelets) => {
        currentFacelets = facelets;
      }
    });

    function switchInputTab(next) {
      inputTab = next;
      el.querySelectorAll('#clInputTabs .tab-chip').forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === next);
      });
      paneScram.classList.toggle('hidden', next !== 'scramble');
      paneColor.classList.toggle('hidden', next !== 'color');
    }

    el.querySelector('#clInputTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      const next = btn.dataset.tab;
      if (next === 'color' && inputTab === 'scramble') {
        try {
          syncScrambleToFacelets(scramInp.value.trim());
        } catch { /* giữ nguyên facelets hiện tại nếu scramble đang dở */ }
      }
      switchInputTab(next);
    });

    function updateControlChips() {
      el.querySelectorAll('#clModeGroup .cl-chip').forEach((b) => {
        b.classList.toggle('active', b.dataset.mode === mode);
      });
      el.querySelectorAll('#clScoringGroup .cl-chip').forEach((b) => {
        b.classList.toggle('active', b.dataset.scoring === scoring);
      });
      el.querySelectorAll('#clColorGroup .cl-chip').forEach((b) => {
        b.classList.toggle('active', b.dataset.color === colorPin);
      });
    }

    el.querySelector('#clModeGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      mode = btn.dataset.mode;
      updateControlChips();
      runAnalysis();
    });

    el.querySelector('#clScoringGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-scoring]');
      if (!btn) return;
      scoring = btn.dataset.scoring;
      updateControlChips();
      runAnalysis();
    });

    el.querySelector('#clColorGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      colorPin = btn.dataset.color;
      updateControlChips();
      if (lastResult && lastResult.directions?.length === 6) {
        // Nếu đã có kết quả và không phải XX-Cross thiếu timeout 8s cho màu vừa ghim thì cập nhật tức thì
        const target = colorPin === 'auto'
          ? lastResult.directions.find((d) => d.isShortest) || lastResult.directions[0]
          : lastResult.directions.find((d) => d.color === colorPin);
        if (target && !(mode === 'xxcross' && !target.optimal && colorPin !== 'auto')) {
          lastResult.primary = target;
          renderResults();
          return;
        }
      }
      runAnalysis();
    });

    function renderPrimary(res) {
      const meta = getCrossColorMeta(res.color);
      el.querySelector('#clResColorDot').style.background = meta.hex;
      const pinText = colorPin === 'auto' ? 'Tự động chọn tốt nhất' : 'Đang ghim màu';
      const modeName = CROSS_MODES.find((m) => m.id === res.mode)?.label || res.mode;
      el.querySelector('#clResTitle').textContent = `${modeName} — Cross ${meta.fullLabel} (${pinText})`;

      const statusBadge = el.querySelector('#clResStatusBadge');
      const isApprox = res.statusLabel === 'Gần tối ưu';
      statusBadge.className = `badge ${isApprox ? 'badge-warn' : 'badge-pass'}`;
      statusBadge.textContent = res.statusLabel || (res.optimal ? 'Tối ưu' : 'Gần tối ưu');

      el.querySelector('#clResStmBadge').textContent = `${res.stm} STM`;
      el.querySelector('#clResErgBadge').textContent = `Điểm thuận tay: ${res.ergonomicScore}`;

      const slotBadge = el.querySelector('#clResSlotBadge');
      if (res.solvedSlots && res.solvedSlots.length) {
        slotBadge.textContent = `Slot: ${res.solvedSlots.join(' + ')}`;
        slotBadge.classList.remove('hidden');
      } else {
        slotBadge.classList.add('hidden');
      }

      const rotNote = el.querySelector('#clResRotNote');
      rotNote.innerHTML = res.rotation
        ? `Xoay chuẩn đưa mặt <strong>${escapeHtml(meta.label)}</strong> xuống đáy D: <span class="badge mono">${escapeHtml(res.rotation)}</span>`
        : `Mặt <strong>${escapeHtml(meta.label)}</strong> đã ở đáy D (không cần xoay chuẩn).`;

      el.querySelector('#clResMoves').textContent = res.moves || '(Đã giải sẵn — 0 bước!)';

      const stagesEl = el.querySelector('#clResStages');
      if (res.stages && res.stages.length > 1) {
        stagesEl.classList.remove('hidden');
        stagesEl.innerHTML = res.stages.map((st) => `
          <div class="cl-stage-item">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:0.84rem;">${escapeHtml(st.name)}</strong>
            </div>
            <div class="mono muted" style="font-size:0.82rem;margin-top:4px;">${escapeHtml(st.moves || '(đã xong)')}</div>
          </div>
        `).join('');
      } else {
        stagesEl.classList.add('hidden');
        stagesEl.innerHTML = '';
      }

      resultCard.classList.remove('hidden');
    }

    function renderDirectionsTable(directions, activeColor) {
      compareBody.innerHTML = directions.map((d) => {
        const meta = getCrossColorMeta(d.color);
        const isPinned = colorPin === d.color;
        const rowCls = [
          d.isShortest ? 'cl-row-shortest' : '',
          d.color === activeColor ? 'cl-row-pinned' : ''
        ].filter(Boolean).join(' ');

        return `
          <tr class="${rowCls}">
            <td>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="cl-dot" style="background:${meta.hex};"></span>
                <strong>${escapeHtml(meta.fullLabel)}</strong>
                ${d.isShortest ? '<span class="badge badge-pass">Ngắn nhất</span>' : ''}
                ${isPinned ? '<span class="badge badge-accent">Đang ghim</span>' : ''}
                ${d.statusLabel === 'Gần tối ưu' ? '<span class="badge badge-warn">Gần tối ưu</span>' : ''}
              </div>
            </td>
            <td class="mono">${escapeHtml(d.rotation || '—')}</td>
            <td class="mono"><strong>${d.stm}</strong></td>
            <td class="mono muted">${d.ergonomicScore}</td>
            <td class="mono" style="font-size:0.82rem;max-width:340px;word-break:break-word;">
              ${escapeHtml(d.moves || '(Đã giải sẵn)')}
            </td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm" data-act="pin" data-col="${d.color}">
                  ${isPinned ? '✓ Đang ghim' : '📌 Ghim màu'}
                </button>
                <button type="button" class="btn btn-primary btn-sm" data-act="try" data-col="${d.color}">
                  ▶ Thử ngay
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
      compareCard.classList.remove('hidden');
    }

    function renderResults() {
      if (!lastResult || !lastResult.primary) return;
      renderPrimary(lastResult.primary);
      renderDirectionsTable(lastResult.directions || [], lastResult.primary.color);
    }

    async function openTryModal(dirResult) {
      if (!dirResult || !lastResult) return;

      let baseSetup = '';
      if (lastResult.sourceType === 'scramble') {
        baseSetup = lastResult.sourceScramble || '';
      } else {
        try {
          const canon = normalizeFaceletsToCanonical(lastResult.sourceFacelets);
          if (!Cube.fromFacelets(canon).isSolved()) {
            toast('Đang dựng lại trạng thái 3D để mô phỏng…', 'info', 1400);
            const kSol = await solveKociemba(canon);
            baseSetup = invertAlg(kSol);
          }
        } catch (err) {
          toast(`Không thể dựng setup 3D: ${err.message}`, 'error');
          return;
        }
      }

      const setup = [baseSetup, dirResult.rotation].filter(Boolean).join(' ');
      const meta = getCrossColorMeta(dirResult.color);
      const mask = dirResult.mode === 'cross'
        ? 'cross'
        : dirResult.mode === 'xcross'
          ? 'xcross'
          : 'f2l';

      const body = document.createElement('div');
      body.innerHTML = `
        <div class="muted" style="font-size:0.82rem;margin-bottom:8px;">
          Setup: <span class="mono">${escapeHtml(setup || '(Đã giải)')}</span>
        </div>
        <div data-el="playerHost"></div>
      `;

      if (modalPlayer) { modalPlayer.dispose(); modalPlayer = null; }
      if (activeModal) { activeModal.close(); activeModal = null; }

      activeModal = showModal({
        title: `▶ Thử ngay — Cross ${meta.fullLabel} (${dirResult.stm} STM)`,
        body,
        size: 'lg',
        onClose: () => {
          if (modalPlayer) { modalPlayer.dispose(); modalPlayer = null; }
          activeModal = null;
        }
      });

      modalPlayer = new AlgPlayer(body.querySelector('[data-el="playerHost"]'), {
        size: 3,
        alg: dirResult.moves || '',
        setup,
        stages: dirResult.stages,
        mask
      });
    }

    compareBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn || !lastResult) return;
      const act = btn.dataset.act;
      const col = btn.dataset.col;
      const dir = lastResult.directions.find((d) => d.color === col);
      if (!dir) return;

      if (act === 'pin') {
        colorPin = col;
        updateControlChips();
        if (mode === 'xxcross' && !dir.optimal) {
          runAnalysis();
        } else {
          lastResult.primary = dir;
          renderResults();
        }
      } else if (act === 'try') {
        openTryModal(dir);
      }
    });

    el.querySelector('#clTryNowBtn').addEventListener('click', () => {
      if (lastResult?.primary) openTryModal(lastResult.primary);
    });

    el.querySelector('#clCopySolBtn').addEventListener('click', (e) => {
      if (!lastResult?.primary) return;
      const text = lastResult.primary.fullMoves || lastResult.primary.moves || '';
      copyToClipboard(text, e.currentTarget);
    });

    async function runAnalysis() {
      const token = ++solveCounter;
      let payload = null;
      let sourceType = inputTab;
      let sourceScramble = '';
      let sourceFacelets = currentFacelets;

      if (inputTab === 'scramble') {
        const scram = scramInp.value.trim();
        scramErr.textContent = '';
        try {
          syncScrambleToFacelets(scram);
          currentScramble = scram;
          sourceScramble = scram;
          payload = { scramble: scram };
        } catch (err) {
          scramErr.textContent = `Scramble không hợp lệ: ${err.message}`;
          return;
        }
      } else {
        const val = validateFacelets(colorInput.getFacelets());
        if (!val.ok) {
          toast('Trạng thái màu chưa hợp lệ, hãy kiểm tra Net 2D!', 'error');
          return;
        }
        sourceFacelets = colorInput.getFacelets();
        payload = { facelets: sourceFacelets };
      }

      loadingCard.classList.remove('hidden');
      loadingText.textContent = mode === 'xxcross'
        ? 'Đang tìm XX-Cross tối ưu (tối đa 8 giây cho hướng chính)…'
        : 'Đang phân tích 6 hướng màu trong Worker…';

      try {
        const res = await client.solve(payload, {
          mode,
          color: colorPin,
          scoring,
          cancelPrevious: true
        });
        if (token !== solveCounter) return;
        loadingCard.classList.add('hidden');
        lastResult = {
          ...res,
          sourceType,
          sourceScramble,
          sourceFacelets
        };
        renderResults();
      } catch (err) {
        if (err?.aborted) return;
        if (token !== solveCounter) return;
        loadingCard.classList.add('hidden');
        toast(`Lỗi Cross Lab: ${err.message}`, 'error');
      }
    }

    el.querySelector('#clSolveBtn').addEventListener('click', runAnalysis);

    el.querySelector('#clRandBtn').addEventListener('click', async () => {
      const s = await getScramble('333');
      scramInp.value = s;
      currentScramble = s;
      runAnalysis();
    });

    el.querySelector('#clClearBtn').addEventListener('click', () => {
      scramInp.value = '';
      scramErr.textContent = '';
      currentScramble = '';
      resultCard.classList.add('hidden');
      compareCard.classList.add('hidden');
    });

    el.querySelector('#clCopyLinkBtn').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      let scramForLink = scramInp.value.trim();
      if (inputTab === 'color') {
        const val = validateFacelets(colorInput.getFacelets());
        if (!val.ok) {
          toast('Cần trạng thái hợp lệ để tạo link chia sẻ!', 'warn');
          return;
        }
        try {
          const canon = normalizeFaceletsToCanonical(colorInput.getFacelets());
          scramForLink = Cube.fromFacelets(canon).isSolved() ? '' : invertAlg(await solveKociemba(canon));
        } catch (err) {
          toast(`Không tạo được scramble cho link: ${err.message}`, 'error');
          return;
        }
      }
      const base = `${window.location.origin}${window.location.pathname}`;
      const url = scramForLink
        ? `${base}#/cross?scramble=${encodeURIComponent(scramForLink)}`
        : `${base}#/cross`;
      copyToClipboard(url, btn);
    });

    // Tự chạy nếu có deep link ?scramble=... hoặc tạo scramble mẫu ban đầu
    if (currentScramble) {
      await runAnalysis();
    } else {
      const s = await getScramble('333');
      if (el.isConnected) {
        scramInp.value = s;
        currentScramble = s;
        await runAnalysis();
      }
    }

    this._cleanup = () => {
      solveCounter++;
      if (modalPlayer) { modalPlayer.dispose(); modalPlayer = null; }
      if (activeModal) { activeModal.close(); activeModal = null; }
      if (colorInput) { colorInput.dispose(); colorInput = null; }
      client.dispose();
    };
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
  }
};
