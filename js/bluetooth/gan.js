import { connectGanCube } from '../../vendor/gan-web-bluetooth.mjs';
import { showModal } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

const MAC_CACHE_PREFIX = 'kanjiCube.btMac.';

export const GAN_TIMER_SERVICE_UUID = '0000fff0-0000-1000-8000-00805f9b34fb';
export const GAN_TIMER_TIME_CHAR_UUID = '0000fff2-0000-1000-8000-00805f9b34fb';
export const GAN_TIMER_STATE_CHAR_UUID = '0000fff5-0000-1000-8000-00805f9b34fb';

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

export function bytesToMac(bytes, reversed = false) {
  if (!bytes || bytes.length < 6) return null;
  const arr = Array.from(bytes.subarray(0, 6));
  if (reversed) arr.reverse();
  return arr.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(':');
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
 * Hiển thị hộp thoại tiếng Việt yêu cầu người dùng nhập địa chỉ MAC của thiết bị BLE.
 */
export function promptMacAddress(device, { hint = '', suggestedMac = '' } = {}) {
  const devName = device?.name || 'Thiết bị Bluetooth';
  const initialVal = normalizeMac(suggestedMac) || getCachedMac(device) || '';

  if (typeof document === 'undefined') {
    if (typeof window !== 'undefined' && typeof window.prompt === 'function') {
      const val = window.prompt(`Nhập địa chỉ MAC cho ${devName} (AA:BB:CC:DD:EE:FF):`, initialVal);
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
      <p style="margin-top:0">Trình duyệt cần địa chỉ MAC của <strong>${escapeHtml(devName)}</strong> để xác thực kết nối BLE.</p>
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:0.84rem;">
        <div style="font-weight:700;margin-bottom:4px;">Cách tìm địa chỉ MAC nhanh (chỉ cần 1 lần):</div>
        <ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;">
          <li>Mở tab mới và dán <code class="mono">chrome://bluetooth-internals/#devices</code> (hoặc <code class="mono">edge://bluetooth-internals/#devices</code>), nhấn <strong>Start Scan</strong> nếu danh sách trống.</li>
          <li>Tìm dòng <strong>${escapeHtml(devName)}</strong> và chép cột <strong>Address</strong> (dạng <code class="mono">AA:BB:CC:DD:EE:FF</code>).</li>
          <li>Trên điện thoại Android có thể xem ngay trong ứng dụng <strong>nRF Connect</strong>.</li>
        </ol>
        ${hint ? `<div class="muted" style="margin-top:6px;">${escapeHtml(hint)}</div>` : ''}
      </div>
      <label style="display:block;font-size:0.84rem;font-weight:600;margin-bottom:6px;" for="btMacInput">Địa chỉ MAC</label>
      <input id="btMacInput" class="input mono" type="text" placeholder="AA:BB:CC:DD:EE:FF" value="${escapeHtml(initialVal)}" autocomplete="off" />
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

/**
 * CRC-16/CCITT-FALSE (init 0xFFFF, poly 0x1021) cho gói tin GAN Smart Timer / GAN Halo.
 */
export function crc16Ccitt(bytes) {
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xffff) : ((crc << 1) & 0xffff);
    }
  }
  return crc & 0xffff;
}

const GAN_RAW_STATE_NAMES = {
  0: 'DISCONNECT',
  1: 'GET_SET',
  2: 'HANDS_OFF',
  3: 'RUNNING',
  4: 'STOPPED',
  5: 'IDLE',
  6: 'HANDS_ON',
  7: 'FINISHED'
};

/**
 * Giải mã gói thông báo từ characteristic 0xFFF5 của GAN Smart Timer / GAN Halo.
 * Cấu trúc: [0xFE, len, 0x01, state, (min, sec, msecLE)?, crcLo, crcHi]
 */
export function parseGanTimerPacket(rawBytes) {
  if (!rawBytes || rawBytes.length < 6 || rawBytes[0] !== 0xfe) return null;
  const expectedCrc = rawBytes[rawBytes.length - 2] | (rawBytes[rawBytes.length - 1] << 8);
  const actualCrc = crc16Ccitt(rawBytes.subarray(2, rawBytes.length - 2));
  if (expectedCrc !== actualCrc) return null;

  const rawState = rawBytes[3];
  const state = GAN_RAW_STATE_NAMES[rawState];
  if (!state) return null;

  const result = { state, rawState };
  if (rawBytes.length >= 10) {
    const min = rawBytes[4];
    const sec = rawBytes[5];
    const ms = rawBytes[6] | (rawBytes[7] << 8);
    result.timeMs = min * 60000 + sec * 1000 + ms;
  }
  return result;
}

function readGanDisplayTime(dataView) {
  if (!dataView || dataView.byteLength < 4) return null;
  const min = dataView.getUint8(0);
  const sec = dataView.getUint8(1);
  const ms = dataView.getUint16(2, true);
  return min * 60000 + sec * 1000 + ms;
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

export class GanTimerAdapter extends BleEventAdapter {
  constructor() {
    super();
    this._device = null;
    this._stateChar = null;
    this._timeChar = null;
    this._stoppedInCycle = false;
    this._disconnectEmitted = false;
    this._onValueChanged = (e) => this._handleNotification(e.target?.value);
    this._onGattDisconnect = () => this._cleanup(true);
  }

  async connect(opts = {}) {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    this._stoppedInCycle = false;

    const device = opts.device || await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'GAN' },
        { namePrefix: 'gan' },
        { namePrefix: 'Gan' },
        { services: [GAN_TIMER_SERVICE_UUID] }
      ],
      optionalServices: [GAN_TIMER_SERVICE_UUID]
    });

    this._device = device;
    this.deviceName = device.name || opts.deviceName || 'GAN Smart Timer';
    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    try {
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(GAN_TIMER_SERVICE_UUID);
      const stateChar = await service.getCharacteristic(GAN_TIMER_STATE_CHAR_UUID);
      const timeChar = await service.getCharacteristic(GAN_TIMER_TIME_CHAR_UUID).catch(() => null);

      this._stateChar = stateChar;
      this._timeChar = timeChar;

      stateChar.addEventListener('characteristicvaluechanged', this._onValueChanged);
      await stateChar.startNotifications();

      this.isConnected = true;
      this._emit('state', { state: 'IDLE' });
      return { deviceName: this.deviceName };
    } catch (err) {
      this._cleanup(false);
      if (device?.gatt?.connected) {
        try { device.gatt.disconnect(); } catch {}
      }
      throw new Error(
        `Không thể khởi tạo dịch vụ GAN Smart Timer trên "${this.deviceName}". Hãy chắc chắn bạn đã chọn đúng đồng hồ GAN Timer / GAN Halo (không phải Smart Cube).`
      );
    }
  }

  async _handleNotification(dataView) {
    if (!dataView || dataView.byteLength === 0) return;
    const raw = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
    const parsed = parseGanTimerPacket(raw);
    if (!parsed) {
      console.debug('[GAN Timer] Bỏ qua gói BLE không khớp CRC:', raw);
      return;
    }

    if (parsed.state === 'DISCONNECT') {
      this._cleanup(true);
      return;
    }

    if (parsed.state === 'HANDS_ON') {
      this._stoppedInCycle = false;
      this._emit('state', { state: 'HANDS_ON' });
    } else if (parsed.state === 'GET_SET') {
      this._stoppedInCycle = false;
      this._emit('state', { state: 'GET_SET' });
    } else if (parsed.state === 'HANDS_OFF' || parsed.state === 'IDLE') {
      this._stoppedInCycle = false;
      this._emit('state', { state: 'IDLE' });
    } else if (parsed.state === 'RUNNING') {
      this._stoppedInCycle = false;
      this._emit('state', { state: 'RUNNING' });
    } else if (parsed.state === 'STOPPED') {
      let timeMs = parsed.timeMs;
      if ((!Number.isFinite(timeMs) || timeMs <= 0) && this._timeChar) {
        try {
          const dv = await this._timeChar.readValue();
          timeMs = readGanDisplayTime(dv);
        } catch {
          // Bỏ qua nếu không đọc được fff2
        }
      }
      this._stoppedInCycle = true;
      if (Number.isFinite(timeMs) && timeMs > 0) {
        this._emit('state', { state: 'STOPPED', timeMs });
      }
    } else if (parsed.state === 'FINISHED') {
      // Nếu gói STOPPED bị rớt trên đường truyền BLE, đọc bù thời gian từ fff2 khi nhận FINISHED
      if (!this._stoppedInCycle) {
        let fallbackMs = parsed.timeMs;
        if ((!Number.isFinite(fallbackMs) || fallbackMs <= 0) && this._timeChar) {
          try {
            const dv = await this._timeChar.readValue();
            fallbackMs = readGanDisplayTime(dv);
          } catch {}
        }
        if (Number.isFinite(fallbackMs) && fallbackMs > 0) {
          this._stoppedInCycle = true;
          this._emit('state', { state: 'STOPPED', timeMs: fallbackMs });
        }
      }
    }
  }

  _cleanup(emitDisconnect) {
    if (this._device) {
      this._device.removeEventListener('gattserverdisconnected', this._onGattDisconnect);
    }
    if (this._stateChar) {
      this._stateChar.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      this._stateChar.stopNotifications().catch(() => {});
      this._stateChar = null;
    }
    this._timeChar = null;
    this.isConnected = false;
    if (emitDisconnect && !this._disconnectEmitted) {
      this._disconnectEmitted = true;
      this._emit('disconnect', {});
    }
    this._device = null;
  }

  async disconnect() {
    const dev = this._device;
    this._cleanup(true);
    if (dev?.gatt?.connected) {
      try {
        dev.gatt.disconnect();
      } catch {
        // Bỏ qua lỗi khi đóng kết nối
      }
    }
  }
}
