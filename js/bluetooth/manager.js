import { bus } from '../core/bus.js';
import { store } from '../core/store.js';
import { showModal, toast } from '../core/ui.js';
import { escapeHtml, formatTime } from '../core/utils.js';
import { Cube } from '../cube/sim.js';
import {
  BleEventAdapter,
  GAN_TIMER_SERVICE_UUID,
  GanCubeAdapter,
  GanTimerAdapter
} from './gan.js';
import { GiikerCubeAdapter } from './giiker.js';
import { GoCubeAdapter } from './gocube.js';
import { QiyiCubeAdapter } from './qiyi.js';
import { MoyuCubeAdapter } from './moyu.js';
import {
  QIYI_TIMER_SERVICE_UUID,
  QiyiTimerAdapter
} from './qiyi-timer.js';

/**
 * Adapter tự động nhận diện cả GAN Smart Timer / GAN Halo lẫn QiYi Smart Timer / QY-Adapter
 * chỉ trong 1 lần mở danh sách chọn thiết bị Bluetooth của trình duyệt.
 */
class AutoSmartTimerAdapter extends BleEventAdapter {
  constructor() {
    super();
    this._inner = null;
    this._unsubs = [];
  }

  async connect(opts = {}) {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'GAN' },
        { namePrefix: 'gan' },
        { namePrefix: 'Gan' },
        { namePrefix: 'QY-Timer' },
        { namePrefix: 'QY-Adapter' },
        { namePrefix: 'QY' },
        { namePrefix: 'QiYi' },
        { namePrefix: 'SmartTimer' }
      ],
      optionalServices: [
        GAN_TIMER_SERVICE_UUID,
        QIYI_TIMER_SERVICE_UUID,
        '0000ff01-0000-1000-8000-00805f9b34fb',
        '0000fff0-0000-1000-8000-00805f9b34fb',
        '0000ffe0-0000-1000-8000-00805f9b34fb'
      ]
    });

    const devName = String(device?.name || '');
    const isGan = /^gan/i.test(devName);
    const delegate = isGan ? new GanTimerAdapter() : new QiyiTimerAdapter();
    this._inner = delegate;

    this._unsubs = [
      delegate.on('state', (st) => this._emit('state', st)),
      delegate.on('battery', (pct) => this._emit('battery', pct)),
      delegate.on('disconnect', () => {
        this.isConnected = false;
        this._emit('disconnect', {});
      })
    ];

    try {
      const res = await delegate.connect({ ...opts, device });
      this.isConnected = true;
      this.deviceName = res?.deviceName || devName || 'Smart Timer Bluetooth';
      return res;
    } catch (err) {
      for (const off of this._unsubs) {
        try { off(); } catch {}
      }
      this._unsubs = [];
      this._inner = null;
      throw err;
    }
  }

  getActiveMac() {
    return this._inner?.getActiveMac?.() || null;
  }

  isHandshakeConfirmed() {
    if (!this._inner) return false;
    if (typeof this._inner.isHandshakeConfirmed === 'function') {
      return this._inner.isHandshakeConfirmed();
    }
    return this.isConnected;
  }

  supportsMacChange() {
    return typeof this._inner?.changeMacInteractive === 'function';
  }

  async changeMacInteractive() {
    if (typeof this._inner?.changeMacInteractive === 'function') {
      return this._inner.changeMacInteractive();
    }
    return false;
  }

  async disconnect() {
    const inner = this._inner;
    for (const off of this._unsubs) {
      try { off(); } catch {}
    }
    this._unsubs = [];
    this._inner = null;
    this.isConnected = false;
    if (inner) {
      await inner.disconnect();
    }
  }
}

