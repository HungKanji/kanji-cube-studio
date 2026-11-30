// Hub 2×2 / 4×4 / 5×5 (#/puzzles): Ortega, CLL, Parity, L2E & Hướng dẫn Yau / Reduction / Hoya
import { ORTEGA_OLL, ORTEGA_PBL, CLL_GROUPS, CLL_2X2 } from '../data/cube2.js';
import { PARITY_4X4, L2E_4X4, PARITY_5X5, L2E_5X5 } from '../data/bigcube.js';
import { METHOD_GUIDES_4X4, METHOD_GUIDES_5X5 } from '../data/method-guides.js';
import { diagram2x2 } from '../cube/diagrams2x2.js';
import { AlgPlayer } from '../cube/player.js';
import { countSTM } from '../cube/notation.js';
import { store } from '../core/store.js';
import { showModal, copyToClipboard } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

let activeModalPlayer = null;
let activeModalRef = null;

function disposeModalPlayer() {
  if (activeModalPlayer) {
    activeModalPlayer.dispose();
    activeModalPlayer = null;
  }
}

function closeActiveModal() {
  disposeModalPlayer();
  if (activeModalRef) {
    const ref = activeModalRef;
    activeModalRef = null;
    ref.close();
  }
}

const MAIN_TABS = [
  { id: '2x2', label: '2×2 (Ortega & CLL)' },
  { id: '4x4', label: '4×4 (Yau / Redux / Hoya / Parity / L2E)' },
  { id: '5x5', label: '5×5 (Yau / Redux / Parity / L2E)' }
];

