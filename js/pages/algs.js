// Trang Công thức (#/algs): Cross, F2L (41 + 4 slots), Nhận diện F2L 2D, OLL (57), PLL (21), COLL (40), 2-Look (16), Roux (CMLL 42 & LSE 15)
import { PLL_GROUPS, PLL_DATA } from '../data/pll.js';
import { OLL_GROUPS, OLL_DATA } from '../data/oll.js';
import { F2L_GROUPS, F2L_DATA } from '../data/f2l.js';
import { COLL_GROUPS, COLL_DATA } from '../data/coll.js';
import { CMLL_GROUPS, CMLL_DATA } from '../data/cmll.js';
import { LSE_GROUPS, LSE_DATA } from '../data/lse.js';
import { TWOLOOK_OLL, TWOLOOK_PLL } from '../data/twolook.js';
import { llDiagram, analyzeLL } from '../cube/diagrams.js';
import { renderCubeSnapshot } from '../cube/snapshot.js';
import { AlgPlayer } from '../cube/player.js';
import { Cube } from '../cube/sim.js';
import { invertAlg, countSTM } from '../cube/notation.js';
import { F2LRecognizer, getF2LSlotVariants } from '../solver/f2l-recognize.js';
import { submitReview } from '../online/reviews.js';
import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { bus } from '../core/bus.js';
import { showModal, copyToClipboard, toast } from '../core/ui.js';
import { escapeHtml, uid, downloadFile } from '../core/utils.js';

const CROSS_RULES = [
  {
    title: '1. Giải Cross ở mặt đáy (D)',
    desc: 'Luôn giữ tâm trắng ở dưới (D) ngay từ lúc quan sát 15s để chuyển thẳng sang F2L không cần lật cube (z2).'
  },
  {
    title: '2. Quy tắc tối đa 8 moves',
    desc: 'Mọi trường hợp Cross bất kỳ đều giải được trong ≤ 8 bước HTM (trung bình ~6 bước). Đừng giải từng cạnh rời rạc!'
  },
  {
    title: '3. Quan hệ tương đối (Relative Cross)',
    desc: 'Chỉ cần đưa 4 cạnh đúng thứ tự màu (Đỏ → Xanh dương → Cam → Xanh lá theo chiều KĐH nhìn từ trên), cuối cùng căn chỉnh bằng 1 move D/D\'/D2.'
  },
  {
    title: '4. Chèn cạnh xấu (Bad Edges) bằng 1 move',
    desc: 'Nếu cạnh bị lật (mặt trắng hướng ngang), dùng F/R/L/B để đưa nó vào tầng giữa rồi đẩy xuống D, đồng thời giải cạnh khác.'
  },
  {
    title: '5. Kết hợp cặp F2L đầu tiên (X-Cross)',
    desc: 'Trong 15s quan sát, theo dõi trước 1 góc và 1 cạnh F2L để sau khi xong Cross có thể ghép ngay hoặc làm X-Cross.'
  }
];

const CROSS_PATTERNS = [
  {
    id: 'Cross 1',
    name: 'Lật 1 cạnh tại chỗ (Adjacent Flip)',
    group: 'Pattern Cross',
    alg: "R' F R",
    notes: 'Cạnh DF bị lật ngược trong khi các cạnh khác đã xuống hoặc chờ D\' căn chỉnh.'
  },
  {
    id: 'Cross 2',
    name: '2 cạnh đối xứng tầng giữa (Double Insert)',
    group: 'Pattern Cross',
    alg: "R L' D2 R' L",
    notes: 'Đưa đồng thời 2 cạnh từ tầng E xuống đáy nhanh chóng.'
  },
  {
    id: 'Cross 3',
    name: 'Chỉnh tâm lệch 90° (Relative Shift)',
    group: 'Pattern Cross',
    alg: "U' R F' R' D'",
    notes: 'Giải cạnh vào vị trí tương đối rồi xoay D\' để khớp toàn bộ 4 tâm.'
  },
  {
    id: 'Cross 4',
    name: '3 cạnh nối tiếp (Daisy-Chain)',
    group: 'Pattern Cross',
    alg: "F R' D' R F2",
    notes: 'Cạnh thứ nhất đẩy cạnh thứ hai vào thế thuận lợi trước khi khoá đáy.'
  }
];

const ROUX_BLOCKS = [
  {
    id: 'Roux FB',
    name: 'First Block (Khối 1×2×3 bên trái)',
    group: 'Blockbuilding',
    rouxSection: 'block',
    alg: "u' R U' R' U2 L' U' L",
    diagramType: 'f2l',
    maskType: 'roux-fb',
    notes: 'Xây dựng khối 1×2×3 ở mặt L (cạnh DL + 2 cặp F2L bên trái) bằng <R, U, r, u, M> tự do.'
  },
  {
    id: 'Roux SB',
    name: 'Second Block (Khối 1×2×3 bên phải)',
    group: 'Blockbuilding',
    rouxSection: 'block',
    alg: "r U R' U' r' U2 R U R'",
    diagramType: 'f2l',
    maskType: 'roux-sb',
    notes: 'Xây dựng khối 1×2×3 ở mặt R bằng <R, U, r, M> mà không phá First Block.'
  }
];

