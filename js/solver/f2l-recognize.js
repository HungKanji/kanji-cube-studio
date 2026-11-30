// Nhận diện F2L trực quan 2D (tô 3 sticker góc + 2 sticker cạnh của cặp mục tiêu FR) & tính 4 slot FR/FL/BR/BL
import { Cube, WCA_COLORS } from '../cube/sim.js';
import { invertAlg, mirrorAlg, rotateAlgY, simplifyAlg, countSTM } from '../cube/notation.js';
import { F2L_DATA } from '../data/f2l.js';
import { AlgPlayer } from '../cube/player.js';
import { store } from '../core/store.js';
import { showModal, copyToClipboard } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

const AUFS = ['', 'U', 'U2', "U'"];
const PALETTE = [
  { key: 'D', label: 'Vàng (D)' },
  { key: 'F', label: 'Xanh lá (F)' },
  { key: 'R', label: 'Đỏ (R)' },
  { key: 'U', label: 'Trắng (U)' },
  { key: 'L', label: 'Cam (L)' },
  { key: 'B', label: 'Xanh dương (B)' }
];

const SLOT_DEFS = [
  { id: 'FR', label: 'FR (Trước-Phải)', corner: [2, -2, 2], edge: [2, 0, 2] },
  { id: 'FL', label: 'FL (Trước-Trái)', corner: [-2, -2, 2], edge: [-2, 0, 2] },
  { id: 'BR', label: 'BR (Sau-Phải)', corner: [2, -2, -2], edge: [2, 0, -2] },
  { id: 'BL', label: 'BL (Sau-Trái)', corner: [-2, -2, -2], edge: [-2, 0, -2] }
];

