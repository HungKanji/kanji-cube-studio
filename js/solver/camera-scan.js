// Quét Rubik 3×3 qua Camera: lấy mẫu RGB 3×3, chuyển CIE Lab & phân loại theo 6 màu tâm
import { WCA_COLORS } from '../cube/sim.js';
import { store } from '../core/store.js';

const SCAN_FACES = [
  {
    face: 'U',
    title: 'Mặt U — Trắng',
    instruction: 'Đưa mặt Trắng (U) hướng thẳng vào camera, giữ mặt Xanh lá (F) ở phía dưới.'
  },
  {
    face: 'R',
    title: 'Mặt R — Đỏ',
    instruction: 'Xoay sang mặt Đỏ (R) hướng camera, giữ mặt Trắng (U) ở phía trên.'
  },
  {
    face: 'F',
    title: 'Mặt F — Xanh lá',
    instruction: 'Đưa mặt Xanh lá (F) hướng camera, giữ mặt Trắng (U) ở phía trên.'
  },
  {
    face: 'D',
    title: 'Mặt D — Vàng',
    instruction: 'Nghiêng xuống mặt Vàng (D) hướng camera, giữ mặt Xanh lá (F) ở phía trên.'
  },
  {
    face: 'L',
    title: 'Mặt L — Cam',
    instruction: 'Xoay sang mặt Cam (L) hướng camera, giữ mặt Trắng (U) ở phía trên.'
  },
  {
    face: 'B',
    title: 'Mặt B — Xanh dương',
    instruction: 'Xoay ra mặt Xanh dương (B) hướng camera, giữ mặt Trắng (U) ở phía trên.'
  }
];

function injectStylesOnce() {
  if (document.getElementById('kanjiCamScanCss')) return;
  const style = document.createElement('style');
  style.id = 'kanjiCamScanCss';
  style.textContent = `
    .cs-wrap { display: flex; flex-direction: column; gap: 12px; }
    .cs-stage {
      position: relative; width: 100%; max-width: 420px; aspect-ratio: 1 / 1;
      margin: 0 auto; border-radius: 14px; overflow: hidden;
      background: #060910; border: 1px solid var(--border);
    }
    .cs-video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .cs-overlay {
      position: absolute; inset: 0; pointer-events: none;
      display: flex; align-items: center; justify-content: center;
    }
    .cs-grid {
      width: 66%; height: 66%;
      display: grid; grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(3, 1fr);
      gap: 6px; padding: 6px;
      border: 2px solid rgba(0, 229, 163, 0.85); border-radius: 12px;
      box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.42);
    }
    .cs-grid-cell {
      border: 2px dashed rgba(255, 255, 255, 0.75);
      border-radius: 8px;
      display: flex; align-items: flex-end; justify-content: flex-end; padding: 3px;
    }
    .cs-sample-dot {
      width: 12px; height: 12px; border-radius: 50%;
      border: 1.5px solid #000; box-shadow: 0 0 4px rgba(0,0,0,0.6);
    }
    .cs-steps { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
    .cs-step-pill {
      text-align: center; padding: 6px 4px; border-radius: 9px;
      border: 1px solid var(--border); background: var(--surface-2);
      font-size: 0.76rem; font-weight: 700; cursor: pointer;
    }
    .cs-step-pill.active { border-color: var(--accent); color: var(--accent); }
    .cs-step-pill.done { border-color: var(--green); background: rgba(63, 185, 80, 0.14); color: var(--green); }
    .cs-preview-row { display: flex; gap: 6px; justify-content: center; align-items: center; flex-wrap: wrap; }
    .cs-mini-grid {
      display: grid; grid-template-columns: repeat(3, 10px); gap: 2px;
      padding: 3px; background: #0d1117; border-radius: 5px; border: 1px solid var(--border);
    }
    .cs-mini-cell { width: 10px; height: 10px; border-radius: 2px; }
  `;
  document.head.appendChild(style);
}

/**
 * Chuyển đổi RGB (0..255) sang không gian màu CIE L*a*b* (D65).
 */