const TABS = [
  { id: 'cross', label: 'Cross (Quy tắc & Pattern)' },
  { id: 'f2l', label: `F2L (${F2L_DATA.length})` },
  { id: 'f2l-rec', label: 'Nhận diện F2L' },
  { id: 'oll', label: `OLL (${OLL_DATA.length})` },
  { id: 'pll', label: `PLL (${PLL_DATA.length})` },
  { id: 'coll', label: `COLL (${COLL_DATA.length})` },
  { id: 'twolook', label: `2-Look (${TWOLOOK_OLL.length + TWOLOOK_PLL.length})` },
  { id: 'roux', label: `Roux (CMLL ${CMLL_DATA.length} & LSE ${LSE_DATA.length})` }
];

const STATUS_CYCLE = ['', 'learning', 'learned'];
const STATUS_LABEL = {
  '': 'Chưa học',
  learning: 'Đang học',
  learned: 'Đã thuộc'
};

let activeModalPlayer = null;
let activeModalRef = null;

function disposeModalPlayer() {
  if (activeModalPlayer) {
    activeModalPlayer.dispose();
    activeModalPlayer = null;
  }
  if (activeModalRef) {
    activeModalRef.close();
    activeModalRef = null;
  }
}

function getKey(cat, id) {
  return `${cat}:${id}`;
}

function getEffectiveItem(cat, item, overrides) {
  const ov = overrides[getKey(cat, item.id)];
  return {
    ...item,
    cat,
    key: getKey(cat, item.id),
    displayAlg: ov?.alg ? ov.alg : item.alg,
    displayNotes: ov?.notes !== undefined ? ov.notes : (item.notes || ''),
    isOverridden: Boolean(ov?.alg && ov.alg !== item.alg)
  };
}

function countLearnedMain(algStatus) {
  let count = 0;
  for (const f of F2L_DATA) if (algStatus[getKey('f2l', f.id)] === 'learned') count++;
  for (const o of OLL_DATA) if (algStatus[getKey('oll', o.id)] === 'learned') count++;
  for (const p of PLL_DATA) if (algStatus[getKey('pll', p.id)] === 'learned') count++;
  return count;
}

