// Bộ nhập màu Cube 3×3 tương tác trên Net 2D (U, R, F, D, L, B)
import { WCA_COLORS } from '../cube/sim.js';
import { store } from '../core/store.js';
import { escapeHtml } from '../core/utils.js';
import { validateFacelets } from './validate.js';

const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];
const CENTER_SET = new Set([4, 13, 22, 31, 40, 49]);

const COLOR_META = [
  { key: 'U', name: 'Trắng (U)' },
  { key: 'R', name: 'Đỏ (R)' },
  { key: 'F', name: 'Xanh lá (F)' },
  { key: 'D', name: 'Vàng (D)' },
  { key: 'L', name: 'Cam (L)' },
  { key: 'B', name: 'Xanh dương (B)' }
];

// Vị trí (col, row) trong lưới 4×3 của Net 2D
const NET_LAYOUT = [
  { face: 'U', offset: 0, col: 1, row: 0 },
  { face: 'L', offset: 36, col: 0, row: 1 },
  { face: 'F', offset: 18, col: 1, row: 1 },
  { face: 'R', offset: 9, col: 2, row: 1 },
  { face: 'B', offset: 45, col: 3, row: 1 },
  { face: 'D', offset: 27, col: 1, row: 2 }
];

function injectStylesOnce() {
  if (document.getElementById('kanjiColorInputCss')) return;
  const style = document.createElement('style');
  style.id = 'kanjiColorInputCss';
  style.textContent = `
    .ci-wrap { display: flex; flex-direction: column; gap: 14px; }
    .ci-palette { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .ci-swatch {
      display: inline-flex; align-items: center; gap: 7px;
      padding: 6px 11px; border-radius: 10px;
      border: 2px solid var(--border); background: var(--surface-2);
      color: var(--text); font-size: 0.82rem; font-weight: 600; cursor: pointer;
      transition: transform 0.08s, border-color 0.15s;
    }
    .ci-swatch:hover { transform: translateY(-1px); }
    .ci-swatch.active { border-color: var(--accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 30%, transparent); }
    .ci-swatch-dot { width: 16px; height: 16px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.45); flex-shrink: 0; }
    .ci-net-scroll { overflow-x: auto; padding: 4px 0; }
    .ci-net-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(84px, 108px));
      grid-template-rows: repeat(3, auto);
      gap: 8px;
      width: max-content;
      margin: 0 auto;
      user-select: none;
      touch-action: none;
    }
    .ci-face {
      background: #0d1117;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 5px;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
    }
    .ci-cell {
      aspect-ratio: 1 / 1;
      border-radius: 5px;
      border: 1px solid rgba(255,255,255,0.12);
      cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      font-size: 0.72rem; font-weight: 800; color: rgba(0,0,0,0.65);
      transition: transform 0.06s;
    }
    .ci-cell:hover { transform: scale(1.05); }
    .ci-cell.is-center { cursor: pointer; box-shadow: inset 0 0 0 2px rgba(0,0,0,0.35); }
    .ci-cell.is-blank { background: #1e293b !important; color: #94a3b8; }
    .ci-status {
      padding: 10px 12px; border-radius: 10px; font-size: 0.84rem;
      border: 1px solid var(--border); background: rgba(0,0,0,0.22);
    }
    .ci-status.ok { border-color: rgba(63, 185, 80, 0.55); background: rgba(63, 185, 80, 0.12); color: var(--green); }
    .ci-status.err { border-color: rgba(248, 81, 73, 0.55); background: rgba(248, 81, 73, 0.12); color: #ff948d; }
    .ci-status ul { margin: 6px 0 0 18px; padding: 0; }
  `;
  document.head.appendChild(style);
}

export class ColorInput {
  constructor(container, opts = {}) {
    injectStylesOnce();
    this.container = container;
    this.onChange = opts.onChange || null;
    this.scheme = opts.scheme || store.get().cubeScheme || WCA_COLORS;
    this.activeColor = 'U';
    this.painting = false;
    this.cells = new Array(54);
    this.stickers = (opts.initialFacelets && opts.initialFacelets.length === 54
      ? opts.initialFacelets
      : SOLVED_FACELETS
    ).split('');

    this._render();
    this._bindEvents();
    this._refreshUI();
  }

  _render() {
    this.container.innerHTML = `
      <div class="ci-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div class="ci-palette" data-el="palette"></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm" data-act="solved">↺ Đặt lại đã giải</button>
            <button type="button" class="btn btn-sm" data-act="blank">🧹 Xoá trắng</button>
          </div>
        </div>

        <div class="muted" style="font-size:0.78rem;">
          Chọn màu ở trên (hoặc phím 1–6), sau đó chạm hoặc kéo chuột trên các ô để tô. 6 ô tâm (có chữ U/R/F/D/L/B) làm chuẩn định hướng WCA.
        </div>

        <div class="ci-net-scroll">
          <div class="ci-net-grid" data-el="net"></div>
        </div>

        <div class="ci-status" data-el="status"></div>
      </div>
    `;

    this.paletteEl = this.container.querySelector('[data-el="palette"]');
    this.netEl = this.container.querySelector('[data-el="net"]');
    this.statusEl = this.container.querySelector('[data-el="status"]');

    // Render bảng chọn 6 màu
    this.paletteEl.innerHTML = COLOR_META.map((c, idx) => `
      <button type="button" class="ci-swatch ${c.key === this.activeColor ? 'active' : ''}" data-color="${c.key}" title="Phím ${idx + 1}">
        <span class="ci-swatch-dot" style="background:${this.scheme[c.key] || WCA_COLORS[c.key]};"></span>
        <span>${c.name}</span>
        <span class="mono muted" data-count="${c.key}">9/9</span>
      </button>
    `).join('');

    // Render 6 mặt trên Net 2D
    for (const item of NET_LAYOUT) {
      const faceDiv = document.createElement('div');
      faceDiv.className = 'ci-face';
      faceDiv.style.gridColumn = String(item.col + 1);
      faceDiv.style.gridRow = String(item.row + 1);

      for (let i = 0; i < 9; i++) {
        const idx = item.offset + i;
        const cell = document.createElement('div');
        const isCenter = idx === item.offset + 4;
        cell.className = 'ci-cell' + (isCenter ? ' is-center' : '');
        cell.dataset.idx = String(idx);
        if (isCenter) cell.textContent = item.face;
        faceDiv.appendChild(cell);
        this.cells[idx] = cell;
      }
      this.netEl.appendChild(faceDiv);
    }
  }

