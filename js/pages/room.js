import { ensureFirebase, getFirebaseErrorBannerHtml } from '../online/firebase.js';
import { getCurrentUser, subscribeAuth, openAuthModal } from '../online/auth.js';
import {
  subscribeRoomBundle,
  joinRoom,
  leaveRoom,
  setPlayerReady,
  switchPlayerTeam,
  startMatch,
  submitRoundResult,
  sendRoomChat,
  computeMatchOutcome,
  advanceRoundOrFinishIfHost,
  settleMyMatchStats
} from '../online/rooms.js';
import { createRoomWebRTC } from '../online/webrtc.js';
import { subscribeFriendsAndRequests, sendRoomInvite } from '../online/friends.js';
import { getEvent } from '../data/events.js';
import { navigate } from '../core/router.js';
import { playClick } from '../core/audio.js';
import { copyToClipboard, showModal, toast } from '../core/ui.js';
import { escapeHtml, formatTime } from '../core/utils.js';

let authUnsub = null;
let roomUnsub = null;
let rtc = null;
let friendsUnsub = null;

function formatResultCell(res) {
  if (!res) return '<span class="muted">—</span>';
  if (res.dnf || res.penalty === 'DNF' || res.effectiveMs === null) {
    return '<span style="color:var(--red); font-weight:700;">DNF</span>';
  }
  const str = formatTime(res.effectiveMs, 2) + (res.penalty === '+2' ? '+' : '');
  return `<span class="mono">${str}</span>${res.suspicious ? ' <span title="Nghi vấn < 2.5s" style="color:var(--amber);">⚠</span>' : ''}`;
}

