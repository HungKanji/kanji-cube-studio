// Giao diện 3 cột & hệ thống modal cho trang Bấm giờ (Timer Pro)
import { EVENTS, getEvent } from '../data/events.js';
import { store } from '../core/store.js';
import { escapeHtml, formatTime, formatSolveTime, effectiveTime } from '../core/utils.js';
import { showModal, confirmDialog, copyToClipboard, toast } from '../core/ui.js';
import { renderNet2D } from '../cube/net2d.js';
import { Cube, tokenizeAlg } from '../cube/sim.js';
import { CubeView } from '../cube/cube3d.js';
import { AlgPlayer } from '../cube/player.js';
import { countSTM, countETM } from '../cube/notation.js';
import { openShareCardModal } from './share-card.js';

export function buildTimerPageHTML(cfg) {
  const evOptions = EVENTS.map(
    (e) => `<option value="${e.id}" ${e.id === cfg.currentEvent ? 'selected' : ''}>${escapeHtml(e.name)}</option>`
  ).join('');

  const modes = [
    { id: 'timer', label: '⏱ Timer chuẩn' },
    { id: 'manual', label: '⌨ Nhập tay' },
    { id: 'smart-timer', label: '📟 Smart Timer BT' },
    { id: 'smart-cube', label: '🧊 Smart Cube 3D BT' }
  ];
  const modeOptions = modes.map(
    (m) => `<option value="${m.id}" ${m.id === cfg.inputMode ? 'selected' : ''}>${m.label}</option>`
  ).join('');

  return `
    <div class="timer-layout">
      <!-- Cột trái: Quản lý phiên & danh sách lượt giải -->
      <aside class="card" style="padding:14px;">
        <div class="card-title-row" style="margin-bottom:8px;">
          <h3 style="font-size:0.98rem;">Phiên &amp; Lịch sử</h3>
          <button id="tmManageSesBtn" type="button" class="btn btn-sm" title="Quản lý phiên">⚙ Phiên</button>
        </div>

        <div style="display:flex;gap:6px;margin-bottom:10px;">
          <select id="tmSessionSel" class="input" style="flex:1;padding:6px 8px;font-size:0.84rem;"></select>
          <button id="tmNewSesBtn" type="button" class="btn btn-sm btn-primary" title="Tạo phiên mới">+</button>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:0.8rem;gap:6px;">
          <span class="muted">Lượt giải (<strong id="tmSolveCount">0</strong>)</span>
          <div style="display:flex;gap:4px;">
            <button id="tmExportTxtBtn" type="button" class="btn btn-sm" title="Tải danh sách lượt giải (.txt)" style="padding:3px 8px;font-size:0.74rem;">⬇ .txt</button>
            <button id="tmResetAllBtn" type="button" class="btn btn-sm btn-danger" style="padding:3px 8px;font-size:0.74rem;">Xoá tất cả</button>
          </div>
        </div>

        <div id="tmSolveList" class="solve-list-scroll"></div>
      </aside>

      <!-- Cột giữa: Điều khiển, Scramble, Readout, Smart Cube -->
      <section id="tmCenterCard" class="card timer-center-card">
        <div style="width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;" data-no-timer="1">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <select id="tmEventSel" class="input" style="width:auto;padding:7px 12px;font-size:0.85rem;font-weight:600;">${evOptions}</select>
            <select id="tmModeSel" class="input" style="width:auto;padding:7px 12px;font-size:0.85rem;">${modeOptions}</select>
            <span id="tmHzBadge" class="badge badge-violet hidden">⚡ ${cfg.refreshHz || 120}Hz</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button id="tmBtBtn" type="button" class="btn btn-sm">📡 Bluetooth</button>
            <button id="tmSettingsBtn" type="button" class="icon-btn" title="Cài đặt nhanh">⚙</button>
            <button id="tmShortcutsBtn" type="button" class="icon-btn" title="Phím tắt">⌨</button>
          </div>
        </div>

        <div class="scramble-box" style="margin-top:14px;" data-no-timer="1">
          <div id="tmScrambleText" class="scramble-text">Đang tạo scramble…</div>
          <div class="scramble-actions">
            <button id="tmNewScramBtn" type="button" class="btn btn-sm btn-primary">🎲 Scramble mới</button>
            <button id="tmPrevScramBtn" type="button" class="btn btn-sm btn-ghost" title="Scramble trước">◀</button>
            <button id="tmNextScramBtn" type="button" class="btn btn-sm btn-ghost" title="Scramble tiếp">▶</button>
            <button id="tmLockScramBtn" type="button" class="btn btn-sm btn-ghost">🔓 Khoá</button>
            <button id="tmCopyScramBtn" type="button" class="btn btn-sm btn-ghost">📋 Chép</button>
            <details class="scram-more-wrap" id="tmScramMoreDetails">
              <summary class="btn btn-sm btn-ghost">⋯ Công cụ</summary>
              <div class="scram-more-popover">
                <button id="tmEditScramBtn" type="button" class="btn btn-sm">✏ Sửa scramble</button>
                <button id="tmWatchScramBtn" type="button" class="btn btn-sm">▶ Xem từng bước xáo 3D</button>
                <button id="tmPreview3dBtn" type="button" class="btn btn-sm">🧊 Mở cửa sổ 3D lớn</button>
                <button id="tmToggleNetBtn" type="button" class="btn btn-sm">👁 Chuyển xem trước</button>
              </div>
            </details>
          </div>
        </div>

        <!-- Panel Smart Cube 3D (chỉ hiện khi chọn Smart Cube BT) -->
        <div id="tmSmartCubeBox" class="hidden" style="width:100%;margin-top:12px;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;" data-no-timer="1">
          <div id="tmMiniCubeHost" style="width:170px;height:170px;border-radius:12px;border:1px solid var(--border);background:rgba(5,8,14,0.6);overflow:hidden;"></div>
          <div style="flex:1;min-width:210px;text-align:left;">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
              <span id="tmSmartStatus" class="badge badge-warn">Chưa kết nối Smart Cube</span>
              <button id="tmSmartSyncBtn" type="button" class="btn btn-sm">↻ Đồng bộ đã xáo</button>
              <button id="tmSmartResetBtn" type="button" class="btn btn-sm">↺ Đã giải</button>
            </div>
            <div id="tmSmartGuide" class="muted" style="font-size:0.82rem;margin-bottom:6px;">
              Xoay theo scramble hoặc dùng phím mô phỏng bên dưới để kiểm tra luồng giải 3D.
            </div>
            <div id="tmSmartSimPad" style="display:flex;flex-wrap:wrap;gap:4px;">
              ${['U', "U'", 'R', "R'", 'F', "F'", 'D', "D'", 'L', "L'", 'B', "B'"].map(
                (m) => `<button type="button" class="btn btn-sm mono" style="padding:3px 7px;font-size:0.74rem;" data-smart-mv="${m}">${m}</button>`
              ).join('')}
            </div>
          </div>
        </div>

        <!-- Thanh trạng thái Smart Timer Bluetooth (chỉ hiện khi ở chế độ Smart Timer BT) -->
        <div id="tmSmartTimerBox" class="hidden" style="width:100%;margin-top:12px;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:rgba(5,8,14,0.45);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;" data-no-timer="1">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span id="tmSmartTimerStatus" class="badge badge-warn">Chưa kết nối Smart Timer</span>
            <span id="tmSmartTimerBat" class="badge hidden">🔋 —</span>
            <span id="tmSmartTimerPad" class="badge badge-accent">Chờ đặt tay lên pad</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <button id="tmSmartTimerInspBtn" type="button" class="btn btn-sm hidden">👁 Quan sát 15s</button>
            <button id="tmSmartTimerMacBtn" type="button" class="btn btn-sm hidden">🔑 Đổi MAC</button>
            <button id="tmSmartTimerConnectBtn" type="button" class="btn btn-sm btn-primary">📡 Chọn Timer BT</button>
          </div>
        </div>

        <!-- Vùng hiển thị đồng hồ chính -->
        <div style="width:100%;margin:8px 0;">
          <div id="tmInspectionHint" class="badge badge-warn hidden" style="margin-bottom:4px;">Quan sát WCA</div>
          <div id="tmReadout" class="timer-readout idle">${formatTime(0, cfg.precision === 3 ? 3 : 2)}</div>
          <div id="tmPhaseStatus" class="muted hidden" style="font-size:0.84rem;margin-bottom:6px;"></div>

          <!-- Nhập tay -->
          <form id="tmManualForm" class="hidden" style="display:flex;gap:8px;max-width:360px;margin:0 auto 10px;" data-no-timer="1">
            <input id="tmManualInp" type="text" class="input mono" placeholder="VD: 12.34, 1234, 1:02.5+, DNF" autocomplete="off">
            <button type="submit" class="btn btn-primary">Thêm</button>
          </form>

          <!-- Nút thao tác nhanh sau khi dừng -->
          <div id="tmQuickActions" class="hidden" style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:6px;" data-no-timer="1">
            <button type="button" class="btn btn-sm" data-qa="OK">✓ OK</button>
            <button type="button" class="btn btn-sm" data-qa="+2">+2</button>
            <button type="button" class="btn btn-sm btn-danger" data-qa="DNF">DNF</button>
            <button type="button" class="btn btn-sm" data-qa="note">📝 Ghi chú</button>
            <button type="button" class="btn btn-sm btn-primary" data-qa="share">📤 Chia sẻ</button>
            <button type="button" class="btn btn-sm btn-danger" data-qa="delete">🗑 Xoá</button>
          </div>
        </div>

        <div id="tmHintFooter" class="muted" style="font-size:0.78rem;">
          Giữ Space (hoặc chạm giữ) để sẵn sàng • Thả để bắt đầu • Phím bất kỳ để dừng • Esc để huỷ
        </div>
      </section>

      <!-- Cột phải: Thống kê phiên & Xem trước Scramble (Ẩn / 2D / 3D) -->
      <aside style="display:flex;flex-direction:column;gap:14px;">
        <div class="card" style="padding:14px;margin-bottom:0;">
          <div class="card-title-row" style="margin-bottom:10px;">
            <h3 style="font-size:0.98rem;">Thống kê phiên</h3>
            <span id="tmSuccessBadge" class="badge">0/0</span>
          </div>
          <div id="tmStatTiles" class="stat-tiles"></div>
        </div>

        <div id="tmNetCard" class="card" style="padding:14px;margin-bottom:0;">
          <div class="card-title-row" style="margin-bottom:8px;gap:6px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <h3 id="tmPreviewTitle" style="font-size:0.95rem;">Xem trước</h3>
              <span id="tmEventTag" class="badge">${escapeHtml(getEvent(cfg.currentEvent).short)}</span>
            </div>
            <div id="tmPreviewModes" style="display:flex;gap:4px;">
              <button type="button" class="tab-chip" data-preview-mode="off" style="padding:3px 9px;font-size:0.74rem;">Ẩn</button>
              <button type="button" class="tab-chip" data-preview-mode="2d" style="padding:3px 9px;font-size:0.74rem;">2D</button>
              <button type="button" class="tab-chip" data-preview-mode="3d" style="padding:3px 9px;font-size:0.74rem;">3D</button>
            </div>
          </div>
          <div id="tmNetHost"></div>
        </div>
      </aside>
    </div>
  `;
}

