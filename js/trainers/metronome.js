// Metronome TPS (WebAudio lookahead scheduler, 60–360 BPM, accent mỗi 4 nhịp)
export default {
  mount(el) {
    let bpm = 180;
    let accentBeat = true;
    let running = false;
    let beatCount = 0;
    let audioCtx = null;
    let timerId = null;
    let nextNoteTime = 0;

    el.innerHTML = `
      <div class="card" style="max-width:680px;margin:0 auto;">
        <div class="card-title-row">
          <div>
            <h3 style="margin:0;">Metronome TPS (Turn Per Second)</h3>
            <div class="muted" style="font-size:0.82rem;">Luyện nhịp tay đều đặn (60–360 BPM) để giữ lookahead mượt mà.</div>
          </div>
          <span id="metTpsBadge" class="badge badge-accent mono">3.00 TPS</span>
        </div>

        <div style="display:flex;flex-direction:column;align-items:center;gap:16px;padding:20px;border:1px solid var(--border);border-radius:14px;background:rgba(0,0,0,0.22);">
          <div style="display:flex;gap:12px;" id="metDots">
            ${[0, 1, 2, 3].map((i) => `
              <div data-dot="${i}" style="width:20px;height:20px;border-radius:50%;background:rgba(255,255,255,0.12);border:1px solid var(--border);transition:transform 0.06s, background 0.06s;"></div>
            `).join('')}
          </div>

          <div class="mono" style="font-size:3.2rem;font-weight:900;line-height:1;">
            <span id="metBpmText">180</span> <span style="font-size:1rem;color:var(--muted);">BPM</span>
          </div>

          <input id="metSlider" type="range" min="60" max="360" step="5" value="180" style="width:100%;max-width:420px;">

          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
            ${[120, 180, 240, 300, 360].map((v) => `
              <button type="button" class="btn btn-sm mono" data-preset="${v}">${v} BPM (${(v / 60).toFixed(0)} TPS)</button>
            `).join('')}
          </div>

          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="metAccentCb" checked> Nhấn nhịp đầu (accent mỗi 4 phách)
          </label>

          <button id="metToggleBtn" type="button" class="btn btn-primary btn-lg" style="min-width:180px;">▶ Bắt đầu</button>
        </div>
      </div>
    `;

    const bpmText = el.querySelector('#metBpmText');
    const tpsBadge = el.querySelector('#metTpsBadge');
    const slider = el.querySelector('#metSlider');
    const accentCb = el.querySelector('#metAccentCb');
    const toggleBtn = el.querySelector('#metToggleBtn');
    const dots = [...el.querySelectorAll('[data-dot]')];

    function updateLabels() {
      bpmText.textContent = String(bpm);
      slider.value = String(bpm);
      tpsBadge.textContent = `${(bpm / 60).toFixed(2)} TPS`;
    }

    function flashDot(idx, isAccent) {
      dots.forEach((d, i) => {
        if (i === idx) {
          d.style.background = isAccent ? 'var(--amber)' : 'var(--accent)';
          d.style.transform = 'scale(1.28)';
        } else {
          d.style.background = 'rgba(255,255,255,0.12)';
          d.style.transform = 'scale(1)';
        }
      });
    }

    function scheduleBeep(time, isAccent) {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = isAccent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isAccent ? 1120 : 720, time);
      gain.gain.setValueAtTime(isAccent ? 0.24 : 0.14, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(time);
      osc.stop(time + 0.05);
    }

    function scheduler() {
      if (!running || !audioCtx) return;
      const lookahead = 0.1;
      while (nextNoteTime < audioCtx.currentTime + lookahead) {
        const idx = beatCount % 4;
        const isAccent = accentBeat && idx === 0;
        scheduleBeep(nextNoteTime, isAccent);
        const delayMs = Math.max(0, (nextNoteTime - audioCtx.currentTime) * 1000);
        setTimeout(() => { if (running) flashDot(idx, isAccent); }, delayMs);
        nextNoteTime += 60 / bpm;
        beatCount++;
      }
    }

    function start() {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      running = true;
      beatCount = 0;
      nextNoteTime = audioCtx ? audioCtx.currentTime + 0.04 : 0;
      toggleBtn.textContent = '⏸ Dừng';
      toggleBtn.classList.remove('btn-primary');
      toggleBtn.classList.add('btn-danger');
      timerId = setInterval(scheduler, 25);
      scheduler();
    }

    function stop() {
      running = false;
      if (timerId) { clearInterval(timerId); timerId = null; }
      toggleBtn.textContent = '▶ Bắt đầu';
      toggleBtn.classList.remove('btn-danger');
      toggleBtn.classList.add('btn-primary');
      dots.forEach((d) => {
        d.style.background = 'rgba(255,255,255,0.12)';
        d.style.transform = 'scale(1)';
      });
    }

    slider.addEventListener('input', () => {
      bpm = Number(slider.value);
      updateLabels();
    });

    el.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bpm = Number(btn.getAttribute('data-preset'));
        updateLabels();
      });
    });

    accentCb.addEventListener('change', () => { accentBeat = accentCb.checked; });
    toggleBtn.addEventListener('click', () => {
      if (running) stop();
      else start();
    });

    updateLabels();

    this._cleanup = () => {
      stop();
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    };
  },

  unmount() {
    if (this._cleanup) {
      this._cleanup();
      this._cleanup = null;
    }
  }
};
