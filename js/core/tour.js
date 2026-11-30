// Tour hướng dẫn nhanh cho người mới vào KanjiCube Studio
import { store } from './store.js';

const STEPS = [
  {
    selector: '#topbarNav',
    title: 'Thanh điều hướng chính',
    text: 'Chuyển nhanh giữa Sảnh chính, Bấm giờ, Công thức, Luyện tập, Cross Lab, Studio 3D và Đấu trường.'
  },
  {
    selector: 'a[href="#/timer"]',
    title: 'Bấm giờ WCA & Smart Cube',
    text: 'Hỗ trợ 17 event WCA, quan sát 15s, ảnh scramble 2D/3D, thẻ chia sẻ PNG và kết nối Bluetooth Smart Cube.'
  },
  {
    selector: 'a[href="#/algs"]',
    title: 'Thư viện Công thức & F2L 4 khe',
    text: 'Đủ F2L, OLL, PLL, COLL, CMLL, LSE, nhận diện F2L bằng màu sắc và phát mô phỏng 3D.'
  },
  {
    selector: 'a[href="#/trainers"]',
    title: 'Luyện tập chuyên sâu & PLL Attack',
    text: 'Chấm split 21 PLL Attack, luyện theo SRS, nhận diện phản xạ, Cross Lab, BLD Speffz và Metronome.'
  },
  {
    selector: 'a[href="#/studio"]',
    title: 'Rubik 3D Studio',
    text: 'Xoay trực tiếp cube 2×2 đến 7×7 bằng phím hoặc kéo chuột, thử 9 bộ mask CFOP/Roux.'
  },
  {
    selector: 'a[href="#/settings"]',
    title: 'Cá nhân hoá & Kết nối',
    text: 'Tuỳ chỉnh theme Tối/Sáng/Hệ thống/Tết, hình nền, nhạc nền, cấu hình Firebase Online và Gemini Coach AI.'
  }
];

export function startTour(force = false) {
  if (!force && store.get().tourDone) return;
  if (document.getElementById('kanjiTourOverlay')) return;

  let idx = 0;
  const overlay = document.createElement('div');
  overlay.id = 'kanjiTourOverlay';
  overlay.className = 'tour-overlay';
  overlay.innerHTML = `
    <div class="tour-card" role="dialog" aria-modal="true">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span class="badge badge-accent" id="tourStepBadge">1 / ${STEPS.length}</span>
        <button type="button" class="icon-btn" id="tourCloseBtn" style="width:28px;height:28px;">✕</button>
      </div>
      <h3 id="tourTitle" style="margin:0 0 6px;"></h3>
      <p id="tourText" class="muted" style="margin:0 0 14px;font-size:0.88rem;"></p>
      <div style="display:flex;justify-content:space-between;gap:8px;">
        <button type="button" class="btn btn-sm" id="tourSkipBtn">Bỏ qua</button>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm" id="tourPrevBtn">Trước</button>
          <button type="button" class="btn btn-primary btn-sm" id="tourNextBtn">Tiếp</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  let highlighted = null;
  function clearHighlight() {
    if (highlighted) {
      highlighted.classList.remove('tour-highlight');
      highlighted = null;
    }
  }

  function finish() {
    clearHighlight();
    overlay.remove();
    store.update({ tourDone: true });
  }

  function renderStep() {
    clearHighlight();
    const s = STEPS[idx];
    const target = document.querySelector(s.selector);
    if (target) {
      target.classList.add('tour-highlight');
      highlighted = target;
    }
    overlay.querySelector('#tourStepBadge').textContent = `${idx + 1} / ${STEPS.length}`;
    overlay.querySelector('#tourTitle').textContent = s.title;
    overlay.querySelector('#tourText').textContent = s.text;
    overlay.querySelector('#tourPrevBtn').disabled = idx === 0;
    overlay.querySelector('#tourNextBtn').textContent = idx === STEPS.length - 1 ? 'Hoàn tất' : 'Tiếp';
  }

  overlay.querySelector('#tourCloseBtn').addEventListener('click', finish);
  overlay.querySelector('#tourSkipBtn').addEventListener('click', finish);
  overlay.querySelector('#tourPrevBtn').addEventListener('click', () => {
    if (idx > 0) { idx--; renderStep(); }
  });
  overlay.querySelector('#tourNextBtn').addEventListener('click', () => {
    if (idx < STEPS.length - 1) { idx++; renderStep(); }
    else finish();
  });

  renderStep();
}