export function renderSessionSelect(selectEl, sessions, activeSessionId) {
  if (!selectEl) return;
  selectEl.innerHTML = sessions
    .map((s) => `<option value="${s.id}" ${s.id === activeSessionId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`)
    .join('');
}

export function renderSolveList(listEl, solves, precision, { onSelect, onDelete } = {}) {
  if (!listEl) return;
  if (!solves.length) {
    listEl.innerHTML = `<div class="muted" style="text-align:center;padding:24px 8px;font-size:0.84rem;">Chưa có lượt giải nào trong phiên này.</div>`;
    return;
  }

  listEl.innerHTML = '';
  // Hiển thị lượt mới nhất lên trên cùng
  for (let i = solves.length - 1; i >= 0; i--) {
    const s = solves[i];
    const row = document.createElement('div');
    row.className = 'solve-row';
    const penBadge = s.penalty === 'DNF'
      ? '<span class="badge badge-fail" style="font-size:0.68rem;padding:1px 6px;">DNF</span>'
      : s.penalty === '+2'
        ? '<span class="badge badge-warn" style="font-size:0.68rem;padding:1px 6px;">+2</span>'
        : '';
    const extraIcon = [
      s.reconstruction ? '🧊' : '',
      s.comment ? '📝' : '',
      s.phases?.length > 1 ? '⏱' : ''
    ].filter(Boolean).join('');

    row.innerHTML = `
      <span class="muted mono" style="font-size:0.76rem;min-width:28px;">#${i + 1}</span>
      <span class="mono" style="font-weight:700;flex:1;">
        ${escapeHtml(formatSolveTime(s, precision))} ${penBadge}
      </span>
      <span style="font-size:0.75rem;margin-right:4px;">${extraIcon}</span>
      <button type="button" class="btn btn-sm" data-del="1" title="Xoá lượt này" style="padding:2px 6px;font-size:0.7rem;">✕</button>
    `;

    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-del]')) {
        e.stopPropagation();
        if (onDelete) onDelete(s);
        return;
      }
      if (onSelect) onSelect(s, i + 1);
    });
    listEl.appendChild(row);
  }
}

