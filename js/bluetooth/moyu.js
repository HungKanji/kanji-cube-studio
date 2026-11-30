import { Cube } from '../cube/sim.js';
import {
  BleEventAdapter,
  getCachedMac,
  macToBytes,
  normalizeMac,
  promptMacAddress,
  saveCachedMac
} from './gan.js';

const SERVICE_UUID = '0783b03e-7735-b5a0-1760-a305d2795cb0';
const NOTIFY_CHAR_UUID = '0783b03e-7735-b5a0-1760-a305d2795cb1';
const WRITE_CHAR_UUID = '0783b03e-7735-b5a0-1760-a305d2795cb2';

// Khoá gốc giao thức MoYu WCU_MY32 (AES-128 với salt MAC)
const MOYU_ROOT_KEY = [
  0x15, 0x77, 0x3a, 0x5c, 0x67, 0x0e, 0x2d, 0x1f,
  0x17, 0x67, 0x2a, 0x13, 0x9b, 0x67, 0x52, 0x57
];
const MOYU_ROOT_IV = [
  0x11, 0x23, 0x26, 0x25, 0x86, 0x2a, 0x2c, 0x3b,
  0x55, 0x06, 0x7f, 0x31, 0x7e, 0x67, 0x21, 0x57
];

const MOYU_MOVES = [
  'F', "F'",
  'B', "B'",
  'U', "U'",
  'D', "D'",
  'L', "L'",
  'R', "R'"
];

const MOYU_FACE_ORDER = ['F', 'B', 'U', 'D', 'L', 'R'];

function readBitWord(bytes, bitOffset, bitLen) {
  let val = 0;
  for (let i = 0; i < bitLen; i++) {
    const bitPos = bitOffset + i;
    const byteIdx = bitPos >> 3;
    const bitInByte = 7 - (bitPos & 7);
    const bit = (bytes[byteIdx] >> bitInByte) & 1;
    val = (val << 1) | bit;
  }
  return val >>> 0;
}

function createMoyuCipher(mac) {
  const aesjs = globalThis.aesjs;
  if (!aesjs?.ModeOfOperation) {
    throw new Error('Thiếu thư viện AES (vendor/aes.js).');
  }
  const salt = macToBytes(mac, true);
  if (!salt || salt.length !== 6) {
    throw new Error('Địa chỉ MAC không hợp lệ.');
  }
  const key = new Uint8Array(MOYU_ROOT_KEY);
  const iv = new Uint8Array(MOYU_ROOT_IV);
  for (let i = 0; i < 6; i++) {
    key[i] = (key[i] + salt[i]) % 255;
    iv[i] = (iv[i] + salt[i]) % 255;
  }

  return {
    encrypt(packet20) {
      const buf = new Uint8Array(packet20);
      if (buf.length < 16) return buf;
      const cbc1 = new aesjs.ModeOfOperation.cbc(key, iv);
      buf.set(cbc1.encrypt(buf.subarray(0, 16)), 0);
      if (buf.length > 16) {
        const cbc2 = new aesjs.ModeOfOperation.cbc(key, iv);
        buf.set(cbc2.encrypt(buf.subarray(buf.length - 16)), buf.length - 16);
      }
      return buf;
    },
    decrypt(packet20) {
      const buf = new Uint8Array(packet20);
      if (buf.length < 16) return buf;
      if (buf.length > 16) {
        const cbc2 = new aesjs.ModeOfOperation.cbc(key, iv);
        buf.set(cbc2.decrypt(buf.subarray(buf.length - 16)), buf.length - 16);
      }
      const cbc1 = new aesjs.ModeOfOperation.cbc(key, iv);
      buf.set(cbc1.decrypt(buf.subarray(0, 16)), 0);
      return buf;
    }
  };
}

function parseMoyuFacelets(bytes) {
  // 48 sticker (bỏ 6 tâm) mã hoá 3 bit/sticker từ bit 8 (byte 1..18) theo thứ tự FBUDLR
  if (bytes.length < 19) return null;
  const faces = {};
  let bitPos = 8;
  for (let f = 0; f < 6; f++) {
    const faceChar = MOYU_FACE_ORDER[f];
    let str = '';
    for (let s = 0; s < 9; s++) {
      if (s === 4) {
        str += faceChar;
      } else {
        const code = readBitWord(bytes, bitPos, 3);
        bitPos += 3;
        const color = MOYU_FACE_ORDER[code];
        if (!color) return null;
        str += color;
      }
    }
    faces[faceChar] = str;
  }
  return faces.U + faces.R + faces.F + faces.D + faces.L + faces.B;
}

