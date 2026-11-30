// Khoá học tương tác 7 bước dành cho người mới (#/course)
import { COURSE_LESSONS } from '../data/learn/course-data.js';
import { AlgPlayer } from '../cube/player.js';
import { store } from '../core/store.js';
import { toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

let player = null;

function disposePlayer() {
  if (player) {
    try {
      player.dispose();
    } catch (e) {
      console.warn('[Course] dispose player error:', e);
    }
    player = null;
  }
}

export default {
  mount(el, ctx = {}) {
    const reqLesson = ctx?.query?.lesson;
    let lessonIdx = 0;
    if (reqLesson) {
      const byId = COURSE_LESSONS.findIndex((l) => l.id === reqLesson || String(l.num) === String(reqLesson));
      if (byId >= 0) lessonIdx = byId;
    }
    let caseIdx = 0;

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h2>🎓 Khoá học 3×3 Tương tác (7 Bước)</h2>
            <div class="muted" style="font-size:0.86rem;">Học từng bước kèm mô phỏng 3D trực quan — xoay thử, tua từng move và lưu tiến độ cá nhân.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span id="courseProgressBadge" class="badge badge-accent">0/${COURSE_LESSONS.length} bài hoàn thành</span>
            <a href="#/learn" class="btn btn-sm">← Thư viện bài học</a>
          </div>
        </div>
        <div class="xp-bar-track" style="margin-bottom:12px;">
          <div id="courseProgressFill" class="xp-bar-fill" style="width:0%;"></div>
        </div>
        <div id="coursePills" class="tabs-bar" style="margin-bottom:0;"></div>
      </div>

      <div class="grid-2" style="align-items:start;">
        <div id="courseGuideCol"></div>
        <div class="card" style="margin-bottom:0;">
          <div class="card-title-row" style="margin-bottom:8px;">
            <div>
              <h3 id="courseCaseTitle" style="font-size:1rem;">Mô phỏng 3D</h3>
              <div id="courseCaseAlg" class="mono" style="font-size:0.84rem;color:var(--accent);margin-top:2px;"></div>
            </div>
            <span id="courseCaseIndexBadge" class="badge">Tình huống 1</span>
          </div>
          <div id="coursePlayerHost"></div>
        </div>
      </div>
    `;

    const progressBadge = el.querySelector('#courseProgressBadge');
    const progressFill = el.querySelector('#courseProgressFill');
    const pillsEl = el.querySelector('#coursePills');
    const guideCol = el.querySelector('#courseGuideCol');
    const caseTitleEl = el.querySelector('#courseCaseTitle');
    const caseAlgEl = el.querySelector('#courseCaseAlg');
    const caseIndexBadge = el.querySelector('#courseCaseIndexBadge');
    const playerHost = el.querySelector('#coursePlayerHost');

    function getDoneMap() {
      return store.get().courseDone || {};
    }

    function renderProgress() {
      const doneMap = getDoneMap();
      const doneCount = COURSE_LESSONS.filter((l) => Boolean(doneMap[l.id])).length;
      const pct = Math.round((doneCount / COURSE_LESSONS.length) * 100);
      progressBadge.textContent = `${doneCount}/${COURSE_LESSONS.length} bài hoàn thành`;
      progressFill.style.width = `${pct}%`;

      pillsEl.innerHTML = COURSE_LESSONS.map((l, idx) => {
        const isActive = idx === lessonIdx;
        const isDone = Boolean(doneMap[l.id]);
        return `
          <button type="button" class="tab-chip ${isActive ? 'active' : ''}" data-lesson-idx="${idx}">
            ${isDone ? '✓ ' : ''}${l.num}. ${escapeHtml(l.shortTitle)}
          </button>
        `;
      }).join('');

      pillsEl.querySelectorAll('[data-lesson-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = Number(btn.getAttribute('data-lesson-idx'));
          if (next !== lessonIdx) {
            lessonIdx = next;
            caseIdx = 0;
            renderLessonAndPlayer();
          }
        });
      });
    }

    function renderPlayer() {
      disposePlayer();
      const lesson = COURSE_LESSONS[lessonIdx];
      const curCase = lesson.cases[caseIdx] || lesson.cases[0];
      if (!curCase) return;

      caseTitleEl.textContent = curCase.title;
      caseAlgEl.textContent = curCase.alg || '(Không có move)';
      caseIndexBadge.textContent = `Tình huống ${caseIdx + 1}/${lesson.cases.length}`;

      playerHost.innerHTML = '';
      player = new AlgPlayer(playerHost, {
        size: 3,
        alg: curCase.alg,
        setup: curCase.setup !== undefined ? curCase.setup : undefined,
        mask: curCase.mask || 'full'
      });
    }

    function renderGuide() {
      const lesson = COURSE_LESSONS[lessonIdx];
      const curCase = lesson.cases[caseIdx] || lesson.cases[0];
      const done = Boolean(getDoneMap()[lesson.id]);

      guideCol.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <div>
              <span class="badge badge-accent" style="margin-bottom:6px;">${escapeHtml(lesson.tag)} / ${COURSE_LESSONS.length}</span>
              <h2 style="font-size:1.18rem;">${escapeHtml(lesson.title)}</h2>
            </div>
            <button type="button" id="courseToggleDoneBtn" class="btn btn-sm ${done ? 'btn-primary' : ''}">
              ${done ? '✓ Đã hoàn thành' : '☐ Đánh dấu đã xong'}
            </button>
          </div>
          <p style="margin:0 0 10px;font-size:0.92rem;">${escapeHtml(lesson.summary)}</p>
          <div style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);font-size:0.84rem;">
            <strong>💡 Ghi nhớ nhanh:</strong> ${escapeHtml(lesson.tips)}
          </div>
          ${lesson.hasCrossLabLink ? `
            <div style="margin-top:12px;">
              <a href="#/cross" class="btn btn-gold" style="width:100%;">🧪 Mở Cross Lab để thực hành ngay</a>
            </div>
          ` : ''}
        </div>

        <div class="card">
          <div class="card-title-row" style="margin-bottom:10px;">
            <h3 style="font-size:0.98rem;">Chọn tình huống thực hành</h3>
            <span class="muted" style="font-size:0.8rem;">${lesson.cases.length} tình huống</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${lesson.cases.map((c, idx) => {
              const active = idx === caseIdx;
              return `
                <button type="button" data-case-idx="${idx}" class="stage-card ${active ? 'active' : ''}" style="text-align:left;color:inherit;font-family:inherit;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <strong style="font-size:0.9rem;">${idx + 1}. ${escapeHtml(c.title)}</strong>
                    <span class="mono badge" style="flex-shrink:0;">${escapeHtml(c.alg)}</span>
                  </div>
                  <div class="muted" style="font-size:0.82rem;margin-top:6px;line-height:1.45;">
                    ${escapeHtml(c.explain)}
                  </div>
                </button>
              `;
            }).join('')}
          </div>
          <div style="margin-top:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(0,0,0,0.2);font-size:0.84rem;line-height:1.5;">
            <strong style="color:var(--accent);">Đang xem: ${escapeHtml(curCase.title)}</strong>
            <div style="margin-top:4px;">${escapeHtml(curCase.explain)}</div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <button type="button" id="coursePrevBtn" class="btn" ${lessonIdx === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>
            ← Bài trước
          </button>
          <button type="button" id="courseNextBtn" class="btn btn-primary" ${lessonIdx === COURSE_LESSONS.length - 1 ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>
            Bài tiếp theo →
          </button>
        </div>
      `;

      guideCol.querySelector('#courseToggleDoneBtn').addEventListener('click', () => {
        const prevMap = getDoneMap();
        const nextVal = !prevMap[lesson.id];
        store.update({ courseDone: { ...prevMap, [lesson.id]: nextVal } });
        toast(nextVal ? `Đã hoàn thành bài ${lesson.num}: ${lesson.shortTitle}` : `Đã bỏ đánh dấu bài ${lesson.num}`, nextVal ? 'success' : 'info');
        renderProgress();
        renderGuide();
      });

      guideCol.querySelectorAll('[data-case-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextCase = Number(btn.getAttribute('data-case-idx'));
          if (nextCase !== caseIdx) {
            caseIdx = nextCase;
            renderGuide();
            renderPlayer();
          }
        });
      });

      const prevBtn = guideCol.querySelector('#coursePrevBtn');
      const nextBtn = guideCol.querySelector('#courseNextBtn');
      if (prevBtn && lessonIdx > 0) {
        prevBtn.addEventListener('click', () => {
          lessonIdx--;
          caseIdx = 0;
          renderLessonAndPlayer();
        });
      }
      if (nextBtn && lessonIdx < COURSE_LESSONS.length - 1) {
        nextBtn.addEventListener('click', () => {
          lessonIdx++;
          caseIdx = 0;
          renderLessonAndPlayer();
        });
      }
    }

    function renderLessonAndPlayer() {
      renderProgress();
      renderGuide();
      renderPlayer();
    }

    renderLessonAndPlayer();
  },

  unmount() {
    disposePlayer();
  }
};
