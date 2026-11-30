// Trang Giải Cube (#/solver): 4 chế độ nhập trạng thái + Giải Kociemba & CFOP từng bước trong AlgPlayer
import { Cube } from '../cube/sim.js';
import { AlgPlayer } from '../cube/player.js';
import { invertAlg, countSTM, countETM } from '../cube/notation.js';
import { getScramble } from '../cube/scramble.js';
import { validateFacelets, normalizeFaceletsToCanonical } from '../solver/validate.js';
import { solveKociemba } from '../solver/kociemba.js';
import { solveCFOP } from '../solver/cfop.js';
import { ColorInput } from '../solver/color-input.js';
import { CameraScanner } from '../solver/camera-scan.js';
import { toast, copyToClipboard } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

const CROSS_OPTIONS = [
  { value: 'best', label: '🌟 Tốt nhất trong 6 màu' },
  { value: 'U', label: '⬜ Trắng (U)' },
  { value: 'D', label: '🟨 Vàng (D - mặc định)' },
  { value: 'F', label: '🟩 Xanh lá (F)' },
  { value: 'R', label: '🟥 Đỏ (R)' },
  { value: 'L', label: '🟧 Cam (L)' },
  { value: 'B', label: '🟦 Xanh dương (B)' }
];

// Tìm phép xoay không gian tương ứng với vị trí 6 tâm của một Cube đã xoay
const ROT_LIST_24 = (() => {
  const out = [];
  for (const b of ['', 'x', 'x2', "x'", 'z', "z'"]) {
    for (const y of ['', 'y', 'y2', "y'"]) {
      const alg = [b, y].filter(Boolean).join(' ');
      const cf = new Cube(3).apply(alg).getCenterFaces();
      const key = [
        cf['0,1,0'], cf['1,0,0'], cf['0,0,1'],
        cf['0,-1,0'], cf['-1,0,0'], cf['0,0,-1']
      ].join('');
      out.push({ alg, key });
    }
  }
  return out;
})();

function getEndRotationForSetup(startCube, solAlg) {
  const end = startCube.apply(solAlg);
  const cf = end.getCenterFaces();
  const key = [
    cf['0,1,0'], cf['1,0,0'], cf['0,0,1'],
    cf['0,-1,0'], cf['-1,0,0'], cf['0,0,-1']
  ].join('');
  const found = ROT_LIST_24.find((r) => r.key === key);
  return found ? found.alg : '';
}

let activeTab = 'net';
let currentFacelets = SOLVED_FACELETS;
let colorInput = null;
let cameraScanner = null;
let player = null;