export const BLUETOOTH_DEVICES = [
  {
    id: 'gan-cube',
    kind: 'cube',
    name: 'GAN Smart Cube',
    subtitle: 'GAN 356 i / i2 / i3 / 12 ui / Monster Go AI',
    experimental: false,
    create: () => new GanCubeAdapter()
  },
  {
    id: 'giiker',
    kind: 'cube',
    name: 'GiiKER Smart Cube',
    subtitle: 'GiiKER Super Cube i2 / i3 / i3S / Mi Smart Cube',
    experimental: false,
    create: () => new GiikerCubeAdapter()
  },
  {
    id: 'gocube',
    kind: 'cube',
    name: "GoCube / Rubik's Connected",
    subtitle: "GoCube Edge / Full Pack / Rubik's Connected",
    experimental: false,
    create: () => new GoCubeAdapter()
  },
  {
    id: 'qiyi',
    kind: 'cube',
    name: 'QiYi / Tornado V4-i',
    subtitle: 'QiYi Smart Cube (QY-QYSC) / X-Man Tornado AI',
    experimental: true,
    create: () => new QiyiCubeAdapter()
  },
  {
    id: 'moyu',
    kind: 'cube',
    name: 'MoYu WCU (MY32)',
    subtitle: 'MoYu WeiLong V10 AI / WCU_MY32',
    experimental: true,
    create: () => new MoyuCubeAdapter()
  },
  {
    id: 'smart-timer-auto',
    kind: 'timer',
    name: 'Smart Timer (Tự nhận diện)',
    subtitle: 'Tự động nhận cả GAN Smart Timer / Halo & QiYi Timer V1 / V2 / Adapter',
    experimental: false,
    create: () => new AutoSmartTimerAdapter()
  },
  {
    id: 'gan-timer',
    kind: 'timer',
    name: 'GAN Smart Timer / Halo',
    subtitle: 'GAN Halo / GAN Smart Timer Bluetooth (0xFFF0)',
    experimental: false,
    create: () => new GanTimerAdapter()
  },
  {
    id: 'qiyi-timer',
    kind: 'timer',
    name: 'QiYi Smart Timer / Adapter',
    subtitle: 'QY-Timer V1 / QY-Timer-V2 / QY-Adapter G5 (0xFD50)',
    experimental: false,
    create: () => new QiyiTimerAdapter()
  }
];

const SIM_MOVE_KEYS = new Set(['U', 'D', 'R', 'L', 'F', 'B']);
const SIM_BUTTONS = ['U', "U'", 'D', "D'", 'R', "R'", 'L', "L'", 'F', "F'", 'B', "B'"];

export const UNSUPPORTED_BT_MSG =
  'Chỉ hỗ trợ Chrome/Edge trên Windows/macOS/Android, không hỗ trợ iOS';

export function formatTimerPadStateLabel(timerState) {
  const stName = String(timerState?.state || '').toUpperCase();
  if (stName === 'HANDS_ON') return '✋ Đang đặt tay';
  if (stName === 'GET_SET') return '🟢 Sẵn sàng — Thả tay!';
  if (stName === 'RUNNING') return '⏱ Đang chạy…';
  if (stName === 'STOPPED') {
    const ms = timerState?.timeMs;
    return Number.isFinite(ms) ? `🏁 Đã dừng (${formatTime(ms, 2)}s)` : '🏁 Đã dừng';
  }
  return 'Chờ đặt tay lên pad';
}

class BluetoothManager {
  constructor() {
    this._listeners = new Map();
    this._adapter = null;
    this._adapterMeta = null;
    this._adapterUnsubs = [];
    this._mode = null; // 'cube' | 'timer' | 'sim' | 'timer-sim' | null
    this._deviceName = '';
    this._battery = null;
    this._latestFacelets = null;
    this._lastMove = null;
    this._lastTimerState = null;

    // Trạng thái giả lập Smart Cube bàn phím
    this._simCube = new Cube(3);
    this._simKeyHandler = (e) => this._onSimKeyDown(e);
    this._simBarEl = null;
    this._simCollapsed = false;

    // Trạng thái giả lập Smart Timer
    this._simTimerStartAt = 0;
    this._simTimerHoldTimeout = null;
  }

  on(event, fn) {
    if (!this._listeners.has(event)) this._listeners.set(event, new Set());
    this._listeners.get(event).add(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const set = this._listeners.get(event);
    if (set) set.delete(fn);
  }

  _emit(event, payload) {
    const set = this._listeners.get(event);
    if (set) {
      for (const fn of [...set]) {
        try {
          fn(payload);
        } catch (err) {
          console.error('[BluetoothManager]', event, err);
        }
      }
    }
    bus.emit(`bluetooth:${event}`, payload);
    if (event === 'state') {
      bus.emit('bt:timer', payload);
    } else if (event === 'move') {
      bus.emit('bt:move', payload);
    } else if (event === 'facelets') {
      bus.emit('bt:facelets', payload);
    }
  }

  isWebBluetoothSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
  }

  isConnected() {
    return this._mode !== null;
  }