export function renderStatTiles(tilesEl, stats, precision) {
  if (!tilesEl) return;
  const fmt = (v) => (v === null || v === undefined ? '—' : formatTime(v, precision));
  const heroItems = [
    { label: '🏆 PB (Tốt nhất)', val: fmt(stats.best), tone: 'tone-gold' },
    { label: '⚡ Ao5 hiện tại', val: fmt(stats.ao5), tone: 'tone-cyan' },
    { label: '🔮 Ao12 hiện tại', val: fmt(stats.ao12), tone: 'tone-violet' },
    { label: '📈 Trung bình', val: fmt(stats.mean), tone: 'tone-emerald' }
  ];

  const subItems = [
    { label: 'mo3', val: fmt(stats.mo3) },
    { label: 'Tệ nhất', val: fmt(stats.worst) },
    { label: 'Ao5 PB', val: fmt(stats.bestAo5) },
    { label: 'Ao12 PB', val: fmt(stats.bestAo12) },
    { label: 'Ao25', val: fmt(stats.ao25) },
    { label: 'Ao50', val: fmt(stats.ao50) }
  ];

  const wasOpen = tilesEl.querySelector('.stat-more-drawer')?.open;

  tilesEl.innerHTML = `
    <div class="stat-hero-grid">
      ${heroItems.map((it) => `
        <div class="stat-tile ${it.tone}">
          <div class="stat-tile-label">${it.label}</div>
          <div class="stat-tile-val">${escapeHtml(it.val)}</div>
        </div>
      `).join('')}
    </div>
    <details class="stat-more-drawer" ${wasOpen ? 'open' : ''}>
      <summary>
        <span>Chỉ số mở rộng (Ao25, Ao50, mo3…)</span>
        <span>▾</span>
      </summary>
      <div class="stat-sub-grid">
        ${subItems.map((it) => `
          <div class="stat-sub-item">
            <span class="muted">${it.label}</span>
            <strong class="mono">${escapeHtml(it.val)}</strong>
          </div>
        `).join('')}
      </div>
    </details>
  `;
}