export default {
  mount(el) {
    activeTab = 'net';
    currentFacelets = SOLVED_FACELETS;

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <h2>🧩 Giải Rubik 3×3 Thông Minh</h2>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span id="svStateBadge" class="badge badge-pass">✓ Hợp lệ</span>
          </div>
        </div>

        <div class="tabs-bar" id="svTabs">
          <button type="button" class="tab-chip active" data-tab="net">🎨 Tô màu Net 2D</button>
          <button type="button" class="tab-chip" data-tab="camera">📷 Quét Camera</button>
          <button type="button" class="tab-chip" data-tab="scramble">⌨ Nhập Scramble WCA</button>
          <button type="button" class="tab-chip" data-tab="smart">📡 Smart Cube</button>
        </div>

        <!-- Tab 1: Tô màu Net 2D -->
        <div id="svPaneNet">
          <div id="svColorHost"></div>
        </div>

        <!-- Tab 2: Quét Camera -->
        <div id="svPaneCamera" class="hidden">
          <div id="svCamHost"></div>
        </div>

        <!-- Tab 3: Nhập Scramble WCA -->
        <div id="svPaneScramble" class="hidden">
          <div style="display:flex;flex-direction:column;gap:10px;">
            <label class="muted" style="font-size:0.84rem;">
              Nhập công thức scramble WCA (ví dụ: <code>R U R' F2 D' L B2 U2</code>) để dựng trạng thái Cube:
            </label>
            <textarea id="svScramInp" class="input mono" rows="3" placeholder="R U R' U' F2 D L' B2..."></textarea>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" id="svApplyScramBtn">✓ Áp dụng Scramble</button>
              <button type="button" class="btn" id="svRandScramBtn">🎲 Scramble ngẫu nhiên</button>
            </div>
            <div id="svScramErr" class="muted" style="font-size:0.82rem;color:#ff948d;"></div>
          </div>
        </div>

        <!-- Tab 4: Smart Cube Bluetooth -->
        <div id="svPaneSmart" class="hidden">
          <div class="card" style="margin:0;background:rgba(0,0,0,0.22);">
            <div id="svSmartStatus" class="muted" style="font-size:0.88rem;margin-bottom:10px;">
              Kiểm tra kết nối Smart Cube (GAN / Giiker / GoCube)…
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary" id="svFetchSmartBtn">📥 Lấy trạng thái hiện tại</button>
              <a class="btn" href="#/timer">⏱ Mở trang Bấm giờ / Kết nối BT</a>
            </div>
          </div>
        </div>
      </div>

      <!-- Thanh chọn thuật toán giải -->
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label for="svCrossColor" class="muted" style="font-size:0.84rem;">Màu Cross (CFOP):</label>
            <select id="svCrossColor" class="input" style="width:auto;">
              ${CROSS_OPTIONS.map((o) => `<option value="${o.value}" ${o.value === 'best' ? 'selected' : ''}>${o.label}</option>`).join('')}
            </select>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;cursor:pointer;">
              <input type="checkbox" id="svXCrossChk"> Ưu tiên X-Cross
            </label>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-gold" id="svSolveKociembaBtn">⚡ Giải nhanh (Kociemba ~20 moves)</button>
            <button type="button" class="btn btn-primary" id="svSolveCfopBtn">🧠 Giải theo CFOP (từng bước)</button>
          </div>
        </div>
      </div>

      <!-- Kết quả & AlgPlayer 3D -->
      <div id="svResultCard" class="card hidden">
        <div class="card-title-row">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <h3 id="svResultTitle" style="margin:0;">Lời giải</h3>
            <span id="svStmBadge" class="badge badge-accent">STM: 0</span>
            <span id="svEtmBadge" class="badge">ETM: 0</span>
          </div>
          <button type="button" class="btn btn-sm" id="svCopySolBtn">📋 Sao chép lời giải</button>
        </div>

        <div id="svSolText" class="mono" style="padding:10px 12px;border-radius:10px;background:rgba(0,0,0,0.28);border:1px solid var(--border);font-size:0.9rem;margin-bottom:12px;word-break:break-word;"></div>

        <div id="svPlayerHost"></div>
      </div>
    `;

    const stateBadge = el.querySelector('#svStateBadge');
    const panes = {
      net: el.querySelector('#svPaneNet'),
      camera: el.querySelector('#svPaneCamera'),
      scramble: el.querySelector('#svPaneScramble'),
      smart: el.querySelector('#svPaneSmart')
    };

    const kociembaBtn = el.querySelector('#svSolveKociembaBtn');
    const cfopBtn = el.querySelector('#svSolveCfopBtn');
    const resultCard = el.querySelector('#svResultCard');
    const resultTitle = el.querySelector('#svResultTitle');
    const stmBadge = el.querySelector('#svStmBadge');
    const etmBadge = el.querySelector('#svEtmBadge');
    const solTextEl = el.querySelector('#svSolText');
    const copySolBtn = el.querySelector('#svCopySolBtn');

    function updateValidationUI(facelets, valRes) {
      currentFacelets = facelets;
      const res = valRes || validateFacelets(facelets);
      stateBadge.className = `badge ${res.ok ? 'badge-pass' : 'badge-fail'}`;
      stateBadge.textContent = res.ok ? '✓ Hợp lệ (54/54)' : '⚠ Trạng thái lỗi';
      kociembaBtn.disabled = !res.ok;
      cfopBtn.disabled = !res.ok;
      return res;
    }

    // Khởi tạo ColorInput (Net 2D)
    colorInput = new ColorInput(el.querySelector('#svColorHost'), {
      initialFacelets: currentFacelets,
      onChange: (facelets, res) => {
        updateValidationUI(facelets, res);
      }
    });

    // Khởi tạo CameraScanner (chỉ bật camera khi user mở tab Camera)
    cameraScanner = new CameraScanner(el.querySelector('#svCamHost'), {
      onComplete: (scannedFacelets) => {
        colorInput.setFacelets(scannedFacelets);
        switchTab('net');
        toast('Đã quét xong 6 mặt! Hãy kiểm tra lại màu trên Net 2D trước khi giải.', 'success', 4000);
      },
      onCancel: () => {
        switchTab('net');
      }
    });

    // Khởi tạo AlgPlayer
    player = new AlgPlayer(el.querySelector('#svPlayerHost'), {
      size: 3,
      alg: '',
      setup: ''
    });

    function switchTab(nextTab) {
      if (activeTab === 'camera' && nextTab !== 'camera' && cameraScanner) {
        cameraScanner.stop();
      }
      activeTab = nextTab;
      el.querySelectorAll('#svTabs .tab-chip').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === nextTab);
      });
      Object.entries(panes).forEach(([k, pane]) => {
        pane.classList.toggle('hidden', k !== nextTab);
      });
      if (nextTab === 'camera') {
        cameraScanner.start();
      } else if (nextTab === 'smart') {
        refreshSmartCubeStatus(false);
      }
    }

    el.querySelector('#svTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn) return;
      switchTab(btn.dataset.tab);
    });

    // Tab Scramble WCA
    const scramInp = el.querySelector('#svScramInp');
    const scramErr = el.querySelector('#svScramErr');

    function applyScrambleText(alg) {
      scramErr.textContent = '';
      try {
        const cube = new Cube(3).apply(alg);
        const f = cube.toFacelets();
        colorInput.setFacelets(f);
        toast('Đã dựng trạng thái Cube từ scramble!', 'success', 2000);
      } catch (err) {
        scramErr.textContent = `Scramble không hợp lệ: ${err.message}`;
      }
    }

    el.querySelector('#svApplyScramBtn').addEventListener('click', () => {
      applyScrambleText(scramInp.value.trim());
    });

    el.querySelector('#svRandScramBtn').addEventListener('click', async () => {
      const s = await getScramble('333');
      scramInp.value = s;
      applyScrambleText(s);
    });

    // Tab Smart Cube (import động ../bluetooth/manager.js)
    const smartStatusEl = el.querySelector('#svSmartStatus');

    async function refreshSmartCubeStatus(applyToNet = false) {
      try {
        const mod = await import('../bluetooth/manager.js');
        const mgr = mod.bluetoothManager || mod.smartCube || mod.default || mod;
        const connected = typeof mgr.isConnected === 'function' ? mgr.isConnected() : Boolean(mgr.connected || mgr.device);
        const rawState =
          (typeof mgr.getFacelets === 'function' && mgr.getFacelets()) ||
          (typeof mgr.getCube === 'function' && mgr.getCube()?.toFacelets?.()) ||
          (typeof mgr.getState === 'function' && mgr.getState()?.toFacelets?.()) ||
          mgr.currentCube?.toFacelets?.() ||
          mgr.facelets ||
          null;

        if (!connected && !rawState) {
          smartStatusEl.innerHTML = 'Chưa có Smart Cube nào đang kết nối. Hãy kết nối qua Bluetooth ở trang <strong>Bấm giờ</strong> trước.';
          return;
        }
        smartStatusEl.innerHTML = connected
          ? '<span style="color:var(--green);font-weight:700;">● Đã kết nối Smart Cube</span> — Sẵn sàng đồng bộ trạng thái.'
          : 'Đã tìm thấy dữ liệu Smart Cube gần nhất.';

        if (applyToNet) {
          if (typeof rawState === 'string' && rawState.length === 54) {
            colorInput.setFacelets(rawState);
            switchTab('net');
            toast('Đã lấy trạng thái từ Smart Cube!', 'success');
          } else {
            toast('Smart Cube chưa gửi đủ dữ liệu trạng thái 3×3.', 'warn');
          }
        }
      } catch {
        smartStatusEl.innerHTML = 'Module Smart Cube Bluetooth chưa sẵn sàng hoặc trình duyệt chưa kết nối thiết bị.';
      }
    }

    el.querySelector('#svFetchSmartBtn').addEventListener('click', () => {
      refreshSmartCubeStatus(true);
    });

    // Hiển thị lời giải trên AlgPlayer
    function presentSolution(title, alg, stages, startCube) {
      const cleanAlg = String(alg || '').trim();
      const stm = countSTM(cleanAlg);
      const etm = countETM(cleanAlg);
      const endRot = getEndRotationForSetup(startCube, cleanAlg);
      const setup = [endRot, invertAlg(cleanAlg)].filter(Boolean).join(' ');

      resultTitle.textContent = title;
      stmBadge.textContent = `STM: ${stm}`;
      etmBadge.textContent = `ETM: ${etm}`;
      solTextEl.textContent = cleanAlg || '(Cube đã ở trạng thái giải xong!)';
      resultCard.classList.remove('hidden');

      player.setSequence({
        size: 3,
        alg: cleanAlg,
        setup,
        stages
      });
      resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    copySolBtn.addEventListener('click', () => {
      copyToClipboard(solTextEl.textContent, copySolBtn);
    });

    // Nút Giải Kociemba
    kociembaBtn.addEventListener('click', async () => {
      const check = updateValidationUI(colorInput.getFacelets());
      if (!check.ok) {
        toast('Trạng thái Cube chưa hợp lệ để giải!', 'error');
        return;
      }
      const oldText = kociembaBtn.textContent;
      kociembaBtn.disabled = true;
      kociembaBtn.textContent = '⏳ Đang giải Kociemba…';
      try {
        const canonicalFacelets = normalizeFaceletsToCanonical(currentFacelets);
        const startCube = Cube.fromFacelets(canonicalFacelets);
        if (startCube.isSolved()) {
          presentSolution('⚡ Kociemba 2-Phase', '', [{ name: 'Đã giải', moves: '' }], startCube);
          return;
        }
        const sol = await solveKociemba(canonicalFacelets);
        presentSolution(
          '⚡ Giải nhanh (Kociemba 2-Phase)',
          sol,
          [{ name: 'Kociemba 2-Phase', moves: sol }],
          startCube
        );
        toast('Đã tìm thấy lời giải tối ưu!', 'success', 2000);
      } catch (err) {
        toast(`Lỗi Kociemba: ${escapeHtml(err.message)}`, 'error');
      } finally {
        kociembaBtn.textContent = oldText;
        updateValidationUI(colorInput.getFacelets());
      }
    });

    // Nút Giải CFOP
    cfopBtn.addEventListener('click', () => {
      const check = updateValidationUI(colorInput.getFacelets());
      if (!check.ok) {
        toast('Trạng thái Cube chưa hợp lệ để giải!', 'error');
        return;
      }
      try {
        const startCube = Cube.fromFacelets(currentFacelets);
        if (startCube.isSolved()) {
          presentSolution('🧠 Giải theo CFOP', '', [{ name: 'Đã giải', moves: '' }], startCube);
          return;
        }
        const crossColor = el.querySelector('#svCrossColor').value;
        const includeXCross = el.querySelector('#svXCrossChk').checked;
        const res = solveCFOP(startCube, { crossColor, includeXCross });
        const fullAlg = res.stages.map((s) => s.moves).filter(Boolean).join(' ');
        const colorName = CROSS_OPTIONS.find((o) => o.value === res.crossColor)?.label || res.crossColor;
        presentSolution(
          `🧠 CFOP (Cross: ${colorName})`,
          fullAlg,
          res.stages,
          startCube
        );
        toast(`Đã giải xong theo CFOP (${res.stm} STM)!`, 'success', 2200);
      } catch (err) {
        toast(`Lỗi CFOP: ${escapeHtml(err.message)}`, 'error');
      }
    });
  },

  unmount() {
    if (cameraScanner) {
      cameraScanner.dispose();
      cameraScanner = null;
    }
    if (colorInput) {
      colorInput.dispose();
      colorInput = null;
    }
    if (player) {
      player.dispose();
      player = null;
    }
  }
};
