// Player 3D phát công thức với move pills, playback controls & stage cards
import { Cube } from './sim.js';
import { tokenizeAlg, invertAlg, countSTM, countETM } from './notation.js';
import { CubeView, MASK_PRESETS } from './cube3d.js';

export class AlgPlayer {
  constructor(container, opts = {}) {
    this.container = container;
    this.size = opts.size || 3;
    this.alg = opts.alg || '';
    this.setup = opts.setup !== undefined ? opts.setup : invertAlg(this.alg);
    this.stages = opts.stages || null;
    this.mask = opts.mask || 'full';
    this.speed = opts.speed || 1;
    this.tokens = tokenizeAlg(this.alg);
    this.cursor = 0;
    this.playing = false;
    this.playTimer = null;

    this._render();
    this.resetToSetup();
  }

  _render() {
    this.container.innerHTML = `
      <div class="cube3d-stage" data-el="stage">
        <div class="cube3d-hud">
          <select class="input" data-el="maskSel" style="width:auto;padding:4px 8px;font-size:0.78rem;">
            ${MASK_PRESETS.map((m) => `<option value="${m.id}" ${m.id === this.mask ? 'selected' : ''}>${m.name}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-sm" data-el="camBtn" title="Đặt lại góc nhìn">📷</button>
          <button type="button" class="btn btn-sm" data-el="fullBtn" title="Full 3D [H]">⛶</button>
        </div>
      </div>

      <div class="move-pills" data-el="pills"></div>

      <div class="player-controls">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm" data-el="first">|&lt;</button>
          <button type="button" class="btn btn-sm" data-el="prev">&lt;</button>
          <button type="button" class="btn btn-primary btn-sm" data-el="play">▶ Phát</button>
          <button type="button" class="btn btn-sm" data-el="next">&gt;</button>
          <button type="button" class="btn btn-sm" data-el="last">&gt;|</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;font-size:0.82rem;">
          <span class="muted">Tốc độ:</span>
          <input type="range" min="0.25" max="4" step="0.25" value="${this.speed}" data-el="speed" style="width:100px;">
          <span class="mono" data-el="speedVal">${this.speed}x</span>
          <span class="badge" data-el="stmBadge">STM: ${countSTM(this.alg)}</span>
          <span class="badge" data-el="etmBadge">ETM: ${countETM(this.alg)}</span>
        </div>
      </div>

      <div class="stage-cards ${this.stages && this.stages.length ? '' : 'hidden'}" data-el="stages"></div>
    `;

    this.stageEl = this.container.querySelector('[data-el="stage"]');
    this.pillsEl = this.container.querySelector('[data-el="pills"]');
    this.playBtn = this.container.querySelector('[data-el="play"]');
    this.stagesEl = this.container.querySelector('[data-el="stages"]');

    this.cubeView = new CubeView(this.stageEl, { size: this.size, mask: this.mask, interactive: true });

    this.container.querySelector('[data-el="maskSel"]').addEventListener('change', (e) => {
      this.mask = e.target.value;
      this.cubeView.setMask(this.mask);
    });
    this.container.querySelector('[data-el="camBtn"]').addEventListener('click', () => this.cubeView.resetCamera());
    this.container.querySelector('[data-el="fullBtn"]').addEventListener('click', () => {
      this.stageEl.classList.toggle('full-3d');
      this.cubeView.resize();
    });
    this.container.querySelector('[data-el="first"]').addEventListener('click', () => this.jumpTo(0));
    this.container.querySelector('[data-el="prev"]').addEventListener('click', () => this.stepBack());
    this.container.querySelector('[data-el="next"]').addEventListener('click', () => this.stepForward());
    this.container.querySelector('[data-el="last"]').addEventListener('click', () => this.jumpTo(this.tokens.length));
    this.playBtn.addEventListener('click', () => this.togglePlay());

    const speedInp = this.container.querySelector('[data-el="speed"]');
    const speedVal = this.container.querySelector('[data-el="speedVal"]');
    speedInp.addEventListener('input', () => {
      this.speed = Number(speedInp.value);
      speedVal.textContent = `${this.speed}x`;
    });

    this._renderPills();
    this._renderStages();
  }

  setSequence({ alg, setup, stages, size, mask }) {
    this.pause();
    if (size && size !== this.size) {
      this.size = size;
      this.cubeView.setSize(size);
    }
    if (mask) {
      this.mask = mask;
      this.cubeView.setMask(mask);
      const sel = this.container.querySelector('[data-el="maskSel"]');
      if (sel) sel.value = mask;
    }
    this.alg = alg || '';
    this.setup = setup !== undefined ? setup : invertAlg(this.alg);
    this.stages = stages || null;
    this.tokens = tokenizeAlg(this.alg);
    const stmEl = this.container.querySelector('[data-el="stmBadge"]');
    const etmEl = this.container.querySelector('[data-el="etmBadge"]');
    if (stmEl) stmEl.textContent = `STM: ${countSTM(this.alg)}`;
    if (etmEl) etmEl.textContent = `ETM: ${countETM(this.alg)}`;
    this._renderPills();
    this._renderStages();
    this.resetToSetup();
  }

  _renderPills() {
    this.pillsEl.innerHTML = '';
    const startPill = document.createElement('span');
    startPill.className = `move-pill ${this.cursor === 0 ? 'active' : ''}`;
    startPill.textContent = '0.Setup';
    startPill.addEventListener('click', () => this.jumpTo(0));
    this.pillsEl.appendChild(startPill);

    this.tokens.forEach((tok, idx) => {
      const p = document.createElement('span');
      const pos = idx + 1;
      p.className = 'move-pill' + (pos < this.cursor ? ' done' : '') + (pos === this.cursor ? ' active' : '');
      p.textContent = tok;
      p.addEventListener('click', () => this.jumpTo(pos));
      this.pillsEl.appendChild(p);
    });
  }

  _renderStages() {
    if (!this.stages || !this.stages.length) {
      this.stagesEl.classList.add('hidden');
      return;
    }
    this.stagesEl.classList.remove('hidden');
    this.stagesEl.innerHTML = '';
    let offset = 0;
    this.stages.forEach((st) => {
      const mvs = tokenizeAlg(st.moves || '');
      const startAt = offset;
      const endAt = offset + mvs.length;
      offset = endAt;
      const card = document.createElement('div');
      card.className = 'stage-card' + (this.cursor > startAt && this.cursor <= endAt ? ' active' : '');
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${st.name}</strong>
          <span class="badge">${mvs.length} moves</span>
        </div>
        <div class="mono muted" style="font-size:0.78rem;margin-top:4px;">${st.moves || '(skip)'}</div>
      `;
      card.addEventListener('click', () => this.jumpTo(startAt));
      this.stagesEl.appendChild(card);
    });
  }

  resetToSetup() {
    this.pause();
    this.cursor = 0;
    const base = new Cube(this.size).apply(this.setup || '');
    this.cubeView.setState(base);
    this._renderPills();
    this._renderStages();
  }

  jumpTo(idx) {
    this.pause();
    this.cursor = Math.max(0, Math.min(this.tokens.length, idx));
    const applied = this.tokens.slice(0, this.cursor).join(' ');
    const st = new Cube(this.size).apply(this.setup || '').apply(applied);
    this.cubeView.setState(st);
    this._renderPills();
    this._renderStages();
  }

  async stepForward() {
    if (this.cursor >= this.tokens.length) return;
    const mv = this.tokens[this.cursor];
    this.cursor++;
    this._renderPills();
    this._renderStages();
    await this.cubeView.queueMoves(mv, { speed: this.speed });
  }

  stepBack() {
    if (this.cursor <= 0) return;
    this.jumpTo(this.cursor - 1);
  }

  togglePlay() {
    if (this.playing) this.pause();
    else this.play();
  }

  async play() {
    if (this.cursor >= this.tokens.length) this.jumpTo(0);
    this.playing = true;
    this.playBtn.textContent = '⏸ Tạm dừng';
    while (this.playing && this.cursor < this.tokens.length) {
      await this.stepForward();
    }
    this.pause();
  }

  pause() {
    this.playing = false;
    if (this.playBtn) this.playBtn.textContent = '▶ Phát';
  }

  dispose() {
    this.pause();
    this.cubeView.dispose();
  }
}