export function renderScrambleDisplay(el, scramble, matchedCount = 0, isSmartGuide = false) {
  if (!el) return;
  if (!isSmartGuide) {
    el.textContent = scramble || '';
    return;
  }
  const tokens = tokenizeAlg(scramble || '');
  if (!tokens.length) {
    el.textContent = scramble || '';
    return;
  }
  el.innerHTML = tokens
    .map((tok, i) => {
      if (i < matchedCount) {
        return `<span style="color:var(--green);opacity:0.55;text-decoration:line-through;">${escapeHtml(tok)}</span>`;
      }
      if (i === matchedCount) {
        return `<span style="color:var(--accent);text-decoration:underline;font-weight:900;">${escapeHtml(tok)}</span>`;
      }
      return `<span>${escapeHtml(tok)}</span>`;
    })
    .join(' ');
}

export function openSolveDetailModal(solve, { indexLabel = '', sessions = [], precision = 2, onUpdate, onDelete, onMoveSession }) {
  const ev = getEvent(solve.event || '333');
  const dateStr = solve.createdAt ? new Date(solve.createdAt).toLocaleString('vi-VN') : 'Không rõ';
  const netHtml = renderNet2D(solve.scramble || '', ev.size, ev.isNxN);

  const phasesHtml = solve.phases && solve.phases.length > 1
    ? `
      <div style="margin-top:12px;">
        <div class="muted" style="font-size:0.8rem;margin-bottom:6px;">Chia chặng (Multi-phase):</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${solve.phases.map((cum, idx) => {
            const prev = idx === 0 ? 0 : solve.phases[idx - 1];
            const split = cum - prev;
            return `<span class="badge mono">Chặng ${idx + 1}: ${formatTime(split, precision)} (tổng ${formatTime(cum, precision)})</span>`;
          }).join('')}
        </div>
      </div>
    `
    : '';

  const recon = solve.reconstruction;
  const reconHtml = recon
    ? `
      <div class="card" style="margin-top:12px;padding:12px;background:rgba(0,0,0,0.22);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>🧊 Tái hiện Smart Cube</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <span class="badge badge-accent">${recon.stm ?? countSTM(recon.moves)} STM</span>
            <span class="badge">${recon.tps ?? '—'} TPS</span>
            <button type="button" class="btn btn-sm btn-primary" id="sdReplay3dBtn">▶ Xem lại 3D</button>
          </div>
        </div>
        <div class="mono muted" style="font-size:0.82rem;margin-top:8px;word-break:break-word;">${escapeHtml(recon.moves || '')}</div>
        ${recon.stages?.length ? `
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
            ${recon.stages.map((st) => `<span class="badge">${escapeHtml(st.name)}: ${escapeHtml(st.moves || 'skip')}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    `
    : '';

  const otherSessions = sessions.filter((s) => s.id !== solve.sessionId);
  const moveSesHtml = otherSessions.length
    ? `
      <div style="display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap;">
        <select id="sdMoveSesSel" class="input" style="flex:1;min-width:160px;">
          ${otherSessions.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(getEvent(s.event).short)})</option>`).join('')}
        </select>
        <button id="sdMoveSesBtn" type="button" class="btn btn-sm">Chuyển phiên</button>
      </div>
    `
    : '';

  const body = document.createElement('div');
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
      <div>
        <div class="mono" id="sdBigTime" style="font-size:2.1rem;font-weight:800;color:var(--accent);">
          ${escapeHtml(formatSolveTime(solve, precision))}
        </div>
        <div class="muted" style="font-size:0.82rem;">${escapeHtml(ev.name)} • ${escapeHtml(dateStr)}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn btn-sm ${solve.penalty === 'OK' ? 'btn-primary' : ''}" data-pen="OK">OK</button>
        <button type="button" class="btn btn-sm ${solve.penalty === '+2' ? 'btn-primary' : ''}" data-pen="+2">+2</button>
        <button type="button" class="btn btn-sm ${solve.penalty === 'DNF' ? 'btn-danger' : ''}" data-pen="DNF">DNF</button>
      </div>
    </div>

    <div class="scramble-box" style="margin-top:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
        <span class="muted" style="font-size:0.78rem;">Scramble</span>
        <button id="sdCopyScram" type="button" class="btn btn-sm">📋 Chép</button>
      </div>
      <div class="mono" style="font-size:0.9rem;word-break:break-word;">${escapeHtml(solve.scramble || 'Không có')}</div>
    </div>

    ${ev.isNxN ? `<div style="margin-top:12px;">${netHtml}</div>` : ''}
    ${phasesHtml}
    ${reconHtml}

    <div style="margin-top:12px;">
      <label class="muted" style="font-size:0.8rem;display:block;margin-bottom:4px;">Ghi chú lượt giải</label>
      <textarea id="sdNoteInp" class="input" rows="2" placeholder="VD: Cross 6 moves, F2L mượt, PLL T-perm...">${escapeHtml(solve.comment || '')}</textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="sdSaveNoteBtn" type="button" class="btn btn-sm btn-primary">💾 Lưu ghi chú</button>
          <button id="sdShareBtn" type="button" class="btn btn-sm">📤 Chia sẻ</button>
        </div>
        <button id="sdDeleteBtn" type="button" class="btn btn-sm btn-danger">🗑 Xoá lượt giải</button>
      </div>
    </div>

    ${moveSesHtml}
  `;

  const modal = showModal({
    title: `Chi tiết lượt giải ${indexLabel}`,
    body,
    size: 'md'
  });

  body.querySelector('#sdCopyScram')?.addEventListener('click', (e) => {
    copyToClipboard(solve.scramble || '', e.currentTarget);
  });

  body.querySelectorAll('[data-pen]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextPen = btn.getAttribute('data-pen');
      solve.penalty = nextPen;
      body.querySelector('#sdBigTime').textContent = formatSolveTime(solve, precision);
      body.querySelectorAll('[data-pen]').forEach((b) => {
        const p = b.getAttribute('data-pen');
        b.className = `btn btn-sm ${p === nextPen ? (p === 'DNF' ? 'btn-danger' : 'btn-primary') : ''}`;
      });
      if (onUpdate) await onUpdate(solve);
    });
  });

  body.querySelector('#sdSaveNoteBtn')?.addEventListener('click', async () => {
    solve.comment = body.querySelector('#sdNoteInp').value.trim();
    if (onUpdate) await onUpdate(solve);
    toast('Đã lưu ghi chú', 'success', 1800);
  });

  body.querySelector('#sdShareBtn')?.addEventListener('click', () => {
    openShareCardModal(solve, { precision });
  });

  body.querySelector('#sdDeleteBtn')?.addEventListener('click', async () => {
    const ok = await confirmDialog('Bạn chắc chắn muốn xoá lượt giải này?', 'Xoá lượt giải');
    if (!ok) return;
    modal.close();
    if (onDelete) await onDelete(solve);
  });

  body.querySelector('#sdMoveSesBtn')?.addEventListener('click', async () => {
    const targetId = body.querySelector('#sdMoveSesSel')?.value;
    if (!targetId) return;
    modal.close();
    if (onMoveSession) await onMoveSession(solve, targetId);
  });

  body.querySelector('#sdReplay3dBtn')?.addEventListener('click', () => {
    if (!recon) return;
    let player = null;
    const host = document.createElement('div');
    showModal({
      title: `Xem lại 3D • ${formatSolveTime(solve, precision)} (${countETM(recon.moves)} moves)`,
      body: host,
      size: 'lg',
      onClose: () => {
        if (player) player.dispose();
      }
    });
    player = new AlgPlayer(host, {
      size: 3,
      alg: recon.moves || '',
      setup: solve.scramble || '',
      stages: recon.stages || null
    });
  });
}