export default {
  mount(el) {
    let activeTab = '2x2';
    let sub2x2 = 'all'; // 'all' | 'ortega-oll' | 'ortega-pbl' | 'cll'
    let cllGroup = 'Tất cả';
    let search2x2 = '';
    let sub4x4 = 'yau'; // 'yau' | 'reduction' | 'hoya' | 'algs'
    let sub5x5 = 'yau'; // 'yau' | 'reduction' | 'algs'

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h2>Hub Cube 2×2 • 4×4 • 5×5</h2>
            <div class="muted" style="font-size:0.84rem;">
              Ortega &amp; CLL (2×2), Parity &amp; L2E cùng hướng dẫn tương tác Yau / Reduction / Hoya (4×4 &amp; 5×5).
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <a href="#/pyraminx" class="btn btn-gold btn-sm">🔺 Mở Pyraminx</a>
          </div>
        </div>
        <div id="puzzlesMainTabs" class="tabs-bar" style="margin-bottom:0;"></div>
      </div>

      <div id="puzzlesBody"></div>
    `;

    const mainTabsEl = el.querySelector('#puzzlesMainTabs');
    const bodyEl = el.querySelector('#puzzlesBody');

    function open3DModal({ title, alg, setup, size, group, note }) {
      closeActiveModal();
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <strong>${escapeHtml(title)}</strong>
            <div class="mono" style="font-size:0.9rem;color:var(--accent);margin-top:2px;">${escapeHtml(alg)}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="badge badge-accent">${size}×${size}×${size}</span>
            ${group ? `<span class="badge">${escapeHtml(group)}</span>` : ''}
          </div>
        </div>
        <div id="puzzlesPlayerHost"></div>
        ${note ? `<p class="muted" style="margin:10px 0 0;font-size:0.84rem;">💡 ${escapeHtml(note)}</p>` : ''}
      `;

      activeModalRef = showModal({
        title: `Mô phỏng ${size}×${size}: ${title}`,
        body: wrap,
        size: 'lg',
        onClose: () => {
          disposeModalPlayer();
          activeModalRef = null;
        }
      });

      try {
        activeModalPlayer = new AlgPlayer(wrap.querySelector('#puzzlesPlayerHost'), {
          size,
          alg,
          setup: setup !== undefined ? setup : undefined,
          mask: 'full'
        });
      } catch (err) {
        wrap.querySelector('#puzzlesPlayerHost').innerHTML =
          `<div class="badge badge-fail">Không thể mô phỏng 3D: ${escapeHtml(err.message)}</div>`;
      }
    }

    function renderMainTabs() {
      mainTabsEl.innerHTML = MAIN_TABS.map((t) =>
        `<button type="button" class="tab-chip ${t.id === activeTab ? 'active' : ''}" data-mtab="${t.id}">${t.label}</button>`
      ).join('');
      mainTabsEl.querySelectorAll('[data-mtab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.getAttribute('data-mtab');
          renderMainTabs();
          renderBody();
        });
      });
    }

    function renderAlgCard2x2(item, mode) {
      const svg = diagram2x2(item.alg, { mode, size: 86 });
      const stm = countSTM(item.alg);
      return `
        <div class="alg-card">
          <div class="alg-card-top">
            <div style="flex-shrink:0;">${svg}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong>${escapeHtml(item.id)}</strong>
                <span class="badge">${escapeHtml(item.group)} • ${stm} STM</span>
              </div>
              <div class="muted" style="font-size:0.8rem;margin-top:2px;">${escapeHtml(item.name)}</div>
              <div class="mono" style="font-size:0.86rem;color:var(--accent);margin-top:6px;word-break:break-word;">${escapeHtml(item.alg)}</div>
              ${item.alts && item.alts.length ? `<div class="mono muted" style="font-size:0.75rem;margin-top:3px;">Biến thể: ${item.alts.map((a) => escapeHtml(a)).join(' | ')}</div>` : ''}
            </div>
          </div>
          <div class="muted" style="font-size:0.8rem;">${escapeHtml(item.notes || '')}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;">
            <button type="button" class="btn btn-primary btn-sm" data-play-2x2="${escapeHtml(item.id)}">▶ Mô phỏng 2×2</button>
            <button type="button" class="btn btn-sm" data-copy="${escapeHtml(item.alg)}">📋 Chép</button>
          </div>
        </div>
      `;
    }

    function render2x2() {
      const q = search2x2.trim().toLowerCase();
      const matchQuery = (item) => {
        if (!q) return true;
        return `${item.id} ${item.name} ${item.group} ${item.alg} ${item.notes || ''}`.toLowerCase().includes(q);
      };

      const ollList = (sub2x2 === 'all' || sub2x2 === 'ortega-oll') ? ORTEGA_OLL.filter(matchQuery) : [];
      const pblList = (sub2x2 === 'all' || sub2x2 === 'ortega-pbl') ? ORTEGA_PBL.filter(matchQuery) : [];
      const cllList = (sub2x2 === 'all' || sub2x2 === 'cll')
        ? CLL_2X2.filter((c) => (cllGroup === 'Tất cả' || c.group === cllGroup) && matchQuery(c))
        : [];

      const all2x2Map = new Map();
      [...ORTEGA_OLL, ...ORTEGA_PBL, ...CLL_2X2].forEach((x) => all2x2Map.set(x.id, x));

      bodyEl.innerHTML = `
        <div class="card">
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
            <div class="tabs-bar" style="margin-bottom:0;">
              <button type="button" class="tab-chip ${sub2x2 === 'all' ? 'active' : ''}" data-s2="all">Tất cả (54)</button>
              <button type="button" class="tab-chip ${sub2x2 === 'ortega-oll' ? 'active' : ''}" data-s2="ortega-oll">Ortega OLL (7)</button>
              <button type="button" class="tab-chip ${sub2x2 === 'ortega-pbl' ? 'active' : ''}" data-s2="ortega-pbl">Ortega PBL (5)</button>
              <button type="button" class="tab-chip ${sub2x2 === 'cll' ? 'active' : ''}" data-s2="cll">CLL (42)</button>
            </div>
            <input id="puzzles2x2Search" type="search" class="input" placeholder="Tìm nhanh Sune, PBL, R2 F2 R2..." value="${escapeHtml(search2x2)}" style="flex:1;min-width:200px;">
          </div>

          ${(sub2x2 === 'all' || sub2x2 === 'cll') ? `
            <div class="tabs-bar" style="margin-bottom:0;">
              ${['Tất cả', ...CLL_GROUPS].map((g) =>
                `<button type="button" class="tab-chip ${cllGroup === g ? 'active' : ''}" data-cllg="${escapeHtml(g)}">${escapeHtml(g)}</button>`
              ).join('')}
            </div>
          ` : ''}
        </div>

        ${ollList.length ? `
          <div class="card">
            <div class="card-title-row">
              <h3>Ortega OLL (${ollList.length}/7)</h3>
              <span class="badge">Định hướng tầng trên (bảo toàn mặt D)</span>
            </div>
            <div class="grid-3">
              ${ollList.map((item) => renderAlgCard2x2(item, 'ortega-oll')).join('')}
            </div>
          </div>
        ` : ''}

        ${pblList.length ? `
          <div class="card">
            <div class="card-title-row">
              <h3>Ortega PBL (${pblList.length}/5)</h3>
              <span class="badge">Hoán vị đồng thời cả 2 tầng U &amp; D</span>
            </div>
            <div class="grid-3">
              ${pblList.map((item) => renderAlgCard2x2(item, 'pbl')).join('')}
            </div>
          </div>
        ` : ''}

        ${cllList.length ? `
          <div class="card">
            <div class="card-title-row">
              <h3>CLL 2×2 (${cllList.length}/42)</h3>
              <span class="badge badge-accent">1-Look Last Layer khi tầng D đã xong</span>
            </div>
            <div class="grid-3">
              ${cllList.map((item) => renderAlgCard2x2(item, 'cll')).join('')}
            </div>
          </div>
        ` : ''}

        ${!ollList.length && !pblList.length && !cllList.length ? `
          <div class="card"><div class="muted">Không tìm thấy công thức 2×2 phù hợp.</div></div>
        ` : ''}
      `;

      bodyEl.querySelectorAll('[data-s2]').forEach((b) => {
        b.addEventListener('click', () => {
          sub2x2 = b.getAttribute('data-s2');
          render2x2();
        });
      });
      bodyEl.querySelectorAll('[data-cllg]').forEach((b) => {
        b.addEventListener('click', () => {
          cllGroup = b.getAttribute('data-cllg');
          render2x2();
        });
      });
      const sInp = bodyEl.querySelector('#puzzles2x2Search');
      if (sInp) {
        sInp.addEventListener('input', () => {
          search2x2 = sInp.value;
          const pos = sInp.selectionStart;
          render2x2();
          const reInp = bodyEl.querySelector('#puzzles2x2Search');
          if (reInp) {
            reInp.focus();
            if (typeof pos === 'number') reInp.setSelectionRange(pos, pos);
          }
        });
      }
      bodyEl.querySelectorAll('[data-play-2x2]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = all2x2Map.get(btn.getAttribute('data-play-2x2'));
          if (!item) return;
          open3DModal({
            title: `${item.id} — ${item.name}`,
            alg: item.alg,
            size: 2,
            group: item.group,
            note: item.notes
          });
        });
      });
      bodyEl.querySelectorAll('[data-copy]').forEach((btn) => {
        btn.addEventListener('click', () => copyToClipboard(btn.getAttribute('data-copy'), btn));
      });
    }

    function renderMethodGuideSection(guide) {
      const doneMap = store.get().methodGuideDone || {};
      const doneCount = guide.steps.filter((s) => !!doneMap[s.id]).length;

      return `
        <div class="card">
          <div class="card-title-row">
            <div>
              <h3>${escapeHtml(guide.name)}</h3>
              <div class="muted" style="font-size:0.84rem;">${escapeHtml(guide.intro)}</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span class="badge">${escapeHtml(guide.badge)}</span>
              <span class="badge ${doneCount === guide.steps.length ? 'badge-pass' : 'badge-accent'}">
                Đã hiểu ${doneCount}/${guide.steps.length}
              </span>
            </div>
          </div>

          <div class="grid-2">
            ${guide.steps.map((st, idx) => {
              const isDone = !!doneMap[st.id];
              return `
                <div class="alg-card ${isDone ? 'is-learned' : ''}">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                    <div>
                      <span class="badge">${idx + 1}/${guide.steps.length}</span>
                      <strong style="margin-left:6px;">${escapeHtml(st.title)}</strong>
                    </div>
                    <button type="button" class="btn btn-sm ${isDone ? 'btn-primary' : ''}" data-toggle-done="${escapeHtml(st.id)}">
                      ${isDone ? '✓ Đã hiểu' : 'Chưa hiểu'}
                    </button>
                  </div>
                  <p style="margin:4px 0;font-size:0.86rem;">${escapeHtml(st.summary)}</p>
                  <div class="mono" style="font-size:0.84rem;color:var(--accent);word-break:break-word;">
                    Demo: ${escapeHtml(st.alg)}
                  </div>
                  ${st.note ? `<div class="muted" style="font-size:0.79rem;">💡 ${escapeHtml(st.note)}</div>` : ''}
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;">
                    <button type="button" class="btn btn-primary btn-sm" data-play-step="${escapeHtml(st.id)}">
                      ▶ Phát 3D (${guide.size}×${guide.size})
                    </button>
                    <button type="button" class="btn btn-sm" data-copy="${escapeHtml(st.alg)}">📋 Chép</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    function renderBigCubeCards(title, badgeText, list, size) {
      return `
        <div class="card">
          <div class="card-title-row">
            <h3>${escapeHtml(title)}</h3>
            <span class="badge">${escapeHtml(badgeText)}</span>
          </div>
          <div class="grid-2">
            ${list.map((item) => `
              <div class="alg-card">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong>${escapeHtml(item.id)}</strong>
                  <span class="badge">${escapeHtml(item.group)} • ${countSTM(item.alg)} STM</span>
                </div>
                <div class="muted" style="font-size:0.82rem;">${escapeHtml(item.name)}</div>
                <div class="mono" style="font-size:0.86rem;color:var(--accent);word-break:break-word;">${escapeHtml(item.alg)}</div>
                ${item.alts && item.alts.length ? `
                  <div class="muted" style="font-size:0.76rem;">
                    Biến thể: <span class="mono">${item.alts.map((a) => escapeHtml(a)).join(' | ')}</span>
                  </div>
                ` : ''}
                <div class="muted" style="font-size:0.8rem;">${escapeHtml(item.notes || '')}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;">
                  <button type="button" class="btn btn-primary btn-sm" data-play-big="${escapeHtml(item.id)}">
                    ▶ Phát 3D (${size}×${size})
                  </button>
                  <button type="button" class="btn btn-sm" data-copy="${escapeHtml(item.alg)}">📋 Chép</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    function bindBigCubeHandlers(guides, bigItems, size, rerenderFn) {
      const stepMap = new Map();
      guides.forEach((g) => g.steps.forEach((s) => stepMap.set(s.id, s)));
      const itemMap = new Map();
      bigItems.forEach((x) => itemMap.set(x.id, x));

      bodyEl.querySelectorAll('[data-toggle-done]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-toggle-done');
          const cur = store.get().methodGuideDone || {};
          store.update({
            methodGuideDone: {
              ...cur,
              [id]: !cur[id]
            }
          });
          rerenderFn();
        });
      });

      bodyEl.querySelectorAll('[data-play-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const st = stepMap.get(btn.getAttribute('data-play-step'));
          if (!st) return;
          open3DModal({
            title: st.title,
            alg: st.alg,
            setup: st.setup,
            size,
            group: `${size}×${size} Guide`,
            note: st.note || st.summary
          });
        });
      });

      bodyEl.querySelectorAll('[data-play-big]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = itemMap.get(btn.getAttribute('data-play-big'));
          if (!item) return;
          open3DModal({
            title: `${item.id} — ${item.name}`,
            alg: item.alg,
            size,
            group: item.group,
            note: item.notes
          });
        });
      });

      bodyEl.querySelectorAll('[data-copy]').forEach((btn) => {
        btn.addEventListener('click', () => copyToClipboard(btn.getAttribute('data-copy'), btn));
      });
    }

    function render4x4() {
      const yauGuide = METHOD_GUIDES_4X4.find((g) => g.id === '4x4-yau');
      const redGuide = METHOD_GUIDES_4X4.find((g) => g.id === '4x4-reduction');
      const hoyaGuide = METHOD_GUIDES_4X4.find((g) => g.id === '4x4-hoya');

      let sectionHtml = '';
      if (sub4x4 === 'yau') sectionHtml = renderMethodGuideSection(yauGuide);
      else if (sub4x4 === 'reduction') sectionHtml = renderMethodGuideSection(redGuide);
      else if (sub4x4 === 'hoya') sectionHtml = renderMethodGuideSection(hoyaGuide);
      else {
        sectionHtml =
          renderBigCubeCards('Parity 4×4 (OLL & PLL)', 'Bảo toàn tầng D', PARITY_4X4, 4) +
          renderBigCubeCards('L2E 4×4 (Last 2 Edges)', '4 trường hợp cốt lõi', L2E_4X4, 4);
      }

      bodyEl.innerHTML = `
        <div class="card">
          <div class="tabs-bar" style="margin-bottom:0;">
            <button type="button" class="tab-chip ${sub4x4 === 'yau' ? 'active' : ''}" data-s4="yau">Yau (6 bước)</button>
            <button type="button" class="tab-chip ${sub4x4 === 'reduction' ? 'active' : ''}" data-s4="reduction">Reduction (3 bước)</button>
            <button type="button" class="tab-chip ${sub4x4 === 'hoya' ? 'active' : ''}" data-s4="hoya">Hoya (5 bước)</button>
            <button type="button" class="tab-chip ${sub4x4 === 'algs' ? 'active' : ''}" data-s4="algs">Parity &amp; L2E (${PARITY_4X4.length + L2E_4X4.length})</button>
          </div>
        </div>
        ${sectionHtml}
      `;

      bodyEl.querySelectorAll('[data-s4]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sub4x4 = btn.getAttribute('data-s4');
          render4x4();
        });
      });

      bindBigCubeHandlers(METHOD_GUIDES_4X4, [...PARITY_4X4, ...L2E_4X4], 4, render4x4);
    }

    function render5x5() {
      const yauGuide = METHOD_GUIDES_5X5.find((g) => g.id === '5x5-yau');
      const redGuide = METHOD_GUIDES_5X5.find((g) => g.id === '5x5-reduction');

      let sectionHtml = '';
      if (sub5x5 === 'yau') sectionHtml = renderMethodGuideSection(yauGuide);
      else if (sub5x5 === 'reduction') sectionHtml = renderMethodGuideSection(redGuide);
      else {
        sectionHtml =
          renderBigCubeCards('Parity 5×5 (OLL / Edge Parity)', 'Bảo toàn tầng D', PARITY_5X5, 5) +
          renderBigCubeCards('L2E 5×5 (Last 2 Edges)', '4 trường hợp cốt lõi', L2E_5X5, 5);
      }

      bodyEl.innerHTML = `
        <div class="card">
          <div class="tabs-bar" style="margin-bottom:0;">
            <button type="button" class="tab-chip ${sub5x5 === 'yau' ? 'active' : ''}" data-s5="yau">Yau5 (6 bước)</button>
            <button type="button" class="tab-chip ${sub5x5 === 'reduction' ? 'active' : ''}" data-s5="reduction">Reduction (3 bước)</button>
            <button type="button" class="tab-chip ${sub5x5 === 'algs' ? 'active' : ''}" data-s5="algs">Parity &amp; L2E (${PARITY_5X5.length + L2E_5X5.length})</button>
          </div>
        </div>
        ${sectionHtml}
      `;

      bodyEl.querySelectorAll('[data-s5]').forEach((btn) => {
        btn.addEventListener('click', () => {
          sub5x5 = btn.getAttribute('data-s5');
          render5x5();
        });
      });

      bindBigCubeHandlers(METHOD_GUIDES_5X5, [...PARITY_5X5, ...L2E_5X5], 5, render5x5);
    }

    function renderBody() {
      if (activeTab === '2x2') render2x2();
      else if (activeTab === '4x4') render4x4();
      else render5x5();
    }

    renderMainTabs();
    renderBody();
  },

  unmount() {
    closeActiveModal();
  }
};
