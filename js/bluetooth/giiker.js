import { Cube } from '../cube/sim.js';
import { BleEventAdapter } from './gan.js';

const SERVICE_UUID = '0000aadb-0000-1000-8000-00805f9b34fb';
const CHAR_UUID = '0000aadc-0000-1000-8000-00805f9b34fb';
const EXTRA_SERVICE_UUID = '0000aaaa-0000-1000-8000-00805f9b34fb';
const EXTRA_NOTIFY_UUID = '0000aaab-0000-1000-8000-00805f9b34fb';
const EXTRA_WRITE_UUID = '0000aaac-0000-1000-8000-00805f9b34fb';

// Khoá giải mã gói tin 20 byte trên firmware GiiKER mới (flag 0xA7 ở byte 18)
const GIIKER_KEY = [
  176, 81, 104, 224, 86, 137, 237, 119,
  38, 26, 193, 161, 210, 126, 150, 81,
  93, 13, 236, 249, 89, 235, 88, 24,
  113, 81, 214, 131, 130, 199, 2, 169,
  39, 165, 171, 41
];

const FACES = ['B', 'D', 'L', 'U', 'R', 'F'];
const SOLVED_PREFIX = [
  0x12, 0x34, 0x56, 0x78,
  0x33, 0x33, 0x33, 0x33,
  0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc,
  0x00, 0x00
];

function isSolvedStateBytes(bytes) {
  for (let i = 0; i < SOLVED_PREFIX.length; i++) {
    if (bytes[i] !== SOLVED_PREFIX[i]) return false;
  }
  return true;
}

function decodeGiikerPacket(dataView) {
  const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength).slice();
  if (bytes.length < 18) return null;

  if (bytes.length >= 20 && bytes[18] === 0xa7) {
    const k1 = (bytes[19] >> 4) & 0x0f;
    const k2 = bytes[19] & 0x0f;
    for (let i = 0; i < 18; i++) {
      bytes[i] = (bytes[i] + GIIKER_KEY[i + k1] + GIIKER_KEY[i + k2]) & 0xff;
    }
  }

  return bytes;
}

function parseMoveByte(byteVal) {
  const faceIdx = ((byteVal >> 4) & 0x0f) - 1;
  const turn = byteVal & 0x0f;
  const face = FACES[faceIdx];
  if (!face) return null;
  if (turn === 1) return face;
  if (turn === 2) return face + '2';
  if (turn === 3 || turn === 9) return face + "'";
  return null;
}

export class GiikerCubeAdapter extends BleEventAdapter {
  constructor() {
    super();
    this._device = null;
    this._char = null;
    this._extraNotify = null;
    this._sim = new Cube(3);
    this._synced = false;
    this._lastStateHex = null;
    this._disconnectEmitted = false;
    this._onValueChanged = (e) => this._handleNotification(e.target.value);
    this._onExtraChanged = (e) => this._handleExtraNotification(e.target.value);
    this._onGattDisconnect = () => this._cleanup(true);
  }

  async connect() {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    this._lastStateHex = null;
    this._synced = false;
    this._sim = new Cube(3);

    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'Gi' },
        { namePrefix: 'Mi' },
        { services: [SERVICE_UUID] }
      ],
      optionalServices: [SERVICE_UUID, EXTRA_SERVICE_UUID]
    });

    this._device = device;
    this.deviceName = device.name || 'GiiKER Smart Cube';
    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    const char = await service.getCharacteristic(CHAR_UUID);
    this._char = char;

    try {
      const initial = await char.readValue();
      if (initial) this._handleNotification(initial, true);
    } catch {
      // Một số firmware không cho read trực tiếp, sẽ nhận qua notify
    }

    char.addEventListener('characteristicvaluechanged', this._onValueChanged);
    await char.startNotifications();

    // Thử đọc pin từ service phụ nếu có
    try {
      const extraSvc = await server.getPrimaryService(EXTRA_SERVICE_UUID);
      const notifyChar = await extraSvc.getCharacteristic(EXTRA_NOTIFY_UUID);
      const writeChar = await extraSvc.getCharacteristic(EXTRA_WRITE_UUID);
      this._extraNotify = notifyChar;
      notifyChar.addEventListener('characteristicvaluechanged', this._onExtraChanged);
      await notifyChar.startNotifications();
      await writeChar.writeValue(new Uint8Array([0xb5]));
    } catch {
      // Không bắt buộc nếu firmware không hỗ trợ
    }

    this.isConnected = true;
    return { deviceName: this.deviceName };
  }

  _handleNotification(dataView, isInitial = false) {
    if (!dataView) return;
    const bytes = decodeGiikerPacket(dataView);
    if (!bytes) return;

    const stateHex = Array.from(bytes.subarray(0, 16))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const isFirst = this._lastStateHex === null;
    if (stateHex === this._lastStateHex) return;
    this._lastStateHex = stateHex;

    if (isSolvedStateBytes(bytes)) {
      this._sim = new Cube(3);
      this._synced = true;
      if (!isFirst && !isInitial) {
        const move = parseMoveByte(bytes[16]);
        if (move) this._emit('move', { move, ts: performance.now() });
      }
      this._emit('facelets', this._sim.toFacelets());
      return;
    }

    if (isFirst || isInitial) {
      // Không phát move giả cho lần đọc đầu tiên
      return;
    }

    const move = parseMoveByte(bytes[16]);
    if (move) {
      let nextFacelets = null;
      if (this._synced) {
        try {
          this._sim.applyMoveInPlace(move);
          nextFacelets = this._sim.toFacelets();
        } catch {
          this._synced = false;
        }
      }
      this._emit('move', { move, ts: performance.now() });
      if (nextFacelets) this._emit('facelets', nextFacelets);
    }
  }

  _handleExtraNotification(dataView) {
    if (!dataView || dataView.byteLength < 2) return;
    if (dataView.getUint8(0) === 0xb5) {
      const level = Math.max(0, Math.min(100, dataView.getUint8(1)));
      this._emit('battery', level);
    }
  }

  _cleanup(emitDisconnect) {
    if (this._device) {
      this._device.removeEventListener('gattserverdisconnected', this._onGattDisconnect);
    }
    if (this._char) {
      this._char.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      this._char.stopNotifications().catch(() => {});
      this._char = null;
    }
    if (this._extraNotify) {
      this._extraNotify.removeEventListener('characteristicvaluechanged', this._onExtraChanged);
      this._extraNotify.stopNotifications().catch(() => {});
      this._extraNotify = null;
    }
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