export function openSessionManagerModal({ sessions, activeSession, currentEvent, onCreate, onRename, onDelete, onMerge, onExportTxt }) {
  const ev = getEvent(currentEvent);
  const body = document.createElement('div');
  const otherSameEvent = sessions.filter((s) => s.id !== activeSession?.id);

  body.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px;">
      <div>
        <label class="muted" style="font-size:0.8rem;display:block;margin-bottom:4px;">Tạo phiên mới cho ${escapeHtml(ev.name)}</label>
        <div style="display:flex;gap:8px;">
          <input id="smNewName" type="text" class="input" placeholder="VD: Luyện Lookahead, Giải tối...">
          <button id="smCreateBtn" type="button" class="btn btn-primary">Tạo phiên</button>
        </div>
      </div>

      ${activeSession ? `
        <div style="border-top:1px solid var(--border);padding-top:12px;">
          <label class="muted" style="font-size:0.8rem;display:block;margin-bottom:4px;">Đổi tên phiên hiện tại</label>
          <div style="display:flex;gap:8px;">
            <input id="smRenameInp" type="text" class="input" value="${escapeHtml(activeSession.name)}">
            <button id="smRenameBtn" type="button" class="btn">Lưu tên</button>
          </div>
        </div>
      ` : ''}

      ${onExportTxt && activeSession ? `
        <div style="border-top:1px solid var(--border);padding-top:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span class="muted" style="font-size:0.82rem;">Xuất danh sách lượt giải của phiên ra file văn bản</span>
          <button id="smExportTxtBtn" type="button" class="btn btn-sm">⬇ Tải phiên .txt</button>
        </div>
      ` : ''}

      ${otherSameEvent.length ? `
        <div style="border-top:1px solid var(--border);padding-top:12px;">
          <label class="muted" style="font-size:0.8rem;display:block;margin-bottom:4px;">Gộp phiên hiện tại vào phiên khác</label>
          <div style="display:flex;gap:8px;">
            <select id="smMergeTarget" class="input">
              ${otherSameEvent.map((s) => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
            </select>
            <button id="smMergeBtn" type="button" class="btn">Gộp phiên</button>
          </div>
        </div>
      ` : ''}

      ${sessions.length > 1 && activeSession ? `
        <div style="border-top:1px solid var(--border);padding-top:12px;display:flex;justify-content:space-between;align-items:center;">
          <span class="muted" style="font-size:0.82rem;">Xoá phiên "${escapeHtml(activeSession.name)}" và toàn bộ lượt giải trong phiên</span>
          <button id="smDeleteBtn" type="button" class="btn btn-danger btn-sm">Xoá phiên</button>
        </div>
      ` : ''}
    </div>
  `;

  const modal = showModal({ title: 'Quản lý phiên bấm giờ', body, size: 'sm' });

  body.querySelector('#smCreateBtn')?.addEventListener('click', async () => {
    const name = body.querySelector('#smNewName').value.trim();
    if (!name) return toast('Vui lòng nhập tên phiên', 'warn');
    modal.close();
    if (onCreate) await onCreate(name);
  });

  body.querySelector('#smRenameBtn')?.addEventListener('click', async () => {
    const name = body.querySelector('#smRenameInp').value.trim();
    if (!name) return toast('Tên phiên không được trống', 'warn');
    modal.close();
    if (onRename) await onRename(activeSession.id, name);
  });

  body.querySelector('#smExportTxtBtn')?.addEventListener('click', () => {
    if (onExportTxt) onExportTxt();
  });

  body.querySelector('#smMergeBtn')?.addEventListener('click', async () => {
    const targetId = body.querySelector('#smMergeTarget')?.value;
    if (!targetId) return;
    const ok = await confirmDialog('Chuyển toàn bộ lượt giải sang phiên đích và xoá phiên hiện tại?', 'Gộp phiên');
    if (!ok) return;
    modal.close();
    if (onMerge) await onMerge(activeSession.id, targetId);
  });

  body.querySelector('#smDeleteBtn')?.addEventListener('click', async () => {
    const ok = await confirmDialog(`Xoá phiên "${activeSession.name}" cùng toàn bộ lượt giải?`, 'Xoá phiên');
    if (!ok) return;
    modal.close();
    if (onDelete) await onDelete(activeSession.id);
  });
}

export function openQuickSettingsModal(onChanged) {
  const cfg = store.get();
  const body = document.createElement('div');
  const hzList = [30, 50, 60, 90, 120, 144, 240];

  body.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">
      <div>
        <label class="muted" style="font-size:0.8rem;">Độ trễ giữ Space/Chạm (ms): <strong id="qsHoldVal">${cfg.holdThreshold ?? 300}</strong>ms</label>
        <input id="qsHold" type="range" min="0" max="550" step="25" value="${cfg.holdThreshold ?? 300}" style="width:100%;">
      </div>

      <div>
        <label class="muted" style="font-size:0.8rem;">Tần số làm tươi (Hz)</label>
        <select id="qsHz" class="input">
          ${hzList.map((hz) => `<option value="${hz}" ${Number(cfg.refreshHz) === hz ? 'selected' : ''}>${hz} Hz</option>`).join('')}
        </select>
      </div>

      <div>
        <label class="muted" style="font-size:0.8rem;">Số chữ số thập phân</label>
        <select id="qsPrec" class="input">
          <option value="2" ${cfg.precision !== 3 ? 'selected' : ''}>2 số (0.00)</option>
          <option value="3" ${cfg.precision === 3 ? 'selected' : ''}>3 số (0.000)</option>
        </select>
      </div>

      <div>
        <label class="muted" style="font-size:0.8rem;">Số chặng (Multi-phase 1..8)</label>
        <input id="qsPhases" type="number" min="1" max="8" class="input" value="${cfg.multiPhaseCount || 1}">
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:14px;">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="qsInsp" type="checkbox" ${cfg.inspection ? 'checked' : ''}>
        <span>Quan sát 15s chuẩn WCA</span>
      </label>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="qsVoice" type="checkbox" ${cfg.inspectionVoice !== false ? 'checked' : ''}>
        <span>Giọng đọc 8s / 12s</span>
      </label>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="qsHide" type="checkbox" ${cfg.hideWhileRunning ? 'checked' : ''}>
        <span>Ẩn số khi đang chạy</span>
      </label>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="qsSound" type="checkbox" ${cfg.soundEnabled !== false ? 'checked' : ''}>
        <span>Âm thanh bíp</span>
      </label>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="qsSus" type="checkbox" ${cfg.suspiciousCheck !== false ? 'checked' : ''}>
        <span>Hỏi xác nhận &lt; 2.5s (3×3)</span>
      </label>
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
        <input id="qsNet" type="checkbox" ${cfg.showNet2d !== false ? 'checked' : ''}>
        <span>Hiện hình trải 2D</span>
      </label>
    </div>
  `;

  showModal({ title: 'Cài đặt nhanh Timer', body, size: 'md' });

  const holdEl = body.querySelector('#qsHold');
  const holdVal = body.querySelector('#qsHoldVal');
  const sync = () => {
    holdVal.textContent = holdEl.value;
    const showPreview = body.querySelector('#qsNet').checked;
    const curPreview = store.get().scramblePreviewMode;
    store.update({
      holdThreshold: Number(holdEl.value),
      refreshHz: Number(body.querySelector('#qsHz').value),
      precision: Number(body.querySelector('#qsPrec').value),
      multiPhaseCount: Math.max(1, Math.min(8, Number(body.querySelector('#qsPhases').value) || 1)),
      inspection: body.querySelector('#qsInsp').checked,
      inspectionVoice: body.querySelector('#qsVoice').checked,
      hideWhileRunning: body.querySelector('#qsHide').checked,
      soundEnabled: body.querySelector('#qsSound').checked,
      suspiciousCheck: body.querySelector('#qsSus').checked,
      showNet2d: showPreview,
      scramblePreviewMode: showPreview ? (curPreview === '3d' ? '3d' : '2d') : 'off'
    });
    if (onChanged) onChanged();
  };

  body.querySelectorAll('input, select').forEach((el) => {
    el.addEventListener('change', sync);
    if (el === holdEl) el.addEventListener('input', sync);
  });
}