export default {
  async mount(el, params = {}) {
    const roomId = params.id;
    let roomData = null;
    let resultsList = [];
    let chatList = [];
    let friendsCache = [];
    let settleResult = null;
    let localStream = null;
    let remotePeers = [];
    let rtcStatus = 'Nhấn "Bật Handcam/Mic" để kết nối video P2P.';
    let shellMounted = false;

    // Trạng thái Timer tích hợp trong phòng
    let timerState = 'idle'; // 'idle' | 'holding' | 'ready' | 'running'
    let holdTimeout = null;
    let runStartPerf = 0;
    let rafId = null;
    let lastLocalTimeMs = null;

    function stopTimerLoop() {
      if (holdTimeout) { clearTimeout(holdTimeout); holdTimeout = null; }
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    }

    function updateTimerReadout(text, stateClass) {
      const rEl = el.querySelector('#roomTimerReadout');
      if (!rEl) return;
      rEl.textContent = text;
      rEl.className = `timer-readout ${stateClass}`;
    }

    function canRunTimerNow() {
      const me = getCurrentUser();
      if (!me || !roomData || roomData.status !== 'playing') return false;
      const already = resultsList.some((r) => Number(r.round) === Number(roomData.round) && r.uid === me.uid);
      return !already;
    }

    function beginHold() {
      if (timerState !== 'idle' || !canRunTimerNow()) return;
      timerState = 'holding';
      updateTimerReadout('0.00', 'holding');
      holdTimeout = setTimeout(() => {
        if (timerState === 'holding') {
          timerState = 'ready';
          updateTimerReadout('0.00', 'ready');
          playClick(true);
        }
      }, 300);
    }

    function releaseHold() {
      if (timerState === 'holding') {
        clearTimeout(holdTimeout);
        holdTimeout = null;
        timerState = 'idle';
        updateTimerReadout(lastLocalTimeMs !== null ? formatTime(lastLocalTimeMs, 2) : '0.00', 'idle');
      } else if (timerState === 'ready') {
        timerState = 'running';
        runStartPerf = performance.now();
        playClick(true);
        const tick = () => {
          if (timerState !== 'running') return;
          const elapsed = performance.now() - runStartPerf;
          updateTimerReadout(formatTime(elapsed, 2), 'running');
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      }
    }

    async function stopRunningTimer() {
      if (timerState !== 'running') return;
      const elapsed = Math.max(10, Math.round(performance.now() - runStartPerf));
      timerState = 'idle';
      stopTimerLoop();
      lastLocalTimeMs = elapsed;
      updateTimerReadout(formatTime(elapsed, 2), 'idle');
      playClick(false);

      const evId = roomData?.event || '333';
      const suspicious = (evId === '333' || evId === '333oh') && elapsed < 2500;
      if (suspicious) {
        toast('⚠ Cảnh báo: Thời gian < 2.5s được gắn cờ nghi vấn!', 'warn', 3500);
      }
      try {
        await submitRoundResult(roomId, roomData.round, {
          time: elapsed,
          penalty: 'OK',
          effectiveMs: elapsed,
          suspicious
        });
      } catch (err) {
        toast(err.message || 'Không gửi được kết quả', 'error');
      }
    }

    function onKeyDown(e) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (timerState === 'running') {
        e.preventDefault();
        stopRunningTimer();
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        if (canRunTimerNow()) {
          e.preventDefault();
          beginHold();
        }
      }
    }

    function onKeyUp(e) {
      if (e.code === 'Space') {
        if (timerState === 'holding' || timerState === 'ready') {
          e.preventDefault();
          releaseHold();
        }
      }
    }

    function renderVideoGrid() {
      const grid = el.querySelector('#roomVideoGrid');
      const statusEl = el.querySelector('#rtcStatusLabel');
      const ctrlBar = el.querySelector('#rtcCtrlBar');
      if (!grid) return;

      if (statusEl) statusEl.textContent = rtcStatus;
      const rtcState = rtc ? rtc.getState() : { started: false, micEnabled: true, camEnabled: true, speakerMuted: false };

      if (ctrlBar) {
        ctrlBar.innerHTML = !rtcState.started ? `
          <button type="button" class="btn btn-primary btn-sm" id="rtcStartBtn">📹 Bật Handcam / Mic</button>
        ` : `
          <button type="button" class="btn btn-sm ${rtcState.micEnabled ? '' : 'btn-danger'}" id="rtcMicBtn">${rtcState.micEnabled ? '🎙 Mic Bật' : '🔇 Mic Tắt'}</button>
          <button type="button" class="btn btn-sm ${rtcState.camEnabled ? '' : 'btn-danger'}" id="rtcCamBtn">${rtcState.camEnabled ? '📷 Cam Bật' : '🚫 Cam Tắt'}</button>
          <button type="button" class="btn btn-sm" id="rtcSwitchBtn">🔄 Đổi Cam</button>
          <button type="button" class="btn btn-sm ${rtcState.speakerMuted ? 'btn-danger' : ''}" id="rtcSpkBtn">${rtcState.speakerMuted ? '🔕 Loa Tắt' : '🔊 Loa Bật'}</button>
        `;

        ctrlBar.querySelector('#rtcStartBtn')?.addEventListener('click', () => rtc?.start());
        ctrlBar.querySelector('#rtcMicBtn')?.addEventListener('click', () => { rtc?.toggleMic(); renderVideoGrid(); });
        ctrlBar.querySelector('#rtcCamBtn')?.addEventListener('click', () => { rtc?.toggleCam(); renderVideoGrid(); });
        ctrlBar.querySelector('#rtcSwitchBtn')?.addEventListener('click', () => rtc?.switchCamera());
        ctrlBar.querySelector('#rtcSpkBtn')?.addEventListener('click', () => { rtc?.toggleSpeaker(); renderVideoGrid(); });
      }

      const me = getCurrentUser();
      const meta = roomData?.playerMeta || {};
      const tiles = [];

      if (localStream || rtcState.started) {
        tiles.push({
          key: 'local',
          label: `${meta[me?.uid]?.displayName || me?.displayName || 'Bạn'} (Bạn)`,
          stream: localStream,
          muted: true
        });
      }
      for (const p of remotePeers) {
        tiles.push({
          key: p.uid,
          label: meta[p.uid]?.displayName || 'Đối thủ',
          stream: p.stream,
          muted: p.muted
        });
      }

      if (tiles.length === 0) {
        grid.innerHTML = `<p class="muted" style="margin:0; font-size:0.84rem;">Chưa có luồng video nào được bật.</p>`;
        return;
      }

      grid.innerHTML = tiles.map((t) => `
        <div style="position:relative; border-radius:10px; overflow:hidden; border:1px solid var(--border); background:#05080f; aspect-ratio:4/3;">
          <video data-peer-video="${escapeHtml(t.key)}" autoplay playsinline ${t.muted ? 'muted' : ''} style="width:100%; height:100%; object-fit:cover; display:block;"></video>
          <div style="position:absolute; left:6px; bottom:6px; padding:2px 8px; border-radius:999px; background:rgba(0,0,0,0.68); font-size:0.74rem; font-weight:700;">
            ${escapeHtml(t.label)}
          </div>
        </div>
      `).join('');

      tiles.forEach((t) => {
        const v = grid.querySelector(`video[data-peer-video="${CSS.escape(t.key)}"]`);
        if (v && t.stream && v.srcObject !== t.stream) {
          v.srcObject = t.stream;
        }
        if (v) v.muted = Boolean(t.muted);
      });
    }

    function renderChatMessages() {
      const box = el.querySelector('#roomChatMessages');
      if (!box) return;
      const me = getCurrentUser();
      if (chatList.length === 0) {
        box.innerHTML = `<p class="muted" style="margin:auto; font-size:0.84rem;">Chưa có tin nhắn phòng.</p>`;
        return;
      }
      box.innerHTML = chatList.map((m) => {
        const isMe = me && m.uid === me.uid;
        return `
          <div style="font-size:0.84rem; line-height:1.35;">
            <strong style="color:${isMe ? 'var(--accent)' : 'var(--accent-2)'};">${escapeHtml(m.displayName || 'Cuber')}:</strong>
            <span>${escapeHtml(m.text)}</span>
          </div>
        `;
      }).join('');
      box.scrollTop = box.scrollHeight;
    }

    function openInviteFriendModal() {
      if (!roomData) return;
      const body = document.createElement('div');
      body.style.cssText = 'display:flex; flex-direction:column; gap:8px;';
      if (friendsCache.length === 0) {
        body.innerHTML = `
          <p class="muted">Bạn chưa có bạn bè nào trong danh sách. Bạn có thể chia sẻ mã mời phòng <strong class="mono">${escapeHtml(roomData.code)}</strong>.</p>
          <a class="btn btn-primary" href="#/invite?code=${encodeURIComponent(roomData.code)}">📲 Mở trang QR / Mã mời</a>
        `;
      } else {
        body.innerHTML = friendsCache.map((f) => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-radius:9px; border:1px solid var(--border);">
            <strong>${escapeHtml(f.displayName)}</strong>
            <button type="button" class="btn btn-sm btn-primary" data-send-inv="${escapeHtml(f.uid)}">Mời vào phòng</button>
          </div>
        `).join('');
      }
      const modal = showModal({ title: '📩 Mời bạn bè vào phòng', body, size: 'sm' });
      body.querySelectorAll('[data-send-inv]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            await sendRoomInvite({
              toUid: btn.dataset.sendInv,
              roomId: roomData.id,
              roomCode: roomData.code,
              event: roomData.event
            });
            btn.textContent = '✓ Đã mời';
            toast('Đã gửi lời mời!', 'success');
          } catch (err) {
            toast(err.message || 'Lỗi gửi lời mời', 'error');
            btn.disabled = false;
          }
        });
      });
    }

    function ensureShell() {
      if (shellMounted) return;
      shellMounted = true;
      el.innerHTML = `
        <div id="roomHeaderBox"></div>
        <div class="grid-2" style="grid-template-columns: 1.45fr 1fr; align-items:start;">
          <div>
            <div id="roomMatchArea"></div>
            <div id="roomScoreboardArea"></div>
          </div>
          <div>
            <div class="card">
              <div class="card-title-row">
                <h3>📹 Handcam / Facecam (WebRTC)</h3>
                <div id="rtcCtrlBar" style="display:flex; gap:6px; flex-wrap:wrap;"></div>
              </div>
              <div id="rtcStatusLabel" class="muted" style="font-size:0.8rem; margin-bottom:8px;"></div>
              <div id="roomVideoGrid" class="grid-2" style="gap:8px;"></div>
            </div>
            <div class="card">
              <div class="card-title-row">
                <h3>💬 Chat phòng</h3>
              </div>
              <div id="roomChatMessages" style="height:210px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; padding:10px; border-radius:10px; border:1px solid var(--border); background:rgba(0,0,0,0.22); margin-bottom:10px;"></div>
              <form id="roomChatForm" style="display:flex; gap:8px;">
                <input class="input" id="roomChatInput" maxlength="300" placeholder="Nhắn trong phòng..." autocomplete="off">
                <button type="submit" class="btn btn-primary">Gửi</button>
              </form>
            </div>
          </div>
        </div>
      `;

      el.querySelector('#roomChatForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const inp = el.querySelector('#roomChatInput');
        const txt = inp.value.trim();
        if (!txt) return;
        inp.value = '';
        await sendRoomChat(roomId, txt);
      });
      renderVideoGrid();
    }

    async function renderRoomSections() {
      const me = getCurrentUser();
      if (!me || !roomData) return;
      ensureShell();

      const headerBox = el.querySelector('#roomHeaderBox');
      const matchArea = el.querySelector('#roomMatchArea');
      const scoreArea = el.querySelector('#roomScoreboardArea');
      const ev = getEvent(roomData.event || '333');
      const meta = roomData.playerMeta || {};
      const players = roomData.players || [];
      const myMeta = meta[me.uid] || {};
      const isHost = roomData.hostUid === me.uid;
      const outcome = computeMatchOutcome(roomData, resultsList);

      // Header
      headerBox.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <div>
              <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <h2 style="margin:0;">${escapeHtml(roomData.name || 'Phòng đấu')}</h2>
                <span class="mono badge badge-accent" id="roomCodeBadge" style="cursor:pointer;" title="Nhấn để chép mã">${escapeHtml(roomData.code || '')}</span>
                <span class="badge">${escapeHtml(ev.name)}</span>
                <span class="badge">${escapeHtml((roomData.mode || '1v1').toUpperCase())} • ${escapeHtml((roomData.format || 'bo5').toUpperCase())}</span>
                <span class="badge ${roomData.ranked ? 'badge-warn' : ''}">${roomData.ranked ? 'Ranked' : 'Giao hữu'}</span>
              </div>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn btn-sm" id="roomCopyInviteBtn">🔗 Chép link mời</button>
              <a class="btn btn-sm" href="#/invite?code=${encodeURIComponent(roomData.code || '')}">📲 QR</a>
              <button type="button" class="btn btn-sm" id="roomInviteFriendBtn">📩 Mời bạn</button>
              <button type="button" class="btn btn-sm btn-danger" id="roomLeaveBtn">🚪 Rời phòng</button>
            </div>
          </div>
        </div>
      `;

      headerBox.querySelector('#roomCodeBadge')?.addEventListener('click', (e) => {
        copyToClipboard(roomData.code || '', e.currentTarget);
      });
      headerBox.querySelector('#roomCopyInviteBtn')?.addEventListener('click', (e) => {
        const link = `${window.location.origin}${window.location.pathname}#/join/${roomData.code}`;
        copyToClipboard(link, e.currentTarget);
      });
      headerBox.querySelector('#roomInviteFriendBtn')?.addEventListener('click', openInviteFriendModal);
      headerBox.querySelector('#roomLeaveBtn')?.addEventListener('click', async () => {
        await leaveRoom(roomId);
        navigate('/arena');
      });

      // Khu vực trận đấu theo trạng thái
      if (roomData.status === 'waiting') {
        const allReady = players.length >= 2 && players.every((uid) => meta[uid]?.ready);
        if (allReady && isHost) {
          startMatch(roomId).catch(() => {});
        }

        matchArea.innerHTML = `
          <div class="card">
            <div class="card-title-row">
              <h3>⏳ Phòng chờ (${players.length}/${roomData.maxPlayers || 2})</h3>
              <span class="badge badge-pass">Cần tối thiểu 2 người sẵn sàng</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
              ${players.map((uid) => {
                const pm = meta[uid] || {};
                return `
                  <div style="display:flex; justify-content:space-between; align-items:center; padding:9px 12px; border-radius:10px; border:1px solid var(--border); background:rgba(0,0,0,0.22);">
                    <div>
                      <strong>${escapeHtml(pm.displayName || 'Cuber')}</strong>
                      ${uid === roomData.hostUid ? '<span class="badge badge-warn" style="margin-left:6px;">Chủ phòng</span>' : ''}
                      ${roomData.mode === '2v2' ? `<span class="badge badge-accent" style="margin-left:6px;">Đội ${escapeHtml(pm.team || 'A')}</span>` : ''}
                      <span class="muted" style="font-size:0.8rem; margin-left:6px;">ELO ${pm.elo ?? 1000}</span>
                    </div>
                    <span class="badge ${pm.ready ? 'badge-pass' : ''}">${pm.ready ? '✓ Sẵn sàng' : 'Chưa sẵn sàng'}</span>
                  </div>
                `;
              }).join('')}
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn ${myMeta.ready ? 'btn-danger' : 'btn-primary'} btn-lg" id="roomReadyBtn">
                ${myMeta.ready ? 'Huỷ sẵn sàng' : '✓ Sẵn sàng'}
              </button>
              ${roomData.mode === '2v2' ? `
                <button type="button" class="btn" id="roomSwitchTeamBtn">🔄 Đổi đội (${myMeta.team === 'B' ? 'sang Đội A' : 'sang Đội B'})</button>
              ` : ''}
              ${isHost && players.length >= 2 ? `
                <button type="button" class="btn btn-gold" id="roomHostStartBtn">▶ Bắt đầu trận đấu</button>
              ` : ''}
            </div>
          </div>
        `;

        matchArea.querySelector('#roomReadyBtn')?.addEventListener('click', () => {
          setPlayerReady(roomId, !myMeta.ready);
        });
        matchArea.querySelector('#roomSwitchTeamBtn')?.addEventListener('click', () => {
          switchPlayerTeam(roomId, myMeta.team === 'B' ? 'A' : 'B');
        });
        matchArea.querySelector('#roomHostStartBtn')?.addEventListener('click', () => {
          startMatch(roomId);
        });
      } else if (roomData.status === 'playing') {
        const curRound = Number(roomData.round || 1);
        const scramble = (roomData.scrambles || [])[curRound - 1] || 'Đang tải scramble...';
        const myRoundRes = resultsList.find((r) => Number(r.round) === curRound && r.uid === me.uid);

        // Kiểm tra host chuyển ván nếu tất cả đã nộp
        advanceRoundOrFinishIfHost(roomData, resultsList).catch(() => {});

        matchArea.innerHTML = `
          <div class="card timer-center-card" style="min-height:360px;">
            <div style="width:100%; display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
              <span class="badge badge-accent">Ván ${curRound} / ${roomData.totalRounds || 5}</span>
              <span class="muted" style="font-size:0.82rem;">Scramble chung toàn phòng</span>
            </div>
            <div class="scramble-box">
              <div class="scramble-text">${escapeHtml(scramble)}</div>
            </div>

            <div id="roomTimerReadout" class="timer-readout ${timerState}" style="margin:18px 0;">
              ${myRoundRes ? formatResultCell(myRoundRes).replace(/<[^>]+>/g, '') : '0.00'}
            </div>

            <div style="width:100%; display:flex; flex-direction:column; align-items:center; gap:10px;">
              ${myRoundRes ? `
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; justify-content:center;">
                  <span class="badge badge-pass">✓ Đã nộp kết quả ván ${curRound} — Đang chờ đối thủ...</span>
                  ${!myRoundRes.dnf && myRoundRes.penalty === 'OK' ? `<button type="button" class="btn btn-sm" id="resPlus2Btn">+2s</button>` : ''}
                  ${!myRoundRes.dnf ? `<button type="button" class="btn btn-sm btn-danger" id="resDnfBtn">DNF</button>` : ''}
                </div>
              ` : `
                <button type="button" class="btn btn-primary btn-lg" id="roomHoldPad" style="min-width:240px; touch-action:none;">
                  ⏱ Giữ phím Space (hoặc giữ nút này) để giải
                </button>
                <div style="display:flex; gap:8px; align-items:center;">
                  <button type="button" class="btn btn-sm btn-danger" id="quickDnfBtn">Báo DNF ván này</button>
                </div>
              `}
            </div>
          </div>
        `;

        const pad = matchArea.querySelector('#roomHoldPad');
        if (pad) {
          pad.addEventListener('pointerdown', (ev) => {
            ev.preventDefault();
            if (timerState === 'running') stopRunningTimer();
            else beginHold();
          });
          pad.addEventListener('pointerup', (ev) => {
            ev.preventDefault();
            releaseHold();
          });
          pad.addEventListener('pointercancel', () => {
            if (timerState === 'holding' || timerState === 'ready') {
              timerState = 'idle';
              stopTimerLoop();
              updateTimerReadout('0.00', 'idle');
            }
          });
        }

        matchArea.querySelector('#quickDnfBtn')?.addEventListener('click', () => {
          submitRoundResult(roomId, curRound, { time: 0, penalty: 'DNF', effectiveMs: Infinity, suspicious: false });
        });

        matchArea.querySelector('#resPlus2Btn')?.addEventListener('click', () => {
          if (!myRoundRes) return;
          const nextEff = (Number(myRoundRes.time) || 0) + 2000;
          submitRoundResult(roomId, curRound, {
            time: myRoundRes.time,
            penalty: '+2',
            effectiveMs: nextEff,
            suspicious: myRoundRes.suspicious
          });
        });

        matchArea.querySelector('#resDnfBtn')?.addEventListener('click', () => {
          if (!myRoundRes) return;
          submitRoundResult(roomId, curRound, {
            time: myRoundRes.time,
            penalty: 'DNF',
            effectiveMs: Infinity,
            suspicious: false
          });
        });
      } else if (roomData.status === 'finished') {
        if (!settleResult) {
          settleMyMatchStats(roomData, outcome).then((res) => {
            if (res) {
              settleResult = res;
              renderRoomSections();
            }
          }).catch(() => {});
        }
        const iWon = (outcome.winnerUids || []).includes(me.uid);
        const winnerNames = (outcome.winnerUids || []).map((u) => meta[u]?.displayName || 'Cuber').join(' & ');

        matchArea.innerHTML = `
          <div class="card" style="border-color:${iWon ? 'var(--green)' : 'var(--border)'};">
            <div class="card-title-row">
              <h2>🏁 Trận đấu kết thúc!</h2>
              <span class="badge ${outcome.isDraw ? 'badge-warn' : iWon ? 'badge-pass' : 'badge-fail'}">
                ${outcome.isDraw ? 'HOÀ' : iWon ? 'CHIẾN THẮNG 🏆' : 'THẤT BẠI'}
              </span>
            </div>
            <p style="font-size:1.05rem; margin-top:0;">
              ${outcome.isDraw ? 'Hai bên hoà nhau sau loạt trận cân tài cân sức!' : `Người chiến thắng: <strong>${escapeHtml(winnerNames)}</strong>`}
            </p>
            ${settleResult ? `
              <div class="stat-tiles" style="grid-template-columns:repeat(3, 1fr); margin-bottom:14px;">
                <div class="stat-tile">
                  <div class="stat-tile-label">Thay đổi ELO</div>
                  <div class="stat-tile-val" style="color:${settleResult.eloDelta >= 0 ? 'var(--green)' : 'var(--red)'};">
                    ${settleResult.eloDelta >= 0 ? '+' : ''}${settleResult.eloDelta} (${settleResult.nextElo})
                  </div>
                </div>
                <div class="stat-tile">
                  <div class="stat-tile-label">Điểm Kiếm</div>
                  <div class="stat-tile-val">${settleResult.swordDelta >= 0 ? '+' : ''}${settleResult.swordDelta} (⚔ ${settleResult.nextSword})</div>
                </div>
                <div class="stat-tile">
                  <div class="stat-tile-label">Kinh nghiệm</div>
                  <div class="stat-tile-val" style="color:var(--accent);">+${settleResult.xpGain} XP</div>
                </div>
              </div>
            ` : ''}
            <a class="btn btn-primary" href="#/arena">🏟 Quay lại Sảnh Đấu Online</a>
          </div>
        `;
      }

      // Scoreboard
      scoreArea.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <h3>📊 Bảng điểm trực tiếp</h3>
            ${roomData.mode === '2v2' ? `
              <div style="display:flex; gap:8px;">
                <span class="badge badge-accent">Đội A: ${outcome.teamPoints.A}</span>
                <span class="badge badge-warn">Đội B: ${outcome.teamPoints.B}</span>
              </div>
            ` : ''}
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Ván</th>
                  ${players.map((uid) => `<th>${escapeHtml(meta[uid]?.displayName || 'Cuber')}${roomData.mode === '2v2' ? ` (${meta[uid]?.team || 'A'})` : ''}</th>`).join('')}
                  <th>Thắng ván</th>
                </tr>
              </thead>
              <tbody>
                ${outcome.roundSummaries.map((rs) => `
                  <tr>
                    <td class="mono"><strong>#${rs.round}</strong></td>
                    ${players.map((uid) => `<td>${formatResultCell(rs.resultsMap.get(uid))}</td>`).join('')}
                    <td><span class="badge">${escapeHtml(rs.winnerLabel)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
              ${roomData.mode !== '2v2' ? `
                <tfoot>
                  <tr>
                    <th>Tổng điểm</th>
                    ${players.map((uid) => `<th class="mono" style="color:var(--accent);">${outcome.playerPoints[uid] ?? 0}</th>`).join('')}
                    <th></th>
                  </tr>
                </tfoot>
              ` : ''}
            </table>
          </div>
        </div>
      `;
    }

    async function init() {
      if (roomUnsub) { roomUnsub(); roomUnsub = null; }
      if (friendsUnsub) { friendsUnsub(); friendsUnsub = null; }
      if (rtc) { await rtc.destroy(); rtc = null; }
      shellMounted = false;

      const fb = await ensureFirebase();
      if (!fb.configured || !fb.db) {
        el.innerHTML = getFirebaseErrorBannerHtml('Phòng đấu Online chưa kết nối Firebase', fb.error || '');
        return;
      }

      const me = getCurrentUser();
      if (!me) {
        el.innerHTML = `
          <div class="card">
            <h2>🔑 Cần đăng nhập</h2>
            <p class="muted">Hãy đăng nhập để tham gia phòng đấu trực tuyến này.</p>
            <button type="button" class="btn btn-primary" id="rmLoginBtn">Đăng nhập / Đăng ký</button>
          </div>
        `;
        el.querySelector('#rmLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
        return;
      }

      try {
        await joinRoom(roomId);
      } catch (err) {
        el.innerHTML = `
          <div class="card">
            <h2>Không thể vào phòng</h2>
            <p class="muted">${escapeHtml(err.message || 'Phòng không tồn tại hoặc đã đủ người.')}</p>
            <a class="btn btn-primary" href="#/arena">← Về Đấu Online</a>
          </div>
        `;
        return;
      }

      rtc = createRoomWebRTC({
        roomId,
        myUid: me.uid,
        onLocalStream: (stream) => {
          localStream = stream;
          renderVideoGrid();
        },
        onPeersChange: (peers) => {
          remotePeers = peers;
          renderVideoGrid();
        },
        onStatus: (st) => {
          rtcStatus = st;
          renderVideoGrid();
        }
      });

      friendsUnsub = await subscribeFriendsAndRequests(({ friends }) => {
        friendsCache = friends || [];
      }).catch(() => null);

      roomUnsub = await subscribeRoomBundle(roomId, {
        onRoom: (r) => {
          if (!r) {
            toast('Phòng đã bị đóng.', 'info');
            navigate('/arena');
            return;
          }
          roomData = r;
          renderRoomSections();
        },
        onResults: (res) => {
          resultsList = res;
          renderRoomSections();
        },
        onChat: (msgs) => {
          chatList = msgs;
          renderChatMessages();
        },
        onError: (err) => {
          toast(err.message || 'Lỗi kết nối phòng', 'error');
        }
      });
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    el._cleanupRoomKeys = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      stopTimerLoop();
    };

    if (authUnsub) authUnsub();
    authUnsub = subscribeAuth(() => init());
  },
  async unmount() {
    if (roomUnsub) { roomUnsub(); roomUnsub = null; }
    if (friendsUnsub) { friendsUnsub(); friendsUnsub = null; }
    if (authUnsub) { authUnsub(); authUnsub = null; }
    if (rtc) { await rtc.destroy(); rtc = null; }
    const app = document.getElementById('app');
    if (app?._cleanupRoomKeys) {
      app._cleanupRoomKeys();
      delete app._cleanupRoomKeys;
    }
  }
};
