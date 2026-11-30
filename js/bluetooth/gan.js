import {
  connectGanCube,
  connectGanTimer,
  GanTimerState
} from '../../vendor/gan-web-bluetooth.mjs';
import { showModal } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

const MAC_CACHE_PREFIX = 'kanjiCube.btMac.';

export function normalizeMac(raw) {
  const hex = String(raw || '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (hex.length !== 12) return null;
  return hex.match(/.{2}/g).join(':');
}

export function macToBytes(mac, reversed = false) {
  const norm = normalizeMac(mac);
  if (!norm) return null;
  const bytes = norm.split(':').map((b) => parseInt(b, 16));
  return new Uint8Array(reversed ? bytes.reverse() : bytes);
}

export function getCachedMac(device) {
  if (!device) return null;
  const keys = [device.id, device.name].filter(Boolean);
  for (const k of keys) {
    try {
      const saved = normalizeMac(localStorage.getItem(MAC_CACHE_PREFIX + k));
      if (saved) return saved;
    } catch {
      // Bỏ qua lỗi localStorage
    }
  }
  return null;
}

export function saveCachedMac(device, mac) {
  const norm = normalizeMac(mac);
  if (!device || !norm) return;
  try {
    if (device.id) localStorage.setItem(MAC_CACHE_PREFIX + device.id, norm);
    if (device.name) localStorage.setItem(MAC_CACHE_PREFIX + device.name, norm);
  } catch {
    // Bỏ qua lỗi localStorage
  }
}

export function clearCachedMac(device) {
  if (!device) return;
  try {
    if (device.id) localStorage.removeItem(MAC_CACHE_PREFIX + device.id);
    if (device.name) localStorage.removeItem(MAC_CACHE_PREFIX + device.name);
  } catch {
    // Bỏ qua lỗi localStorage
  }
}

/**
 * Hiển thị hộp thoại tiếng Việt yêu cầu người dùng nhập địa chỉ MAC của Smart Cube.
 */
export function promptMacAddress(device, { hint = '' } = {}) {
  const devName = device?.name || 'Smart Cube';
  const cached = getCachedMac(device) || '';

  if (typeof document === 'undefined') {
    if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
      const val = window.prompt(`Nhập địa chỉ MAC cho ${devName} (AA:BB:CC:DD:EE:FF):`, cached);
      const norm = normalizeMac(val);
      if (norm) saveCachedMac(device, norm);
      return Promise.resolve(norm);
    }
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const body = document.createElement('div');
    body.innerHTML = `
      <p style="margin-top:0">Trình duyệt không thể tự đọc địa chỉ MAC của <strong>${escapeHtml(devName)}</strong> để giải mã gói tin BLE.</p>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.84rem;">
        <div style="font-weight:700;margin-bottom:4px;">Cách tìm địa chỉ MAC:</div>
        <ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;">
          <li>Mở tab mới và truy cập <code class="mono">chrome://bluetooth-internals/#devices</code> (hoặc <code class="mono">edge://bluetooth-internals/#devices</code>).</li>
          <li>Tìm thiết bị tên <strong>${escapeHtml(devName)}</strong> và sao chép cột <strong>Address</strong> (dạng <code class="mono">AA:BB:CC:DD:EE:FF</code>).</li>
          <li>Trên Android có thể dùng ứng dụng <strong>nRF Connect</strong> để xem địa chỉ MAC.</li>
        </ol>
        ${hint ? `<div class="muted" style="margin-top:6px;">${escapeHtml(hint)}</div>` : ''}
      </div>
      <label style="display:block;font-size:0.84rem;font-weight:600;margin-bottom:6px;" for="btMacInput">Địa chỉ MAC</label>
      <input id="btMacInput" class="input mono" type="text" placeholder="AA:BB:CC:DD:EE:FF" value="${escapeHtml(cached)}" autocomplete="off" />
      <div id="btMacErr" style="color:var(--red);font-size:0.8rem;margin-top:6px;min-height:18px;"></div>
    `;

    const footer = document.createElement('div');
    footer.className = 'modal-actions';
    footer.innerHTML = `
      <button type="button" class="btn" data-act="cancel">Huỷ</button>
      <button type="button" class="btn btn-primary" data-act="ok">Xác nhận</button>
    `;

    const modal = showModal({
      title: 'Nhập địa chỉ MAC Bluetooth',
      body,
      footer,
      size: 'sm',
      onClose: () => finish(null)
    });

    const input = body.querySelector('#btMacInput');
    const errEl = body.querySelector('#btMacErr');
    const submit = () => {
      const norm = normalizeMac(input.value);
      if (!norm) {
        errEl.textContent = 'Địa chỉ MAC không hợp lệ. Ví dụ đúng: AB:12:CD:34:EF:56';
        input.focus();
        return;
      }
      saveCachedMac(device, norm);
      finish(norm);
      modal.close();
    };

    footer.querySelector('[data-act="cancel"]').addEventListener('click', () => {
      finish(null);
      modal.close();
    });
    footer.querySelector('[data-act="ok"]').addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
    setTimeout(() => input.focus(), 30);
  });
}