export function openShortcutsModal() {
  const html = `
    <table class="data-table">
      <tbody>
        <tr><td class="mono"><strong>Space</strong> (hoặc chạm giữ)</td><td>Giữ để sẵn sàng, thả để chạy đồng hồ (hoặc bắt đầu quan sát 15s)</td></tr>
        <tr><td class="mono"><strong>Phím bất kỳ</strong></td><td>Ghi nhận chặng (Multi-phase) hoặc dừng đồng hồ</td></tr>
        <tr><td class="mono"><strong>Esc</strong></td><td>Huỷ lượt đang chạy / đang quan sát</td></tr>
        <tr><td class="mono"><strong>Ctrl + 1 / 2 / 3</strong></td><td>Đổi nhanh lượt vừa giải sang OK / +2 / DNF</td></tr>
        <tr><td class="mono"><strong>Ctrl + Delete</strong></td><td>Xoá lượt giải gần nhất</td></tr>
        <tr><td class="mono"><strong>N</strong></td><td>Tạo scramble mới (khi rảnh)</td></tr>
        <tr><td class="mono"><strong>L</strong></td><td>Khoá / mở khoá scramble (khi rảnh)</td></tr>
      </tbody>
    </table>
  `;
  showModal({ title: 'Phím tắt Bấm giờ', body: html, size: 'sm' });
}

