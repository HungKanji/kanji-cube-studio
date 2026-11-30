import { BOTS } from '../data/bots.js';
import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { bus } from '../core/bus.js';
import { formatTime, escapeHtml } from '../core/utils.js';
import { speak } from '../core/audio.js';
import { toast } from '../core/ui.js';
import { Cube } from '../cube/sim.js';
import { invertAlg, tokenizeAlg } from '../cube/notation.js';
import { CubeView } from '../cube/cube3d.js';
import { getScramble } from '../cube/scramble.js';
import { computeStats } from '../stats/stats.js';
import { TimerEngine } from '../timer/engine.js';
import { solveCFOP } from '../solver/cfop.js';
import { addSwordPoints } from '../gamify/xp.js';

const BOT_EVENTS = [
  { id: '333', name: '3×3×3', size: 3 },
  { id: '222', name: '2×2×2', size: 2 },
  { id: '444', name: '4×4×4', size: 4 },
  { id: '333oh', name: '3×3 OH', size: 3 },
  { id: 'pyram', name: 'Pyraminx', size: 3 }
];

let activeCleanup = null;

export default {
  async mount(el) {
    const allSolves = await db.getAll('solves');
    let selectedEvent = '333';
    let bestOf = 5;
    let selectedBotId = 'phonganh';
    let voiceEnabled = true;
    let webcamEnabled = false;

    function getBaselineMs(evId) {
      const evSolves = allSolves.filter((s) => s.event === evId);
      const st = computeStats(evSolves);
      if (st.ao12 && Number.isFinite(st.ao12)) return st.ao12;
      if (st.mean && Number.isFinite(st.mean)) return st.mean;
      return evId === '222' ? 6500 : evId === '444' ? 68000 : evId === 'pyram' ? 9500 : 18500;
    }

    function renderSetup() {
      if (activeCleanup) { activeCleanup(); activeCleanup = null; }
      const g = store.get().gamify || {};
      const baseline = getBaselineMs(selectedEvent);

      el.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <h2>Đấu tập Bot 3D</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <span class="badge badge-accent">Điểm đấu tập: ${g.aiPoints || 0}</span>
              <span class="badge">${g.aiWins || 0} Thắng • ${g.aiLosses || 0} Thua • Chuỗi ${g.aiStreak || 0}</span>
            </div>
          </div>

          <div class="grid-3" style="margin-bottom:14px;">
            <label>Môn thi đấu:
              <select id="botEvSel" class="input">
                ${BOT_EVENTS.map((e) => `<option value="${e.id}" ${e.id === selectedEvent ? 'selected' : ''}>${e.name}</option>`).join('')}
              </select>
            </label>
            <label>Thể thức:
              <select id="botBoSel" class="input">
                <option value="3" ${bestOf === 3 ? 'selected' : ''}>Best of 3 (BO3)</option>
                <option value="5" ${bestOf === 5 ? 'selected' : ''}>Best of 5 (BO5)</option>
                <option value="7" ${bestOf === 7 ? 'selected' : ''}>Best of 7 (BO7)</option>
              </select>
            </label>
            <div style="display:flex;flex-direction:column;justify-content:center;gap:6px;">
              <label><input id="botVoiceChk" type="checkbox" ${voiceEnabled ? 'checked' : ''}> Giọng đọc kiếm đạo (Rei / Hajime)</label>
              <label><input id="botCamChk" type="checkbox" ${webcamEnabled ? 'checked' : ''}> Bật Webcam &amp; nhận diện mặt</label>
            </div>
          </div>

          <div class="muted" style="font-size:0.84rem;margin-bottom:10px;">
            Tốc độ chuẩn của bạn (${selectedEvent}): <strong class="mono">${formatTime(baseline)}s</strong>. Chọn đối thủ đấu tập:
          </div>

          <div class="grid-3">
            ${BOTS.map((b) => {
              const target = baseline * b.multiplier;
              const active = b.id === selectedBotId;
              return `
                <div class="card" data-bot="${b.id}" style="margin:0;cursor:pointer;border-color:${active ? b.color : 'var(--border)'};background:${active ? 'rgba(0,229,163,0.08)' : 'rgba(0,0,0,0.22)'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong style="font-size:1.05rem;">${b.avatar} ${b.name}</strong>
                    <span class="badge mono" style="color:${b.color};">~${formatTime(target)}s</span>
                  </div>
                  <div style="font-size:0.8rem;color:var(--accent);margin:4px 0;">${b.title}</div>
                  <div class="muted" style="font-size:0.8rem;">${b.desc}</div>
                </div>
              `;
            }).join('')}
          </div>

          <div style="margin-top:14px;display:flex;justify-content:flex-end;">
            <button id="botStartMatchBtn" type="button" class="btn btn-primary btn-lg">⚔️ Vào sàn đấu tập</button>
          </div>
        </div>
      `;

      el.querySelector('#botEvSel').addEventListener('change', (e) => { selectedEvent = e.target.value; renderSetup(); });
      el.querySelector('#botBoSel').addEventListener('change', (e) => { bestOf = Number(e.target.value); });
      el.querySelector('#botVoiceChk').addEventListener('change', (e) => { voiceEnabled = e.target.checked; });
      el.querySelector('#botCamChk').addEventListener('change', (e) => { webcamEnabled = e.target.checked; });
      el.querySelectorAll('[data-bot]').forEach((c) => {
        c.addEventListener('click', () => { selectedBotId = c.getAttribute('data-bot'); renderSetup(); });
      });
      el.querySelector('#botStartMatchBtn').addEventListener('click', startMatch);
    }

    async function startMatch() {
      const bot = BOTS.find((b) => b.id === selectedBotId) || BOTS[0];
      const evMeta = BOT_EVENTS.find((e) => e.id === selectedEvent) || BOT_EVENTS[0];
      const baseline = getBaselineMs(selectedEvent);
      const roundsNeeded = Math.ceil(bestOf / 2);

      let userScore = 0;
      let botScore = 0;
      let roundNum = 1;
      let currentScramble = await getScramble(selectedEvent);
      let userFinishedRound = null;
      let botFinishedRound = null;
      let roundActive = false;
      let roundReady = false;
      let botTimerRaf = null;
      let botMoveTimeouts = [];
      let camStream = null;
      let faceInterval = null;
      let recognition = null;
      let botCubeView = null;
      let engine = null;
      const chatMsgs = [{ who: bot.name, text: bot.quotes.start[Math.floor(Math.random() * bot.quotes.start.length)] }];

      el.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <strong>Đấu tập ${evMeta.name} (BO${bestOf})</strong>
              <span id="botScorePill" class="badge badge-accent">Bạn 0 — 0 ${bot.name}</span>
              <span id="botRoundPill" class="badge">Hiệp 1</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button id="botReadyBtn" type="button" class="btn btn-gold btn-sm">🙇 Rei (chào) — Sẵn sàng</button>
              <button id="botExitBtn" type="button" class="btn btn-danger btn-sm">Rời sàn</button>
            </div>
          </div>

          <div class="scramble-box" style="margin-bottom:12px;">
            <div id="botScramText" class="scramble-text">${escapeHtml(currentScramble)}</div>
          </div>

          <div class="grid-2">
            <div class="card" id="botUserZone" style="margin:0;text-align:center;user-select:none;touch-action:manipulation;">
              <div class="card-title-row">
                <strong>Bạn (${escapeHtml(store.get().profile?.name || 'HùngKanji')})</strong>
                <span id="botFaceBadge" class="badge">${webcamEnabled ? '👤 Đang mở cam...' : 'Cam tắt'}</span>
              </div>
              <video id="botWebcam" class="${webcamEnabled ? '' : 'hidden'}" autoplay muted playsinline style="width:100%;max-height:170px;border-radius:10px;background:#000;object-fit:cover;margin-bottom:8px;"></video>
              <div id="botUserTimer" class="timer-readout idle" style="font-size:3.2rem;margin:10px 0;">0.00</div>
              <div class="muted" style="font-size:0.8rem;margin-bottom:10px;">Giữ Space (hoặc nhấn nút bên dưới) để bắt đầu &amp; dừng</div>
              <div style="display:flex;gap:8px;justify-content:center;">
                <button id="botManualGoBtn" type="button" class="btn btn-primary btn-sm">▶ Bắt đầu / Dừng hiệp</button>
              </div>
            </div>

            <div class="card" style="margin:0;text-align:center;">
              <div class="card-title-row">
                <strong>${bot.avatar} ${bot.name}</strong>
                <span id="botStatusBadge" class="badge">Chờ nghi thức Rei</span>
              </div>
              <div id="botCubeHost" class="cube3d-stage" style="height:220px;"></div>
              <div id="botAiTimer" class="timer-readout idle" style="font-size:2.6rem;margin:10px 0;">0.00</div>
            </div>
          </div>

          <div class="grid-2" style="margin-top:12px;">
            <div class="card" style="margin:0;">
              <h4 style="margin:0 0 8px;">Bảng điểm từng hiệp</h4>
              <div id="botRoundsLog" class="muted" style="font-size:0.85rem;">Chưa hoàn thành hiệp nào.</div>
            </div>
            <div class="card" style="margin:0;">
              <h4 style="margin:0 0 8px;">💬 Kênh chat</h4>
              <div id="botChatBox" style="max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;font-size:0.84rem;"></div>
            </div>
          </div>
        </div>
      `;

      const scorePill = el.querySelector('#botScorePill');
      const roundPill = el.querySelector('#botRoundPill');
      const scramEl = el.querySelector('#botScramText');
      const userTimerEl = el.querySelector('#botUserTimer');
      const botTimerEl = el.querySelector('#botAiTimer');
      const botStatusEl = el.querySelector('#botStatusBadge');
      const roundsLogEl = el.querySelector('#botRoundsLog');
      const chatBoxEl = el.querySelector('#botChatBox');
      const faceBadgeEl = el.querySelector('#botFaceBadge');
      const manualBtn = el.querySelector('#botManualGoBtn');
      const readyBtn = el.querySelector('#botReadyBtn');
      const roundHistory = [];

      function renderChat() {
        chatBoxEl.innerHTML = chatMsgs.map((m) => `<div><strong>${escapeHtml(m.who)}:</strong> ${escapeHtml(m.text)}</div>`).join('');
        chatBoxEl.scrollTop = chatBoxEl.scrollHeight;
      }
      renderChat();

      function clearBotTimers() {
        if (botTimerRaf) { cancelAnimationFrame(botTimerRaf); botTimerRaf = null; }
        while (botMoveTimeouts.length) clearTimeout(botMoveTimeouts.pop());
      }

      botCubeView = new CubeView(el.querySelector('#botCubeHost'), { size: evMeta.size, interactive: false });
      function setupBotCubeForScramble() {
        if (evMeta.id === 'pyram') botCubeView.reset();
        else botCubeView.setState(new Cube(evMeta.size).apply(currentScramble));
      }
      setupBotCubeForScramble();

      if (webcamEnabled && navigator.mediaDevices?.getUserMedia) {
        try {
          camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          const vid = el.querySelector('#botWebcam');
          vid.srcObject = camStream;
          if ('FaceDetector' in window) {
            const fd = new window.FaceDetector({ fastMode: true });
            faceInterval = setInterval(async () => {
              try {
                const faces = await fd.detect(vid);
                faceBadgeEl.textContent = faces.length ? '👤 Mặt: OK' : '👤 Không thấy mặt';
                faceBadgeEl.className = `badge ${faces.length ? 'badge-pass' : 'badge-warn'}`;
              } catch {}
            }, 900);
          } else {
            faceBadgeEl.textContent = '📹 Cam đang bật';
          }
        } catch {
          faceBadgeEl.textContent = 'Không mở được cam';
        }
      }

      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        try {
          recognition = new SR();
          recognition.lang = 'vi-VN';
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (ev) => {
            const txt = Array.from(ev.results).map((r) => r[0].transcript).join(' ').toLowerCase();
            if (!roundReady && (txt.includes('sẵn sàng') || txt.includes('rei'))) {
              triggerReady();
            }
          };
          recognition.start();
        } catch {}
      }

      function triggerReady() {
        if (roundReady) return;
        roundReady = true;
        readyBtn.textContent = '🙇 Đã Rei';
        readyBtn.disabled = true;
        botStatusEl.textContent = 'Đã chào Rei — chờ Hajime!';
        if (voiceEnabled) speak('Rei');
      }
      readyBtn.addEventListener('click', triggerReady);

      function startBotSolve() {
        if (roundActive) return;
        roundActive = true;
        roundReady = true;
        userFinishedRound = null;
        botFinishedRound = null;
        botStatusEl.textContent = 'Hajime! Đang giải...';
        if (voiceEnabled) speak('Hajime!');

        const variance = bot.variance || 0.06;
        const jitter = (1 - variance) + Math.random() * (variance * 2);
        const userLeading = userScore > botScore;
        const comebackFactor = (userLeading && bot.comebackBoost) ? bot.comebackBoost : 1.0;
        const targetMs = Math.max(1200, Math.round(baseline * bot.multiplier * comebackFactor * jitter));

        let moves = [];
        if (evMeta.id === '333' || evMeta.id === '333oh') {
          try {
            const st = new Cube(3).apply(currentScramble);
            const cfop = solveCFOP(st);
            moves = tokenizeAlg(cfop.stages.map((s) => s.moves).join(' '));
          } catch {
            moves = tokenizeAlg(invertAlg(currentScramble));
          }
        } else if (evMeta.id !== 'pyram') {
          moves = tokenizeAlg(invertAlg(currentScramble));
        }

        const startT = performance.now();
        if (moves.length > 0) {
          const stepMs = targetMs / moves.length;
          const animSpeed = Math.max(0.5, Math.min(4, 180 / stepMs));
          moves.forEach((mv, idx) => {
            const tid = setTimeout(() => {
              botCubeView?.queueMoves(mv, { speed: animSpeed });
            }, Math.round(idx * stepMs));
            botMoveTimeouts.push(tid);
          });
        }

        function tickBot() {
          const elapsed = performance.now() - startT;
          if (elapsed >= targetMs) {
            botTimerEl.textContent = formatTime(targetMs);
            botFinishedRound = targetMs;
            botStatusEl.textContent = `Xong: ${formatTime(targetMs)}s`;
            botTimerRaf = null;
            checkRoundComplete();
            return;
          }
          botTimerEl.textContent = formatTime(elapsed);
          botTimerRaf = requestAnimationFrame(tickBot);
        }
        botTimerRaf = requestAnimationFrame(tickBot);
      }

      async function checkRoundComplete() {
        if (userFinishedRound === null || botFinishedRound === null) return;
        roundActive = false;
        const userWon = userFinishedRound < botFinishedRound;
        if (userWon) userScore++;
        else botScore++;

        roundHistory.push({ round: roundNum, user: userFinishedRound, bot: botFinishedRound, userWon });
        scorePill.textContent = `Bạn ${userScore} — ${botScore} ${bot.name}`;
        roundsLogEl.innerHTML = roundHistory.map((r) => `
          <div>Hiệp ${r.round}: Bạn <strong class="mono">${formatTime(r.user)}s</strong> vs ${bot.name} <strong class="mono">${formatTime(r.bot)}s</strong> — <strong>${r.userWon ? 'Thắng' : 'Thua'}</strong></div>
        `).join('');

        const qPool = userWon ? bot.quotes.lose : bot.quotes.win;
        chatMsgs.push({ who: bot.name, text: qPool[Math.floor(Math.random() * qPool.length)] });
        renderChat();

        if (userScore >= roundsNeeded || botScore >= roundsNeeded) {
          await finishMatch(userScore > botScore);
          return;
        }

        if (voiceEnabled) speak(userWon ? 'Bạn thắng hiệp này' : `${bot.name} thắng hiệp này`);
        roundNum++;
        roundPill.textContent = `Hiệp ${roundNum}`;
        roundReady = false;
        readyBtn.disabled = false;
        readyBtn.textContent = '🙇 Rei (chào) — Sẵn sàng';
        currentScramble = await getScramble(selectedEvent);
        scramEl.textContent = currentScramble;
        setupBotCubeForScramble();
        botStatusEl.textContent = 'Chờ nghi thức Rei';
      }

      async function finishMatch(won) {
        if (voiceEnabled) speak('Soremade!');
        const g = store.get().gamify || {};
        const nextStreak = won ? (g.aiStreak || 0) + 1 : 0;
        store.update({
          gamify: {
            aiPoints: (g.aiPoints || 0) + (won ? 10 : 2),
            aiWins: (g.aiWins || 0) + (won ? 1 : 0),
            aiLosses: (g.aiLosses || 0) + (won ? 0 : 1),
            aiStreak: nextStreak,
            aiBestStreak: Math.max(g.aiBestStreak || 0, nextStreak)
          }
        });
        if (won) addSwordPoints(2);

        const prevHist = (await db.getKV('matchHistory', [])) || [];
        prevHist.push({ type: 'bot', botId: bot.id, event: selectedEvent, result: won ? 'win' : 'loss', date: Date.now() });
        await db.setKV('matchHistory', prevHist);
        bus.emit('bot:finished', { won, botId: bot.id });

        toast(won ? `⛩️ Soremade! Bạn thắng ${bot.name} (${userScore}-${botScore})! +2 ⚔ Điểm Kiếm` : `🗡️ Soremade! ${bot.name} thắng (${userScore}-${botScore})`, won ? 'success' : 'info', 4000);
        botStatusEl.textContent = won ? 'Soremade — Bạn thắng!' : `Soremade — ${bot.name} thắng`;
        manualBtn.disabled = true;
      }

      engine = new TimerEngine({
        touchTargetEl: el.querySelector('#botUserZone'),
        eventHasInspection: false,
        onStateChange: (st) => {
          userTimerEl.className = `timer-readout ${st}`;
          if (st === 'running') startBotSolve();
        },
        onDisplay: (txt, st) => {
          userTimerEl.textContent = txt;
          userTimerEl.className = `timer-readout ${st}`;
        },
        onStop: ({ time, penalty }) => {
          userFinishedRound = penalty === 'DNF' ? Infinity : time + (penalty === '+2' ? 2000 : 0);
          checkRoundComplete();
        }
      });

      manualBtn.addEventListener('click', () => {
        if (engine.state === 'running') {
          const stopped = engine.stopFromExternal();
          if (stopped) {
            userFinishedRound = stopped.time;
            checkRoundComplete();
          }
        } else if (userScore < roundsNeeded && botScore < roundsNeeded) {
          engine.startFromExternal();
        }
      });

      activeCleanup = () => {
        clearBotTimers();
        if (faceInterval) clearInterval(faceInterval);
        if (camStream) camStream.getTracks().forEach((t) => t.stop());
        if (recognition) { try { recognition.stop(); } catch {} }
        if (engine) engine.dispose();
        if (botCubeView) botCubeView.dispose();
      };

      el.querySelector('#botExitBtn').addEventListener('click', renderSetup);
    }

    renderSetup();
  },
  unmount() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  }
};
