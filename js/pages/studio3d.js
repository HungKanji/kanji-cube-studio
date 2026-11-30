// Rubik 3D Studio — mô phỏng 2x2..7x7, scramble, giải trực tiếp & mask CFOP/Roux
import { Cube } from '../cube/sim.js';
import { AlgPlayer } from '../cube/player.js';
import { getScramble } from '../cube/scramble.js';
import { solveKociemba } from '../solver/kociemba.js';
import { solveCFOP } from '../solver/cfop.js';
import { toast } from '../core/ui.js';

const LIVE_EXAMPLES = [
  {
    id: 'cfop',
    name: '⚡ Ví dụ CFOP từng bước',
    scramble: "R U2 F' L2 D B' R2 U' F2 D' L U' B2 R' D2",
    mode: 'cfop'
  },
  {
    id: 'xcross',
    name: '💎 Ví dụ X-Cross (Cross Lab)',
    scramble: "F R' U2 L B2 D' R U' F2 L2 D B' R2 U",
    mode: 'xcross'
  },
  {
    id: 'kociemba',
    name: '🧠 Ví dụ Kociemba 2-Phase',
    scramble: "D2 R2 F' U2 B L2 F2 D' R U' B' L2 F R' U2",
    mode: 'kociemba'
  }
];

const VIRTUAL_MOVES = ['U', "U'", 'D', "D'", 'R', "R'", 'L', "L'", 'F', "F'", 'B', "B'", 'M', "M'", 'r', "r'", 'y', "y'", 'z2'];

let player = null;

export default {
  mount(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <h2>Rubik 3D Studio</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="stSize" class="input" style="width:auto;">
              ${[2, 3, 4, 5, 6, 7].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n}×${n}×${n}</option>`).join('')}
            </select>
            <button id="stRandBtn" class="btn btn-primary" type="button">🎲 Xáo Ngẫu Nhiên</button>
            <button id="stWatchBtn" class="btn" type="button">🎬 Xem Xáo</button>
            <button id="stResetBtn" class="btn" type="button">↺ Đã Giải</button>
          </div>
        </div>

        <div id="studioPlayerHost"></div>

        <div style="margin-top:14px;">
          <div class="muted" style="font-size:0.8rem;margin-bottom:6px;">Xoay tay (hỗ trợ bàn phím U/D/R/L/F/B + Shift = prime, x/y/z, kéo chuột trực tiếp trên mặt 3x3, phím H = Full 3D):</div>
          <div id="virtualKeypad" style="display:flex;flex-wrap:wrap;gap:6px;">
            ${VIRTUAL_MOVES.map((m) => `<button type="button" class="btn btn-sm mono" data-mv="${m}">${m}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>Phân tích &amp; Giải Scramble (3×3)</h3>
          <textarea id="stScramInp" class="input mono" rows="2" placeholder="Nhập scramble WCA, ví dụ: R U R' U' F2 D L' B2..."></textarea>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
            <button id="stAnalyzeBtn" class="btn btn-primary" type="button">🔍 Phân tích &amp; Giải</button>
          </div>
        </div>

        <div class="card">
          <h3>3 Ví dụ giải trực tiếp</h3>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${LIVE_EXAMPLES.map((s) => `
              <button type="button" class="btn" style="justify-content:flex-start;" data-ex="${s.id}">${s.name}</button>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    player = new AlgPlayer(el.querySelector('#studioPlayerHost'), {
      size: 3,
      alg: '',
      setup: ''
    });

    const sizeSel = el.querySelector('#stSize');
    const scramInp = el.querySelector('#stScramInp');

    async function runExample(ex) {
      sizeSel.value = '3';
      scramInp.value = ex.scramble;
      const st = new Cube(3).apply(ex.scramble);
      if (ex.mode === 'kociemba') {
        const sol = await solveKociemba(st.toFacelets());
        player.setSequence({ size: 3, alg: sol, setup: ex.scramble, stages: [{ name: 'Kociemba 2-Phase', moves: sol }] });
        return;
      }
      if (ex.mode === 'xcross') {
        try {
          const { solveCrossLab } = await import('../solver/crosslab.js');
          const res = await solveCrossLab(ex.scramble, { mode: 'xcross', color: 'D', scoring: 'ergonomic' });
          const xMoves = res.best?.moves || '';
          const afterX = st.apply(res.best?.rotation || '').apply(xMoves);
          const rest = solveCFOP(afterX);
          const stages = [{ name: 'X-Cross', moves: xMoves }, ...rest.stages];
          const fullSetup = [ex.scramble, res.best?.rotation || ''].filter(Boolean).join(' ');
          player.setSequence({ size: 3, alg: stages.map((s) => s.moves).join(' '), setup: fullSetup, stages });
          return;
        } catch {
          // Fallback về CFOP nếu Cross Lab chưa nạp
        }
      }
      const cfop = solveCFOP(st);
      player.setSequence({ size: 3, alg: cfop.stages.map((x) => x.moves).join(' '), setup: ex.scramble, stages: cfop.stages });
    }

    runExample(LIVE_EXAMPLES[0]).catch(() => {});

    sizeSel.addEventListener('change', () => {
      const n = Number(sizeSel.value);
      scramInp.value = '';
      player.setSequence({ size: n, alg: '', setup: '' });
    });

    el.querySelector('#stRandBtn').addEventListener('click', async () => {
      const n = Number(sizeSel.value);
      const evMap = { 2: '222', 3: '333', 4: '444', 5: '555', 6: '666', 7: '777' };
      const scram = await getScramble(evMap[n] || '333');
      scramInp.value = scram;
      player.setSequence({ size: n, alg: '', setup: scram });
    });

    el.querySelector('#stWatchBtn').addEventListener('click', async () => {
      const n = Number(sizeSel.value);
      const evMap = { 2: '222', 3: '333', 4: '444', 5: '555', 6: '666', 7: '777' };
      const scram = scramInp.value.trim() || await getScramble(evMap[n] || '333');
      scramInp.value = scram;
      player.setSequence({ size: n, alg: scram, setup: '' });
      player.play();
    });

    el.querySelector('#stResetBtn').addEventListener('click', () => {
      player.setSequence({ size: Number(sizeSel.value), alg: '', setup: '' });
    });

    el.querySelectorAll('[data-mv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        player.cubeView.queueMoves(btn.getAttribute('data-mv'), { speed: 1.8 });
      });
    });

    el.querySelectorAll('[data-ex]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = LIVE_EXAMPLES.find((x) => x.id === btn.getAttribute('data-ex'));
        if (ex) runExample(ex).catch((e) => toast('Lỗi ví dụ: ' + e.message, 'error'));
      });
    });

    el.querySelector('#stAnalyzeBtn').addEventListener('click', async () => {
      const scram = scramInp.value.trim();
      if (!scram) { toast('Hãy nhập chuỗi scramble 3×3', 'warn'); return; }
      try {
        const st = new Cube(3).apply(scram);
        const cfop = solveCFOP(st);
        player.setSequence({ size: 3, alg: cfop.stages.map((x) => x.moves).join(' '), setup: scram, stages: cfop.stages });
        toast('Đã giải xong scramble!', 'success');
      } catch (e) {
        toast('Lỗi scramble: ' + e.message, 'error');
      }
    });
  },
  unmount() {
    if (player) {
      player.dispose();
      player = null;
    }
  }
};
