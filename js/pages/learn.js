import { LESSONS } from '../data/learn/lessons.js';
import { COURSE_LESSONS } from '../data/learn/course-data.js';
import { AlgPlayer } from '../cube/player.js';
import { showModal } from '../core/ui.js';
import { store } from '../core/store.js';

let modalPlayer = null;

export default {
  mount(el) {
    const courseDone = store.get().courseDone || {};
    const doneCount = COURSE_LESSONS.filter((l) => Boolean(courseDone[l.id])).length;
    const pct = Math.round((doneCount / COURSE_LESSONS.length) * 100);

    el.innerHTML = `
      <div class="card" style="border-color:color-mix(in srgb, var(--accent) 55%, var(--border));background:linear-gradient(135deg, color-mix(in srgb, var(--accent) 14%, var(--surface)), var(--surface));">
        <div class="card-title-row">
          <div>
            <span class="badge badge-accent" style="margin-bottom:6px;">Lộ trình cho người mới • 3×3</span>
            <h2 style="margin:0;">🎓 Khoá học tương tác 7 bước cho người mới</h2>
            <p class="muted" style="margin:6px 0 0;font-size:0.9rem;">
              Từ cấu trúc khối cube, ký hiệu xoay, làm dấu cộng đáy đến OLL &amp; PLL 2-Look — mỗi bước đều có mô phỏng 3D tương tác trực tiếp.
            </p>
          </div>
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px;">
            <span class="badge badge-accent">${doneCount}/${COURSE_LESSONS.length} bài hoàn thành</span>
            <a href="#/course" class="btn btn-primary">▶ Bắt đầu khoá học</a>
          </div>
        </div>
        <div class="xp-bar-track" style="margin-top:8px;">
          <div class="xp-bar-fill" style="width:${pct}%;"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h2>Học Speedcubing &amp; Bảo dưỡng Cube</h2>
          <span class="badge badge-accent">${LESSONS.length} chuyên đề</span>
        </div>
        <p class="muted" style="margin:0;">Từ ký hiệu cơ bản, CFOP, Roux, Fingertricks đến luật WCA và bảo dưỡng nam châm/lube.</p>
      </div>
      <div class="grid-2">
        ${LESSONS.map((l) => `
          <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <div class="card-title-row">
                <h3 style="font-size:1.02rem;">${l.title}</h3>
                <span class="badge">${l.tag}</span>
              </div>
              <div style="font-size:0.88rem;">${l.body}</div>
            </div>
            <div style="margin-top:10px;">
              <button type="button" class="btn btn-primary btn-sm" data-demo="${l.id}">▶ Demo 3D</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    el.querySelectorAll('[data-demo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = LESSONS.find((x) => x.id === btn.getAttribute('data-demo'));
        if (!l) return;
        const host = document.createElement('div');
        showModal({
          title: l.title,
          body: host,
          size: 'lg',
          onClose: () => {
            if (modalPlayer) {
              modalPlayer.dispose();
              modalPlayer = null;
            }
          }
        });
        modalPlayer = new AlgPlayer(host, {
          size: 3,
          alg: l.demoAlg,
          setup: l.demoSetup !== undefined ? l.demoSetup : undefined
        });
      });
    });
  },
  unmount() {
    if (modalPlayer) {
      modalPlayer.dispose();
      modalPlayer = null;
    }
  }
};
