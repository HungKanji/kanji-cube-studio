import { Cube } from '../cube/sim.js';
import {
  BleEventAdapter,
  getCachedMac,
  macToBytes,
  normalizeMac,
  promptMacAddress,
  saveCachedMac
} from './gan.js';

const SERVICE_UUID = '0000fff0-0000-1000-8000-00805f9b34fb';
const CHAR_UUID = '0000fff6-0000-1000-8000-00805f9b34fb';

// Khoá AES-128-ECB công khai theo đặc tả qiyi_smartcube_protocol
const QIYI_AES_KEY = new Uint8Array([
  0x57, 0xb1, 0xf9, 0xab, 0xcd, 0x5a, 0xe8, 0xa7,
  0x9c, 0xb9, 0x8c, 0xe7, 0x57, 0x8c, 0x51, 0x08
]);

const QIYI_MOVES = {
  1: "L'",
  2: 'L',
  3: "R'",
  4: 'R',
  5: "D'",
  6: 'D',
  7: "U'",
  8: 'U',
  9: "F'",
  10: 'F',
  11: "B'",
  12: 'B'
};

// Mã màu 4-bit trong Cube Hello (0..5) -> mặt chuẩn
const QIYI_COLORS = ['L', 'R', 'D', 'U', 'F', 'B'];

function crc16Modbus(bytes, len = bytes.length) {
  let crc = 0xffff;
  for (let i = 0; i < len; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 1) ? ((crc >> 1) ^ 0xa001) : (crc >> 1);
    }
  }
  return crc & 0xffff;
}

function getAesEcb() {
  const aesjs = globalThis.aesjs;
  if (!aesjs?.ModeOfOperation?.ecb) {
    throw new Error('Thiếu thư viện AES (vendor/aes.js).');
  }
  return new aesjs.ModeOfOperation.ecb(QIYI_AES_KEY);
}

function encryptQiYiPacket(payload) {
  const totalLen = payload.length + 4; // 0xfe + len + payload + crc16(2)
  const paddedLen = Math.ceil(totalLen / 16) * 16;
  const plain = new Uint8Array(paddedLen);
  plain[0] = 0xfe;
  plain[1] = totalLen;
  plain.set(payload, 2);
  const crc = crc16Modbus(plain, totalLen - 2);
  plain[totalLen - 2] = crc & 0xff;
  plain[totalLen - 1] = (crc >> 8) & 0xff;
  return new Uint8Array(getAesEcb().encrypt(plain));
}

function decryptQiYiPacket(rawBytes) {
  if (!rawBytes || rawBytes.length < 16 || rawBytes.length % 16 !== 0) return null;
  const plain = new Uint8Array(getAesEcb().decrypt(rawBytes));
  if (plain[0] !== 0xfe) return null;
  const len = plain[1];
  if (len < 5 || len > plain.length) return null;
  const expected = crc16Modbus(plain, len - 2);
  const actual = plain[len - 2] | (plain[len - 1] << 8);
  if (expected !== actual) return null;
  return plain.subarray(0, len);
}

function parseQiYiFacelets(bytes) {
  // 27 byte (bytes[7..33]) chứa 54 nibble theo thứ tự L, R, D, U, F, B (mỗi mặt 9 ô)
  if (bytes.length < 34) return null;
  const nibbles = [];
  for (let i = 7; i < 34; i++) {
    nibbles.push(bytes[i] & 0x0f);
    nibbles.push((bytes[i] >> 4) & 0x0f);
  }
  if (nibbles.length !== 54) return null;

  const faceMap = {};
  const qiyiOrder = ['L', 'R', 'D', 'U', 'F', 'B'];
  for (let f = 0; f < 6; f++) {
    let s = '';
    for (let k = 0; k < 9; k++) {
      const c = QIYI_COLORS[nibbles[f * 9 + k]];
      if (!c) return null;
      s += c;
    }
    faceMap[qiyiOrder[f]] = s;
  }
  return faceMap.U + faceMap.R + faceMap.F + faceMap.D + faceMap.L + faceMap.B;
}

export class QiyiCubeAdapter extends BleEventAdapter {
  constructor() {
    super();
    this.experimental = true;
    this._device = null;
    this._char = null;
    this._sim = new Cube(3);
    this._synced = false;
    this._lastTs = null;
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
    this._lastTs = null;
    this._synced = false;
    this._sim = new Cube(3);

    const device = await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'QY-QYSC' },
        { namePrefix: 'XMD-Tornado' },
        { namePrefix: 'QY-' },
        { namePrefix: 'QiYi' },
        { namePrefix: 'Tornado' }
      ],
      optionalServices: [SERVICE_UUID]
    });

    this._device = device;
    this.deviceName = device.name || 'QiYi Smart Cube (Thử nghiệm)';

    let mac = normalizeMac(opts.macAddress) || getCachedMac(device);
    if (!mac) {
      mac = await promptMacAddress(device, {
        hint: 'QiYi / Tornado Smart Cube cần địa chỉ MAC để gửi gói App Hello giải mã AES-128-ECB.'
      });
    } else {
      saveCachedMac(device, mac);
    }
    if (!mac) {
      this._device = null;
      throw new Error('Đã huỷ nhập địa chỉ MAC cho QiYi Smart Cube.');
    }

    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    const char = await service.getCharacteristic(CHAR_UUID);
    this._char = char;

    char.addEventListener('characteristicvaluechanged', this._onValueChanged);
    await char.startNotifications();

    this.isConnected = true;

    // Gửi gói App Hello (op = 0x00) kèm 6 byte MAC đảo ngược
    const macRev = macToBytes(mac, true);
    const helloPayload = new Uint8Array(17);
    helloPayload[0] = 0x00;
    helloPayload.set(macRev, 11);
    await this._writeFrame(helloPayload);

    return { deviceName: this.deviceName, experimental: true };
  }

  async _writeFrame(payload) {
    if (!this._char) return;
    const encrypted = encryptQiYiPacket(payload);
    await this._char.writeValue(encrypted);
  }

  async _sendAck(headerBytes) {
    const ackPayload = new Uint8Array(5);
    ackPayload[0] = 0x04;
    for (let i = 0; i < 4 && i < headerBytes.length; i++) {
      ackPayload[i + 1] = headerBytes[i];
    }
    await this._writeFrame(ackPayload).catch(() => {});
  }

  _handleNotification(dataView) {
    if (!dataView) return;
    const raw = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);
    const frame = decryptQiYiPacket(raw);
    if (!frame) return;

    const op = frame[2];
    if (op === 0x02) {
      // Cube Hello
      this._sendAck(frame.subarray(3, 7));
      if (frame.length > 35 && frame[35] <= 100) {
        this._emit('battery', frame[35]);
      }
      const facelets = parseQiYiFacelets(frame);
      if (facelets) {
        try {
          this._sim = Cube.fromFacelets(facelets);
          this._synced = true;
        } catch {
          this._synced = false;
        }
        this._emit('facelets', facelets);
      }
    } else if (op === 0x03) {
      // State Change / Move
      if (frame.length > 91 && frame[91] === 1) {
        this._sendAck(frame.subarray(3, 7));
      }
      const tsField = ((frame[3] << 24) | (frame[4] << 16) | (frame[5] << 8) | frame[6]) >>> 0;
      if (this._lastTs === tsField) return;
      this._lastTs = tsField;

      if (frame.length > 35 && frame[35] <= 100) {
        this._emit('battery', frame[35]);
      }

      const moveCode = frame[34];
      const move = QIYI_MOVES[moveCode];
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
