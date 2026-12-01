// Trang Bấm giờ chuyên nghiệp (#/timer)
import { db } from '../core/db.js';
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { EVENTS, getEvent } from '../data/events.js';
import {
  uid,
  formatTime,
  formatSolveTime,
  parseTimeInput,
  downloadFile
} from '../core/utils.js';
import { toast, confirmDialog, copyToClipboard, showModal } from '../core/ui.js';
import { beep } from '../core/audio.js';
import { getScramble } from '../cube/scramble.js';
import { renderNet2D } from '../cube/net2d.js';
import { Cube, tokenizeAlg } from '../cube/sim.js';
import { CubeView } from '../cube/cube3d.js';
import { countSTM, simplifyAlg } from '../cube/notation.js';
import { computeStats } from '../stats/stats.js';
import { TimerEngine } from '../timer/engine.js';
import {
  buildTimerPageHTML,
  renderSessionSelect,
  renderSolveList,
  renderStatTiles,
  renderScrambleDisplay,
  openSolveDetailModal,
  openSessionManagerModal,
  openQuickSettingsModal,
  openShortcutsModal,
  openEditScrambleModal,
  open3DPreviewModal,
  openWatchScrambleModal,
  formatSessionTxt,
  openBluetoothModal
} from '../timer/timer-view.js';
import { openShareCardModal } from '../timer/share-card.js';

function detectCfopSplits(scramble, moveEntries) {
  const tokens = tokenizeAlg(moveEntries.map((m) => m.move).join(' '));
  if (!tokens.length) return null;

  let sim = new Cube(3);
  try {
    sim = sim.apply(scramble || '');
  } catch {
    return null;
  }

  const checkCross = (c) => {
    const centers = c.getCenterFaces();
    const dFace = centers['0,-1,0'];
    let ok = 0;
    for (const s of c.stickers) {
      if (s.pos[1] === -2 && ((s.pos[0] === 0) !== (s.pos[2] === 0))) {
        if (s.normal[1] === -1 && s.face === dFace) ok++;
        else if (s.normal[1] === 0 && s.face === centers[s.normal.join(',')]) ok++;
      }
    }
    return ok === 8;
  };

  const checkF2L = (c) => {
    const centers = c.getCenterFaces();
    for (const s of c.stickers) {
      if (s.pos[1] < 2 && s.face !== centers[s.normal.join(',')]) return false;
    }
    return true;
  };

  const checkOLL = (c) => {
    const centers = c.getCenterFaces();
    const uFace = centers['0,1,0'];
    for (const s of c.stickers) {
      if (s.pos[1] === 2 && s.normal[1] === 1 && s.face !== uFace) return false;
    }
    return true;
  };

  let phase = 'Cross';
  const buckets = { Cross: [], F2L: [], OLL: [], PLL: [] };
  for (const tok of tokens) {
    sim.applyMoveInPlace(tok);
    buckets[phase].push(tok);
    if (phase === 'Cross' && checkCross(sim)) phase = 'F2L';
    if (phase === 'F2L' && checkF2L(sim)) phase = 'OLL';
    if (phase === 'OLL' && checkOLL(sim)) phase = 'PLL';
  }

  const stages = [];
  for (const name of ['Cross', 'F2L', 'OLL', 'PLL']) {
    if (buckets[name].length) {
      stages.push({ name, moves: simplifyAlg(buckets[name].join(' ')) });
    }
  }
  return stages.length ? stages : null;
}