  getMode() {
    if (this._mode === 'timer-sim') return 'timer';
    return this._mode;
  }

  getRawMode() {
    return this._mode;
  }

  getLatestFacelets() {
    if (this._mode === 'sim') return this._simCube.toFacelets();
    return this._latestFacelets;
  }

  canChangeMac() {
    if (!this._adapter) return false;
    if (typeof this._adapter.supportsMacChange === 'function') {
      return this._adapter.supportsMacChange();
    }
    return typeof this._adapter.changeMacInteractive === 'function';
  }

  async changeMacInteractive() {
    if (!this.canChangeMac()) return false;
    const ok = await this._adapter.changeMacInteractive();
    this._emit('connect', this.getStatus());
    return ok;
  }

  getStatus() {
    const activeMac = this._adapter?.getActiveMac?.() || null;
    const handshakeOk = typeof this._adapter?.isHandshakeConfirmed === 'function'
      ? this._adapter.isHandshakeConfirmed()
      : this.isConnected();

    return {
      connected: this.isConnected(),
      mode: this.getMode(),
      rawMode: this._mode,
      deviceName: this._deviceName,
      adapterId: this._adapterMeta?.id || (this._mode === 'sim' ? 'sim' : this._mode === 'timer-sim' ? 'timer-sim' : null),
      battery: this._battery,
      experimental: Boolean(this._adapterMeta?.experimental),
      lastMove: this._lastMove,
      timerState: this._lastTimerState,
      activeMac,
      handshakeOk,
      canChangeMac: this.canChangeMac()
    };
  }

  async connectAdapter(adapterId, opts = {}) {
    if (!this.isWebBluetoothSupported()) {
      throw new Error(UNSUPPORTED_BT_MSG);
    }
    const entry = BLUETOOTH_DEVICES.find((d) => d.id === adapterId);
    if (!entry) {
      throw new Error(`Không tìm thấy driver Bluetooth: ${adapterId}`);
    }

    await this.disconnect();

    const adapter = entry.create();
    this._adapter = adapter;
    this._adapterMeta = entry;

    const unsubs = [
      adapter.on('move', (payload) => {
        this._lastMove = payload.move;
        this._emit('move', payload);
      }),
      adapter.on('facelets', (facelets) => {
        this._latestFacelets = facelets;
        this._emit('facelets', facelets);
      }),
      adapter.on('battery', (pct) => {
        this._battery = pct;
        this._emit('battery', pct);
      }),
      adapter.on('state', (st) => {
        this._lastTimerState = st;
        this._emit('state', st);
      }),
      adapter.on('disconnect', () => {
        if (this._adapter !== adapter) return;
        this._clearAdapterState(true);
      })
    ];
    this._adapterUnsubs = unsubs;

    try {
      const res = await adapter.connect(opts);
      this._mode = entry.kind;
      this._deviceName = res?.deviceName || entry.name;
      if (!this._lastTimerState && entry.kind === 'timer') {
        this._lastTimerState = { state: 'IDLE' };
      }

      // Tự động chuyển chế độ đầu vào của ứng dụng sang đúng phần cứng vừa kết nối
      store.update({
        inputMode: entry.kind === 'timer' ? 'smart-timer' : 'smart-cube'
      });

      this._emit('connect', this.getStatus());
      return {
        deviceName: this._deviceName,
        mode: this._mode,
        experimental: entry.experimental,
        mac: res?.mac || null,
        handshakeOk: res?.handshakeOk ?? true
      };
    } catch (err) {
      this._clearAdapterState(false);
      throw err;
    }
  }

  _clearAdapterState(emitDisconnect) {
    for (const off of this._adapterUnsubs) {
      try { off(); } catch {}
    }
    this._adapterUnsubs = [];
    this._adapter = null;
    this._adapterMeta = null;
    this._mode = null;
    this._deviceName = '';
    this._battery = null;
    this._lastMove = null;
    this._lastTimerState = null;
    if (emitDisconnect) {
      this._emit('disconnect', {});
    }
  }