export function rgbToLab(r, g, b) {
  let sr = r / 255;
  let sg = g / 255;
  let sb = b / 255;

  sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
  sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
  sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;

  const x = (sr * 0.4124564 + sg * 0.3575761 + sb * 0.1804375) / 0.95047;
  const y = (sr * 0.2126729 + sg * 0.7151522 + sb * 0.0721750) / 1.00000;
  const z = (sr * 0.0193339 + sg * 0.1191920 + sb * 0.9503041) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function labDistSq(a, b) {
  const dl = a[0] - b[0];
  const da = a[1] - b[1];
  const db = a[2] - b[2];
  return dl * dl + da * da + db * db;
}

/**
 * Phân loại 54 ô màu RGB (6 mặt × 9 ô) dùng 6 ô tâm làm hạt giống CIE Lab (k-means có neo tâm).
 */
export function classifyScannedFaces(capturedFaces) {
  // capturedFaces: mảng 6 phần tử theo thứ tự U,R,F,D,L,B; mỗi phần tử là mảng 9 [r,g,b]
  const samples = [];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 9; i++) {
      const [r, g, b] = capturedFaces[f][i];
      samples.push({
        faceIdx: f,
        cellIdx: i,
        isCenter: i === 4,
        lab: rgbToLab(r, g, b)
      });
    }
  }

  // Khởi tạo 6 tâm cụm bằng đúng 6 màu tâm đã chụp
  const centroids = SCAN_FACES.map((_, f) => samples[f * 9 + 4].lab.slice());
  const assign = new Int8Array(54);

  // Lặp k-means 4 vòng (giữ cố định 6 tâm thuộc đúng mặt của nó)
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < 54; i++) {
      const s = samples[i];
      if (s.isCenter) {
        assign[i] = s.faceIdx;
        continue;
      }
      let bestF = 0;
      let bestD = Infinity;
      for (let f = 0; f < 6; f++) {
        const d = labDistSq(s.lab, centroids[f]);
        if (d < bestD) {
          bestD = d;
          bestF = f;
        }
      }
      assign[i] = bestF;
    }

    // Cập nhật centroid nhẹ nhàng (trọng số thêm cho tâm gốc để tránh lệch cụm)
    const sums = Array.from({ length: 6 }, () => [0, 0, 0, 0]);
    for (let f = 0; f < 6; f++) {
      const cLab = samples[f * 9 + 4].lab;
      sums[f][0] += cLab[0] * 2;
      sums[f][1] += cLab[1] * 2;
      sums[f][2] += cLab[2] * 2;
      sums[f][3] += 2;
    }
    for (let i = 0; i < 54; i++) {
      const f = assign[i];
      sums[f][0] += samples[i].lab[0];
      sums[f][1] += samples[i].lab[1];
      sums[f][2] += samples[i].lab[2];
      sums[f][3] += 1;
    }
    for (let f = 0; f < 6; f++) {
      const n = sums[f][3] || 1;
      centroids[f] = [sums[f][0] / n, sums[f][1] / n, sums[f][2] / n];
    }
  }

  let out = '';
  for (let i = 0; i < 54; i++) {
    out += SCAN_FACES[assign[i]].face;
  }
  return out;
}

export class CameraScanner {
  constructor(container, opts = {}) {
    injectStylesOnce();
    this.container = container;
    this.onComplete = opts.onComplete || null;
    this.onCancel = opts.onCancel || null;
    this.scheme = opts.scheme || store.get().cubeScheme || WCA_COLORS;
    this.step = 0;
    this.captured = new Array(6).fill(null);
    this.stream = null;
    this.rafId = null;
    this.disposed = false;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    this._render();
    this._bindEvents();
  }