function posEq(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

export function isF2LSlotAlgValid(variantAlg, slotId) {
  const def = SLOT_DEFS.find((s) => s.id === slotId);
  if (!def || !variantAlg) return false;
  try {
    const st = new Cube(3).apply(invertAlg(variantAlg));
    const centers = st.getCenterFaces();
    let targetChanged = false;
    for (const s of st.stickers) {
      if (s.pos[1] < 2) {
        if (posEq(s.pos, def.corner) || posEq(s.pos, def.edge)) {
          if (s.face !== centers[s.normal.join(',')]) targetChanged = true;
        } else if (s.face !== centers[s.normal.join(',')]) {
          return false;
        }
      }
    }
    if (!targetChanged) return false;
    return st.apply(variantAlg).isSolved();
  } catch {
    return false;
  }
}

export function getF2LSlotVariants(alg) {
  const candidates = {
    FR: { primary: alg, fallback: alg },
    FL: { primary: mirrorAlg(alg), fallback: `y' ${alg}` },
    BR: { primary: rotateAlgY(alg, 1), fallback: `y ${alg}` },
    BL: { primary: rotateAlgY(alg, 2), fallback: `y2 ${alg}` }
  };

  return SLOT_DEFS.map((def) => {
    const { primary, fallback } = candidates[def.id];
    if (isF2LSlotAlgValid(primary, def.id)) {
      return { slot: def.id, label: def.label, alg: primary, isFallback: false };
    }
    if (isF2LSlotAlgValid(fallback, def.id)) {
      return { slot: def.id, label: def.label, alg: fallback, isFallback: true };
    }
    return { slot: def.id, label: def.label, alg: fallback, isFallback: true };
  });
}

function stickerKey(pos, normal) {
  return `${pos[0]},${pos[1]},${pos[2]}|${normal[0]},${normal[1]},${normal[2]}`;
}

let cachedF2LStates = null;

function getF2LSearchIndex() {
  if (cachedF2LStates) return cachedF2LStates;
  const list = [];
  for (const f2lCase of F2L_DATA) {
    const baseState = new Cube(3).apply(invertAlg(f2lCase.alg));
    for (const auf of AUFS) {
      const state = auf ? baseState.apply(auf) : baseState;
      const map = new Map();
      for (const s of state.stickers) {
        map.set(stickerKey(s.pos, s.normal), s.face);
      }
      const preMove = auf ? invertAlg(auf) : '';
      const rawSol = [preMove, f2lCase.alg].filter(Boolean).join(' ');
      let solveAlg = rawSol;
      try { solveAlg = simplifyAlg(rawSol); } catch { /* giữ nguyên */ }
      list.push({
        f2lCase,
        auf,
        preMove,
        solveAlg,
        stickers: map
      });
    }
  }
  cachedF2LStates = list;
  return list;
}

export function findMatchingF2LCases(paintedMap) {
  const entries = paintedMap instanceof Map
    ? [...paintedMap.entries()]
    : Object.entries(paintedMap || {});
  if (!entries.length) return [];

  const index = getF2LSearchIndex();
  const seenIds = new Set();
  const matches = [];

  for (const item of index) {
    let ok = true;
    for (const [k, color] of entries) {
      if (item.stickers.get(k) !== color) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (seenIds.has(item.f2lCase.id)) continue;
    seenIds.add(item.f2lCase.id);
    matches.push({
      ...item.f2lCase,
      auf: item.auf,
      preMove: item.preMove,
      solveAlg: item.solveAlg
    });
  }
  return matches;
}

function injectStylesOnce() {
  if (document.getElementById('kanjiF2LRecCss')) return;
  const style = document.createElement('style');
  style.id = 'kanjiF2LRecCss';
  style.textContent = `
    .f2lrec-layout { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 16px; align-items: start; }
    .f2lrec-palette { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 12px; }
    .f2lrec-swatch {
      display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px;
      border-radius: 9px; border: 2px solid var(--border); background: var(--surface-2);
      color: var(--text); font-size: 0.78rem; font-weight: 600; cursor: pointer;
    }
    .f2lrec-swatch.active { border-color: var(--accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 28%, transparent); }
    .f2lrec-dot { width: 14px; height: 14px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.45); }
    .f2lrec-board {
      display: flex; flex-direction: column; align-items: center; gap: 12px;
      padding: 14px; border-radius: 12px; border: 1px solid var(--border); background: rgba(0,0,0,0.24);
      user-select: none;
    }
    .f2lrec-top-grid {
      display: grid;
      grid-template-columns: 24px repeat(3, 42px) 24px;
      grid-template-rows: 24px repeat(3, 42px) 24px;
      gap: 4px;
      align-items: center;
      justify-items: center;
    }
    .f2lrec-cell {
      width: 100%; height: 100%; border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.16);
      background: #1e293b; color: #94a3b8;
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      font-size: 0.7rem; font-weight: 800; transition: transform 0.08s, border-color 0.1s;
    }
    .f2lrec-cell:hover { transform: scale(1.06); border-color: var(--accent); }
    .f2lrec-cell.is-center { cursor: default; border-style: dashed; color: #0f172a; }
    .f2lrec-cell.is-center:hover { transform: none; border-color: rgba(255,255,255,0.16); }
    .f2lrec-slot-box {
      width: 100%; padding: 10px; border-radius: 10px;
      border: 1px solid var(--border); background: rgba(255,255,255,0.03);
      display: flex; flex-direction: column; gap: 8px;
    }
    .f2lrec-slot-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .f2lrec-slot-cells { display: flex; gap: 6px; align-items: center; }
    .f2lrec-slot-cells .f2lrec-cell { width: 42px; height: 38px; font-size: 0.66rem; }
    @media (max-width: 860px) { .f2lrec-layout { grid-template-columns: 1fr; } }
  `;
  document.head.appendChild(style);
}

// Danh sách ô tương tác trên lưới 2D (U 3×3 + F/R/B/L top row + FR slot)
const TOP_CELLS = [
  // Hàng B (y=2, z=-2, normal=(0,0,-1)) — nhìn từ trên xuống: x từ -2..2
  { key: '-2,2,-2|0,0,-1', r: 1, c: 2, hint: 'B' },
  { key: '0,2,-2|0,0,-1', r: 1, c: 3, hint: 'B' },
  { key: '2,2,-2|0,0,-1', r: 1, c: 4, hint: 'B' },

  // Cột L (x=-2, y=2, normal=(-1,0,0)) — z từ -2..2
  { key: '-2,2,-2|-1,0,0', r: 2, c: 1, hint: 'L' },
  { key: '-2,2,0|-1,0,0', r: 3, c: 1, hint: 'L' },
  { key: '-2,2,2|-1,0,0', r: 4, c: 1, hint: 'L' },

  // Mặt U 3×3 (y=2, normal=(0,1,0))
  { key: '-2,2,-2|0,1,0', r: 2, c: 2, hint: '' },
  { key: '0,2,-2|0,1,0', r: 2, c: 3, hint: '' },
  { key: '2,2,-2|0,1,0', r: 2, c: 4, hint: '' },
  { key: '-2,2,0|0,1,0', r: 3, c: 2, hint: '' },
  { key: '0,2,0|0,1,0', r: 3, c: 3, center: 'U' },
  { key: '2,2,0|0,1,0', r: 3, c: 4, hint: '' },
  { key: '-2,2,2|0,1,0', r: 4, c: 2, hint: '' },
  { key: '0,2,2|0,1,0', r: 4, c: 3, hint: '' },
  { key: '2,2,2|0,1,0', r: 4, c: 4, hint: '' },

  // Cột R (x=2, y=2, normal=(1,0,0)) — z từ -2..2
  { key: '2,2,-2|1,0,0', r: 2, c: 5, hint: 'R' },
  { key: '2,2,0|1,0,0', r: 3, c: 5, hint: 'R' },
  { key: '2,2,2|1,0,0', r: 4, c: 5, hint: 'R' },

  // Hàng F (y=2, z=2, normal=(0,0,1)) — x từ -2..2
  { key: '-2,2,2|0,0,1', r: 5, c: 2, hint: 'F' },
  { key: '0,2,2|0,0,1', r: 5, c: 3, hint: 'F' },
  { key: '2,2,2|0,0,1', r: 5, c: 4, hint: 'F' }
];

const SLOT_CELLS = [
  { key: '2,0,2|0,0,1', label: 'FR(F)', group: 'edge' },
  { key: '2,0,2|1,0,0', label: 'FR(R)', group: 'edge' },
  { key: '2,-2,2|0,0,1', label: 'DFR(F)', group: 'corner' },
  { key: '2,-2,2|1,0,0', label: 'DFR(R)', group: 'corner' },
  { key: '2,-2,2|0,-1,0', label: 'DFR(D)', group: 'corner' }
];

export class F2LRecognizer {
  constructor(container, opts = {}) {
    injectStylesOnce();
    this.container = container;
    this.onPlay3D = opts.onPlay3D || null;
    this.activeColor = 'D';
    this.painted = new Map();
    this.activePlayer = null;
    this._render();
  }

  _getScheme() {
    return store.get().cubeScheme || WCA_COLORS;
  }

  _render() {
    const scheme = this._getScheme();
    this.container.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Nhận diện F2L bằng màu sắc 2D</h3>
            <div class="muted" style="font-size:0.82rem;">
              Tô đúng <strong>3 ô góc DFR</strong> (Vàng-Xanh lá-Đỏ) và <strong>2 ô cạnh FR</strong> (Xanh lá-Đỏ) trên tầng U hoặc slot FR để tìm công thức.
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" data-act="sample">🎲 Mẫu ngẫu nhiên</button>
            <button type="button" class="btn btn-sm" data-act="clear">↺ Xoá hết</button>
          </div>
        </div>

        <div class="f2lrec-palette" data-el="palette">
          ${PALETTE.map((c) => `
            <button type="button" class="f2lrec-swatch ${this.activeColor === c.key ? 'active' : ''}" data-color="${c.key}">
              <span class="f2lrec-dot" style="background:${scheme[c.key] || WCA_COLORS[c.key]};"></span>
              <span>${escapeHtml(c.label)}</span>
            </button>
          `).join('')}
          <button type="button" class="f2lrec-swatch ${this.activeColor === '' ? 'active' : ''}" data-color="">
            <span>🧹 Tẩy ô</span>
          </button>
        </div>

        <div class="f2lrec-layout">
          <div class="f2lrec-board">
            <div class="muted" style="font-size:0.74rem;">Mặt U (3×3) &amp; viền trên F / R / B / L</div>
            <div class="f2lrec-top-grid" data-el="topGrid"></div>

            <div class="f2lrec-slot-box">
              <div class="muted" style="font-size:0.75rem;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong>Slot FR</strong>
                <span>Chuẩn tâm: F=<span style="color:${scheme.F};font-weight:700;">Xanh lá</span>, R=<span style="color:${scheme.R};font-weight:700;">Đỏ</span>, D=<span style="color:${scheme.D};font-weight:700;">Vàng</span></span>
              </div>
              <div class="f2lrec-slot-row">
                <span class="muted" style="font-size:0.76rem;">Cạnh FR:</span>
                <div class="f2lrec-slot-cells" data-el="edgeSlot"></div>
              </div>
              <div class="f2lrec-slot-row">
                <span class="muted" style="font-size:0.76rem;">Góc DFR:</span>
                <div class="f2lrec-slot-cells" data-el="cornerSlot"></div>
              </div>
            </div>
          </div>

          <div data-el="results"></div>
        </div>
      </div>
    `;

    this.paletteEl = this.container.querySelector('[data-el="palette"]');
    this.topGridEl = this.container.querySelector('[data-el="topGrid"]');
    this.edgeSlotEl = this.container.querySelector('[data-el="edgeSlot"]');
    this.cornerSlotEl = this.container.querySelector('[data-el="cornerSlot"]');
    this.resultsEl = this.container.querySelector('[data-el="results"]');

    this._buildCells();
    this._bindEvents();
    this._refreshUI();
  }

  _buildCells() {
    const scheme = this._getScheme();
    this.cellEls = new Map();

    for (const def of TOP_CELLS) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'f2lrec-cell' + (def.center ? ' is-center' : '');
      cell.style.gridRow = String(def.r);
      cell.style.gridColumn = String(def.c);
      if (def.center) {
        cell.style.background = scheme.U || WCA_COLORS.U;
        cell.textContent = 'U';
        cell.disabled = true;
      } else {
        cell.dataset.key = def.key;
        cell.dataset.hint = def.hint || '';
        cell.textContent = def.hint || '';
      }
      this.topGridEl.appendChild(cell);
      if (!def.center) this.cellEls.set(def.key, cell);
    }

    for (const def of SLOT_CELLS) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'f2lrec-cell';
      cell.dataset.key = def.key;
      cell.dataset.hint = def.label;
      cell.textContent = def.label;
      if (def.group === 'edge') this.edgeSlotEl.appendChild(cell);
      else this.cornerSlotEl.appendChild(cell);
      this.cellEls.set(def.key, cell);
    }
  }

  _bindEvents() {
    this.paletteEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      this.activeColor = btn.dataset.color;
      this.paletteEl.querySelectorAll('.f2lrec-swatch').forEach((b) => {
        b.classList.toggle('active', b.dataset.color === this.activeColor);
      });
    });

    this.container.querySelector('[data-act="clear"]').addEventListener('click', () => {
      this.painted.clear();
      this._refreshUI();
    });

    this.container.querySelector('[data-act="sample"]').addEventListener('click', () => {
      const randCase = F2L_DATA[Math.floor(Math.random() * F2L_DATA.length)];
      const randAuf = AUFS[Math.floor(Math.random() * AUFS.length)];
      let st = new Cube(3).apply(invertAlg(randCase.alg));
      if (randAuf) st = st.apply(randAuf);

      this.painted.clear();
      const byPos = new Map();
      for (const s of st.stickers) {
        const pk = s.pos.join(',');
        if (!byPos.has(pk)) byPos.set(pk, []);
        byPos.get(pk).push(s);
      }
      for (const list of byPos.values()) {
        const faces = list.map((x) => x.face);
        const isTargetCorner = list.length === 3 && faces.includes('D') && faces.includes('F') && faces.includes('R');
        const isTargetEdge = list.length === 2 && faces.includes('F') && faces.includes('R');
        if (isTargetCorner || isTargetEdge) {
          for (const s of list) {
            this.painted.set(stickerKey(s.pos, s.normal), s.face);
          }
        }
      }
      this._refreshUI();
    });

    const onCellClick = (e) => {
      const cell = e.target.closest('.f2lrec-cell[data-key]');
      if (!cell) return;
      const key = cell.dataset.key;
      if (!this.activeColor || this.painted.get(key) === this.activeColor) {
        this.painted.delete(key);
      } else {
        this.painted.set(key, this.activeColor);
      }
      this._refreshUI();
    };

    this.topGridEl.addEventListener('click', onCellClick);
    this.edgeSlotEl.addEventListener('click', onCellClick);
    this.cornerSlotEl.addEventListener('click', onCellClick);
  }

  _open3D(match) {
    if (this.onPlay3D) {
      this.onPlay3D(match);
      return;
    }
    if (this.activePlayer) {
      this.activePlayer.dispose();
      this.activePlayer = null;
    }
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div>
          <strong>${escapeHtml(match.id)} — ${escapeHtml(match.name)}</strong>
          <div class="mono" style="font-size:0.9rem;color:var(--accent);margin-top:2px;">${escapeHtml(match.solveAlg)}</div>
        </div>
        <span class="badge">${escapeHtml(match.group)}</span>
      </div>
      <div id="f2lRecPlayerHost"></div>
    `;
    showModal({
      title: `Mô phỏng F2L: ${match.id}`,
      body: wrap,
      size: 'lg',
      onClose: () => {
        if (this.activePlayer) {
          this.activePlayer.dispose();
          this.activePlayer = null;
        }
      }
    });
    this.activePlayer = new AlgPlayer(wrap.querySelector('#f2lRecPlayerHost'), {
      size: 3,
      alg: match.solveAlg,
      mask: 'f2l'
    });
  }

  _refreshUI() {
    const scheme = this._getScheme();
    for (const [key, cell] of this.cellEls.entries()) {
      const color = this.painted.get(key);
      if (color) {
        cell.style.background = scheme[color] || WCA_COLORS[color];
        cell.style.color = color === 'U' || color === 'D' ? '#0f172a' : '#ffffff';
        cell.textContent = color;
      } else {
        cell.style.background = '';
        cell.style.color = '';
        cell.textContent = cell.dataset.hint || '';
      }
    }

    const count = this.painted.size;
    if (count === 0) {
      this.resultsEl.innerHTML = `
        <div class="card" style="margin:0;">
          <div class="muted" style="font-size:0.86rem;line-height:1.5;">
            Chưa có ô nào được tô màu (0/5).<br>
            Hãy chọn màu từ bảng phía trên rồi bấm vào <strong>3 ô của góc DFR</strong> (Vàng, Xanh lá, Đỏ) và <strong>2 ô của cạnh FR</strong> (Xanh lá, Đỏ), hoặc bấm <strong>"🎲 Mẫu ngẫu nhiên"</strong> để xem thử.
          </div>
        </div>
      `;
      return;
    }

    const matches = findMatchingF2LCases(this.painted);
    if (!matches.length) {
      this.resultsEl.innerHTML = `
        <div class="card" style="margin:0;border-color:rgba(248,81,73,0.45);">
          <strong style="color:#ff948d;">Không tìm thấy trường hợp F2L phù hợp</strong>
          <p class="muted" style="font-size:0.82rem;margin:6px 0 0;">
            Đã tô ${count} ô. Hãy kiểm tra chắc chắn bạn chỉ tô đúng 3 sticker của góc DFR (màu D/F/R) và 2 sticker của cạnh FR (màu F/R) ở vị trí hợp lệ trên cùng 1 góc và 1 cạnh.
          </p>
        </div>
      `;
      return;
    }

    const shown = matches.slice(0, 6);
    this.resultsEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="badge ${count === 5 && matches.length === 1 ? 'badge-pass' : 'badge-accent'}">
            Đã tô ${count}/5 ô • Khớp ${matches.length} case
          </span>
          ${count < 5 ? '<span class="muted" style="font-size:0.78rem;">Tô đủ 5 ô để lọc chính xác 1 case</span>' : ''}
        </div>
        ${shown.map((m, idx) => `
          <div class="alg-card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
              <div>
                <strong>${escapeHtml(m.id)}</strong> — <span class="muted" style="font-size:0.84rem;">${escapeHtml(m.name)}</span>
                <div class="muted" style="font-size:0.74rem;margin-top:2px;">${escapeHtml(m.group)}</div>
              </div>
              <span class="badge mono">${countSTM(m.solveAlg)} STM</span>
            </div>
            <div class="mono" style="font-size:0.88rem;background:rgba(0,0,0,0.24);padding:7px 9px;border-radius:8px;border:1px solid var(--border);color:var(--accent);">
              ${escapeHtml(m.solveAlg)}
            </div>
            ${m.preMove ? `<div class="muted" style="font-size:0.75rem;">AUF đầu: <span class="mono">${escapeHtml(m.preMove)}</span> + gốc <span class="mono">${escapeHtml(m.alg)}</span></div>` : ''}
            <div class="muted" style="font-size:0.76rem;">💡 ${escapeHtml(m.notes || '')}</div>
            <div style="display:flex;gap:6px;justify-content:flex-end;">
              <button type="button" class="btn btn-sm" data-rec-copy="${idx}">Sao chép</button>
              <button type="button" class="btn btn-primary btn-sm" data-rec-3d="${idx}">▶ 3D</button>
            </div>
          </div>
        `).join('')}
        ${matches.length > shown.length ? `<div class="muted" style="font-size:0.78rem;">Còn ${matches.length - shown.length} case khác khớp một phần — hãy tô thêm sticker để thu hẹp.</div>` : ''}
      </div>
    `;

    this.resultsEl.querySelectorAll('[data-rec-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = shown[Number(btn.getAttribute('data-rec-copy'))];
        copyToClipboard(m.solveAlg, btn);
      });
    });
    this.resultsEl.querySelectorAll('[data-rec-3d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = shown[Number(btn.getAttribute('data-rec-3d'))];
        this._open3D(m);
      });
    });
  }

  dispose() {
    if (this.activePlayer) {
      this.activePlayer.dispose();
      this.activePlayer = null;
    }
  }
}
