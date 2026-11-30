// BLD & Speffz Trainer: sơ đồ Speffz tương tác, tạo Memo M2 (Edges) & Old Pochmann (Corners), luyện Letter Pairs
import { Cube } from '../cube/sim.js';
import { getScramble } from '../cube/scramble.js';
import { escapeHtml } from '../core/utils.js';
import { toast } from '../core/ui.js';
import { playClick } from '../core/audio.js';

// Quy ước Speffz chuẩn (U=Trắng, F=Xanh lá, R=Đỏ, L=Cam, B=Xanh dương, D=Vàng)
const SPEFFZ_EDGES = [
  // U
  { letter: 'A', name: 'UB', pos: [0, 2, -2], normal: [0, 1, 0], face: 'U' },
  { letter: 'B', name: 'UR', pos: [2, 2, 0], normal: [0, 1, 0], face: 'U' },
  { letter: 'C', name: 'UF', pos: [0, 2, 2], normal: [0, 1, 0], face: 'U' },
  { letter: 'D', name: 'UL', pos: [-2, 2, 0], normal: [0, 1, 0], face: 'U' },
  // L
  { letter: 'E', name: 'LU', pos: [-2, 2, 0], normal: [-1, 0, 0], face: 'L' },
  { letter: 'F', name: 'LF', pos: [-2, 0, 2], normal: [-1, 0, 0], face: 'L' },
  { letter: 'G', name: 'LD', pos: [-2, -2, 0], normal: [-1, 0, 0], face: 'L' },
  { letter: 'H', name: 'LB', pos: [-2, 0, -2], normal: [-1, 0, 0], face: 'L' },
  // F
  { letter: 'I', name: 'FU', pos: [0, 2, 2], normal: [0, 0, 1], face: 'F' },
  { letter: 'J', name: 'FR', pos: [2, 0, 2], normal: [0, 0, 1], face: 'F' },
  { letter: 'K', name: 'FD', pos: [0, -2, 2], normal: [0, 0, 1], face: 'F' },
  { letter: 'L', name: 'FL', pos: [-2, 0, 2], normal: [0, 0, 1], face: 'F' },
  // R
  { letter: 'M', name: 'RU', pos: [2, 2, 0], normal: [1, 0, 0], face: 'R' },
  { letter: 'N', name: 'RB', pos: [2, 0, -2], normal: [1, 0, 0], face: 'R' },
  { letter: 'O', name: 'RD', pos: [2, -2, 0], normal: [1, 0, 0], face: 'R' },
  { letter: 'P', name: 'RF', pos: [2, 0, 2], normal: [1, 0, 0], face: 'R' },
  // B
  { letter: 'Q', name: 'BU', pos: [0, 2, -2], normal: [0, 0, -1], face: 'B' },
  { letter: 'R', name: 'BL', pos: [-2, 0, -2], normal: [0, 0, -1], face: 'B' },
  { letter: 'S', name: 'BD', pos: [0, -2, -2], normal: [0, 0, -1], face: 'B' },
  { letter: 'T', name: 'BR', pos: [2, 0, -2], normal: [0, 0, -1], face: 'B' },
  // D
  { letter: 'U', name: 'DF', pos: [0, -2, 2], normal: [0, -1, 0], face: 'D' },
  { letter: 'V', name: 'DR', pos: [2, -2, 0], normal: [0, -1, 0], face: 'D' },
  { letter: 'W', name: 'DB', pos: [0, -2, -2], normal: [0, -1, 0], face: 'D' },
  { letter: 'X', name: 'DL', pos: [-2, -2, 0], normal: [0, -1, 0], face: 'D' }
];