export default {
  mount(el) {
    let activeTab = 'pll';
    let searchQuery = '';
    let activeGroup = 'Tất cả';
    let activeRouxSection = 'all'; // 'all' | 'cmll' | 'lse' | 'block'
    let statusFilter = 'all';
    let onlyFavorites = false;
    let activeRecognizer = null;

    function disposeRecognizer() {
      if (activeRecognizer) {
        activeRecognizer.dispose();
        activeRecognizer = null;
      }
    }

    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <div>
            <h2>Thư viện Công thức Speedcubing</h2>
            <div class="muted" style="font-size:0.84rem;">Tra cứu F2L/OLL/PLL/COLL/Roux, nhận diện F2L 2D, mô phỏng 3D &amp; theo dõi tiến độ.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span id="algsLearnedBadge" class="badge badge-accent">Đã thuộc 0/119</span>
            <button id="addCustomAlgBtn" type="button" class="btn btn-primary btn-sm">+ Thêm công thức tự tạo</button>
          </div>
        </div>

        <div id="algsTabs" class="tabs-bar"></div>

        <div id="algsControls" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <input id="algsSearch" type="search" class="input" placeholder="Tìm theo tên, mã (T, COLL H1, CMLL, LSE, F2L 1) hoặc moves..." style="flex:1;min-width:220px;">
          <button id="algsFavFilterBtn" type="button" class="btn btn-sm">⭐ Yêu thích</button>
          <select id="algsStatusFilter" class="input" style="width:auto;min-width:150px;">
            <option value="all">Trạng thái: Tất cả</option>
            <option value="unlearned">Chưa học</option>
            <option value="learning">Đang học</option>
            <option value="learned">Đã thuộc</option>
          </select>
        </div>

        <div id="algsRouxBar" class="tabs-bar hidden" style="margin-bottom:6px;"></div>
        <div id="algsGroupFilters" class="tabs-bar" style="margin-bottom:4px;"></div>
      </div>

      <div id="algsContent"></div>
    `;

    const tabsEl = el.querySelector('#algsTabs');
    const controlsEl = el.querySelector('#algsControls');
    const rouxBarEl = el.querySelector('#algsRouxBar');
    const groupEl = el.querySelector('#algsGroupFilters');
    const contentEl = el.querySelector('#algsContent');
    const searchInp = el.querySelector('#algsSearch');
    const favFilterBtn = el.querySelector('#algsFavFilterBtn');
    const statusSel = el.querySelector('#algsStatusFilter');
    const learnedBadge = el.querySelector('#algsLearnedBadge');

    function updateProgressBadge() {
      const st = store.get();
      const done = countLearnedMain(st.algStatus || {});
      const total = F2L_DATA.length + OLL_DATA.length + PLL_DATA.length;
      learnedBadge.textContent = `Đã thuộc ${done}/${total}`;

      const favCount = Object.values(st.algFavorites || {}).filter(Boolean).length;
      favFilterBtn.textContent = favCount > 0 ? `⭐ Yêu thích (${favCount})` : '⭐ Yêu thích';
      favFilterBtn.classList.toggle('btn-primary', onlyFavorites);
    }

    function openReportModal(item) {
      const body = document.createElement('div');
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--border);background:rgba(0,0,0,0.22);">
            <div style="font-weight:700;">${escapeHtml(item.id)}${item.name && item.name !== item.id ? ' — ' + escapeHtml(item.name) : ''}</div>
            <div class="mono" style="font-size:0.84rem;color:var(--accent);margin-top:2px;">${escapeHtml(item.displayAlg)}</div>
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Loại lỗi / góp ý</label>
            <select id="repTypeSel" class="input">
              <option value="Công thức sai hoặc không giải được">Công thức sai hoặc không giải được</option>
              <option value="Lỗi hiển thị 3D / hình minh hoạ">Lỗi hiển thị 3D / hình minh hoạ</option>
              <option value="Đề xuất công thức tối ưu hơn">Đề xuất công thức tối ưu hơn</option>
              <option value="Ghi chú nhận diện chưa rõ">Ghi chú nhận diện chưa rõ</option>
            </select>
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Mô tả chi tiết / công thức thay thế</label>
            <textarea id="repMsgInp" class="input" rows="3" placeholder="VD: Case này mình xoay thử thấy sai góc ở bước thứ 5, hoặc đề xuất alg: ..."></textarea>
          </div>
        </div>
      `;

      const buildReportPayload = () => {
        const issueType = body.querySelector('#repTypeSel').value;
        const message = body.querySelector('#repMsgInp').value.trim();
        return {
          id: uid('rep'),
          caseKey: item.key || `${item.cat || 'alg'}:${item.id}`,
          caseId: item.id,
          category: item.cat || '',
          alg: item.displayAlg,
          issueType,
          message,
          createdAt: new Date().toISOString()
        };
      };

      const footer = document.createElement('div');
      footer.className = 'modal-actions';
      footer.innerHTML = `
        <button type="button" class="btn btn-sm" id="repDownloadBtn">⬇ Tải .json</button>
        <button type="button" class="btn btn-sm" id="repCancelBtn">Đóng</button>
        <button type="button" class="btn btn-primary btn-sm" id="repSubmitBtn">Gửi báo lỗi</button>
      `;

      const repModal = showModal({
        title: `Báo lỗi công thức: ${item.id}`,
        body,
        footer,
        size: 'md'
      });

      footer.querySelector('#repCancelBtn').addEventListener('click', () => repModal.close());

      footer.querySelector('#repDownloadBtn').addEventListener('click', () => {
        const payload = buildReportPayload();
        const safeId = String(item.id || 'alg').replace(/[^a-z0-9_-]+/gi, '-').toLowerCase();
        downloadFile(`baoloi-${safeId}.json`, JSON.stringify(payload, null, 2));
        toast('Đã tải xuống file báo lỗi .json', 'success');
      });

      footer.querySelector('#repSubmitBtn').addEventListener('click', async () => {
        const payload = buildReportPayload();
        if (!payload.message) {
          toast('Vui lòng nhập mô tả lỗi hoặc góp ý', 'warn');
          return;
        }
        const submitBtn = footer.querySelector('#repSubmitBtn');
        submitBtn.disabled = true;

        const nextReports = [payload, ...(store.get().algReports || [])].slice(0, 100);
        store.update({ algReports: nextReports });
        db.setKV('algReports', nextReports).catch(() => {});

        try {
          const res = await submitReview({
            rating: 5,
            category: 'Báo lỗi công thức',
            comment: `[${payload.caseId}] (${payload.issueType}): ${payload.message} | Alg: ${payload.alg}`.slice(0, 500)
          });
          toast(
            res.mode === 'cloud'
              ? 'Đã gửi báo lỗi lên Firebase & lưu cục bộ!'
              : 'Đã lưu báo lỗi cục bộ! Bạn có thể tải file .json nếu cần.',
            'success'
          );
          repModal.close();
        } catch (err) {
          toast('Đã lưu báo lỗi cục bộ (' + err.message + ')', 'info');
          repModal.close();
        }
      });
    }

    function open3DModal(item) {
      disposeModalPlayer();
      const isF2L = item.cat === 'f2l' || (item.diagramType === 'f2l' && item.cat !== 'roux');
      const slotVariants = isF2L ? getF2LSlotVariants(item.slotBaseAlg || item.displayAlg) : null;

      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <strong>${escapeHtml(item.id)}${item.name && item.name !== item.id ? ' — ' + escapeHtml(item.name) : ''}</strong>
            <div id="modalCurrentAlg" class="mono" style="font-size:0.9rem;color:var(--accent);margin-top:2px;">${escapeHtml(item.displayAlg)}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <span class="badge">${escapeHtml(item.group || '')}</span>
            <button type="button" class="btn btn-sm" id="modalReportBtn">⚑ Báo lỗi công thức</button>
          </div>
        </div>

        <div id="modalAlgPlayerHost"></div>

        ${slotVariants ? `
          <div style="margin-top:12px;padding:10px;border-radius:10px;border:1px solid var(--border);background:rgba(0,0,0,0.22);">
            <div style="font-weight:700;font-size:0.86rem;margin-bottom:8px;">Công thức cho cả 4 slot F2L (bấm ▶ để phát 3D theo slot)</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
              ${slotVariants.map((sv, idx) => `
                <div style="padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--surface);display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong style="font-size:0.82rem;">Slot ${escapeHtml(sv.label)}</strong>
                    ${sv.isFallback ? '<span class="badge badge-warn" style="font-size:0.68rem;">Xoay y</span>' : '<span class="badge badge-pass" style="font-size:0.68rem;">Không xoay</span>'}
                  </div>
                  <div class="mono" style="font-size:0.8rem;color:var(--accent);word-break:break-word;">${escapeHtml(sv.alg)}</div>
                  <div style="display:flex;gap:6px;margin-top:auto;">
                    <button type="button" class="btn btn-sm" data-slot-copy="${idx}">Chép</button>
                    <button type="button" class="btn btn-primary btn-sm" data-slot-play="${idx}">▶ Phát ${sv.slot}</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${item.displayNotes ? `<p class="muted" style="margin:10px 0 0;font-size:0.84rem;">💡 ${escapeHtml(item.displayNotes)}</p>` : ''}
      `;

      activeModalRef = showModal({
        title: `Mô phỏng 3D: ${item.id}`,
        body: wrap,
        size: 'lg',
        onClose: () => {
          if (activeModalPlayer) {
            activeModalPlayer.dispose();
            activeModalPlayer = null;
          }
          activeModalRef = null;
        }
      });

      const mask = item.maskType || (isF2L || item.diagramType === 'f2l' ? 'f2l' : 'full');
      try {
        activeModalPlayer = new AlgPlayer(wrap.querySelector('#modalAlgPlayerHost'), {
          size: 3,
          alg: item.displayAlg,
          mask
        });
      } catch (err) {
        wrap.querySelector('#modalAlgPlayerHost').innerHTML =
          `<div class="badge badge-fail">Công thức có ký hiệu chưa hỗ trợ 3D: ${escapeHtml(err.message)}</div>`;
      }

      wrap.querySelector('#modalReportBtn').addEventListener('click', () => {
        openReportModal(item);
      });

      if (slotVariants) {
        wrap.querySelectorAll('[data-slot-copy]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sv = slotVariants[Number(btn.getAttribute('data-slot-copy'))];
            copyToClipboard(sv.alg, btn);
          });
        });
        wrap.querySelectorAll('[data-slot-play]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const sv = slotVariants[Number(btn.getAttribute('data-slot-play'))];
            wrap.querySelector('#modalCurrentAlg').textContent = sv.alg;
            if (activeModalPlayer) {
              activeModalPlayer.setSequence({ alg: sv.alg, mask: 'f2l' });
            }
          });
        });
      }
    }

    function openEditModal(item) {
      const st = store.get();
      const ov = (st.algOverrides || {})[item.key] || {};
      const body = document.createElement('div');
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <label class="muted" style="font-size:0.8rem;">Công thức chính (${escapeHtml(item.id)})</label>
            <input id="editAlgInp" class="input mono" value="${escapeHtml(ov.alg || item.alg)}">
            <div class="muted" style="font-size:0.74rem;margin-top:4px;">Mặc định: <span class="mono">${escapeHtml(item.alg)}</span></div>
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Ghi chú nhận diện / fingertrick</label>
            <textarea id="editNotesInp" class="input" rows="3">${escapeHtml(ov.notes !== undefined ? ov.notes : (item.notes || ''))}</textarea>
          </div>
        </div>
      `;
      const footer = document.createElement('div');
      footer.className = 'modal-actions';
      footer.innerHTML = `
        <button type="button" class="btn" id="editResetBtn">Khôi phục mặc định</button>
        <button type="button" class="btn btn-primary" id="editSaveBtn">Lưu thay đổi</button>
      `;
      const modal = showModal({ title: `Chỉnh sửa ${item.id}`, body, footer, size: 'md' });

      footer.querySelector('#editResetBtn').addEventListener('click', () => {
        const nextOverrides = { ...(store.get().algOverrides || {}) };
        delete nextOverrides[item.key];
        store.update({ algOverrides: nextOverrides });
        modal.close();
        toast('Đã khôi phục công thức mặc định', 'info');
        render();
      });

      footer.querySelector('#editSaveBtn').addEventListener('click', () => {
        const newAlg = body.querySelector('#editAlgInp').value.trim();
        const newNotes = body.querySelector('#editNotesInp').value.trim();
        if (!newAlg) { toast('Công thức không được để trống', 'warn'); return; }
        try {
          new Cube(3).apply(newAlg);
        } catch (err) {
          toast('Ký hiệu move không hợp lệ: ' + err.message, 'error');
          return;
        }
        const nextOverrides = { ...(store.get().algOverrides || {}) };
        nextOverrides[item.key] = { alg: newAlg, notes: newNotes };
        store.update({ algOverrides: nextOverrides });
        modal.close();
        toast('Đã lưu công thức cá nhân!', 'success');
        render();
      });
    }

    function openAddCustomModal() {
      const body = document.createElement('div');
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="grid-2">
            <div>
              <label class="muted" style="font-size:0.8rem;">Danh mục</label>
              <select id="custCat" class="input">
                <option value="f2l">F2L</option>
                <option value="oll">OLL</option>
                <option value="pll" selected>PLL</option>
                <option value="coll">COLL</option>
                <option value="twolook">2-Look</option>
                <option value="roux">Roux</option>
              </select>
            </div>
            <div>
              <label class="muted" style="font-size:0.8rem;">Nhóm</label>
              <input id="custGroup" class="input" value="Tự tạo" placeholder="VD: ZBLL / Cá nhân">
            </div>
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Tên / Mã công thức</label>
            <input id="custName" class="input" placeholder="VD: ZBLL T1 hoặc F2L Back Slot">
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Chuỗi Moves</label>
            <input id="custAlg" class="input mono" placeholder="VD: R U R' U' R' F R2 U' R' U' R U R' F'">
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Ghi chú</label>
            <textarea id="custNotes" class="input" rows="2" placeholder="Cách nhận diện hoặc fingertrick..."></textarea>
          </div>
        </div>
      `;
      const footer = document.createElement('div');
      footer.className = 'modal-actions';
      footer.innerHTML = `
        <button type="button" class="btn" id="custCancelBtn">Huỷ</button>
        <button type="button" class="btn btn-primary" id="custSaveBtn">Thêm công thức</button>
      `;
      const modal = showModal({ title: 'Thêm công thức tự tạo', body, footer, size: 'md' });
      footer.querySelector('#custCancelBtn').addEventListener('click', () => modal.close());
      footer.querySelector('#custSaveBtn').addEventListener('click', () => {
        const category = body.querySelector('#custCat').value;
        const group = body.querySelector('#custGroup').value.trim() || 'Tự tạo';
        const name = body.querySelector('#custName').value.trim();
        const alg = body.querySelector('#custAlg').value.trim();
        const notes = body.querySelector('#custNotes').value.trim();
        if (!name || !alg) { toast('Vui lòng nhập tên và công thức', 'warn'); return; }
        try {
          new Cube(3).apply(alg);
        } catch (err) {
          toast('Ký hiệu move không hợp lệ: ' + err.message, 'error');
          return;
        }
        const entry = { id: uid('alg'), category, name, group, alg, notes, isCustom: true };
        const nextCustom = [...(store.get().customAlgs || []), entry];
        store.update({ customAlgs: nextCustom });
        modal.close();
        activeTab = category;
        activeGroup = 'Tất cả';
        toast('Đã thêm công thức mới!', 'success');
        render();
      });
    }

    function getDatasetForTab(tab) {
      const custom = (store.get().customAlgs || []).filter((c) => c.category === tab).map((c) => ({
        id: c.name,
        rawId: c.id,
        name: c.name,
        group: c.group || 'Tự tạo',
        alg: c.alg,
        alts: [],
        notes: c.notes || '',
        isCustom: true
      }));

      if (tab === 'f2l') return { groups: F2L_GROUPS, items: [...F2L_DATA, ...custom], visual: 'f2l' };
      if (tab === 'oll') return { groups: OLL_GROUPS, items: [...OLL_DATA, ...custom], visual: 'oll' };
      if (tab === 'pll') return { groups: PLL_GROUPS, items: [...PLL_DATA, ...custom], visual: 'pll' };
      if (tab === 'coll') return { groups: COLL_GROUPS, items: [...COLL_DATA, ...custom], visual: 'coll' };
      if (tab === 'twolook') {
        const list = [
          ...TWOLOOK_OLL.map((x) => ({ ...x, diagramType: 'oll' })),
          ...TWOLOOK_PLL.map((x) => ({ ...x, diagramType: 'pll' })),
          ...custom
        ];
        const groups = [...new Set(list.map((x) => x.group))];
        return { groups, items: list, visual: 'auto' };
      }
      if (tab === 'roux') {
        const cmllItems = CMLL_DATA.map((x) => ({
          ...x,
          rouxSection: 'cmll',
          diagramType: 'coll',
          maskType: 'cmll',
          group: `CMLL - ${x.group}`
        }));
        const lseItems = LSE_DATA.map((x) => ({
          ...x,
          rouxSection: 'lse',
          diagramType: 'snapshot',
          maskType: 'full',
          group: `LSE - ${x.group}`
        }));
        let list = [...ROUX_BLOCKS, ...cmllItems, ...lseItems, ...custom];
        if (activeRouxSection !== 'all') {
          list = list.filter((x) => x.rouxSection === activeRouxSection || (x.isCustom && activeRouxSection === 'all'));
        }
        const groups = [...new Set(list.map((x) => x.group))];
        return { groups, items: list, visual: 'auto' };
      }
      return { groups: [], items: [], visual: 'none' };
    }

    function renderDiagramHTML(item, visual) {
      const mode = visual === 'auto' ? (item.diagramType || 'pll') : visual;
      if (mode === 'oll') {
        try { return llDiagram(item.displayAlg, { type: 'oll', size: 96 }); } catch { return ''; }
      }
      if (mode === 'pll' || mode === 'coll') {
        try { return llDiagram(item.displayAlg, { type: mode, size: 96 }); } catch { return ''; }
      }
      if (mode === 'f2l' || mode === 'snapshot') {
        try {
          const setup = invertAlg(item.displayAlg);
          const url = renderCubeSnapshot(setup, { mask: item.maskType || (mode === 'f2l' ? 'f2l' : 'full') });
          return `<img src="${url}" alt="${escapeHtml(item.id)}" width="96" height="96" style="border-radius:8px;background:rgba(0,0,0,0.25);">`;
        } catch {
          return '';
        }
      }
      return '';
    }

    function toggleFavorite(key) {
      const nextFavs = { ...(store.get().algFavorites || {}) };
      if (nextFavs[key]) delete nextFavs[key];
      else nextFavs[key] = true;
      store.update({ algFavorites: nextFavs });
      updateProgressBadge();
      if (activeTab === 'cross') renderCrossTab();
      else renderGridTab();
    }

    function renderCrossTab() {
      const favs = store.get().algFavorites || {};
      const rulesHtml = CROSS_RULES.map((r) => `
        <div class="card" style="margin-bottom:0;">
          <h4 style="margin:0 0 6px;color:var(--accent);">${escapeHtml(r.title)}</h4>
          <p class="muted" style="margin:0;font-size:0.86rem;line-height:1.5;">${escapeHtml(r.desc)}</p>
        </div>
      `).join('');

      const patternsHtml = CROSS_PATTERNS.map((p, idx) => {
        const key = getKey('cross', p.id);
        const isFav = Boolean(favs[key]);
        let img = '';
        try {
          img = `<img src="${renderCubeSnapshot(invertAlg(p.alg), { mask: 'full' })}" width="92" height="92" style="border-radius:8px;">`;
        } catch { /* bỏ qua nếu webgl lỗi */ }
        return `
          <div class="alg-card">
            <div class="alg-card-top">
              ${img}
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <div style="font-weight:700;">${escapeHtml(p.id)}: ${escapeHtml(p.name)}</div>
                  <button type="button" class="btn btn-sm" data-cross-fav="${idx}" title="Yêu thích">${isFav ? '★' : '☆'}</button>
                </div>
                <div class="mono" style="color:var(--accent);margin:6px 0;font-size:0.9rem;">${escapeHtml(p.alg)}</div>
                <div class="muted" style="font-size:0.8rem;">${escapeHtml(p.notes)}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;justify-content:flex-end;">
              <button type="button" class="btn btn-sm" data-cross-copy="${idx}">Sao chép</button>
              <button type="button" class="btn btn-primary btn-sm" data-cross-3d="${idx}">▶ 3D</button>
            </div>
          </div>
        `;
      }).join('');

      contentEl.innerHTML = `
        <div class="card">
          <h3 style="margin-top:0;">5 Quy tắc vàng giải Cross</h3>
          <div class="grid-auto">${rulesHtml}</div>
        </div>
        <div class="card">
          <h3 style="margin-top:0;">4 Pattern Cross phổ biến (kèm mô phỏng 3D)</h3>
          <div class="grid-2">${patternsHtml}</div>
        </div>
      `;

      contentEl.querySelectorAll('[data-cross-fav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = CROSS_PATTERNS[Number(btn.getAttribute('data-cross-fav'))];
          toggleFavorite(getKey('cross', p.id));
        });
      });
      contentEl.querySelectorAll('[data-cross-copy]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = CROSS_PATTERNS[Number(btn.getAttribute('data-cross-copy'))];
          copyToClipboard(p.alg, btn);
        });
      });
      contentEl.querySelectorAll('[data-cross-3d]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = CROSS_PATTERNS[Number(btn.getAttribute('data-cross-3d'))];
          open3DModal({ ...p, cat: 'cross', key: getKey('cross', p.id), displayAlg: p.alg, displayNotes: p.notes });
        });
      });
    }

    function renderF2LRecTab() {
      disposeRecognizer();
      contentEl.innerHTML = `<div id="f2lRecHost"></div>`;
      activeRecognizer = new F2LRecognizer(contentEl.querySelector('#f2lRecHost'), {
        onPlay3D: (match) => {
          open3DModal({
            ...match,
            cat: 'f2l',
            key: getKey('f2l', match.id),
            slotBaseAlg: match.alg,
            displayAlg: match.solveAlg,
            displayNotes: match.notes
          });
        }
      });
    }

    function renderRouxBar() {
      const isRoux = activeTab === 'roux';
      rouxBarEl.classList.toggle('hidden', !isRoux);
      if (!isRoux) return;

      const pills = [
        { id: 'all', label: `Tất cả Roux (${ROUX_BLOCKS.length + CMLL_DATA.length + LSE_DATA.length})` },
        { id: 'cmll', label: `CMLL (${CMLL_DATA.length})` },
        { id: 'lse', label: `LSE (${LSE_DATA.length})` },
        { id: 'block', label: `Blockbuilding (${ROUX_BLOCKS.length})` }
      ];
      rouxBarEl.innerHTML = pills.map((p) => `
        <button type="button" class="tab-chip ${activeRouxSection === p.id ? 'active' : ''}" data-roux-sec="${p.id}">${escapeHtml(p.label)}</button>
      `).join('');
      rouxBarEl.querySelectorAll('[data-roux-sec]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeRouxSection = btn.getAttribute('data-roux-sec');
          activeGroup = 'Tất cả';
          renderRouxBar();
          renderGridTab();
        });
      });
    }

    function renderGridTab() {
      const st = store.get();
      const algStatus = st.algStatus || {};
      const algOverrides = st.algOverrides || {};
      const algFavorites = st.algFavorites || {};
      const { groups, items, visual } = getDatasetForTab(activeTab);

      const hasCustom = items.some((x) => x.isCustom);
      const allGroups = ['Tất cả', ...groups];
      if (hasCustom && !allGroups.includes('Tự tạo')) allGroups.push('Tự tạo');
      if (!allGroups.includes(activeGroup)) activeGroup = 'Tất cả';

      groupEl.innerHTML = allGroups.map((g) => `
        <button type="button" class="tab-chip ${activeGroup === g ? 'active' : ''}" data-group="${escapeHtml(g)}">${escapeHtml(g)}</button>
      `).join('');

      groupEl.querySelectorAll('[data-group]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeGroup = btn.getAttribute('data-group');
          renderGridTab();
        });
      });

      const q = searchQuery.trim().toLowerCase();
      const filtered = items
        .map((it) => getEffectiveItem(activeTab, it, algOverrides))
        .filter((it) => {
          if (activeGroup !== 'Tất cả' && it.group !== activeGroup) return false;
          if (onlyFavorites && !algFavorites[it.key]) return false;
          const status = algStatus[it.key] || '';
          if (statusFilter === 'unlearned' && status !== '') return false;
          if (statusFilter === 'learning' && status !== 'learning') return false;
          if (statusFilter === 'learned' && status !== 'learned') return false;
          if (q) {
            const hay = `${it.id} ${it.name || ''} ${it.group || ''} ${it.displayAlg} ${it.displayNotes}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

      if (!filtered.length) {
        contentEl.innerHTML = `<div class="card"><div class="muted">Không có công thức nào khớp bộ lọc hiện tại.</div></div>`;
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'grid-auto';

      for (const item of filtered) {
        const status = algStatus[item.key] || '';
        const isFav = Boolean(algFavorites[item.key]);
        const stm = countSTM(item.displayAlg);
        let dispAlgForView = item.displayAlg;
        if (activeTab === 'pll') {
          try { dispAlgForView = analyzeLL(item.displayAlg, 'pll').displayAlg; } catch { /* giữ nguyên */ }
        }

        const card = document.createElement('div');
        card.className = `alg-card ${status === 'learned' ? 'is-learned' : ''}`;

        const badgeCls = status === 'learned' ? 'badge-pass' : status === 'learning' ? 'badge-warn' : '';
        const altsPool = [item.alg, ...(item.alts || [])].filter((a, i, arr) => a && a !== item.displayAlg && arr.indexOf(a) === i);

        card.innerHTML = `
          <div class="alg-card-top">
            <div style="flex-shrink:0;">${renderDiagramHTML(item, visual)}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6px;">
                <div>
                  <strong style="font-size:0.98rem;">${escapeHtml(item.id)}</strong>
                  ${item.name && item.name !== item.id ? `<div class="muted" style="font-size:0.78rem;">${escapeHtml(item.name)}</div>` : ''}
                </div>
                <div style="display:flex;gap:4px;align-items:center;">
                  <button type="button" class="btn btn-sm" data-act="fav" title="${isFav ? 'Bỏ yêu thích' : 'Thêm vào Yêu thích'}" style="padding:2px 7px;color:${isFav ? '#fbbf24' : 'var(--muted)'};">${isFav ? '★' : '☆'}</button>
                  <span class="badge mono">${stm} STM</span>
                </div>
              </div>
              <div class="muted" style="font-size:0.74rem;margin-top:3px;">${escapeHtml(item.group)}</div>
              <div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap;">
                <button type="button" class="badge ${badgeCls}" data-act="status" style="cursor:pointer;">${STATUS_LABEL[status]}</button>
                ${item.isOverridden ? '<span class="badge badge-accent">Đã tuỳ biến</span>' : ''}
                ${item.isCustom ? '<span class="badge badge-accent">Tự tạo</span>' : ''}
              </div>
            </div>
          </div>

          <div class="mono" style="font-size:0.86rem;background:rgba(0,0,0,0.24);padding:7px 9px;border-radius:8px;border:1px solid var(--border);word-break:break-word;">
            ${escapeHtml(dispAlgForView)}
          </div>

          ${altsPool.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">
              <span class="muted" style="font-size:0.72rem;">Biến thể:</span>
              ${altsPool.map((alt, idx) => `
                <button type="button" class="btn btn-sm mono" data-alt-idx="${idx}" title="Bấm để đặt làm công thức chính" style="font-size:0.72rem;padding:2px 7px;">
                  ${escapeHtml(alt)}
                </button>
              `).join('')}
            </div>
          ` : ''}

          ${item.displayNotes ? `<div class="muted" style="font-size:0.76rem;line-height:1.4;">💡 ${escapeHtml(item.displayNotes)}</div>` : ''}

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
            <button type="button" class="btn btn-sm" data-act="copy">Sao chép</button>
            <button type="button" class="btn btn-primary btn-sm" data-act="play3d">▶ 3D</button>
            <button type="button" class="btn btn-sm" data-act="edit">✎ Sửa</button>
            ${item.isCustom ? '<button type="button" class="btn btn-danger btn-sm" data-act="del">Xoá</button>' : ''}
          </div>
        `;

        card.querySelector('[data-act="fav"]').addEventListener('click', () => toggleFavorite(item.key));
        card.querySelector('[data-act="copy"]').addEventListener('click', (e) => {
          copyToClipboard(item.displayAlg, e.currentTarget);
        });
        card.querySelector('[data-act="play3d"]').addEventListener('click', () => open3DModal(item));
        card.querySelector('[data-act="edit"]').addEventListener('click', () => openEditModal(item));

        card.querySelector('[data-act="status"]').addEventListener('click', () => {
          const cur = (store.get().algStatus || {})[item.key] || '';
          const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length];
          const nextMap = { ...(store.get().algStatus || {}) };
          if (!next) delete nextMap[item.key];
          else nextMap[item.key] = next;
          store.update({ algStatus: nextMap });
          bus.emit('alg:learned', { key: item.key, id: item.id, status: next });
          updateProgressBadge();
          renderGridTab();
        });

        card.querySelectorAll('[data-alt-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const chosen = altsPool[Number(btn.getAttribute('data-alt-idx'))];
            const nextOv = { ...(store.get().algOverrides || {}) };
            const curOv = nextOv[item.key] || {};
            if (chosen === item.alg && curOv.notes === undefined) {
              delete nextOv[item.key];
            } else {
              nextOv[item.key] = { ...curOv, alg: chosen };
            }
            store.update({ algOverrides: nextOv });
            toast(`Đã đổi công thức chính của ${item.id}`, 'success', 1800);
            renderGridTab();
          });
        });

        const delBtn = card.querySelector('[data-act="del"]');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            const nextCustom = (store.get().customAlgs || []).filter((c) => c.id !== item.rawId);
            store.update({ customAlgs: nextCustom });
            toast('Đã xoá công thức tự tạo', 'info');
            renderGridTab();
          });
        }

        grid.appendChild(card);
      }

      contentEl.innerHTML = '';
      contentEl.appendChild(grid);
    }

    function render() {
      updateProgressBadge();
      tabsEl.innerHTML = TABS.map((t) => `
        <button type="button" class="tab-chip ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${escapeHtml(t.label)}</button>
      `).join('');
      tabsEl.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.getAttribute('data-tab');
          activeGroup = 'Tất cả';
          render();
        });
      });

      const hideFilters = activeTab === 'cross' || activeTab === 'f2l-rec';
      controlsEl.classList.toggle('hidden', hideFilters);
      groupEl.classList.toggle('hidden', hideFilters);
      if (activeTab !== 'f2l-rec') disposeRecognizer();
      renderRouxBar();

      if (activeTab === 'cross') renderCrossTab();
      else if (activeTab === 'f2l-rec') renderF2LRecTab();
      else renderGridTab();
    }

    searchInp.addEventListener('input', () => {
      searchQuery = searchInp.value;
      if (activeTab !== 'cross' && activeTab !== 'f2l-rec') renderGridTab();
    });

    favFilterBtn.addEventListener('click', () => {
      onlyFavorites = !onlyFavorites;
      updateProgressBadge();
      if (activeTab !== 'cross' && activeTab !== 'f2l-rec') renderGridTab();
    });

    statusSel.addEventListener('change', () => {
      statusFilter = statusSel.value;
      if (activeTab !== 'cross' && activeTab !== 'f2l-rec') renderGridTab();
    });

    el.querySelector('#addCustomAlgBtn').addEventListener('click', openAddCustomModal);

    this._cleanup = () => {
      disposeModalPlayer();
      disposeRecognizer();
    };

    render();
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    } else {
      disposeModalPlayer();
    }
  }
};