  _bindEvents() {
    this.paletteEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      this.setActiveColor(btn.dataset.color);
    });

    this.container.querySelector('[data-act="solved"]').addEventListener('click', () => {
      this.setFacelets(SOLVED_FACELETS);
    });

    this.container.querySelector('[data-act="blank"]').addEventListener('click', () => {
      const blank = SOLVED_FACELETS.split('').map((ch, idx) => (CENTER_SET.has(idx) ? ch : '?'));
      this.stickers = blank;
      this._refreshUI();
    });

    const paintCell = (cell) => {
      if (!cell || cell.dataset.idx === undefined) return;
      const idx = Number(cell.dataset.idx);
      if (CENTER_SET.has(idx)) {
        // Nhấp vào tâm sẽ chọn nhanh màu của tâm đó để tiện tô
        this.setActiveColor(this.stickers[idx]);
        return;
      }
      if (this.stickers[idx] !== this.activeColor) {
        this.stickers[idx] = this.activeColor;
        this._refreshUI();
      }
    };

    this.netEl.addEventListener('pointerdown', (e) => {
      const cell = e.target.closest('.ci-cell');
      if (!cell) return;
      e.preventDefault();
      this.painting = true;
      paintCell(cell);
    });

    this._onPointerMove = (e) => {
      if (!this.painting) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const cell = el?.closest?.('.ci-cell');
      if (cell && this.netEl.contains(cell)) {
        const idx = Number(cell.dataset.idx);
        if (!CENTER_SET.has(idx)) paintCell(cell);
      }
    };

    this._onPointerUp = () => {
      this.painting = false;
    };

    this._onKeyDown = (e) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const num = Number(e.key);
      if (num >= 1 && num <= 6) {
        this.setActiveColor(FACE_ORDER[num - 1]);
      }
    };

    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
  }

  setActiveColor(colorKey) {
    if (!FACE_ORDER.includes(colorKey)) return;
    this.activeColor = colorKey;
    this.paletteEl.querySelectorAll('.ci-swatch').forEach((b) => {
      b.classList.toggle('active', b.dataset.color === colorKey);
    });
  }

  getFacelets() {
    return this.stickers.join('');
  }

  setFacelets(str) {
    if (typeof str !== 'string' || str.length !== 54) return;
    this.stickers = str.split('');
    this._refreshUI();
  }

  validate() {
    const facelets = this.getFacelets();
    const blankCount = this.stickers.filter((c) => !FACE_ORDER.includes(c)).length;
    if (blankCount > 0) {
      return {
        ok: false,
        errors: [`Còn ${blankCount} ô chưa được tô màu.`]
      };
    }
    return validateFacelets(facelets);
  }

  _refreshUI() {
    const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
    for (let i = 0; i < 54; i++) {
      const ch = this.stickers[i];
      const cell = this.cells[i];
      if (!cell) continue;
      if (counts[ch] !== undefined) {
        counts[ch]++;
        cell.classList.remove('is-blank');
        cell.style.background = this.scheme[ch] || WCA_COLORS[ch];
        if (!CENTER_SET.has(i)) cell.textContent = '';
      } else {
        cell.classList.add('is-blank');
        cell.style.background = '';
        cell.textContent = '?';
      }
    }

    for (const f of FACE_ORDER) {
      const badge = this.paletteEl.querySelector(`[data-count="${f}"]`);
      if (badge) {
        badge.textContent = `${counts[f]}/9`;
        badge.style.color = counts[f] === 9 ? 'var(--green)' : counts[f] > 9 ? 'var(--red)' : 'var(--muted)';
      }
    }

    const res = this.validate();
    if (res.ok) {
      this.statusEl.className = 'ci-status ok';
      this.statusEl.innerHTML = '✓ <strong>Trạng thái hợp lệ</strong> — Có thể giải bằng Kociemba hoặc CFOP.';
    } else {
      this.statusEl.className = 'ci-status err';
      this.statusEl.innerHTML = `
        <strong>⚠ Trạng thái chưa hợp lệ:</strong>
        <ul>${res.errors.map((err) => `<li>${escapeHtml(err)}</li>`).join('')}</ul>
      `;
    }

    if (this.onChange) {
      this.onChange(this.getFacelets(), res);
    }
  }

  dispose() {
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
  }
}