  async startSimulator() {
    if (this._mode === 'sim') return { deviceName: this._deviceName, mode: 'sim' };
    await this.disconnect();

    this._simCube = new Cube(3);
    this._mode = 'sim';
    this._deviceName = 'Giả lập Smart Cube (Bàn phím)';
    this._latestFacelets = this._simCube.toFacelets();
    this._battery = 100;
    this._lastMove = null;

    store.update({ inputMode: 'smart-cube' });

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._simKeyHandler);
    }
    this._renderSimBar();

    this._emit('connect', this.getStatus());
    this._emit('facelets', this._latestFacelets);
    this._emit('battery', 100);
    return { deviceName: this._deviceName, mode: 'sim' };
  }

  async toggleSimulator() {
    if (this._mode === 'sim') {
      await this.disconnect();
      return false;
    }
    await this.startSimulator();
    return true;
  }

  async startTimerSimulator() {
    if (this._mode === 'timer-sim') return { deviceName: this._deviceName, mode: 'timer' };
    await this.disconnect();

    this._mode = 'timer-sim';
    this._deviceName = 'Giả lập Smart Timer (Pad ảo)';
    this._battery = 100;
    this._lastTimerState = { state: 'IDLE' };
    this._simTimerStartAt = 0;

    store.update({ inputMode: 'smart-timer' });
    this._renderTimerSimBar();

    this._emit('connect', this.getStatus());
    this._emit('battery', 100);
    this._emit('state', { state: 'IDLE' });
    return { deviceName: this._deviceName, mode: 'timer' };
  }

  async toggleTimerSimulator() {
    if (this._mode === 'timer-sim') {
      await this.disconnect();
      return false;
    }
    await this.startTimerSimulator();
    return true;
  }

  simTimerEvent(state, timeMs = undefined) {
    if (this._mode !== 'timer-sim' && this._mode !== 'timer') return;
    const payload = { state };
    if (Number.isFinite(timeMs)) payload.timeMs = Math.round(timeMs);
    this._lastTimerState = payload;
    this._updateTimerSimBar();
    this._emit('state', payload);
  }

  simMove(move) {
    if (this._mode !== 'sim') return;
    try {
      this._simCube.applyMoveInPlace(move);
    } catch (err) {
      console.warn('[BluetoothSim] Move không hợp lệ:', move, err);
      return;
    }
    const ts = performance.now();
    this._lastMove = move;
    this._latestFacelets = this._simCube.toFacelets();
    this._updateSimBar();
    this._emit('move', { move, ts });
    this._emit('facelets', this._latestFacelets);
  }

  resetSimCube() {
    if (this._mode !== 'sim') return;
    this._simCube = new Cube(3);
    this._lastMove = null;
    this._latestFacelets = this._simCube.toFacelets();
    this._updateSimBar();
    this._emit('facelets', this._latestFacelets);
  }

  _onSimKeyDown(e) {
    if (this._mode !== 'sim') return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable
    )) {
      return;
    }

    let letter = (e.key || '').toUpperCase();
    if (!SIM_MOVE_KEYS.has(letter) && /^Key([UDRLFB])$/.test(e.code || '')) {
      letter = e.code.slice(3);
    }
    if (!SIM_MOVE_KEYS.has(letter)) return;

    e.preventDefault();
    const move = e.shiftKey ? `${letter}'` : letter;
    this.simMove(move);
  }

  _renderSimBar() {
    if (typeof document === 'undefined' || !document.body) return;
    if (this._simBarEl) this._simBarEl.remove();

    const bar = document.createElement('div');
    bar.id = 'btSimBar';
    bar.style.cssText = [
      'position:fixed',
      'right:16px',
      'bottom:76px',
      'z-index:90',
      'width:min(340px, calc(100vw - 32px))',
      'background:var(--surface-solid)',
      'border:1px solid var(--border)',
      'border-radius:14px',
      'padding:10px 12px',
      'box-shadow:0 16px 40px rgba(0,0,0,0.45)',
      'backdrop-filter:blur(12px)'
    ].join(';');

    bar.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:6px;min-width:0;">
          <span style="font-weight:700;font-size:0.86rem;white-space:nowrap;">🎮 Giả lập Cube</span>
          <span id="btSimMovePill" class="badge badge-accent mono">—</span>
          <span id="btSimSolvedPill" class="badge badge-pass">Solved</span>
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          <button type="button" class="btn btn-sm" data-sim-act="collapse" title="Thu gọn">▾</button>
          <button type="button" class="btn btn-sm" data-sim-act="reset" title="Đặt lại Solved">↺</button>
          <button type="button" class="btn btn-sm btn-danger" data-sim-act="stop" title="Tắt giả lập">✕</button>
        </div>
      </div>
      <div id="btSimBody">
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin-bottom:6px;">
          ${SIM_BUTTONS.map((mv) => (
            `<button type="button" class="btn btn-sm mono" data-sim-move="${escapeHtml(mv)}" style="padding:6px 4px;font-weight:700;">${escapeHtml(mv)}</button>`
          )).join('')}
        </div>
        <div class="muted" style="font-size:0.74rem;line-height:1.3;">
          Phím: <code class="mono">U D R L F B</code> • Giữ <code class="mono">Shift</code> để xoay ngược (<code class="mono">'</code>)
        </div>
      </div>
    `;

    bar.addEventListener('click', (e) => {
      const mvBtn = e.target.closest('[data-sim-move]');
      if (mvBtn) {
        this.simMove(mvBtn.dataset.simMove);
        return;
      }
      const actBtn = e.target.closest('[data-sim-act]');
      if (!actBtn) return;
      const act = actBtn.dataset.simAct;
      if (act === 'reset') {
        this.resetSimCube();
        toast('Đã đặt lại Cube giả lập về trạng thái Solved', 'info', 1800);
      } else if (act === 'stop') {
        this.disconnect();
      } else if (act === 'collapse') {
        this._simCollapsed = !this._simCollapsed;
        const body = bar.querySelector('#btSimBody');
        if (body) body.classList.toggle('hidden', this._simCollapsed);
        actBtn.textContent = this._simCollapsed ? '▸' : '▾';
      }
    });

    document.body.appendChild(bar);
    this._simBarEl = bar;
    this._updateSimBar();
  }

  _renderTimerSimBar() {
    if (typeof document === 'undefined' || !document.body) return;
    if (this._simBarEl) this._simBarEl.remove();

    const bar = document.createElement('div');
    bar.id = 'btSimBar';
    bar.setAttribute('data-no-timer', '1');
    bar.style.cssText = [
      'position:fixed',
      'right:16px',
      'bottom:76px',
      'z-index:90',
      'width:min(340px, calc(100vw - 32px))',
      'background:var(--surface-solid)',
      'border:1px solid var(--border)',
      'border-radius:14px',
      'padding:10px 12px',
      'box-shadow:0 16px 40px rgba(0,0,0,0.45)',
      'backdrop-filter:blur(12px)'
    ].join(';');

    bar.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:6px;min-width:0;">
          <span style="font-weight:700;font-size:0.86rem;white-space:nowrap;">⏱ Pad Timer ảo</span>
          <span id="btTimerSimPill" class="badge badge-accent">Chờ đặt tay</span>
        </div>
        <button type="button" class="btn btn-sm btn-danger" data-tsim-act="close" title="Tắt giả lập">✕</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" id="btTimerSimPadBtn" class="btn btn-primary" style="flex:1;font-weight:700;padding:10px 8px;">
          ✋ Giữ 2 tay lên Pad
        </button>
      </div>
      <div class="muted" style="font-size:0.74rem;line-height:1.35;margin-top:6px;">
        Nhấn giữ 0.35s để đèn xanh → Thả chuột để chạy → Bấm đập dừng.
      </div>
    `;

    const padBtn = bar.querySelector('#btTimerSimPadBtn');
    const clearHold = () => {
      if (this._simTimerHoldTimeout) {
        clearTimeout(this._simTimerHoldTimeout);
        this._simTimerHoldTimeout = null;
      }
    };

    const onPadDown = (ev) => {
      ev.preventDefault();
      const cur = this._lastTimerState?.state;
      if (cur === 'RUNNING') {
        const elapsed = Math.max(10, Math.round(performance.now() - this._simTimerStartAt));
        this.simTimerEvent('STOPPED', elapsed);
        return;
      }
      clearHold();
      this.simTimerEvent('HANDS_ON');
      this._simTimerHoldTimeout = setTimeout(() => {
        this._simTimerHoldTimeout = null;
        if (this._lastTimerState?.state === 'HANDS_ON') {
          this.simTimerEvent('GET_SET');
        }
      }, 350);
    };

    const onPadUp = (ev) => {
      ev.preventDefault();
      clearHold();
      const cur = this._lastTimerState?.state;
      if (cur === 'GET_SET') {
        this._simTimerStartAt = performance.now();
        this.simTimerEvent('RUNNING');
      } else if (cur === 'HANDS_ON') {
        this.simTimerEvent('IDLE');
      }
    };

    padBtn.addEventListener('pointerdown', onPadDown);
    padBtn.addEventListener('pointerup', onPadUp);
    padBtn.addEventListener('pointerleave', (ev) => {
      if (this._lastTimerState?.state === 'HANDS_ON') onPadUp(ev);
    });

    bar.querySelector('[data-tsim-act="close"]').addEventListener('click', () => {
      clearHold();
      this.disconnect();
    });

    document.body.appendChild(bar);
    this._simBarEl = bar;
    this._updateTimerSimBar();
  }

  _updateTimerSimBar() {
    if (!this._simBarEl) return;
    const pill = this._simBarEl.querySelector('#btTimerSimPill');
    const btn = this._simBarEl.querySelector('#btTimerSimPadBtn');
    const st = this._lastTimerState?.state || 'IDLE';
    if (pill) {
      pill.textContent = formatTimerPadStateLabel(this._lastTimerState);
      pill.className = `badge ${st === 'GET_SET' ? 'badge-pass' : st === 'HANDS_ON' ? 'badge-warn' : 'badge-accent'}`;
    }
    if (btn) {
      if (st === 'RUNNING') {
        btn.textContent = '🛑 Đập 2 tay để Dừng!';
        btn.className = 'btn btn-danger';
      } else if (st === 'GET_SET') {
        btn.textContent = '🟢 Sẵn sàng — Thả tay để chạy!';
        btn.className = 'btn btn-primary';
      } else if (st === 'HANDS_ON') {
        btn.textContent = '✋ Đang giữ tay (chờ đèn xanh)…';
        btn.className = 'btn';
      } else {
        btn.textContent = '✋ Giữ 2 tay lên Pad';
        btn.className = 'btn btn-primary';
      }
    }
  }

  _updateSimBar() {
    if (!this._simBarEl) return;
    const mvPill = this._simBarEl.querySelector('#btSimMovePill');
    const solvedPill = this._simBarEl.querySelector('#btSimSolvedPill');
    if (mvPill) mvPill.textContent = this._lastMove || '—';
    if (solvedPill) {
      const solved = this._simCube.isSolved();
      solvedPill.className = `badge ${solved ? 'badge-pass' : 'badge-warn'}`;
      solvedPill.textContent = solved ? 'Solved' : 'Đang xáo';
    }
  }

  _removeSimBar() {
    if (this._simTimerHoldTimeout) {
      clearTimeout(this._simTimerHoldTimeout);
      this._simTimerHoldTimeout = null;
    }
    if (this._simBarEl) {
      this._simBarEl.remove();
      this._simBarEl = null;
    }
    this._simCollapsed = false;
  }

  async disconnect() {
    if (this._mode === 'sim' || this._mode === 'timer-sim') {
      const wasTimerSim = this._mode === 'timer-sim';
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', this._simKeyHandler);
      }
      this._removeSimBar();
      this._mode = null;
      this._deviceName = '';
      this._battery = null;
      this._latestFacelets = null;
      this._lastMove = null;
      this._lastTimerState = null;
      if (wasTimerSim && store.get().inputMode === 'smart-timer') {
        store.update({ inputMode: 'timer' });
      }
      this._emit('disconnect', {});
      return;
    }

    const adapter = this._adapter;
    const wasTimer = this._mode === 'timer';
    if (adapter) {
      this._clearAdapterState(false);
      try {
        await adapter.disconnect();
      } catch {
        // Bỏ qua lỗi khi ngắt kết nối
      }
      if (wasTimer && store.get().inputMode === 'smart-timer') {
        store.update({ inputMode: 'timer' });
      }
      this._emit('disconnect', {});
    }
  }
}