  _render() {
    this.container.innerHTML = `
      <div class="cs-wrap">
        <div class="cs-steps" data-el="steps"></div>

        <div class="card" style="margin:0;padding:10px 12px;background:rgba(0,0,0,0.22);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong data-el="faceTitle"></strong>
            <span class="badge badge-accent" data-el="progress">0/6 mặt</span>
          </div>
          <div class="muted" style="font-size:0.84rem;margin-top:4px;" data-el="instruction"></div>
        </div>

        <div class="cs-stage">
          <video class="cs-video" data-el="video" autoplay playsinline muted></video>
          <div class="cs-overlay">
            <div class="cs-grid" data-el="grid"></div>
          </div>
        </div>

        <div class="muted" style="font-size:0.8rem;text-align:center;" data-el="camMsg">
          Nhấn "Bật Camera" nếu luồng hình chưa khởi chạy. Đưa Rubik khớp vào khung lưới 3×3 đủ sáng.
        </div>

        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn" data-act="start">📷 Bật Camera</button>
          <button type="button" class="btn btn-primary" data-act="capture" disabled>📸 Chụp mặt này</button>
          <button type="button" class="btn" data-act="prev" disabled>↩ Mặt trước</button>
          <button type="button" class="btn" data-act="reset">🔄 Quét lại</button>
          <button type="button" class="btn btn-danger" data-act="stop">✕ Dừng Camera</button>
        </div>

        <div class="cs-preview-row" data-el="previews"></div>
      </div>
    `;

    this.stepsEl = this.container.querySelector('[data-el="steps"]');
    this.faceTitleEl = this.container.querySelector('[data-el="faceTitle"]');
    this.progressEl = this.container.querySelector('[data-el="progress"]');
    this.instrEl = this.container.querySelector('[data-el="instruction"]');
    this.videoEl = this.container.querySelector('[data-el="video"]');
    this.gridEl = this.container.querySelector('[data-el="grid"]');
    this.camMsgEl = this.container.querySelector('[data-el="camMsg"]');
    this.previewsEl = this.container.querySelector('[data-el="previews"]');

    this.startBtn = this.container.querySelector('[data-act="start"]');
    this.captureBtn = this.container.querySelector('[data-act="capture"]');
    this.prevBtn = this.container.querySelector('[data-act="prev"]');
    this.resetBtn = this.container.querySelector('[data-act="reset"]');
    this.stopBtn = this.container.querySelector('[data-act="stop"]');

    this.dots = [];
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('div');
      cell.className = 'cs-grid-cell';
      const dot = document.createElement('span');
      dot.className = 'cs-sample-dot';
      cell.appendChild(dot);
      this.gridEl.appendChild(cell);
      this.dots.push(dot);
    }