const SPEFFZ_CORNERS = [
  // U
  { letter: 'A', name: 'UBL', pos: [-2, 2, -2], normal: [0, 1, 0], face: 'U' },
  { letter: 'B', name: 'UBR', pos: [2, 2, -2], normal: [0, 1, 0], face: 'U' },
  { letter: 'C', name: 'UFR', pos: [2, 2, 2], normal: [0, 1, 0], face: 'U' },
  { letter: 'D', name: 'UFL', pos: [-2, 2, 2], normal: [0, 1, 0], face: 'U' },
  // L
  { letter: 'E', name: 'LUB', pos: [-2, 2, -2], normal: [-1, 0, 0], face: 'L' },
  { letter: 'F', name: 'LUF', pos: [-2, 2, 2], normal: [-1, 0, 0], face: 'L' },
  { letter: 'G', name: 'LDF', pos: [-2, -2, 2], normal: [-1, 0, 0], face: 'L' },
  { letter: 'H', name: 'LDB', pos: [-2, -2, -2], normal: [-1, 0, 0], face: 'L' },
  // F
  { letter: 'I', name: 'FUL', pos: [-2, 2, 2], normal: [0, 0, 1], face: 'F' },
  { letter: 'J', name: 'FUR', pos: [2, 2, 2], normal: [0, 0, 1], face: 'F' },
  { letter: 'K', name: 'FDR', pos: [2, -2, 2], normal: [0, 0, 1], face: 'F' },
  { letter: 'L', name: 'FDL', pos: [-2, -2, 2], normal: [0, 0, 1], face: 'F' },
  // R
  { letter: 'M', name: 'RUF', pos: [2, 2, 2], normal: [1, 0, 0], face: 'R' },
  { letter: 'N', name: 'RUB', pos: [2, 2, -2], normal: [1, 0, 0], face: 'R' },
  { letter: 'O', name: 'RDB', pos: [2, -2, -2], normal: [1, 0, 0], face: 'R' },
  { letter: 'P', name: 'RDF', pos: [2, -2, 2], normal: [1, 0, 0], face: 'R' },
  // B
  { letter: 'Q', name: 'BUR', pos: [2, 2, -2], normal: [0, 0, -1], face: 'B' },
  { letter: 'R', name: 'BUL', pos: [-2, 2, -2], normal: [0, 0, -1], face: 'B' },
  { letter: 'S', name: 'BDL', pos: [-2, -2, -2], normal: [0, 0, -1], face: 'B' },
  { letter: 'T', name: 'BDR', pos: [2, -2, -2], normal: [0, 0, -1], face: 'B' },
  // D
  { letter: 'U', name: 'DFL', pos: [-2, -2, 2], normal: [0, -1, 0], face: 'D' },
  { letter: 'V', name: 'DFR', pos: [2, -2, 2], normal: [0, -1, 0], face: 'D' },
  { letter: 'W', name: 'DBR', pos: [2, -2, -2], normal: [0, -1, 0], face: 'D' },
  { letter: 'X', name: 'DBL', pos: [-2, -2, -2], normal: [0, -1, 0], face: 'D' }
];

const SAMPLE_LETTER_PAIRS = {
  AB: 'Áo Bông', AC: 'Anh Cả', AD: 'Áo Dài', BA: 'Bánh Áo', BC: 'Bánh Chưng',
  BD: 'Bóng Đá', CA: 'Cá', CB: 'Con Bò', CD: 'Cây Đàn', DA: 'Dưa',
  DE: 'Dê', DF: 'Dâu', EF: 'Ếch', FA: 'Phở', GA: 'Gà', HA: 'Hà Mã',
  JK: 'Joker', KL: 'Khủng Long', LM: 'Lạc Đà', MN: 'Mèo Mun', NO: 'Nơ',
  OP: 'Ốp Lưng', PQ: 'Pháo Quốc', QR: 'Quả Rứa', RS: 'Rắn Săn', ST: 'Sư Tử',
  TU: 'Tủ', UV: 'Ước Vọng', VW: 'Voi', WX: 'Xe', XY: 'Xích'
};

