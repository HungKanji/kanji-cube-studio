// Luyện nhận diện nhanh OLL / PLL / 2-Look với góc AUF ngẫu nhiên
import { PLL_DATA } from '../data/pll.js';
import { OLL_DATA } from '../data/oll.js';
import { TWOLOOK_OLL, TWOLOOK_PLL } from '../data/twolook.js';
import { llDiagram } from '../cube/diagrams.js';
import { escapeHtml } from '../core/utils.js';
import { playClick } from '../core/audio.js';

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default {
  mount(el) {
    let mode = 'pll'; // 'pll' | 'oll' | 'twolook'
    let choiceCount = 4;
    let total = 0;
    let correct = 0;
    let streak = 0;
    let bestStreak = 0;
    let reactionSum = 0;
    let current = null;
    let options = [];
    let questionStart = 0;
    let locked = false;
    let nextTimer = null;

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Nhận diện nhanh (Recognition Drill)</h3>
            <div class="muted" style="font-size:0.82rem;">Nhìn hình mặt U (xoay AUF ngẫu nhiên) và chọn đúng tên case. Hỗ trợ phím 1–6.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="recMode" class="input" style="width:auto;">
              <option value="pll">PLL (21 cases)</option>
              <option value="oll">OLL (57 cases)</option>
              <option value="twolook">2-Look (16 cases)</option>
            </select>
            <select id="recChoices" class="input" style="width:auto;">
              <option value="4">4 lựa chọn</option>
              <option value="6">6 lựa chọn</option>
            </select>
            <button id="recResetBtn" type="button" class="btn btn-sm">↺ Đặt lại điểm</button>
          </div>
        </div>

        <div class="stat-tiles" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px;">
          <div class="stat-tile"><div class="stat-tile-label">Độ chính xác</div><div id="recAcc" class="stat-tile-val">—</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Chuỗi đúng</div><div id="recStreak" class="stat-tile-val">0</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Kỷ lục chuỗi</div><div id="recBest" class="stat-tile-val">0</div></div>
          <div class="stat-tile"><div class="stat-tile-label">Phản xạ TB</div><div id="recAvgMs" class="stat-tile-val">—</div></div>
        </div>

        <div style="display:flex;flex-direction:column;align-items:center;gap:16px;padding:18px;border:1px solid var(--border);border-radius:14px;background:rgba(0,0,0,0.22);">
          <div id="recDiagram" style="transition:transform 0.15s;"></div>
          <div id="recFeedback" style="min-height:24px;font-weight:700;"></div>
          <div id="recBtns" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;width:100%;max-width:620px;"></div>
        </div>
      </div>
    `;

    const modeSel = el.querySelector('#recMode');
    const choicesSel = el.querySelector('#recChoices');
    const diagEl = el.querySelector('#recDiagram');
    const feedEl = el.querySelector('#recFeedback');
    const btnsEl = el.querySelector('#recBtns');

    function getPool() {
      if (mode === 'oll') return OLL_DATA.map((x) => ({ ...x, type: 'oll' }));
      if (mode === 'twolook') {
        return [
          ...TWOLOOK_OLL.map((x) => ({ ...x, type: 'oll' })),
          ...TWOLOOK_PLL.map((x) => ({ ...x, type: 'pll' }))
        ];
      }
      return PLL_DATA.map((x) => ({ ...x, type: 'pll' }));
    }

    function updateStats() {
      el.querySelector('#recAcc').textContent = total ? `${Math.round((correct / total) * 100)}% (${correct}/${total})` : '—';
      el.querySelector('#recStreak').textContent = String(streak);
      el.querySelector('#recBest').textContent = String(bestStreak);
      el.querySelector('#recAvgMs').textContent = total ? `${Math.round(reactionSum / total)} ms` : '—';
    }

    function nextQuestion() {
      if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
      locked = false;
      feedEl.textContent = '';
      feedEl.style.color = '';

      const pool = getPool();
      const prevId = current?.id;
      const candidates = pool.filter((x) => x.id !== prevId);
      current = candidates[Math.floor(Math.random() * candidates.length)];

      // Ưu tiên đáp án nhiễu cùng nhóm hoặc cùng loại để tăng độ thử thách
      const sameGroup = shuffle(pool.filter((x) => x.id !== current.id && x.group === current.group && x.type === current.type));
      const others = shuffle(pool.filter((x) => x.id !== current.id && (x.group !== current.group || x.type !== current.type)));
      const distractors = [...sameGroup, ...others].slice(0, choiceCount - 1);
      options = shuffle([current, ...distractors]);

      const rotDeg = [0, 90, 180, 270][Math.floor(Math.random() * 4)];
      diagEl.style.transform = `rotate(${rotDeg}deg)`;
      diagEl.innerHTML = llDiagram(current.alg, { type: current.type, size: 156 });

      btnsEl.innerHTML = options.map((opt, idx) => `
        <button type="button" class="btn btn-lg" data-opt="${idx}" style="justify-content:space-between;">
          <span>${escapeHtml(opt.id)}</span>
          <span class="badge">${idx + 1}</span>
        </button>
      `).join('');

      btnsEl.querySelectorAll('[data-opt]').forEach((btn) => {
        btn.addEventListener('click', () => pickOption(Number(btn.getAttribute('data-opt'))));
      });

      questionStart = performance.now();
    }

    function pickOption(idx) {
      if (locked || idx < 0 || idx >= options.length) return;
      locked = true;
      const rt = performance.now() - questionStart;
      reactionSum += rt;
      total++;

      const chosen = options[idx];
      const isRight = chosen.id === current.id;
      const btnEls = btnsEl.querySelectorAll('[data-opt]');

      if (isRight) {
        correct++;
        streak++;
        if (streak > bestStreak) bestStreak = streak;
        playClick(true);
        feedEl.textContent = `✓ Chính xác! ${current.id} (${Math.round(rt)} ms)`;
        feedEl.style.color = 'var(--green)';
        btnEls[idx].classList.add('btn-primary');
      } else {
        streak = 0;
        feedEl.textContent = `✕ Sai rồi — Đáp án đúng là ${current.id}`;
        feedEl.style.color = 'var(--red)';
        btnEls[idx].classList.add('btn-danger');
        const rightIdx = options.findIndex((o) => o.id === current.id);
        if (rightIdx !== -1) btnEls[rightIdx].classList.add('btn-primary');
      }

      updateStats();
      nextTimer = setTimeout(nextQuestion, isRight ? 550 : 1150);
    }

    function onKeyDown(e) {
      if (document.querySelector('.modal-backdrop')) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const num = Number(e.key);
      if (num >= 1 && num <= options.length) {
        e.preventDefault();
        pickOption(num - 1);
      }
    }

    document.addEventListener('keydown', onKeyDown);

    modeSel.addEventListener('change', () => {
      mode = modeSel.value;
      nextQuestion();
    });
    choicesSel.addEventListener('change', () => {
      choiceCount = Number(choicesSel.value);
      nextQuestion();
    });
    el.querySelector('#recResetBtn').addEventListener('click', () => {
      total = 0; correct = 0; streak = 0; bestStreak = 0; reactionSum = 0;
      updateStats();
      nextQuestion();
    });

    updateStats();
    nextQuestion();

    this._cleanup = () => {
      if (nextTimer) clearTimeout(nextTimer);
      document.removeEventListener('keydown', onKeyDown);
    };
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
  }
};