    this._refreshUI();
  }

  _bindEvents() {
    this.startBtn.addEventListener('click', () => this.start());
    this.captureBtn.addEventListener('click', () => this.captureCurrentFace());
    this.prevBtn.addEventListener('click', () => {
      if (this.step > 0) {
        this.step--;
        this._refreshUI();
      }
    });
    this.resetBtn.addEventListener('click', () => {
      this.captured.fill(null);
      this.step = 0;
      this._refreshUI();
    });
    this.stopBtn.addEventListener('click', () => {
      this.stop();
      if (this.onCancel) this.onCancel();
    });
    this.stepsEl.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-step]');
      if (!pill) return;
      this.step = Number(pill.dataset.step);
      this._refreshUI();
    });
  }

  async start() {
    if (this.disposed || this.stream) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.camMsgEl.textContent = 'Trình duyệt không hỗ trợ Camera API (cần HTTPS hoặc localhost).';
      return;
    }

    try {
      this.camMsgEl.textContent = 'Đang xin quyền truy cập camera…';
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      } catch {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }

      if (this.disposed) {
        this.stop();
        return;
      }

      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();
      this.captureBtn.disabled = false;
      this.camMsgEl.textContent = 'Camera đã sẵn sàng. Căn 9 ô vào khung lưới và nhấn "Chụp mặt này".';
      this._sampleLoop();
    } catch (err) {
      this.camMsgEl.textContent = `Không thể mở camera: ${err.message || 'Từ chối quyền truy cập'}.`;
    }
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    if (this.captureBtn) {
      this.captureBtn.disabled = true;
    }
  }

  _sampleCurrentFrame() {
    const vw = this.videoEl.videoWidth;
    const vh = this.videoEl.videoHeight;
    if (!vw || !vh) return null;

    const side = Math.min(vw, vh);
    const cropSize = Math.floor(side * 0.66);
    const ox = Math.floor((vw - cropSize) / 2);
    const oy = Math.floor((vh - cropSize) / 2);

    const target = 180;
    this.canvas.width = target;
    this.canvas.height = target;
    this.ctx.drawImage(this.videoEl, ox, oy, cropSize, cropSize, 0, 0, target, target);
    const img = this.ctx.getImageData(0, 0, target, target).data;

    const cellSize = target / 3;
    const pad = Math.floor(cellSize * 0.28);
    const rgbs = [];

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const x0 = Math.floor(c * cellSize) + pad;
        const y0 = Math.floor(r * cellSize) + pad;
        const x1 = Math.floor((c + 1) * cellSize) - pad;
        const y1 = Math.floor((r + 1) * cellSize) - pad;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const p = (y * target + x) * 4;
            sr += img[p];
            sg += img[p + 1];
            sb += img[p + 2];
            cnt++;
          }
        }
        rgbs.push([
          Math.round(sr / (cnt || 1)),
          Math.round(sg / (cnt || 1)),
          Math.round(sb / (cnt || 1))
        ]);
      }
    }
    return rgbs;
  }

  _sampleLoop() {
    if (this.disposed || !this.stream) return;
    const rgbs = this._sampleCurrentFrame();
    if (rgbs) {
      for (let i = 0; i < 9; i++) {
        const [r, g, b] = rgbs[i];
        this.dots[i].style.background = `rgb(${r},${g},${b})`;
      }
    }
    this.rafId = requestAnimationFrame(() => this._sampleLoop());
  }

  captureCurrentFace() {
    const rgbs = this._sampleCurrentFrame();
    if (!rgbs) return;
    this.captured[this.step] = rgbs;

    const nextEmpty = this.captured.findIndex((x, idx) => idx > this.step && !x);
    if (nextEmpty !== -1) {
      this.step = nextEmpty;
    } else {
      const anyEmpty = this.captured.findIndex((x) => !x);
      if (anyEmpty !== -1) {
        this.step = anyEmpty;
      } else {
        // Đã chụp đủ 6 mặt -> phân loại CIE Lab và trả về chuỗi facelets
        const facelets = classifyScannedFaces(this.captured);
        this._refreshUI();
        this.stop();
        if (this.onComplete) this.onComplete(facelets);
        return;
      }
    }
    this._refreshUI();
  }

  _refreshUI() {
    const meta = SCAN_FACES[this.step];
    const doneCount = this.captured.filter(Boolean).length;
    this.faceTitleEl.textContent = `Bước ${this.step + 1}/6: ${meta.title}`;
    this.instrEl.textContent = meta.instruction;
    this.progressEl.textContent = `${doneCount}/6 mặt`;
    this.prevBtn.disabled = this.step === 0;

    this.stepsEl.innerHTML = SCAN_FACES.map((f, idx) => `
      <div class="cs-step-pill ${idx === this.step ? 'active' : ''} ${this.captured[idx] ? 'done' : ''}" data-step="${idx}">
        ${f.face} ${this.captured[idx] ? '✓' : ''}
      </div>
    `).join('');

    this.previewsEl.innerHTML = this.captured.map((cells, fIdx) => {
      if (!cells) return '';
      return `
        <div style="text-align:center;">
          <div class="cs-mini-grid">
            ${cells.map(([r, g, b]) => `<div class="cs-mini-cell" style="background:rgb(${r},${g},${b});"></div>`).join('')}
          </div>
          <div class="muted" style="font-size:0.7rem;margin-top:2px;">${SCAN_FACES[fIdx].face}</div>
        </div>
      `;
    }).join('');
  }

  dispose() {
    this.disposed = true;
    this.stop();
  }
}