function traceCycles(cube, specs, bufferLetter) {
  const byPosStickers = new Map();
  for (const s of cube.stickers) {
    const pk = s.pos.join(',');
    if (!byPosStickers.has(pk)) byPosStickers.set(pk, []);
    byPosStickers.get(pk).push(s);
  }

  // Nhóm các spec theo vị trí mảnh (cubie)
  const cubieSpecs = new Map();
  const specByLetter = new Map();
  const homeByFacesKey = new Map();

  for (const sp of specs) {
    specByLetter.set(sp.letter, sp);
    const pk = sp.pos.join(',');
    if (!cubieSpecs.has(pk)) cubieSpecs.set(pk, []);
    cubieSpecs.get(pk).push(sp);
  }

  for (const [pk, list] of cubieSpecs.entries()) {
    const facesKey = list.map((x) => x.face).sort().join('');
    homeByFacesKey.set(facesKey, list);
  }

  // Với mỗi chữ cái sp: tìm chữ cái đích đang nằm tại vị trí sp
  const targetOf = new Map();
  const cubieOfLetter = new Map();

  for (const sp of specs) {
    const pk = sp.pos.join(',');
    cubieOfLetter.set(sp.letter, pk);
    const curStickers = byPosStickers.get(pk) || [];
    const pieceStickers = curStickers.filter((s) => specs.some((x) => x.pos.join(',') === pk && x.normal.join(',') === s.normal.join(',')));
    const curSticker = pieceStickers.find((s) => s.normal.join(',') === sp.normal.join(','));
    const facesKey = pieceStickers.map((s) => s.face).sort().join('');
    const homeList = homeByFacesKey.get(facesKey) || [];
    const targetSpec = homeList.find((h) => h.face === curSticker?.face);
    targetOf.set(sp.letter, targetSpec ? targetSpec.letter : sp.letter);
  }

  const visitedCubies = new Set();
  const bufferPk = cubieOfLetter.get(bufferLetter);
  visitedCubies.add(bufferPk);

  const targets = [];
  let cur = targetOf.get(bufferLetter);

  while (cubieOfLetter.get(cur) !== bufferPk) {
    targets.push(cur);
    visitedCubies.add(cubieOfLetter.get(cur));
    cur = targetOf.get(cur);
  }

  // Cycle breaks cho các mảnh chưa giải & chưa thăm
  const misoriented = [];
  for (const sp of specs) {
    const pk = cubieOfLetter.get(sp.letter);
    if (visitedCubies.has(pk)) continue;

    // Kiểm tra mảnh đã đúng vị trí chưa
    const group = cubieSpecs.get(pk);
    const isInHomeSlot = group.every((g) => cubieOfLetter.get(targetOf.get(g.letter)) === pk);
    if (isInHomeSlot) {
      visitedCubies.add(pk);
      const isSolved = group.every((g) => targetOf.get(g.letter) === g.letter);
      if (!isSolved) {
        misoriented.push(`${group[0].name} (${group.map((g) => `${g.letter}→${targetOf.get(g.letter)}`).join(', ')})`);
      }
      continue;
    }

    // Break cycle vào sp.letter
    visitedCubies.add(pk);
    targets.push(sp.letter);
    let next = targetOf.get(sp.letter);
    while (cubieOfLetter.get(next) !== pk) {
      targets.push(next);
      visitedCubies.add(cubieOfLetter.get(next));
      next = targetOf.get(next);
    }
    targets.push(next);
  }

  const pairs = [];
  for (let i = 0; i < targets.length; i += 2) {
    pairs.push(targets[i] + (targets[i + 1] || ''));
  }

  return {
    targets,
    pairs,
    parity: targets.length % 2 === 1,
    misoriented
  };
}

function buildSpeffzFaceHTML(face, bg, textColor, isEdges, onSelect) {
  const specs = (isEdges ? SPEFFZ_EDGES : SPEFFZ_CORNERS).filter((s) => s.face === face);
  // Bố cục 3x3 trên từng mặt
  const grid = Array.from({ length: 9 }, () => null);
  const posMap = isEdges
    ? { 0: 1, 1: 5, 2: 7, 3: 3 } // Top, Right, Bottom, Left
    : { 0: 0, 1: 2, 2: 8, 3: 6 }; // TL, TR, BR, BL

  specs.forEach((sp, i) => { grid[posMap[i]] = sp; });

  return `
    <div style="display:grid;grid-template-columns:repeat(3,28px);grid-template-rows:repeat(3,28px);gap:2px;background:#0b0e14;padding:3px;border-radius:6px;border:1px solid var(--border);">
      ${grid.map((cell, idx) => {
        if (idx === 4) {
          return `<div style="background:${bg};color:${textColor};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:0.75rem;border-radius:3px;">${face}</div>`;
        }
        if (!cell) {
          return `<div style="background:${bg};opacity:0.45;border-radius:3px;"></div>`;
        }
        return `<button type="button" data-sp="${cell.letter}" title="${cell.letter} (${cell.name})" style="border:0;background:${bg};color:${textColor};font-weight:800;font-size:0.78rem;border-radius:3px;cursor:pointer;">${cell.letter}</button>`;
      }).join('')}
    </div>
  `;
}

