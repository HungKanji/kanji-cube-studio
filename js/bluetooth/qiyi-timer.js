import { BleEventAdapter } from './gan.js';

// Các UUID BLE phổ biến trên QiYi Smart Timer / Smart-Player (thử nghiệm)
const CANDIDATE_SERVICES = [
  '0000fd50-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
];

// Khoá AES-128-ECB dòng QiYi nếu gói tin dùng khung 0xFE mã hoá
const QIYI_TIMER_KEY = new Uint8Array([
  0x57, 0xb1, 0xf9, 0xab, 0xcd, 0x5a, 0xe8, 0xa7,
  0x9c, 0xb9, 0x8c, 0xe7, 0x57, 0x8c, 0x51, 0x08
]);

const TIMER_STATE_CODE_MAP = {
  0: 'IDLE',
  1: 'HANDS_ON',
  2: 'GET_SET',
  3: 'RUNNING',
  4: 'STOPPED',
  5: 'IDLE',
  6: 'HANDS_ON'
};

function tryDecryptAesEcb(bytes) {
  const aesjs = globalThis.aesjs;
  if (!aesjs?.ModeOfOperation?.ecb || bytes.length < 16 || bytes.length % 16 !== 0) {
    return null;
  }
  try {
    const ecb = new aesjs.ModeOfOperation.ecb(QIYI_TIMER_KEY);
    const plain = new Uint8Array(ecb.decrypt(bytes));
    if (plain[0] === 0xfe || plain[0] === 0xaa) return plain;
  } catch {
    // Không phải gói AES QiYi
  }
  return null;
}

function parseAsciiStackmat(bytes) {
  // Định dạng ASCII dạng 'A001234...' hoặc 'S001234' (9..10 byte)
  if (bytes.length < 6) return null;
  const ch = String.fromCharCode(bytes[0]);
  if (!'IARLSC '.includes(ch)) return null;
  let digits = '';
  for (let i = 1; i < Math.min(bytes.length, 7); i++) {
    const b = bytes[i];
    if (b < 0x30 || b > 0x39) return null;
    digits += String.fromCharCode(b);
  }
  if (digits.length < 5) return null;
  const min = parseInt(digits[0], 10);
  const sec = parseInt(digits.slice(1, 3), 10);
  const msPart = digits.length >= 6
    ? parseInt(digits.slice(3, 6), 10)
    : parseInt(digits.slice(3, 5), 10) * 10;
  const timeMs = min * 60000 + sec * 1000 + msPart;

  if (ch === ' ') return { state: 'RUNNING' };
  if (ch === 'A') return { state: 'GET_SET' };
  if (ch === 'L' || ch === 'C') return { state: 'HANDS_ON' };
  if (ch === 'S') return { state: 'STOPPED', timeMs };
  return { state: 'IDLE', timeMs };
}

export class QiyiTimerAdapter extends BleEventAdapter {
  constructor() {
    super();
    this.experimental = true;
    this._device = null;
    this._notifyChars = [];
    this._lastState = null;
    this._disconnectEmitted = false;
    this._onValueChanged = (e) => this._handleNotification(e.target.value);
    this._onGattDisconnect = () => this._cleanup(true);
  }

  async connect() {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    this._lastState = null;

    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'QY-Timer' },
        { namePrefix: 'QY' },
        { namePrefix: 'QiYi' },
        { namePrefix: 'SmartTimer' },
        { namePrefix: 'Timer' }
      ],
      optionalServices: CANDIDATE_SERVICES
    });

    this._device = device;
    this.deviceName = device.name || 'QiYi Smart Timer (Thử nghiệm)';
    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();

    for (const svc of services) {
      const chars = await svc.getCharacteristics().catch(() => []);
      for (const ch of chars) {
        if (ch.properties?.notify || ch.properties?.indicate) {
          try {
            ch.addEventListener('characteristicvaluechanged', this._onValueChanged);
            await ch.startNotifications();
            this._notifyChars.push(ch);
          } catch {
            ch.removeEventListener('characteristicvaluechanged', this._onValueChanged);
          }
        }
      }
    }

    if (this._notifyChars.length === 0) {
      await this.disconnect();
      throw new Error('Không tìm thấy characteristic notify tương thích trên QiYi Smart Timer.');
    }

    this.isConnected = true;
    this._emitState({ state: 'IDLE' });
    return { deviceName: this.deviceName, experimental: true };
  }

  _emitState(payload) {
    if (!payload?.state) return;
    if (payload.state !== 'STOPPED' && payload.state === this._lastState) return;
    this._lastState = payload.state;
    this._emit('state', payload);
  }

  _handleNotification(dataView) {
    if (!dataView || dataView.byteLength === 0) return;
    const raw = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);

    // 1. Kiểm tra khung ASCII Stackmat-over-BLE nếu có
    const ascii = parseAsciiStackmat(raw);
    if (ascii) {
      this._emitState(ascii);
      return;
    }

    // 2. Giải mã AES-128-ECB nếu gói tin bị mã hoá theo chuẩn QiYi
    const bytes = tryDecryptAesEcb(raw) || raw;

    // 3. Phân tích khung nhị phân [0xFE / 0xAA, len, state, ...]
    if (bytes[0] === 0xfe && bytes.length >= 8) {
      const stateCode = bytes[3];
      const mapped = TIMER_STATE_CODE_MAP[stateCode];
      if (mapped) {
        if (mapped === 'STOPPED') {
          const min = bytes[4];
          const sec = bytes[5];
          const ms = bytes[6] | (bytes[7] << 8);
          const timeMs = min * 60000 + sec * 1000 + ms;
          this._emitState({ state: 'STOPPED', timeMs });
        } else {
          this._emitState({ state: mapped });
        }
      }
      return;
    }

    // 4. Khung 5-8 byte dạng nhị phân đơn giản (state byte + thời gian ms)
    if (bytes.length >= 4 && bytes[0] in TIMER_STATE_CODE_MAP) {
      const mapped = TIMER_STATE_CODE_MAP[bytes[0]];
      if (mapped === 'STOPPED' && bytes.length >= 5) {
        const timeMs = (bytes[1] * 60000) + (bytes[2] * 1000) + (bytes[3] | (bytes[4] << 8));
        this._emitState({ state: 'STOPPED', timeMs });
      } else {
        this._emitState({ state: mapped });
      }
    }
  }

  _cleanup(emitDisconnect) {
    if (this._device) {
      this._device.removeEventListener('gattserverdisconnected', this._onGattDisconnect);
    }
    for (const ch of this._notifyChars) {
      ch.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      ch.stopNotifications().catch(() => {});
    }
    this._notifyChars = [];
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
        // Bỏ qua lỗi đóng GATT
      }
    }
  }
}