export class MoyuCubeAdapter extends BleEventAdapter {
  constructor() {
    super();
    this.experimental = true;
    this._device = null;
    this._writeChar = null;
    this._notifyChar = null;
    this._cipher = null;
    this._lastCounter = null;
    this._sim = new Cube(3);
    this._synced = false;
    this._disconnectEmitted = false;
    this._onValueChanged = (e) => this._handleNotification(e.target.value);
    this._onGattDisconnect = () => this._cleanup(true);
  }

  async connect(opts = {}) {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    this._lastCounter = null;
    this._synced = false;
    this._sim = new Cube(3);

    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'WCU_MY32' },
        { namePrefix: 'WCU' },
        { namePrefix: 'MY32' },
        { namePrefix: 'MoYu' },
        { services: [SERVICE_UUID] }
      ],
      optionalServices: [SERVICE_UUID]
    });

    this._device = device;
    this.deviceName = device.name || 'MoYu WCU (Thử nghiệm)';

    let mac = normalizeMac(opts.macAddress) || getCachedMac(device);
    if (!mac) {
      const suffix = (device.name || '').match(/_([0-9A-Fa-f]{4})$/)?.[1];
      const hint = suffix
        ? `Mẹo: Tên thiết bị có đuôi "${suffix}" thường trùng với 2 byte cuối của địa chỉ MAC.`
        : 'MoYu WCU MY32 cần địa chỉ MAC để tạo khoá AES giải mã gói tin.';
      mac = await promptMacAddress(device, { hint });
    } else {
      saveCachedMac(device, mac);
    }
    if (!mac) {
      this._device = null;
      throw new Error('Đã huỷ nhập địa chỉ MAC cho MoYu WCU.');
    }

    this._cipher = createMoyuCipher(mac);
    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    this._notifyChar = await service.getCharacteristic(NOTIFY_CHAR_UUID);
    this._writeChar = await service.getCharacteristic(WRITE_CHAR_UUID);

    this._notifyChar.addEventListener('characteristicvaluechanged', this._onValueChanged);
    await this._notifyChar.startNotifications();

    this.isConnected = true;

    // Bắt buộc gửi lệnh khởi tạo 0xA1 trước khi cube phát move/state
    await this._sendCommand(0xa1).catch(() => {});
    await this._sendCommand(0xa3).catch(() => {});
    await this._sendCommand(0xa4).catch(() => {});

    return { deviceName: this.deviceName, experimental: true };
  }

  async _sendCommand(opcode) {
    if (!this._writeChar || !this._cipher) return;
    const msg = new Uint8Array(20);
    msg[0] = opcode;
    const encrypted = this._cipher.encrypt(msg);
    await this._writeChar.writeValue(encrypted);
  }

  _handleNotification(dataView) {
    if (!dataView || !this._cipher) return;
    const raw = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
    if (raw.length < 16) return;

    const bytes = this._cipher.decrypt(raw);
    const msgType = bytes[0];

    if (msgType === 0xa5) {
      const counter = bytes[11];
      if (this._lastCounter === null) {
        this._lastCounter = counter;
        return;
      }
      const diff = (counter - this._lastCounter) & 0xff;
      this._lastCounter = counter;
      const count = Math.min(diff, 5);
      const moves = [];
      for (let i = count - 1; i >= 0; i--) {
        const code = readBitWord(bytes, 96 + i * 5, 5);
        const mv = MOYU_MOVES[code];
        if (mv) moves.push(mv);
      }
      for (const move of moves) {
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
    } else if (msgType === 0xa4) {
      const level = Math.max(0, Math.min(100, bytes[1]));
      this._emit('battery', level);
    } else if (msgType === 0xa3) {
      const facelets = parseMoyuFacelets(bytes);
      if (facelets) {
        try {
          this._sim = Cube.fromFacelets(facelets);
          this._synced = true;
        } catch {
          this._synced = false;
        }
        this._emit('facelets', facelets);
      }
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
    this._cipher = null;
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