export default {
  async mount(el) {
    let diagramKind = 'edges'; // 'edges' | 'corners'
    let cornerBuffer = 'C'; // 'C' (UFR) | 'A' (ULB)
    let currentScramble = '';
    let lpTarget = '';
    let lpScore = 0;

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-title-row">
            <div>
              <h3 style="margin:0;">Tạo Memo 3BLD (M2 &amp; Old Pochmann)</h3>
              <div class="muted" style="font-size:0.8rem;">Cạnh: M2 buffer <strong>UF (C)</strong> • Góc: OP buffer UFR (C) hoặc ULB (A).</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <select id="bldCornerBuf" class="input" style="width:auto;">
                <option value="C">Góc Buffer: UFR (C)</option>
                <option value="A">Góc Buffer: ULB (A)</option>
              </select>
              <button id="bldNewBtn" type="button" class="btn btn-primary btn-sm">Scramble 3BLD</button>
            </div>
          </div>

          <textarea id="bldScramInp" class="input mono" rows="2" placeholder="Nhập scramble 3x3 hoặc bấm Scramble 3BLD..."></textarea>
          <div style="margin-top:8px;display:flex;gap:8px;">
            <button id="bldGenBtn" type="button" class="btn btn-sm">Phân tích Memo</button>
          </div>

          <div id="bldMemoOut" style="margin-top:12px;display:flex;flex-direction:column;gap:8px;"></div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <h3>Sơ đồ chữ Speffz</h3>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tab-chip active" data-kind="edges">Cạnh (Edges)</button>
              <button type="button" class="tab-chip" data-kind="corners">Góc (Corners)</button>
            </div>
          </div>
          <div id="speffzNet" style="display:flex;flex-direction:column;align-items:center;gap:6px;"></div>
          <div id="speffzInfo" class="muted" style="margin-top:10px;font-size:0.84rem;text-align:center;">
            Bấm vào chữ cái trên sơ đồ để xem vị trí mảnh.
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Letter Pairs &amp; Speffz Drill</h3>
            <div class="muted" style="font-size:0.82rem;">Luyện nhớ cặp chữ cái thành từ khoá &amp; bấm nhanh đúng vị trí chữ cái trên sơ đồ Speffz.</div>
          </div>
          <span id="lpScoreBadge" class="badge badge-accent">Điểm: 0</span>
        </div>
        <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;">
          <div style="padding:12px 18px;border:1px solid var(--border);border-radius:12px;background:rgba(0,0,0,0.22);min-width:160px;text-align:center;">
            <div class="muted" style="font-size:0.74rem;">Tìm trên sơ đồ Speffz:</div>
            <div id="lpPrompt" class="mono" style="font-size:2.1rem;font-weight:900;color:var(--accent);">—</div>
          </div>
          <div style="flex:1;min-width:220px;">
            <div style="font-size:0.86rem;font-weight:700;margin-bottom:4px;">Gợi ý Letter Pair (từ khoá liên tưởng):</div>
            <div id="lpHintBox" class="mono muted" style="font-size:0.9rem;"></div>
          </div>
          <button id="lpNextBtn" type="button" class="btn btn-sm">Cặp tiếp theo</button>
        </div>
      </div>
    `;

    const scramInp = el.querySelector('#bldScramInp');
    const memoOut = el.querySelector('#bldMemoOut');
    const netEl = el.querySelector('#speffzNet');
    const infoEl = el.querySelector('#speffzInfo');

    function renderSpeffzNet() {
      const isE = diagramKind === 'edges';
      const faceStyle = {
        U: ['#ffffff', '#111'],
        L: ['#ff5800', '#111'],
        F: ['#009b48', '#fff'],
        R: ['#b71234', '#fff'],
        B: ['#0046ad', '#fff'],
        D: ['#ffd500', '#111']
      };
      const box = (f) => buildSpeffzFaceHTML(f, faceStyle[f][0], faceStyle[f][1], isE);

      netEl.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(4,auto);gap:6px;align-items:center;">
          <div></div><div>${box('U')}</div><div></div><div></div>
          <div>${box('L')}</div><div>${box('F')}</div><div>${box('R')}</div><div>${box('B')}</div>
          <div></div><div>${box('D')}</div><div></div><div></div>
        </div>
      `;

      netEl.querySelectorAll('[data-sp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const letter = btn.getAttribute('data-sp');
          const list = isE ? SPEFFZ_EDGES : SPEFFZ_CORNERS;
          const sp = list.find((x) => x.letter === letter);
          if (sp) {
            infoEl.innerHTML = `Chữ <strong>${sp.letter}</strong> = <strong>${sp.name}</strong> (Mặt ${sp.face})`;
          }
          if (lpTarget && letter === lpTarget[0]) {
            lpScore++;
            playClick(true);
            el.querySelector('#lpScoreBadge').textContent = `Điểm: ${lpScore}`;
            toast(`Đúng! ${letter} = ${sp?.name || ''}`, 'success', 1200);
            nextLPDrill();
          }
        });
      });
    }

    function nextLPDrill() {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWX';
      const a = letters[Math.floor(Math.random() * letters.length)];
      let b = letters[Math.floor(Math.random() * letters.length)];
      if (b === a) b = letters[(letters.indexOf(a) + 3) % letters.length];
      lpTarget = a + b;
      el.querySelector('#lpPrompt').textContent = lpTarget;
      const hint = SAMPLE_LETTER_PAIRS[lpTarget] || `Bấm vào vị trí chữ "${a}" trên sơ đồ Speffz (${diagramKind === 'edges' ? 'Cạnh' : 'Góc'})`;
      el.querySelector('#lpHintBox').textContent = hint;
    }

    function generateMemo() {
      const scram = scramInp.value.trim();
      if (!scram) return;
      try {
        const cube = new Cube(3).apply(scram);
        const edgeRes = traceCycles(cube, SPEFFZ_EDGES, 'C'); // UF buffer
        const cornerRes = traceCycles(cube, SPEFFZ_CORNERS, cornerBuffer);

        memoOut.innerHTML = `
          <div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(0,0,0,0.22);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>Cạnh (M2 • Buffer UF/C)</strong>
              <span class="badge">${edgeRes.targets.length} targets</span>
            </div>
            <div class="mono" style="font-size:1.05rem;color:var(--accent);margin-top:6px;">
              ${edgeRes.pairs.length ? escapeHtml(edgeRes.pairs.join(' ')) : '(Đã giải hết cạnh)'}
            </div>
            ${edgeRes.misoriented.length ? `<div class="muted" style="font-size:0.78rem;margin-top:4px;">Lật tại chỗ: ${escapeHtml(edgeRes.misoriented.join('; '))}</div>` : ''}
          </div>

          <div style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(0,0,0,0.22);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>Góc (OP • Buffer ${cornerBuffer === 'C' ? 'UFR/C' : 'ULB/A'})</strong>
              <span class="badge">${cornerRes.targets.length} targets</span>
            </div>
            <div class="mono" style="font-size:1.05rem;color:var(--amber);margin-top:6px;">
              ${cornerRes.pairs.length ? escapeHtml(cornerRes.pairs.join(' ')) : '(Đã giải hết góc)'}
            </div>
            ${cornerRes.misoriented.length ? `<div class="muted" style="font-size:0.78rem;margin-top:4px;">Xoắn tại chỗ: ${escapeHtml(cornerRes.misoriented.join('; '))}</div>` : ''}
          </div>

          <div>
            ${edgeRes.parity || cornerRes.parity
              ? '<span class="badge badge-warn">Có Parity (số target lẻ — thực hiện Parity Alg giữa Cạnh và Góc)</span>'
              : '<span class="badge badge-pass">Không có Parity (chẵn)</span>'}
          </div>
        `;
      } catch (err) {
        memoOut.innerHTML = `<div class="badge badge-fail">Lỗi scramble: ${escapeHtml(err.message)}</div>`;
      }
    }

    el.querySelectorAll('[data-kind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.querySelectorAll('[data-kind]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        diagramKind = btn.getAttribute('data-kind');
        renderSpeffzNet();
      });
    });

    el.querySelector('#bldCornerBuf').addEventListener('change', (e) => {
      cornerBuffer = e.target.value;
      generateMemo();
    });

    el.querySelector('#bldNewBtn').addEventListener('click', async () => {
      currentScramble = await getScramble('333bf');
      scramInp.value = currentScramble;
      generateMemo();
    });

    el.querySelector('#bldGenBtn').addEventListener('click', generateMemo);
    el.querySelector('#lpNextBtn').addEventListener('click', nextLPDrill);

    renderSpeffzNet();
    nextLPDrill();
    currentScramble = await getScramble('333bf');
    scramInp.value = currentScramble;
    generateMemo();
  },
  unmount() {}
};
