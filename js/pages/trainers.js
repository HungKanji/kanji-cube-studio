// Trang Luyện tập (#/trainers): PLL/OLL Attack, Luyện từng Case, Nhận diện, Cross, BLD & Speffz, Metronome TPS
import pllAttack from '../trainers/pll-attack.js';
import caseTrainer from '../trainers/case-trainer.js';
import recognition from '../trainers/recognition.js';
import crossTrainer from '../trainers/cross-trainer.js';
import bldTrainer from '../trainers/bld.js';
import metronome from '../trainers/metronome.js';
import { escapeHtml } from '../core/utils.js';

const TRAINER_TABS = [
  { id: 'pll-attack', label: '⚡ PLL / OLL Attack', mod: pllAttack },
  { id: 'case', label: '🎯 Luyện từng Case', mod: caseTrainer },
  { id: 'recognition', label: '👁️ Nhận diện (Recognition)', mod: recognition },
  { id: 'cross', label: '➕ Cross & X-Cross', mod: crossTrainer },
  { id: 'bld', label: '🙈 BLD & Speffz', mod: bldTrainer },
  { id: 'metronome', label: '🥁 Metronome TPS', mod: metronome }
];

let activeMod = null;

function unmountActive() {
  if (activeMod && typeof activeMod.unmount === 'function') {
    try {
      activeMod.unmount();
    } catch (e) {
      console.error('[Trainers] unmount error:', e);
    }
  }
  activeMod = null;
}

export default {
  async mount(el, ctx = {}) {
    const reqTab = ctx?.query?.tab;
    let activeId = TRAINER_TABS.some((t) => t.id === reqTab) ? reqTab : 'pll-attack';

    el.innerHTML = `
      <div class="card" style="padding:12px 16px;">
        <div class="card-title-row" style="margin-bottom:8px;">
          <h2 style="margin:0;">Trung tâm Luyện tập</h2>
          <span class="muted" style="font-size:0.82rem;">Chọn chế độ rèn luyện chuyên sâu theo kỹ năng</span>
        </div>
        <div id="trainerTabsBar" class="tabs-bar" style="margin-bottom:0;"></div>
      </div>
      <div id="trainerBody"></div>
    `;

    const tabsEl = el.querySelector('#trainerTabsBar');
    const bodyEl = el.querySelector('#trainerBody');
    let mountToken = 0;

    async function switchTrainer(id) {
      const token = ++mountToken;
      unmountActive();
      activeId = id;
      renderTabs();
      bodyEl.innerHTML = '<div class="card"><div class="muted">Đang tải trainer…</div></div>';

      const tab = TRAINER_TABS.find((t) => t.id === id) || TRAINER_TABS[0];
      activeMod = tab.mod;
      await tab.mod.mount(bodyEl, ctx);
      if (token !== mountToken) {
        // Người dùng đã chuyển tab trong lúc chờ async mount
        if (typeof tab.mod.unmount === 'function') tab.mod.unmount();
      }
    }

    function renderTabs() {
      tabsEl.innerHTML = TRAINER_TABS.map((t) => `
        <button type="button" class="tab-chip ${activeId === t.id ? 'active' : ''}" data-tr-tab="${t.id}">
          ${escapeHtml(t.label)}
        </button>
      `).join('');
      tabsEl.querySelectorAll('[data-tr-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-tr-tab');
          if (next !== activeId) switchTrainer(next);
          btn.blur();
        });
      });
    }

    await switchTrainer(activeId);
  },

  unmount() {
    unmountActive();
  }
};