export function openEditScrambleModal(currentScramble, onSave) {
  const body = document.createElement('div');
  body.innerHTML = `
    <textarea id="esInp" class="input mono" rows="3" placeholder="Nhập chuỗi scramble...">${escapeHtml(currentScramble || '')}</textarea>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
      <button id="esSaveBtn" type="button" class="btn btn-primary">Áp dụng Scramble</button>
    </div>
  `;
  const modal = showModal({ title: 'Chỉnh sửa Scramble thủ công', body, size: 'sm' });
  body.querySelector('#esSaveBtn').addEventListener('click', () => {
    const val = body.querySelector('#esInp').value.trim();
    if (!val) return toast('Scramble không được trống', 'warn');
    modal.close();
    if (onSave) onSave(val);
  });
}

export function open3DPreviewModal(scramble, eventId) {
  const ev = getEvent(eventId);
  if (!ev.isNxN || ev.size < 2 || ev.size > 7) {
    toast('Xem trước 3D chỉ hỗ trợ các khối NxN (2×2 đến 7×7)', 'warn');
    return;
  }
  const host = document.createElement('div');
  host.style.cssText = 'width:100%;height:360px;border-radius:12px;overflow:hidden;background:rgba(5,8,14,0.65);';
  let cubeView = null;
  showModal({
    title: `Xem trước 3D • ${ev.name}`,
    body: host,
    size: 'md',
    onClose: () => {
      if (cubeView) cubeView.dispose();
    }
  });
  const sim = new Cube(ev.size).apply(scramble || '');
  cubeView = new CubeView(host, { size: ev.size, sim, interactive: true });
}