export class BleEventAdapter {
  constructor() {
    this._listeners = new Map();
    this.isConnected = false;
    this.deviceName = '';
    this.experimental = false;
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
    if (!set) return;
    for (const fn of [...set]) {
      try {
        fn(payload);
      } catch (err) {
        console.error('[BluetoothAdapter]', event, err);
      }
    }
  }
}

export class GanCubeAdapter extends BleEventAdapter {
  constructor() {
    super();
    this._conn = null;
    this._sub = null;
    this._disconnectEmitted = false;
  }

  async connect(opts = {}) {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    const explicitMac = normalizeMac(opts.macAddress);

    const macAddressProvider = async (device, isFallbackCall) => {
      if (!isFallbackCall) {
        if (explicitMac) {
          saveCachedMac(device, explicitMac);
          return explicitMac;
        }
        return getCachedMac(device);
      }
      return promptMacAddress(device);
    };

    const conn = await connectGanCube(macAddressProvider);
    this._conn = conn;
    this.isConnected = true;
    this.deviceName = conn.deviceName || 'GAN Smart Cube';

    this._sub = conn.events$.subscribe({
      next: (ev) => {
        if (!ev) return;
        if (ev.type === 'MOVE') {
          this._emit('move', {
            move: ev.move,
            ts: ev.localTimestamp ?? performance.now()
          });
        } else if (ev.type === 'FACELETS' && ev.facelets) {
          this._emit('facelets', ev.facelets);
        } else if (ev.type === 'BATTERY' && typeof ev.batteryLevel === 'number') {
          this._emit('battery', Math.max(0, Math.min(100, Math.round(ev.batteryLevel))));
        } else if (ev.type === 'DISCONNECT') {
          this._handleRemoteDisconnect();
        }
      },
      error: (err) => {
        console.warn('[GAN Cube] Lỗi luồng sự kiện:', err);
      }
    });

    await conn.sendCubeCommand({ type: 'REQUEST_FACELETS' }).catch(() => {});
    await conn.sendCubeCommand({ type: 'REQUEST_BATTERY' }).catch(() => {});

    return { deviceName: this.deviceName };
  }

  _handleRemoteDisconnect() {
    if (this._disconnectEmitted) return;
    this._disconnectEmitted = true;
    this.isConnected = false;
    if (this._sub) {
      try { this._sub.unsubscribe(); } catch {}
      this._sub = null;
    }
    this._conn = null;
    this._emit('disconnect', {});
  }

  async disconnect() {
    const conn = this._conn;
    this._handleRemoteDisconnect();
    if (conn) {
      try {
        await conn.disconnect();
      } catch {
        // Bỏ qua lỗi khi đóng kết nối
      }
    }
  }
}

const GAN_TIMER_STATE_MAP = {
  [GanTimerState.HANDS_ON]: 'HANDS_ON',
  [GanTimerState.GET_SET]: 'GET_SET',
  [GanTimerState.HANDS_OFF]: 'IDLE',
  [GanTimerState.RUNNING]: 'RUNNING',
  [GanTimerState.STOPPED]: 'STOPPED',
  [GanTimerState.IDLE]: 'IDLE',
  [GanTimerState.FINISHED]: 'IDLE'
};

export class GanTimerAdapter extends BleEventAdapter {
  constructor() {
    super();
    this._conn = null;
    this._sub = null;
    this._disconnectEmitted = false;
  }

  async connect(opts = {}) {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    const conn = await connectGanTimer();
    this._conn = conn;
    this.isConnected = true;
    this.deviceName = opts.deviceName || 'GAN Smart Timer';

    this._sub = conn.events$.subscribe({
      next: (ev) => {
        if (!ev) return;
        if (ev.state === GanTimerState.DISCONNECT) {
          this._handleRemoteDisconnect();
          return;
        }
        const mapped = GAN_TIMER_STATE_MAP[ev.state];
        if (!mapped) return;
        const payload = { state: mapped };
        if (mapped === 'STOPPED' && ev.recordedTime) {
          payload.timeMs = ev.recordedTime.asTimestamp;
        }
        this._emit('state', payload);
      },
      error: (err) => {
        console.warn('[GAN Timer] Lỗi luồng sự kiện:', err);
      }
    });

    this._emit('state', { state: 'IDLE' });
    return { deviceName: this.deviceName };
  }

  _handleRemoteDisconnect() {
    if (this._disconnectEmitted) return;
    this._disconnectEmitted = true;
    this.isConnected = false;
    if (this._sub) {
      try { this._sub.unsubscribe(); } catch {}
      this._sub = null;
    }
    this._conn = null;
    this._emit('disconnect', {});
  }

  async disconnect() {
    const conn = this._conn;
    this._handleRemoteDisconnect();
    if (conn) {
      try {
        await conn.disconnect();
      } catch {
        // Bỏ qua lỗi khi đóng kết nối
      }
    }
  }
}