export const bluetoothManager = new BluetoothManager();

export function openBluetoothModal({ onConnected = null, onClose = null } = {}) {
  if (typeof document === 'undefined') return null;

  const btSupported = bluetoothManager.isWebBluetoothSupported();
  const body = document.createElement('div');
  let busy = false;

  const renderContent = () => {
    const st = bluetoothManager.getStatus();
    const cubes = BLUETOOTH_DEVICES.filter((d) => d.kind === 'cube');
    const timers = BLUETOOTH_DEVICES.filter((d) => d.kind === 'timer');

    body.innerHTML = `
      ${!btSupported ? `
        <div style="background:rgba(248,81,73,0.14);border:1px solid rgba(248,81,73,0.45);color:#ff9b95;border-radius:12px;padding:11px 13px;margin-bottom:14px;font-size:0.86rem;">
          <strong>Web Bluetooth không khả dụng:</strong> ${escapeHtml(UNSUPPORTED_BT_MSG)}. Bạn vẫn có thể dùng chế độ <strong>Giả lập Smart Timer / Smart Cube</strong> bên dưới.
        </div>
      ` : ''}

      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:11px 13px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:0.78rem;" class="muted">Trạng thái hiện tại</div>
          <div style="font-weight:700;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;">
            ${st.connected
              ? `<span class="badge badge-pass">Đã kết nối</span> <span>${escapeHtml(st.deviceName)}</span>`
              : `<span class="badge">Chưa kết nối</span> <span class="muted">Chọn Smart Timer hoặc Smart Cube bên dưới</span>`}
            ${st.battery !== null ? `<span class="badge">🔋 ${st.battery}%</span>` : ''}
            ${st.lastMove ? `<span class="badge badge-accent mono">${escapeHtml(st.lastMove)}</span>` : ''}
            ${st.connected && st.mode === 'timer'
              ? `<span class="badge badge-accent">${escapeHtml(formatTimerPadStateLabel(st.timerState))}</span>`
              : ''}
            ${st.activeMac
              ? `<span class="badge ${st.handshakeOk ? 'badge-pass' : 'badge-warn'} mono" title="Địa chỉ MAC đang dùng">MAC: ${escapeHtml(st.activeMac)}${st.handshakeOk ? ' ✓' : ' (chờ phản hồi)'}</span>`
              : ''}
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${st.connected && st.canChangeMac
            ? `<button type="button" class="btn btn-sm" data-bt-act="change-mac">🔑 Đổi MAC</button>`
            : ''}
          ${st.connected
            ? `<button type="button" class="btn btn-sm btn-danger" data-bt-act="disconnect">Ngắt kết nối</button>`
            : ''}
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="font-weight:700;font-size:0.9rem;margin-bottom:8px;">⏱ Smart Timer Bluetooth (GAN / QiYi)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;">
          ${timers.map((d) => renderDeviceCard(d, st, btSupported)).join('')}
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="font-weight:700;font-size:0.9rem;margin-bottom:8px;">🧊 Smart Cube Bluetooth</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;">
          ${cubes.map((d) => renderDeviceCard(d, st, btSupported)).join('')}
        </div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:12px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:700;font-size:0.88rem;">⏱ Giả lập Smart Timer (Pad cảm ứng ảo)</div>
            <div class="muted" style="font-size:0.78rem;">Kiểm tra toàn bộ luồng đặt 2 tay → đèn xanh → thả chạy → đập dừng ngay trên màn hình.</div>
          </div>
          <button type="button" class="btn btn-sm ${st.rawMode === 'timer-sim' ? 'btn-danger' : 'btn-primary'}" data-bt-act="toggle-timer-sim">
            ${st.rawMode === 'timer-sim' ? 'Tắt Pad ảo' : 'Bật Pad Timer ảo'}
          </button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:700;font-size:0.88rem;">🎮 Giả lập Smart Cube (Bàn phím)</div>
            <div class="muted" style="font-size:0.78rem;">Nhấn <code class="mono">U D R L F B</code> (+ <code class="mono">Shift</code> để xoay ngược) hoặc dùng thanh nút ảo để giải 3D.</div>
          </div>
          <button type="button" class="btn btn-sm ${st.rawMode === 'sim' ? 'btn-danger' : 'btn-primary'}" data-bt-act="toggle-sim">
            ${st.rawMode === 'sim' ? 'Tắt giả lập Cube' : 'Bật giả lập Cube'}
          </button>
        </div>
      </div>
    `;
  };

  renderContent();

  const onBtUpdate = () => renderContent();
  const unsubConnect = bluetoothManager.on('connect', onBtUpdate);
  const unsubDisc = bluetoothManager.on('disconnect', onBtUpdate);
  const unsubBat = bluetoothManager.on('battery', onBtUpdate);
  const unsubMove = bluetoothManager.on('move', onBtUpdate);
  const unsubState = bluetoothManager.on('state', onBtUpdate);

  const modal = showModal({
    title: 'Kết nối Smart Timer & Smart Cube Bluetooth',
    body,
    size: 'md',
    onClose: () => {
      unsubConnect();
      unsubDisc();
      unsubBat();
      unsubMove();
      unsubState();
      if (onClose) onClose(bluetoothManager.getStatus());
    }
  });

  body.addEventListener('click', async (e) => {
    if (busy) return;
    const actBtn = e.target.closest('[data-bt-act]');
    if (actBtn) {
      const act = actBtn.dataset.btAct;
      if (act === 'disconnect') {
        busy = true;
        try {
          await bluetoothManager.disconnect();
          toast('Đã ngắt kết nối thiết bị', 'info');
        } finally {
          busy = false;
          renderContent();
        }
      } else if (act === 'change-mac') {
        busy = true;
        try {
          const ok = await bluetoothManager.changeMacInteractive();
          if (ok) {
            toast('Đã xác thực địa chỉ MAC thành công!', 'success');
          } else {
            toast('Chưa nhận được phản hồi xác thực từ đồng hồ. Hãy kiểm tra lại MAC.', 'warn', 3200);
          }
        } finally {
          busy = false;
          renderContent();
        }
      } else if (act === 'toggle-sim') {
        busy = true;
        try {
          const active = await bluetoothManager.toggleSimulator();
          toast(active ? 'Đã bật Giả lập Smart Cube (Bàn phím)' : 'Đã tắt giả lập Cube', active ? 'success' : 'info');
          if (active) {
            if (onConnected) onConnected(bluetoothManager.getStatus());
            modal.close();
          }
        } finally {
          busy = false;
          if (document.body.contains(body)) renderContent();
        }
      } else if (act === 'toggle-timer-sim') {
        busy = true;
        try {
          const active = await bluetoothManager.toggleTimerSimulator();
          toast(active ? 'Đã bật Pad Smart Timer ảo!' : 'Đã tắt Pad Smart Timer ảo', active ? 'success' : 'info');
          if (active) {
            if (onConnected) onConnected(bluetoothManager.getStatus());
            modal.close();
          }
        } finally {
          busy = false;
          if (document.body.contains(body)) renderContent();
        }
      }
      return;
    }

    const connectBtn = e.target.closest('[data-bt-connect]');
    if (!connectBtn || !btSupported) return;
    const id = connectBtn.dataset.btConnect;
    busy = true;
    const oldText = connectBtn.textContent;
    connectBtn.textContent = 'Đang ghép nối…';
    connectBtn.disabled = true;

    try {
      const res = await bluetoothManager.connectAdapter(id);
      if (res.mode === 'timer' && res.handshakeOk === false) {
        toast(`Đã kết nối ${res.deviceName} — nhấn "Đổi MAC" nếu đặt tay chưa nhảy số.`, 'warn', 4200);
      } else {
        toast(`Đã kết nối ${res.deviceName}! Đặt 2 tay lên Timer để bắt đầu.`, 'success', 3000);
      }
      if (onConnected) onConnected(bluetoothManager.getStatus());
      modal.close();
    } catch (err) {
      const msg = err?.message || 'Không thể kết nối Bluetooth';
      if (!/User cancelled|cancelled the requestDevice/i.test(msg)) {
        toast(msg, 'error', 4200);
      } else {
        toast('Đã huỷ chọn thiết bị Bluetooth', 'warn', 2200);
      }
    } finally {
      busy = false;
      if (document.body.contains(body)) {
        connectBtn.textContent = oldText;
        connectBtn.disabled = false;
        renderContent();
      }
    }
  });

  return modal;
}

function renderDeviceCard(device, status, btSupported) {
  const isActive = status.connected && status.adapterId === device.id;
  return `
    <div style="background:var(--surface-2);border:1px solid ${isActive ? 'var(--accent)' : 'var(--border)'};border-radius:11px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <strong style="font-size:0.88rem;">${escapeHtml(device.name)}</strong>
          ${device.experimental ? `<span class="badge badge-warn">Thử nghiệm</span>` : ''}
        </div>
        <div class="muted" style="font-size:0.76rem;margin-top:2px;">${escapeHtml(device.subtitle)}</div>
      </div>
      <button
        type="button"
        class="btn btn-sm ${isActive ? 'btn-primary' : ''}"
        data-bt-connect="${escapeHtml(device.id)}"
        ${!btSupported ? 'disabled title="' + escapeHtml(UNSUPPORTED_BT_MSG) + '"' : ''}
      >
        ${isActive ? 'Đã kết nối ✓' : 'Kết nối'}
      </button>
    </div>
  `;
}

export { BluetoothManager };