export function openWatchScrambleModal(scramble, eventId) {
  const ev = getEvent(eventId);
  if (!ev.isNxN || ev.size < 2 || ev.size > 7) {
    toast('Xem cách xáo 3D chỉ hỗ trợ các khối NxN (2×2 đến 7×7)', 'warn');
    return;
  }
  const cleanAlg = String(scramble || '').trim();
  if (!cleanAlg) {
    toast('Chưa có scramble để mô phỏng', 'warn');
    return;
  }
  const host = document.createElement('div');
  let player = null;
  showModal({
    title: `Xem cách xáo • ${ev.name}`,
    body: host,
    size: 'lg',
    onClose: () => {
      if (player) {
        player.dispose();
        player = null;
      }
    }
  });
  player = new AlgPlayer(host, {
    size: ev.size,
    setup: '',
    alg: cleanAlg
  });
}

export function formatSessionTxt({ sessionName, eventId, solves, stats, precision = 2 }) {
  const ev = getEvent(eventId || '333');
  const fmt = (v) => (v === null || v === undefined ? '—' : formatTime(v, precision));
  const lines = [
    `KanjiCube Studio — Nhật ký phiên bấm giờ`,
    `Phiên: ${sessionName || 'Mặc định'}`,
    `Nội dung: ${ev.name} (${ev.short})`,
    `Thời điểm xuất: ${new Date().toLocaleString('vi-VN')}`,
    `Số lượt: ${stats.okCount}/${stats.count} hợp lệ`,
    `PB: ${fmt(stats.best)} | Mean: ${fmt(stats.mean)} | Median: ${fmt(stats.median)} | Ao5: ${fmt(stats.ao5)} | Ao12: ${fmt(stats.ao12)}`,
    '------------------------------------------------------------'
  ];
  solves.forEach((s, idx) => {
    const timeStr = formatSolveTime(s, precision);
    const note = s.comment ? `  [Ghi chú: ${s.comment}]` : '';
    lines.push(`${idx + 1}. ${timeStr}   ${s.scramble || ''}${note}`);
  });
  return lines.join('\r\n');
}

export async function openBluetoothModal({ onConnectSuccess } = {}) {
  let btMod = null;
  try {
    btMod = await import('../bluetooth/manager.js');
  } catch {
    btMod = null;
  }

  if (btMod?.openBluetoothModal) {
    const manager = btMod.bluetoothManager;
    let notified = false;
    const syncAndNotify = () => {
      if (notified) return;
      const nextMode = manager?.getMode?.();
      if (nextMode) {
        notified = true;
        const targetInput = nextMode === 'timer' ? 'smart-timer' : 'smart-cube';
        if (store.get().inputMode !== targetInput) {
          store.update({ inputMode: targetInput });
        }
        if (onConnectSuccess) {
          onConnectSuccess({
            mode: nextMode,
            simulated: manager?.getRawMode?.() === 'sim' || manager?.getRawMode?.() === 'timer-sim'
          });
        }
      }
    };

    const m = btMod.openBluetoothModal({
      onConnected: () => syncAndNotify(),
      onClose: () => syncAndNotify()
    });
    return m;
  }

  const body = document.createElement('div');
  const modal = showModal({ title: 'Kết nối Smart Cube / Smart Timer', body, size: 'sm' });
  const hasWebBt = typeof navigator !== 'undefined' && 'bluetooth' in navigator;

  body.innerHTML = `
    <p style="margin-top:0;">
      Mô-đun Bluetooth phần cứng chưa sẵn sàng hoặc đang được nâng cấp.
    </p>
    <p class="muted" style="font-size:0.84rem;">
      ${hasWebBt
        ? 'Trình duyệt có hỗ trợ Web Bluetooth. Bạn vẫn có thể chọn chế độ "Smart Cube 3D BT" để trải nghiệm bảng mô phỏng xoay 3D trực tiếp.'
        : 'Trình duyệt hiện tại không hỗ trợ Web Bluetooth (khuyên dùng Chrome / Edge trên desktop hoặc Android).'}
    </p>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
      <button id="btUseSimBtn" type="button" class="btn btn-primary btn-sm">Dùng Smart Cube 3D</button>
    </div>
  `;
  body.querySelector('#btUseSimBtn')?.addEventListener('click', () => {
    store.update({ inputMode: 'smart-cube' });
    modal.close();
    if (onConnectSuccess) onConnectSuccess({ simulated: true });
  });
}
