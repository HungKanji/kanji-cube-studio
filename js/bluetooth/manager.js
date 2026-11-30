import { bus } from '../core/bus.js';
import { showModal, toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';
import { Cube } from '../cube/sim.js';
import { GanCubeAdapter, GanTimerAdapter } from './gan.js';
import { GiikerCubeAdapter } from './giiker.js';
import { GoCubeAdapter } from './gocube.js';
import { QiyiCubeAdapter } from './qiyi.js';
import { MoyuCubeAdapter } from './moyu.js';
import { QiyiTimerAdapter } from './qiyi-timer.js';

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
    name: 'GoCube / Rubik\'s Connected',
    subtitle: 'GoCube Edge / Full Pack / Rubik\'s Connected',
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
    id: 'gan-timer',
    kind: 'timer',
    name: 'GAN Smart Timer',
    subtitle: 'GAN Halo / GAN Smart Timer Bluetooth',
    experimental: false,
    create: () => new GanTimerAdapter()
  },
  {
    id: 'qiyi-timer',
    kind: 'timer',
    name: 'QiYi Smart Timer',
    subtitle: 'QiYi Smart Timer Bluetooth (thử nghiệm)',
    experimental: true,
    create: () => new QiyiTimerAdapter()
  }
];

const SIM_MOVE_KEYS = new Set(['U', 'D', 'R', 'L', 'F', 'B']);
const SIM_BUTTONS = ['U', "U'", 'D', "D'", 'R', "R'", 'L', "L'", 'F', "F'", 'B', "B'"];

export const UNSUPPORTED_BT_MSG =
  'Chỉ hỗ trợ Chrome/Edge trên Windows/macOS/Android, không hỗ trợ iOS';

class BluetoothManager {
  constructor() {
    this._listeners = new Map();
    this._adapter = null;
    this._adapterMeta = null;
    this._adapterUnsubs = [];
    this._mode = null; // 'cube' | 'timer' | 'sim' | null
    this._deviceName = '';
    this._battery = null;
    this._latestFacelets = null;
    this._lastMove = null;
    this._lastTimerState = null;

    // Trạng thái giả lập bàn phím
    this._simCube = new Cube(3);
    this._simKeyHandler = (e) => this._onSimKeyDown(e);
    this._simBarEl = null;
    this._simCollapsed = false;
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
  }

  isWebBluetoothSupported() {
    return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
  }

  isConnected() {
    return this._mode !== null;
  }

  getMode() {
    return this._mode;
  }

  getLatestFacelets() {
    if (this._mode === 'sim') return this._simCube.toFacelets();
    return this._latestFacelets;
  }

  getStatus() {
    return {
      connected: this.isConnected(),
      mode: this._mode,
      deviceName: this._deviceName,
      adapterId: this._adapterMeta?.id || (this._mode === 'sim' ? 'sim' : null),
      battery: this._battery,
      experimental: Boolean(this._adapterMeta?.experimental),
      lastMove: this._lastMove,
      timerState: this._lastTimerState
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
      this._emit('connect', this.getStatus());
      return { deviceName: this._deviceName, mode: this._mode, experimental: entry.experimental };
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
    if (this._simBarEl) {
      this._simBarEl.remove();
      this._simBarEl = null;
    }
    this._simCollapsed = false;
  }

  async disconnect() {
    if (this._mode === 'sim') {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', this._simKeyHandler);
      }
      this._removeSimBar();
      this._mode = null;
      this._deviceName = '';
      this._battery = null;
      this._latestFacelets = null;
      this._lastMove = null;
      this._emit('disconnect', {});
      return;
    }

    const adapter = this._adapter;
    if (adapter) {
      this._clearAdapterState(false);
      try {
        await adapter.disconnect();
      } catch {
        // Bỏ qua lỗi khi ngắt kết nối
      }
      this._emit('disconnect', {});
    }
  }
}

export const bluetoothManager = new BluetoothManager();

export function openBluetoothModal({ onConnected = null } = {}) {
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
          <strong>Web Bluetooth không khả dụng:</strong> ${escapeHtml(UNSUPPORTED_BT_MSG)}. Bạn vẫn có thể dùng chế độ <strong>Giả lập Smart Cube (Bàn phím)</strong> bên dưới.
        </div>
      ` : ''}

      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:11px 13px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div>
          <div style="font-size:0.78rem;" class="muted">Trạng thái hiện tại</div>
          <div style="font-weight:700;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${st.connected
              ? `<span class="badge badge-pass">Đã kết nối</span> <span>${escapeHtml(st.deviceName)}</span>`
              : `<span class="badge">Chưa kết nối</span> <span class="muted">Chọn thiết bị hoặc bật giả lập</span>`}
            ${st.battery !== null ? `<span class="badge">🔋 ${st.battery}%</span>` : ''}
            ${st.lastMove ? `<span class="badge badge-accent mono">${escapeHtml(st.lastMove)}</span>` : ''}
          </div>
        </div>
        ${st.connected ? `<button type="button" class="btn btn-sm btn-danger" data-bt-act="disconnect">Ngắt kết nối</button>` : ''}
      </div>

      <div style="margin-bottom:14px;">
        <div style="font-weight:700;font-size:0.9rem;margin-bottom:8px;">🧊 Smart Cube Bluetooth</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;">
          ${cubes.map((d) => renderDeviceCard(d, st, btSupported)).join('')}
        </div>
      </div>

      <div style="margin-bottom:14px;">
        <div style="font-weight:700;font-size:0.9rem;margin-bottom:8px;">⏱ Smart Timer Bluetooth</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px;">
          ${timers.map((d) => renderDeviceCard(d, st, btSupported)).join('')}
        </div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
        <div>
          <div style="font-weight:700;font-size:0.9rem;">🎮 Giả lập Smart Cube (Bàn phím)</div>
          <div class="muted" style="font-size:0.8rem;">Chạy offline không cần phần cứng — nhấn <code class="mono">U D R L F B</code> (+ <code class="mono">Shift</code> để xoay ngược) hoặc dùng thanh nút ảo.</div>
        </div>
        <button type="button" class="btn ${st.mode === 'sim' ? 'btn-danger' : 'btn-primary'}" data-bt-act="toggle-sim">
          ${st.mode === 'sim' ? 'Tắt giả lập' : 'Bật giả lập'}
        </button>
      </div>
    `;
  };

  renderContent();

  const onBtUpdate = () => renderContent();
  const unsubConnect = bluetoothManager.on('connect', onBtUpdate);
  const unsubDisc = bluetoothManager.on('disconnect', onBtUpdate);
  const unsubBat = bluetoothManager.on('battery', onBtUpdate);
  const unsubMove = bluetoothManager.on('move', onBtUpdate);

  const modal = showModal({
    title: 'Kết nối Bluetooth & Giả lập Cube',
    body,
    size: 'md',
    onClose: () => {
      unsubConnect();
      unsubDisc();
      unsubBat();
      unsubMove();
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
      } else if (act === 'toggle-sim') {
        busy = true;
        try {
          const active = await bluetoothManager.toggleSimulator();
          toast(active ? 'Đã bật Giả lập Smart Cube (Bàn phím)' : 'Đã tắt giả lập', active ? 'success' : 'info');
          if (active && onConnected) onConnected(bluetoothManager.getStatus());
        } finally {
          busy = false;
          renderContent();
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
      toast(`Đã kết nối ${res.deviceName}`, 'success');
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
