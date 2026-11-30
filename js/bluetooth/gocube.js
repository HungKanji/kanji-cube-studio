import { Cube } from '../cube/sim.js';
import { BleEventAdapter } from './gan.js';

const SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const WRITE_CHAR_UUID = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
const NOTIFY_CHAR_UUID = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

const CMD_GET_BATTERY = 0x32;
const CMD_GET_STATE = 0x33;

const MSG_ROTATION = 0x01;
const MSG_STATE = 0x02;
const MSG_ORIENTATION = 0x03;
const MSG_BATTERY = 0x05;

const GOCUBE_MOVES = [
  'B', "B'",
  'F', "F'",
  'U', "U'",
  'D', "D'",
  'R', "R'",
  'L', "L'"
];

// Thứ tự màu trong MsgState của GoCube: 0=B, 1=F, 2=U, 3=D, 4=R, 5=L
const GOCUBE_COLORS = ['B', 'F', 'U', 'D', 'R', 'L'];
// Thứ tự mặt Kociemba U, R, F, D, L, B tương ứng với offset trong MsgState
const KOCIEMBA_FACE_OFFSETS = [18, 36, 9, 27, 45, 0];
// Trong MsgState, mỗi mặt gồm [center, tl, tm, tr, mr, br, bm, bl, ml]
const FACELET_RING_ORDER = [1, 2, 3, 8, 0, 4, 7, 6, 5];

function decodeGoCubeState(payload) {
  if (!payload || payload.length < 54) return null;
  let out = '';
  for (const offset of KOCIEMBA_FACE_OFFSETS) {
    for (const rel of FACELET_RING_ORDER) {
      const colorCode = payload[offset + rel];
      out += GOCUBE_COLORS[colorCode] || '?';
    }
  }
  if (out.includes('?') || out.length !== 54) return null;
  return out;
}

export class GoCubeAdapter extends BleEventAdapter {
  constructor() {
    super();
    this._device = null;
    this._writeChar = null;
    this._notifyChar = null;
    this._sim = new Cube(3);
    this._synced = false;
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
    this._synced = false;
    this._sim = new Cube(3);

    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'GoCube' },
        { namePrefix: 'Rubiks' },
        { services: [SERVICE_UUID] }
      ],
      optionalServices: [SERVICE_UUID]
    });

    this._device = device;
    this.deviceName = device.name || 'GoCube';
    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    this._writeChar = await service.getCharacteristic(WRITE_CHAR_UUID);
    this._notifyChar = await service.getCharacteristic(NOTIFY_CHAR_UUID);

    this._notifyChar.addEventListener('characteristicvaluechanged', this._onValueChanged);
    await this._notifyChar.startNotifications();

    this.isConnected = true;

    // Yêu cầu trạng thái mặt và phần trăm pin ban đầu
    await this._sendCommand(CMD_GET_STATE).catch(() => {});
    await this._sendCommand(CMD_GET_BATTERY).catch(() => {});

    return { deviceName: this.deviceName };
  }

  async _sendCommand(opcode) {
    if (!this._writeChar) return;
    await this._writeChar.writeValue(new Uint8Array([opcode]));
  }

  _handleNotification(dataView) {
    if (!dataView || dataView.byteLength < 4) return;
    const bytes = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
    if (bytes[0] !== 0x2a) return;

    const msgType = bytes[2];
    const hasCrlf = bytes.length >= 2 && bytes[bytes.length - 2] === 0x0d && bytes[bytes.length - 1] === 0x0a;
    const endIdx = hasCrlf ? bytes.length - 3 : bytes.length - 1;
    if (endIdx <= 3) return;
    const payload = bytes.subarray(3, endIdx);

    if (msgType === MSG_ROTATION) {
      for (let i = 0; i < payload.length; i += 2) {
        const move = GOCUBE_MOVES[payload[i]];
        if (!move) continue;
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
    } else if (msgType === MSG_STATE) {
      const facelets = decodeGoCubeState(payload);
      if (facelets) {
        try {
          this._sim = Cube.fromFacelets(facelets);
          this._synced = true;
        } catch {
          this._synced = false;
        }
        this._emit('facelets', facelets);
      }
    } else if (msgType === MSG_ORIENTATION) {
      // Bỏ qua gói định hướng 3D hoặc lưu telemetry khi cần
    } else if (msgType === MSG_BATTERY && payload.length >= 1) {
      const level = Math.max(0, Math.min(100, payload[0]));
      this._emit('battery', level);
    }
  }

  _cleanup(emitDisconnect) {
    if (this._device) {
      this._device.removeEventListener('gattserverdisconnected', this._onGattDisconnect);
    }
    if (this._notifyChar) {
      this._notifyChar.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      this._notifyChar.stopNotifications().catch(() => {});
      this._notifyChar = null;
    }
    this._writeChar = null;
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