export default {
  async mount(el, params = {}) {
    const cfg = store.get();
    el.innerHTML = buildTimerPageHTML(cfg);

    // Tham chiếu DOM
    const sesSel = el.querySelector('#tmSessionSel');
    const newSesBtn = el.querySelector('#tmNewSesBtn');
    const manageSesBtn = el.querySelector('#tmManageSesBtn');
    const exportTxtBtn = el.querySelector('#tmExportTxtBtn');
    const solveCountEl = el.querySelector('#tmSolveCount');
    const resetAllBtn = el.querySelector('#tmResetAllBtn');
    const solveListEl = el.querySelector('#tmSolveList');

    const centerCard = el.querySelector('#tmCenterCard');
    const eventSel = el.querySelector('#tmEventSel');
    const modeSel = el.querySelector('#tmModeSel');
    const hzBadge = el.querySelector('#tmHzBadge');
    const newScramBtn = el.querySelector('#tmNewScramBtn');
    const btBtn = el.querySelector('#tmBtBtn');
    const settingsBtn = el.querySelector('#tmSettingsBtn');
    const shortcutsBtn = el.querySelector('#tmShortcutsBtn');

    const scramTextEl = el.querySelector('#tmScrambleText');
    const prevScramBtn = el.querySelector('#tmPrevScramBtn');
    const nextScramBtn = el.querySelector('#tmNextScramBtn');
    const lockScramBtn = el.querySelector('#tmLockScramBtn');
    const copyScramBtn = el.querySelector('#tmCopyScramBtn');
    const editScramBtn = el.querySelector('#tmEditScramBtn');
    const watchScramBtn = el.querySelector('#tmWatchScramBtn');
    const toggleNetBtn = el.querySelector('#tmToggleNetBtn');
    const preview3dBtn = el.querySelector('#tmPreview3dBtn');

    const smartCubeBox = el.querySelector('#tmSmartCubeBox');
    const miniCubeHost = el.querySelector('#tmMiniCubeHost');
    const smartStatusEl = el.querySelector('#tmSmartStatus');
    const smartGuideEl = el.querySelector('#tmSmartGuide');
    const smartSyncBtn = el.querySelector('#tmSmartSyncBtn');
    const smartResetBtn = el.querySelector('#tmSmartResetBtn');

    const smartTimerBox = el.querySelector('#tmSmartTimerBox');
    const smartTimerStatusEl = el.querySelector('#tmSmartTimerStatus');
    const smartTimerBatEl = el.querySelector('#tmSmartTimerBat');
    const smartTimerPadEl = el.querySelector('#tmSmartTimerPad');
    const smartTimerInspBtn = el.querySelector('#tmSmartTimerInspBtn');
    const smartTimerMacBtn = el.querySelector('#tmSmartTimerMacBtn');
    const smartTimerConnectBtn = el.querySelector('#tmSmartTimerConnectBtn');

    const inspHintEl = el.querySelector('#tmInspectionHint');
    const readoutEl = el.querySelector('#tmReadout');
    const phaseStatusEl = el.querySelector('#tmPhaseStatus');
    const manualForm = el.querySelector('#tmManualForm');
    const manualInp = el.querySelector('#tmManualInp');
    const quickActionsEl = el.querySelector('#tmQuickActions');
    const hintFooterEl = el.querySelector('#tmHintFooter');

    const successBadgeEl = el.querySelector('#tmSuccessBadge');
    const statTilesEl = el.querySelector('#tmStatTiles');
    const netCardEl = el.querySelector('#tmNetCard');
    const previewTitleEl = el.querySelector('#tmPreviewTitle');
    const previewModeBtns = el.querySelectorAll('[data-preview-mode]');
    const eventTagEl = el.querySelector('#tmEventTag');
    const netHostEl = el.querySelector('#tmNetHost');

    // Trạng thái cục bộ của trang
    let currentEvent = cfg.currentEvent || '333';
    let sessions = [];
    let activeSessionId = null;
    let solves = [];
    let scrambleHistory = [];
    let scrambleIdx = -1;
    let scrambleLocked = false;
    let disposed = false;

    // Mini 3D Preview
    let previewCubeView = null;
    let previewCubeSize = 0;

    // Smart Cube / Bluetooth
    let smartCubeView = null;
    let smartSim = new Cube(3);
    let smartPhase = 'scrambling'; // 'scrambling' | 'ready_to_solve' | 'solving' | 'done'
    let smartMatchedTokens = 0;
    let smartTargetFacelets = '';
    let smartMoves = [];
    let btUnsubscribers = [];
    let btManagerRef = null;

    const cleanups = [];

    function getCurrentScramble() {
      return scrambleIdx >= 0 ? scrambleHistory[scrambleIdx] || '' : '';
    }

    function disposePreviewCube() {
      if (previewCubeView) {
        previewCubeView.dispose();
        previewCubeView = null;
        previewCubeSize = 0;
      }
    }

    function getPreviewMode() {
      const st = store.get();
      if (st.scramblePreviewMode === 'off' || st.scramblePreviewMode === '2d' || st.scramblePreviewMode === '3d') {
        return st.scramblePreviewMode;
      }
      return st.showNet2d === false ? 'off' : '2d';
    }

    function setPreviewMode(mode) {
      store.update({
        scramblePreviewMode: mode,
        showNet2d: mode !== 'off'
      });
    }

    function updateNet2D() {
      const mode = getPreviewMode();
      const ev = getEvent(currentEvent);
      eventTagEl.textContent = ev.short;

      previewModeBtns.forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-preview-mode') === mode)
      );
      if (toggleNetBtn) {
        toggleNetBtn.textContent = mode === 'off' ? '👁 Ẩn' : mode === '3d' ? '👁 3D' : '👁 2D';
      }

      if (mode === 'off') {
        disposePreviewCube();
        netHostEl.innerHTML = '';
        netHostEl.classList.add('hidden');
        if (previewTitleEl) previewTitleEl.textContent = 'Xem trước (Ẩn)';
        return;
      }

      netHostEl.classList.remove('hidden');

      if (mode === '2d') {
        disposePreviewCube();
        if (previewTitleEl) previewTitleEl.textContent = 'Hình trải 2D';
        netHostEl.innerHTML = renderNet2D(getCurrentScramble(), ev.size, ev.isNxN);
        return;
      }

      // Chế độ 3D mini
      if (previewTitleEl) previewTitleEl.textContent = 'Mô hình 3D';
      if (!ev.isNxN || ev.size < 2 || ev.size > 7) {
        disposePreviewCube();
        netHostEl.innerHTML = '<div class="muted" style="text-align:center;padding:16px;font-size:0.82rem;">Xem trước 3D chỉ hỗ trợ khối N×N (2×2 – 7×7).</div>';
        return;
      }

      let sim;
      try {
        sim = new Cube(ev.size).apply(getCurrentScramble());
      } catch {
        sim = new Cube(ev.size);
      }

      if (!previewCubeView || previewCubeSize !== ev.size || !netHostEl.querySelector('canvas')) {
        disposePreviewCube();
        netHostEl.innerHTML = '';
        const host = document.createElement('div');
        host.style.cssText = 'width:100%;height:220px;border-radius:10px;overflow:hidden;background:rgba(5,8,14,0.65);border:1px solid var(--border);';
        netHostEl.appendChild(host);
        previewCubeSize = ev.size;
        previewCubeView = new CubeView(host, {
          size: ev.size,
          sim,
          interactive: false
        });
      } else {
        previewCubeView.setState(sim);
      }
    }

    function updateModeUI() {
      const st = store.get();
      const mode = st.inputMode || 'timer';
      modeSel.value = mode;
      hzBadge.textContent = `⚡ ${st.refreshHz || 120}Hz`;

      manualForm.classList.toggle('hidden', mode !== 'manual');
      smartCubeBox.classList.toggle('hidden', mode !== 'smart-cube');
      smartTimerBox?.classList.toggle('hidden', mode !== 'smart-timer');

      const inspAvailable = Boolean(st.inspection) && getEvent(currentEvent).inspection !== false;
      smartTimerInspBtn?.classList.toggle('hidden', !inspAvailable);

      if (mode === 'manual') {
        hintFooterEl.textContent = 'Chế độ nhập tay: gõ thời gian (VD: 12.34, 1234, 1:02.5+, DNF) rồi nhấn Enter.';
      } else if (mode === 'smart-cube') {
        hintFooterEl.textContent = 'Smart Cube 3D: xáo theo scramble, nước xoay đầu tiên tự bấm giờ và tự dừng khi giải xong.';
        ensureSmartCubeView();
      } else if (mode === 'smart-timer') {
        hintFooterEl.textContent = inspAvailable
          ? 'Smart Timer BT: Nhấn Space (hoặc nút Quan sát 15s) để đếm ngược WCA → Đặt 2 tay lên Timer → Thả tay chạy → Đập 2 tay để lưu đúng thời gian phần cứng.'
          : 'Smart Timer BT: Đặt 2 tay lên pad Timer chờ đèn xanh → Thả tay để chạy → Đập 2 tay để dừng và lưu thời gian chính xác từ phần cứng.';
      } else {
        hintFooterEl.textContent = 'Giữ Space (hoặc chạm giữ) để sẵn sàng • Thả để bắt đầu • Phím bất kỳ để dừng • Esc để huỷ';
      }

      if (mode !== 'smart-cube') {
        renderScrambleDisplay(scramTextEl, getCurrentScramble(), 0, false);
      } else {
        renderScrambleDisplay(scramTextEl, getCurrentScramble(), smartMatchedTokens, smartPhase === 'scrambling');
      }
    }

    function refreshStatsAndList() {
      const precision = store.get().precision === 3 ? 3 : 2;
      const stats = computeStats(solves);

      solveCountEl.textContent = String(solves.length);
      successBadgeEl.textContent = `${stats.okCount}/${stats.count}`;

      renderStatTiles(statTilesEl, stats, precision);
      renderSolveList(solveListEl, solves, precision, {
        onSelect: (solve, idx) => openSolve(solve, idx),
        onDelete: (solve) => deleteSolve(solve.id)
      });

      const hasLatest = solves.length > 0;
      quickActionsEl.classList.toggle('hidden', !hasLatest);
    }

    async function loadSessionData(eventId) {
      currentEvent = eventId;
      eventSel.value = eventId;
      const ev = getEvent(eventId);
      engine.setEventInspection(ev.inspection !== false);

      sessions = await db.getByIndex('sessions', 'event', eventId);
      sessions.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

      if (!sessions.length) {
        const def = {
          id: uid('ses'),
          name: `Phiên chính (${ev.short})`,
          event: eventId,
          createdAt: Date.now()
        };
        await db.put('sessions', def);
        sessions = [def];
      }

      const savedMap = store.get().currentSessionByEvent || {};
      const preferred = savedMap[eventId];
      activeSessionId = sessions.some((s) => s.id === preferred) ? preferred : sessions[0].id;
      store.update({
        currentEvent: eventId,
        currentSessionByEvent: { [eventId]: activeSessionId }
      });

      renderSessionSelect(sesSel, sessions, activeSessionId);
      await loadSolvesForSession(activeSessionId);
    }

    async function loadSolvesForSession(sessionId) {
      activeSessionId = sessionId;
      store.update({ currentSessionByEvent: { [currentEvent]: sessionId } });
      solves = await db.getByIndex('solves', 'sessionId', sessionId);
      solves.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      refreshStatsAndList();

      const precision = store.get().precision === 3 ? 3 : 2;
      if (solves.length) {
        readoutEl.textContent = formatSolveTime(solves[solves.length - 1], precision);
      } else {
        readoutEl.textContent = formatTime(0, precision);
      }
      readoutEl.className = 'timer-readout idle';
    }

    async function generateNewScramble(force = false) {
      if (scrambleLocked && !force && scrambleHistory.length > 0) return;
      scramTextEl.textContent = 'Đang tạo scramble…';
      const next = await getScramble(currentEvent);
      if (disposed) return;

      if (scrambleIdx < scrambleHistory.length - 1) {
        scrambleHistory = scrambleHistory.slice(0, scrambleIdx + 1);
      }
      scrambleHistory.push(next);
      if (scrambleHistory.length > 40) scrambleHistory.shift();
      scrambleIdx = scrambleHistory.length - 1;

      resetSmartScrambleTracking();
      updateScrambleUI();
    }

    function updateScrambleUI() {
      const scr = getCurrentScramble();
      const isSmart = store.get().inputMode === 'smart-cube';
      renderScrambleDisplay(scramTextEl, scr, smartMatchedTokens, isSmart && smartPhase === 'scrambling');
      prevScramBtn.disabled = scrambleIdx <= 0;
      nextScramBtn.disabled = scrambleIdx >= scrambleHistory.length - 1;
      lockScramBtn.textContent = scrambleLocked ? '🔒 Đã khoá' : '🔓 Khoá';
      updateNet2D();
    }

    async function recordSolve({ time, penalty = 'OK', phases = [], reconstruction = null, isManual = false, isHardware = false }) {
      const cfg = store.get();
      if (!isManual && !isHardware && cfg.suspiciousCheck !== false && currentEvent === '333' && time < 2500 && penalty !== 'DNF') {
        const keep = await confirmDialog(
          `Thời gian ${formatTime(time, cfg.precision === 3 ? 3 : 2)}s trên 3×3 có vẻ quá nhanh (bất thường). Bạn vẫn muốn lưu lượt giải này?`,
          'Kiểm tra lượt giải bất thường'
        );
        if (!keep) {
          readoutEl.textContent = formatTime(0, cfg.precision === 3 ? 3 : 2);
          readoutEl.className = 'timer-readout idle';
          return null;
        }
      }

      const solve = {
        id: uid('slv'),
        sessionId: activeSessionId,
        event: currentEvent,
        time: Math.max(0, Math.round(time)),
        penalty,
        scramble: getCurrentScramble(),
        comment: '',
        createdAt: Date.now()
      };
      if (phases && phases.length > 1) solve.phases = phases;
      if (reconstruction) solve.reconstruction = reconstruction;

      await db.put('solves', solve);
      solves.push(solve);
      refreshStatsAndList();
      bus.emit('solve:recorded', solve);

      if (!scrambleLocked) {
        await generateNewScramble(false);
      }
      return solve;
    }

    async function updateSolvePenalty(solve, penalty) {
      if (!solve) return;
      solve.penalty = penalty;
      await db.put('solves', solve);
      refreshStatsAndList();
      if (solves[solves.length - 1]?.id === solve.id) {
        readoutEl.textContent = formatSolveTime(solve, store.get().precision === 3 ? 3 : 2);
      }
    }

    async function deleteSolve(solveId) {
      const idx = solves.findIndex((s) => s.id === solveId);
      if (idx === -1) return;
      solves.splice(idx, 1);
      await db.delete('solves', solveId);
      refreshStatsAndList();
      const precision = store.get().precision === 3 ? 3 : 2;
      readoutEl.textContent = solves.length
        ? formatSolveTime(solves[solves.length - 1], precision)
        : formatTime(0, precision);
      toast('Đã xoá lượt giải', 'info', 1800);
    }

    function openSolve(solve, idxNum) {
      const precision = store.get().precision === 3 ? 3 : 2;
      openSolveDetailModal(solve, {
        indexLabel: `#${idxNum}`,
        sessions,
        precision,
        onUpdate: async (updated) => {
          await db.put('solves', updated);
          refreshStatsAndList();
          if (solves[solves.length - 1]?.id === updated.id) {
            readoutEl.textContent = formatSolveTime(updated, precision);
          }
        },
        onDelete: async (target) => {
          await deleteSolve(target.id);
        },
        onMoveSession: async (target, targetSesId) => {
          target.sessionId = targetSesId;
          await db.put('solves', target);
          solves = solves.filter((s) => s.id !== target.id);
          refreshStatsAndList();
          toast('Đã chuyển lượt giải sang phiên mới', 'success');
        }
      });
    }

    // ===== SMART CUBE & BLUETOOTH =====
    function ensureSmartCubeView() {
      if (!smartCubeView && miniCubeHost) {
        smartCubeView = new CubeView(miniCubeHost, {
          size: 3,
          sim: smartSim,
          interactive: false
        });
      }
    }

    function resetSmartScrambleTracking() {
      smartSim = new Cube(3);
      smartMatchedTokens = 0;
      smartMoves = [];
      const scr = getCurrentScramble();
      try {
        smartTargetFacelets = currentEvent === '333' || currentEvent === '333oh'
          ? new Cube(3).apply(scr).toFacelets()
          : '';
      } catch {
        smartTargetFacelets = '';
      }
      smartPhase = 'scrambling';
      if (smartCubeView) smartCubeView.setState(smartSim);
      if (smartGuideEl) {
        smartGuideEl.textContent = 'Xoay theo scramble được gạch chân. Nước xoay đầu tiên sau khi xáo xong sẽ tự chạy đồng hồ.';
      }
    }

    async function handleSmartCubeMove(rawMove) {
      const mv = typeof rawMove === 'string' ? rawMove : rawMove?.move;
      if (!mv || disposed) return;
      if (store.get().inputMode !== 'smart-cube') return;

      ensureSmartCubeView();
      try {
        smartSim.applyMoveInPlace(mv);
      } catch {
        return;
      }
      smartCubeView?.queueMoves(mv, { speed: 2.6 });

      if (smartPhase === 'scrambling') {
        const tokens = tokenizeAlg(getCurrentScramble());
        if (smartMatchedTokens < tokens.length && tokens[smartMatchedTokens] === mv) {
          smartMatchedTokens++;
        } else {
          // Thử rút gọn nếu 2 bước nối tiếp tạo thành move đôi (vd R + R = R2)
          const expected = tokens[smartMatchedTokens];
          if (expected && expected.endsWith('2') && expected[0] === mv[0]) {
            // Chờ thêm 1 nước cùng mặt
          }
        }

        const matchedByFacelets = smartTargetFacelets && smartSim.toFacelets() === smartTargetFacelets;
        if (matchedByFacelets || (tokens.length > 0 && smartMatchedTokens >= tokens.length)) {
          smartMatchedTokens = tokens.length;
          smartPhase = 'ready_to_solve';
          beep(1040, 0.08, 0.18);
          if (smartGuideEl) {
            smartGuideEl.innerHTML = '<strong style="color:var(--green);">Đã xáo khớp scramble!</strong> Thực hiện nước đầu tiên để bắt đầu tính giờ.';
          }
        } else {
          if (smartGuideEl) {
            smartGuideEl.textContent = `Đang xáo: ${smartMatchedTokens}/${tokens.length} bước`;
          }
        }
        renderScrambleDisplay(scramTextEl, getCurrentScramble(), smartMatchedTokens, true);
        return;
      }

      if (smartPhase === 'ready_to_solve') {
        smartPhase = 'solving';
        smartMoves = [];
        engine.startFromExternal();
        if (smartGuideEl) {
          smartGuideEl.textContent = 'Đang giải… Tự động dừng khi cube hoàn chỉnh 6 mặt.';
        }
      }

      if (smartPhase === 'solving') {
        const elapsed = Math.max(0, Math.round(performance.now() - engine.runStartTime));
        smartMoves.push({ move: mv, t: elapsed });

        if (smartSim.isSolved()) {
          smartPhase = 'done';
          const stopped = engine.stopFromExternal();
          if (stopped) {
            const algStr = simplifyAlg(smartMoves.map((m) => m.move).join(' '));
            const stm = countSTM(algStr);
            const tps = stopped.time > 0 ? Number((smartMoves.length / (stopped.time / 1000)).toFixed(2)) : 0;
            const cfopStages = detectCfopSplits(getCurrentScramble(), smartMoves);

            if (smartGuideEl) {
              smartGuideEl.innerHTML = `<strong style="color:var(--accent);">Hoàn tất!</strong> ${stm} STM • ${tps} TPS`;
            }

            await recordSolve({
              time: stopped.time,
              penalty: stopped.penalty,
              reconstruction: {
                moves: algStr,
                timestamps: smartMoves,
                stm,
                tps,
                stages: cfopStages
              }
            });
          }
        }
      }
    }

    async function initBluetoothListeners() {
      let lastExternalStopSig = '';

      const formatPadBadge = (timerState) => {
        const s = String(timerState?.state || '').toUpperCase();
        const prec = store.get().precision === 3 ? 3 : 2;
        if (s === 'HANDS_ON') return { text: '✋ Đang đặt tay', cls: 'badge badge-warn' };
        if (s === 'GET_SET') return { text: '🟢 Sẵn sàng — Thả tay!', cls: 'badge badge-pass' };
        if (s === 'RUNNING') return { text: '⏱ Đang bấm giờ…', cls: 'badge badge-accent' };
        if (s === 'STOPPED') {
          const ms = timerState?.timeMs;
          return {
            text: Number.isFinite(ms) ? `🏁 Đã dừng (${formatTime(ms, prec)}s)` : '🏁 Đã dừng',
            cls: 'badge badge-pass'
          };
        }
        return { text: 'Chờ đặt tay lên pad', cls: 'badge badge-accent' };
      };

      const updateBtBadge = (st) => {
        const connected = Boolean(st?.connected);
        const devLabel = st?.deviceName || st?.name || 'Smart Device';

        if (btBtn) {
          btBtn.className = `btn btn-sm ${connected ? 'btn-primary' : ''}`;
          btBtn.textContent = connected ? `📡 ${devLabel}` : '📡 Bluetooth';
        }

        if (smartStatusEl) {
          if (connected && st?.mode !== 'timer') {
            smartStatusEl.className = 'badge badge-pass';
            smartStatusEl.textContent = `Đã kết nối: ${devLabel}`;
          } else {
            smartStatusEl.className = 'badge badge-warn';
            smartStatusEl.textContent = 'Chưa kết nối Smart Cube';
          }
        }

        if (smartTimerStatusEl) {
          if (connected && st?.mode === 'timer') {
            const handshakeWarn = st.handshakeOk === false;
            smartTimerStatusEl.className = `badge ${handshakeWarn ? 'badge-warn' : 'badge-pass'}`;
            smartTimerStatusEl.textContent = handshakeWarn
              ? `${devLabel} (chờ xác thực MAC)`
              : `Đã kết nối: ${devLabel}`;
            if (smartTimerConnectBtn) smartTimerConnectBtn.textContent = '📡 Đổi Timer';
          } else {
            smartTimerStatusEl.className = 'badge badge-warn';
            smartTimerStatusEl.textContent = 'Chưa kết nối Smart Timer';
            if (smartTimerConnectBtn) smartTimerConnectBtn.textContent = '📡 Chọn Timer BT';
          }
        }

        if (smartTimerBatEl) {
          if (connected && st?.mode === 'timer' && typeof st?.battery === 'number') {
            smartTimerBatEl.classList.remove('hidden');
            smartTimerBatEl.textContent = `🔋 ${st.battery}%`;
          } else {
            smartTimerBatEl.classList.add('hidden');
          }
        }

        if (smartTimerMacBtn) {
          smartTimerMacBtn.classList.toggle('hidden', !(connected && st?.mode === 'timer' && st?.canChangeMac));
        }

        if (smartTimerPadEl) {
          const pb = formatPadBadge(st?.timerState);
          smartTimerPadEl.className = pb.cls;
          smartTimerPadEl.textContent = pb.text;
        }
      };

      const onFacelets = (facelets) => {
        if (typeof facelets === 'string' && facelets.length === 54) {
          smartSim = Cube.fromFacelets(facelets);
          smartCubeView?.setState(smartSim);
        }
      };

      const onSmartTimerEvent = async (ev) => {
        if (disposed) return;
        const btIsTimer = btManagerRef?.getMode?.() === 'timer';
        if (btIsTimer && store.get().inputMode !== 'smart-timer') {
          store.update({ inputMode: 'smart-timer' });
        }
        if (store.get().inputMode !== 'smart-timer') return;

        const stName = String(ev?.state || '').toUpperCase();
        const ms = Number.isFinite(ev?.timeMs) ? ev.timeMs : ev?.time;

        if (smartTimerPadEl) {
          const pb = formatPadBadge({ state: stName, timeMs: ms });
          smartTimerPadEl.className = pb.cls;
          smartTimerPadEl.textContent = pb.text;
        }

        if (stName === 'HANDS_ON') {
          engine.setExternalPreviewState('holding');
        } else if (stName === 'GET_SET') {
          engine.setExternalPreviewState('ready');
        } else if (stName === 'IDLE' || stName === 'HANDS_OFF') {
          engine.setExternalPreviewState('idle');
        } else if (stName === 'RUNNING') {
          lastExternalStopSig = '';
          engine.startFromExternal();
        } else if (stName === 'STOPPED' && Number.isFinite(ms) && ms > 0) {
          const sig = `${Math.round(ms)}_${Math.floor(performance.now() / 650)}`;
          if (sig === lastExternalStopSig) return;
          lastExternalStopSig = sig;

          const ext = engine.stopFromExternal(ms, ev.penalty);
          const finalPen = ext?.penalty || ev.penalty || 'OK';
          const saved = await recordSolve({ time: ms, penalty: finalPen, isHardware: true });
          if (saved) {
            const prec = store.get().precision === 3 ? 3 : 2;
            readoutEl.textContent = formatSolveTime(saved, prec);
          }
        }
      };

      try {
        const btMod = await import('../bluetooth/manager.js');
        const mgr = btMod?.bluetoothManager || btMod?.btManager || btMod?.default;
        btManagerRef = mgr;
        if (mgr?.on) {
          const hConnect = (st) => updateBtBadge(st || mgr.getStatus?.());
          const hDisconnect = () => {
            updateBtBadge({ connected: false });
            if (engine.state === 'running') {
              store.update({ inputMode: 'timer' });
              toast('Mất kết nối Smart Timer! Bạn có thể nhấn Space hoặc chạm màn hình để dừng lượt giải.', 'warn', 3800);
            }
          };
          const hBattery = () => updateBtBadge(mgr.getStatus?.());
          const hMove = (m) => handleSmartCubeMove(m);
          const hState = async (s) => {
            updateBtBadge(mgr.getStatus?.());
            await onSmartTimerEvent(s);
          };
          const hFace = (f) => onFacelets(f);

          mgr.on('connect', hConnect);
          mgr.on('disconnect', hDisconnect);
          mgr.on('battery', hBattery);
          mgr.on('move', hMove);
          mgr.on('state', hState);
          mgr.on('facelets', hFace);

          btUnsubscribers.push(() => {
            mgr.off?.('connect', hConnect);
            mgr.off?.('disconnect', hDisconnect);
            mgr.off?.('battery', hBattery);
            mgr.off?.('move', hMove);
            mgr.off?.('state', hState);
            mgr.off?.('facelets', hFace);
          });

          const curStatus = mgr.getStatus?.();
          if (curStatus?.connected) {
            if (curStatus.mode === 'timer' && store.get().inputMode !== 'smart-timer') {
              store.update({ inputMode: 'smart-timer' });
            } else if ((curStatus.mode === 'cube' || curStatus.mode === 'sim') && store.get().inputMode === 'timer') {
              store.update({ inputMode: 'smart-cube' });
            }
            updateBtBadge(curStatus);
          } else {
            updateBtBadge({ connected: false });
          }
        }
      } catch {
        // Dự phòng qua bus nếu chưa nạp được bluetooth/manager.js
        btUnsubscribers.push(
          bus.on('bt:move', (p) => handleSmartCubeMove(p)),
          bus.on('bt:state', (st) => updateBtBadge(st)),
          bus.on('bt:facelets', onFacelets),
          bus.on('bt:timer', onSmartTimerEvent)
        );
      }
    }

    // ===== KHỞI TẠO TIMER ENGINE =====
    const engine = new TimerEngine({
      touchTargetEl: centerCard,
      eventHasInspection: getEvent(currentEvent).inspection !== false,
      onStateChange: (state) => {
        readoutEl.className = `timer-readout ${state === 'stopped' ? 'idle' : state}`;
        el.querySelector('.timer-layout')?.classList.toggle('is-solving', state === 'running');
        inspHintEl.classList.toggle('hidden', state !== 'inspection');
        if (state !== 'running') {
          phaseStatusEl.classList.add('hidden');
        }
      },
      onDisplay: (text, state, info) => {
        readoutEl.textContent = text;
        if (state === 'running' && info && info.totalPhases > 1) {
          phaseStatusEl.classList.remove('hidden');
          phaseStatusEl.textContent = `Chặng ${info.phaseIndex}/${info.totalPhases}`;
        }
      },
      onPhaseSplit: ({ phaseIndex, totalPhases, splitMs }) => {
        const prec = store.get().precision === 3 ? 3 : 2;
        phaseStatusEl.classList.remove('hidden');
        phaseStatusEl.textContent = `Chặng ${phaseIndex}/${totalPhases}: ${formatTime(splitMs, prec)}`;
      },
      onStop: async ({ time, penalty, phases }) => {
        phaseStatusEl.classList.add('hidden');
        await recordSolve({ time, penalty, phases });
      },
      onCancel: () => {
        phaseStatusEl.classList.add('hidden');
        inspHintEl.classList.add('hidden');
        toast('Đã huỷ lượt bấm giờ', 'info', 1400);
      }
    });

    // ===== GẮN SỰ KIỆN UI =====
    sesSel.addEventListener('change', () => loadSolvesForSession(sesSel.value));

    newSesBtn.addEventListener('click', () => {
      const body = document.createElement('div');
      body.innerHTML = `
        <input id="quickSesName" type="text" class="input" placeholder="Tên phiên mới (VD: Luyện F2L)...">
        <div style="display:flex;justify-content:flex-end;margin-top:10px;">
          <button id="quickSesOk" type="button" class="btn btn-primary">Tạo phiên</button>
        </div>
      `;
      const m = showModal({ title: 'Tạo phiên bấm giờ mới', body, size: 'sm' });
      const inp = body.querySelector('#quickSesName');
      inp.focus();
      const create = async () => {
        const name = inp.value.trim();
        if (!name) return toast('Vui lòng nhập tên phiên', 'warn');
        const ses = { id: uid('ses'), name, event: currentEvent, createdAt: Date.now() };
        await db.put('sessions', ses);
        sessions.push(ses);
        renderSessionSelect(sesSel, sessions, ses.id);
        await loadSolvesForSession(ses.id);
        m.close();
      };
      body.querySelector('#quickSesOk').addEventListener('click', create);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') create();
      });
    });

    function exportCurrentSessionTxt() {
      if (!solves.length) {
        toast('Phiên hiện tại chưa có lượt giải nào để xuất .txt', 'warn');
        return;
      }
      const activeSes = sessions.find((s) => s.id === activeSessionId);
      const precision = store.get().precision === 3 ? 3 : 2;
      const stats = computeStats(solves);
      const content = formatSessionTxt({
        sessionName: activeSes?.name,
        eventId: currentEvent,
        solves,
        stats,
        precision
      });
      const safeName = (activeSes?.name || currentEvent).replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadFile(`kanjicube-${safeName}-${new Date().toISOString().slice(0, 10)}.txt`, content, 'text/plain;charset=utf-8');
      toast(`Đã tải ${solves.length} lượt giải (.txt)`, 'success', 2000);
    }

    exportTxtBtn?.addEventListener('click', exportCurrentSessionTxt);

    manageSesBtn.addEventListener('click', () => {
      const activeSes = sessions.find((s) => s.id === activeSessionId) || null;
      openSessionManagerModal({
        sessions,
        activeSession: activeSes,
        currentEvent,
        onExportTxt: exportCurrentSessionTxt,
        onCreate: async (name) => {
          const ses = { id: uid('ses'), name, event: currentEvent, createdAt: Date.now() };
          await db.put('sessions', ses);
          sessions.push(ses);
          renderSessionSelect(sesSel, sessions, ses.id);
          await loadSolvesForSession(ses.id);
        },
        onRename: async (sesId, nextName) => {
          const target = sessions.find((s) => s.id === sesId);
          if (!target) return;
          target.name = nextName;
          await db.put('sessions', target);
          renderSessionSelect(sesSel, sessions, sesId);
          toast('Đã đổi tên phiên', 'success', 1600);
        },
        onDelete: async (sesId) => {
          const toDelete = await db.getByIndex('solves', 'sessionId', sesId);
          for (const s of toDelete) await db.delete('solves', s.id);
          await db.delete('sessions', sesId);
          await loadSessionData(currentEvent);
          toast('Đã xoá phiên', 'info', 1800);
        },
        onMerge: async (fromId, toId) => {
          const fromSolves = await db.getByIndex('solves', 'sessionId', fromId);
          for (const s of fromSolves) {
            s.sessionId = toId;
            await db.put('solves', s);
          }
          await db.delete('sessions', fromId);
          store.update({ currentSessionByEvent: { [currentEvent]: toId } });
          await loadSessionData(currentEvent);
          toast(`Đã gộp ${fromSolves.length} lượt giải`, 'success');
        }
      });
    });

    resetAllBtn.addEventListener('click', async () => {
      if (!solves.length) return;
      const ok = await confirmDialog(`Xoá toàn bộ ${solves.length} lượt giải trong phiên hiện tại?`, 'Xoá phiên');
      if (!ok) return;
      for (const s of solves) await db.delete('solves', s.id);
      solves = [];
      refreshStatsAndList();
      readoutEl.textContent = formatTime(0, store.get().precision === 3 ? 3 : 2);
      toast('Đã xoá toàn bộ lượt giải trong phiên', 'info');
    });

    eventSel.addEventListener('change', async () => {
      engine.cancel();
      scrambleLocked = false;
      await loadSessionData(eventSel.value);
      await generateNewScramble(true);
    });

    modeSel.addEventListener('change', () => {
      engine.cancel();
      store.update({ inputMode: modeSel.value });
      updateModeUI();
    });

    newScramBtn.addEventListener('click', () => {
      scrambleLocked = false;
      generateNewScramble(true);
    });

    prevScramBtn.addEventListener('click', () => {
      if (scrambleIdx > 0) {
        scrambleIdx--;
        resetSmartScrambleTracking();
        updateScrambleUI();
      }
    });

    nextScramBtn.addEventListener('click', () => {
      if (scrambleIdx < scrambleHistory.length - 1) {
        scrambleIdx++;
        resetSmartScrambleTracking();
        updateScrambleUI();
      }
    });

    lockScramBtn.addEventListener('click', () => {
      scrambleLocked = !scrambleLocked;
      updateScrambleUI();
    });

    copyScramBtn.addEventListener('click', (e) => {
      copyToClipboard(getCurrentScramble(), e.currentTarget);
    });

    const scramMoreDetails = el.querySelector('#tmScramMoreDetails');
    const closeScramMore = () => { if (scramMoreDetails) scramMoreDetails.open = false; };

    editScramBtn.addEventListener('click', () => {
      closeScramMore();
      openEditScrambleModal(getCurrentScramble(), (nextScram) => {
        scrambleHistory.push(nextScram);
        scrambleIdx = scrambleHistory.length - 1;
        resetSmartScrambleTracking();
        updateScrambleUI();
      });
    });

    watchScramBtn?.addEventListener('click', () => {
      closeScramMore();
      openWatchScrambleModal(getCurrentScramble(), currentEvent);
    });

    previewModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        setPreviewMode(btn.getAttribute('data-preview-mode'));
      });
    });

    toggleNetBtn.addEventListener('click', () => {
      closeScramMore();
      const order = ['2d', '3d', 'off'];
      const cur = getPreviewMode();
      setPreviewMode(order[(order.indexOf(cur) + 1) % order.length]);
    });

    preview3dBtn.addEventListener('click', () => {
      closeScramMore();
      open3DPreviewModal(getCurrentScramble(), currentEvent);
    });

    const openBtPicker = () => {
      openBluetoothModal({
        onConnectSuccess: () => {
          updateModeUI();
          if (btManagerRef?.getStatus) {
            const st = btManagerRef.getStatus();
            if (st?.connected && smartTimerStatusEl) {
              smartTimerStatusEl.className = `badge ${st.handshakeOk === false ? 'badge-warn' : 'badge-pass'}`;
              smartTimerStatusEl.textContent = st.handshakeOk === false
                ? `${st.deviceName} (chờ xác thực MAC)`
                : `Đã kết nối: ${st.deviceName}`;
            }
          }
        }
      });
    };

    btBtn.addEventListener('click', openBtPicker);
    smartTimerConnectBtn?.addEventListener('click', openBtPicker);

    smartTimerMacBtn?.addEventListener('click', async () => {
      if (!btManagerRef?.changeMacInteractive) return;
      const ok = await btManagerRef.changeMacInteractive();
      if (ok) {
        toast('Đã xác thực địa chỉ MAC thành công!', 'success');
      } else {
        toast('Chưa nhận được phản hồi xác thực từ đồng hồ. Hãy kiểm tra lại MAC.', 'warn', 3200);
      }
    });

    smartTimerInspBtn?.addEventListener('click', () => {
      if (!engine.startInspectionExternal()) {
        toast('Quan sát WCA đang chạy hoặc chưa được bật cho nội dung này.', 'info', 2000);
      }
    });

    settingsBtn.addEventListener('click', () => {
      openQuickSettingsModal(() => {
        updateModeUI();
        updateNet2D();
        refreshStatsAndList();
      });
    });

    shortcutsBtn.addEventListener('click', () => openShortcutsModal());

    // Bàn phím mô phỏng Smart Cube
    el.querySelectorAll('[data-smart-mv]').forEach((btn) => {
      btn.addEventListener('click', () => handleSmartCubeMove(btn.getAttribute('data-smart-mv')));
    });

    smartSyncBtn?.addEventListener('click', () => {
      try {
        smartSim = new Cube(3).apply(getCurrentScramble());
        smartMatchedTokens = tokenizeAlg(getCurrentScramble()).length;
        smartPhase = 'ready_to_solve';
        smartCubeView?.setState(smartSim);
        renderScrambleDisplay(scramTextEl, getCurrentScramble(), smartMatchedTokens, true);
        if (smartGuideEl) {
          smartGuideEl.innerHTML = '<strong style="color:var(--green);">Đã đồng bộ trạng thái xáo!</strong> Thực hiện nước đầu tiên để bắt đầu.';
        }
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    smartResetBtn?.addEventListener('click', () => {
      resetSmartScrambleTracking();
      updateScrambleUI();
    });

    // Nhập tay
    manualForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const parsed = parseTimeInput(manualInp.value);
      if (!parsed) {
        toast('Định dạng không hợp lệ (VD: 12.34, 1234, 1:02.5+, DNF)', 'warn');
        return;
      }
      manualInp.value = '';
      const saved = await recordSolve({
        time: parsed.time,
        penalty: parsed.penalty,
        isManual: true
      });
      if (saved) {
        readoutEl.textContent = formatSolveTime(saved, store.get().precision === 3 ? 3 : 2);
      }
    });

    // Quick actions cho lượt vừa giải
    quickActionsEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-qa]');
      if (!btn || !solves.length) return;
      const act = btn.getAttribute('data-qa');
      const latest = solves[solves.length - 1];
      if (act === 'OK' || act === '+2' || act === 'DNF') {
        await updateSolvePenalty(latest, act);
      } else if (act === 'delete') {
        const ok = await confirmDialog('Xoá lượt giải gần nhất?', 'Xoá lượt giải');
        if (ok) await deleteSolve(latest.id);
      } else if (act === 'note') {
        openSolve(latest, solves.length);
      } else if (act === 'share') {
        openShareCardModal(latest, { precision: store.get().precision === 3 ? 3 : 2 });
      }
    });

    // Phím tắt toàn trang Timer
    const onShortcutKey = async (e) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) return;
      if (document.querySelector('.modal-backdrop')) return;
      if (engine.state === 'running') return;

      if (e.ctrlKey || e.metaKey) {
        const latest = solves[solves.length - 1];
        if (!latest) return;
        if (e.key === '1') {
          e.preventDefault();
          await updateSolvePenalty(latest, 'OK');
        } else if (e.key === '2') {
          e.preventDefault();
          await updateSolvePenalty(latest, '+2');
        } else if (e.key === '3') {
          e.preventDefault();
          await updateSolvePenalty(latest, 'DNF');
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          const ok = await confirmDialog('Xoá lượt giải gần nhất?', 'Xoá lượt giải');
          if (ok) await deleteSolve(latest.id);
        }
        return;
      }

      if (!e.altKey && engine.state === 'idle') {
        if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          scrambleLocked = false;
          await generateNewScramble(true);
        } else if (e.key === 'l' || e.key === 'L') {
          e.preventDefault();
          scrambleLocked = !scrambleLocked;
          updateScrambleUI();
        }
      }
    };
    window.addEventListener('keydown', onShortcutKey);
    cleanups.push(() => window.removeEventListener('keydown', onShortcutKey));

    const unsubStore = store.subscribe(() => {
      updateModeUI();
      updateNet2D();
    });
    cleanups.push(unsubStore);

    this._dispose = () => {
      disposed = true;
      engine.dispose();
      disposePreviewCube();
      if (smartCubeView) {
        smartCubeView.dispose();
        smartCubeView = null;
      }
      for (const fn of btUnsubscribers) {
        try { fn(); } catch {}
      }
      btUnsubscribers = [];
      for (const fn of cleanups) {
        try { fn(); } catch {}
      }
      btManagerRef = null;
    };

    // Tải dữ liệu ban đầu (hỗ trợ deep link #/timer?scramble=...&event=...)
    const qEvent = typeof params?.query?.event === 'string' ? params.query.event.trim() : '';
    if (qEvent && EVENTS.some((ev) => ev.id === qEvent)) {
      currentEvent = qEvent;
    }
    await loadSessionData(currentEvent);

    const qScramble = typeof params?.query?.scramble === 'string' ? params.query.scramble.trim() : '';
    if (qScramble) {
      scrambleHistory.push(qScramble);
      scrambleIdx = scrambleHistory.length - 1;
      resetSmartScrambleTracking();
      updateScrambleUI();
    } else {
      await generateNewScramble(true);
    }
    updateModeUI();
    await initBluetoothListeners();
  },

  unmount() {
    if (this._dispose) {
      this._dispose();
      this._dispose = null;
    }
  }
};
