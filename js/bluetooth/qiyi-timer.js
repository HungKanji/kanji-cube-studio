import {
  BleEventAdapter,
  bytesToMac,
  clearCachedMac,
  getCachedMac,
  macToBytes,
  normalizeMac,
  promptMacAddress,
  saveCachedMac
} from './gan.js';

export const QIYI_TIMER_SERVICE_UUID = '0000fd50-0000-1000-8000-00805f9b34fb';
export const QIYI_TIMER_WRITE_CHAR_UUID = '00000001-0000-1001-8001-00805f9b07d0';
export const QIYI_TIMER_NOTIFY_CHAR_UUID = '00000002-0000-1001-8001-00805f9b07d0';

const LEGACY_TIMER_SERVICES = [
  QIYI_TIMER_SERVICE_UUID,
  '0000ff01-0000-1000-8000-00805f9b34fb',
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb'
];

// Khoá AES-128-ECB cố định của dòng đồng hồ QiYi Smart Timer / QY-Adapter
const QIYI_TIMER_KEY = new Uint8Array(16).fill(0x77);

// 6 byte định danh firmware trong bản tin Hello (byte 5..10 của 17 byte payload)
const HELLO_MAGIC_V1 = new Uint8Array([33, 8, 0, 1, 5, 90]);
const HELLO_MAGIC_V2 = new Uint8Array([36, 5, 0, 4, 77, 20]);

const CMD_HELLO = 0x0001;
const CMD_DP_REPORT = 0x1003;
const GATT_CHUNK_MTU = 20;

export function crc16Modbus(bytes, len = bytes.length) {
  let crc = 0xffff;
  for (let i = 0; i < len; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 1) ? ((crc >> 1) ^ 0xa001) : (crc >> 1);
    }
  }
  return crc & 0xffff;
}

function getTimerAesEcb() {
  const aesjs = globalThis.aesjs;
  if (!aesjs?.ModeOfOperation?.ecb) {
    throw new Error('Thiếu thư viện mã hoá AES (vendor/aes.js).');
  }
  return new aesjs.ModeOfOperation.ecb(QIYI_TIMER_KEY);
}

export function encodeVarint(val) {
  let v = val >>> 0;
  const out = [];
  do {
    let byte = v & 0x7f;
    v >>>= 7;
    if (v !== 0) byte |= 0x80;
    out.push(byte);
  } while (v !== 0);
  return out;
}

export function decodeVarint(bytes, startOffset = 0) {
  let result = 0;
  let shift = 0;
  let pos = startOffset;
  for (let i = 0; i < 4; i++) {
    if (pos >= bytes.length) return null;
    const b = bytes[pos++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return { value: result >>> 0, nextOffset: pos };
    }
    shift += 7;
  }
  return null;
}

function readUint32BE(bytes, offset) {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>> 0
  );
}

function writeUint32BE(buf, offset, val) {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function writeUint16BE(buf, offset, val) {
  buf[offset] = (val >>> 8) & 0xff;
  buf[offset + 1] = val & 0xff;
}

/**
 * Suy luận danh sách ứng viên MAC từ hậu tố tên thiết bị (VD: QY-Adapter-2B0F -> CC:A8:00:00:2B:0F).
 */
export function deriveQiYiTimerMacCandidates(deviceName = '') {
  const clean = String(deviceName || '').trim();
  const m = clean.match(/([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/);
  if (!m) return [];
  const b4 = m[1].toUpperCase();
  const b5 = m[2].toUpperCase();

  if (/adapter/i.test(clean)) {
    return [
      `CC:A8:00:00:${b4}:${b5}`,
      `CC:A1:00:00:${b4}:${b5}`,
      `CC:A1:00:01:${b4}:${b5}`
    ];
  }
  return [
    `CC:A1:00:00:${b4}:${b5}`,
    `CC:A1:00:01:${b4}:${b5}`,
    `CC:A8:00:00:${b4}:${b5}`
  ];
}

/**
 * Đóng gói 17 byte dữ liệu Hello gửi cho QiYi Smart Timer V1 / V2 / QY-Adapter.
 */
export function buildQiYiTimerHelloPayload(mac, { isV2 = false, customMagic = null } = {}) {
  const macRev = macToBytes(mac, true);
  if (!macRev) {
    throw new Error('Địa chỉ MAC không hợp lệ cho QiYi Smart Timer.');
  }
  const payload = new Uint8Array(17);
  const magic = customMagic && customMagic.length === 6
    ? customMagic
    : (isV2 ? HELLO_MAGIC_V2 : HELLO_MAGIC_V1);
  payload.set(magic, 5);
  payload.set(macRev, 11);
  return payload;
}

/**
 * Đóng gói bản tin lệnh thành mảng các khung BLE 20-byte đã mã hoá AES-128-ECB + CRC16-MODBUS.
 */
export function encodeQiYiTimerPackets(sn, responseTo, code, payloadBytes, mtu = GATT_CHUNK_MTU) {
  const data = payloadBytes || new Uint8Array(0);
  const rawLen = 12 + data.length + 2;
  const padLen = 16 - (rawLen % 16);
  const plain = new Uint8Array(rawLen + padLen);

  writeUint32BE(plain, 0, sn >>> 0);
  writeUint32BE(plain, 4, responseTo >>> 0);
  writeUint16BE(plain, 8, code & 0xffff);
  writeUint16BE(plain, 10, data.length & 0xffff);
  plain.set(data, 12);

  const crc = crc16Modbus(plain, 12 + data.length);
  writeUint16BE(plain, 12 + data.length, crc);
  plain.fill(padLen, rawLen);

  const cipher = new Uint8Array(getTimerAesEcb().encrypt(plain));
  const envelope = new Uint8Array(1 + cipher.length);
  envelope[0] = 0x00;
  envelope.set(cipher, 1);

  const chunks = [];
  let pktIdx = 0;
  let pos = 0;
  while (pos < envelope.length) {
    const header = encodeVarint(pktIdx);
    if (pktIdx === 0) {
      header.push(...encodeVarint(envelope.length), 0x40);
    }
    const take = Math.min(mtu - header.length, envelope.length - pos);
    const chunk = new Uint8Array(header.length + take);
    chunk.set(header, 0);
    chunk.set(envelope.subarray(pos, pos + take), header.length);
    chunks.push(chunk);
    pos += take;
    pktIdx++;
  }
  return chunks;
}

/**
 * Giải mã một envelope hoàn chỉnh (sau khi ghép các mảnh BLE) thành thông điệp QiYi Timer.
 */
export function decodeQiYiTimerEnvelope(envelope) {
  if (!envelope || envelope.length < 17) return null;
  const cipherBytes = envelope.subarray(1);
  if (cipherBytes.length % 16 !== 0) return null;

  const plain = new Uint8Array(getTimerAesEcb().decrypt(cipherBytes));
  if (plain.length < 14) return null;

  const sn = readUint32BE(plain, 0);
  const responseTo = readUint32BE(plain, 4);
  const code = (plain[8] << 8) | plain[9];
  const dataLen = (plain[10] << 8) | plain[11];
  if (12 + dataLen + 2 > plain.length) return null;

  const expectedCrc = (plain[12 + dataLen] << 8) | plain[13 + dataLen];
  const actualCrc = crc16Modbus(plain, 12 + dataLen);
  if (expectedCrc !== actualCrc) return null;

  const data = plain.subarray(12, 12 + dataLen);
  const events = [];

  if (code === CMD_HELLO) {
    events.push({ type: 'HELLO_ACK', sn, responseTo, status: data[0] ?? 0 });
  } else if (code === CMD_DP_REPORT) {
    let off = 0;
    while (off + 4 <= data.length) {
      const dpId = data[off];
      const dpType = data[off + 1];
      const dpLen = (data[off + 2] << 8) | data[off + 3];
      off += 4;
      if (off + dpLen > data.length) break;
      const val = data.subarray(off, off + dpLen);
      off += dpLen;

      if (dpId === 1 && dpLen >= 8) {
        const recordId = readUint32BE(val, 0);
        const timeMs = readUint32BE(val, 4);
        const flag = dpLen >= 12 ? readUint32BE(val, 8) : 0;
        events.push({ type: 'RECORD', sn, recordId, timeMs, flag });
      } else if (dpId === 3 && dpLen >= 1) {
        const pct = dpLen >= 4 ? readUint32BE(val, 0) : val[0];
        events.push({ type: 'BATTERY', sn, battery: Math.max(0, Math.min(100, pct)) });
      } else if (dpId === 4 && dpLen >= 5) {
        const rawState = val[0];
        const timeMs = readUint32BE(val, 1);
        let mapped = null;
        if (rawState === 0 || rawState === 5) mapped = 'IDLE';
        else if (rawState === 2) mapped = 'GET_SET';
        else if (rawState === 3) mapped = 'RUNNING';
        else if (rawState === 4) mapped = 'STOPPED';
        else if (rawState === 6) mapped = 'HANDS_ON';
        else if (rawState === 1) mapped = 'INSPECTION';
        if (mapped) {
          events.push({ type: 'STATE', sn, state: mapped, rawState, timeMs, dpType });
        }
      }
    }
  }

  return { sn, responseTo, code, data, events };
}

export class QiYiChunkAssembler {
  constructor() {
    this.reset();
  }

  reset() {
    this._buf = null;
    this._written = 0;
    this._expectedLen = 0;
    this._expectedPkt = 0;
  }

  pushChunk(chunk) {
    if (!chunk || chunk.length < 2) return null;
    const pInfo = decodeVarint(chunk, 0);
    if (!pInfo) {
      this.reset();
      return null;
    }
    const pktNum = pInfo.value;
    let pos = pInfo.nextOffset;

    if (pktNum === 0) {
      const lInfo = decodeVarint(chunk, pos);
      if (!lInfo || lInfo.nextOffset >= chunk.length) {
        this.reset();
        return null;
      }
      const totalLen = lInfo.value;
      pos = lInfo.nextOffset + 1; // Bỏ qua byte protocol version (0x40)
      if (totalLen < 17 || totalLen > 512) {
        this.reset();
        return null;
      }
      this._buf = new Uint8Array(totalLen);
      this._written = 0;
      this._expectedLen = totalLen;
      this._expectedPkt = 0;
    }

    if (!this._buf || pktNum !== this._expectedPkt) {
      this.reset();
      return null;
    }

    const slice = chunk.subarray(pos);
    if (this._written + slice.length > this._expectedLen) {
      this.reset();
      return null;
    }

    this._buf.set(slice, this._written);
    this._written += slice.length;
    this._expectedPkt++;

    if (this._written === this._expectedLen) {
      const complete = this._buf;
      this.reset();
      return complete;
    }
    return null;
  }
}

function parseAsciiStackmat(bytes) {
  if (!bytes || bytes.length < 6) return null;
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

/**
 * Thử đọc địa chỉ MAC thực tế và byte định danh firmware từ gói quảng bá BLE (nếu trình duyệt bật hỗ trợ).
 */
async function tryReadQiYiAdvertisement(device, timeoutMs = 850) {
  if (!device || typeof device.watchAdvertisements !== 'function') return null;
  const abortCtrl = typeof AbortController !== 'undefined' ? new AbortController() : null;

  return new Promise((resolve) => {
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      device.removeEventListener('advertisementreceived', onAdv);
      if (abortCtrl) {
        try { abortCtrl.abort(); } catch {}
      }
      resolve(res);
    };

    const onAdv = (ev) => {
      try {
        const mfMap = ev?.manufacturerData;
        if (!mfMap || typeof mfMap.forEach !== 'function') return;
        let found = null;
        mfMap.forEach((dv) => {
          if (found || !dv || dv.byteLength < 6) return;
          const bytes = new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
          const mac = bytesToMac(bytes.subarray(0, 6), true);
          const customMagic = bytes.length >= 13 ? bytes.subarray(7, 13) : null;
          if (mac) found = { mac, customMagic };
        });
        if (found) finish(found);
      } catch {
        // Bỏ qua lỗi đọc gói quảng bá
      }
    };

    const timer = setTimeout(() => finish(null), timeoutMs);
    device.addEventListener('advertisementreceived', onAdv);
    try {
      const p = abortCtrl
        ? device.watchAdvertisements({ signal: abortCtrl.signal })
        : device.watchAdvertisements();
      Promise.resolve(p).catch(() => finish(null));
    } catch {
      finish(null);
    }
  });
}

export class QiyiTimerAdapter extends BleEventAdapter {
  constructor() {
    super();
    this.experimental = false;
    this._device = null;
    this._writeChar = null;
    this._notifyChars = [];
    this._assembler = new QiYiChunkAssembler();
    this._txSeq = 1;
    this._activeMac = null;
    this._customMagic = null;
    this._handshakeOk = false;
    this._handshakeWaiters = new Set();
    this._lastRecordId = null;
    this._lastStoppedTimeMs = null;
    this._lastStoppedAt = 0;
    this._lastEmittedState = null;
    this._disconnectEmitted = false;
    this._usingFd50 = false;
    this._onValueChanged = (e) => this._handleNotification(e.target?.value);
    this._onGattDisconnect = () => this._cleanup(true);
  }

  getActiveMac() {
    return this._activeMac;
  }

  isHandshakeConfirmed() {
    return this._handshakeOk;
  }

  async connect(opts = {}) {
    if (!navigator?.bluetooth) {
      throw new Error('Trình duyệt không hỗ trợ Web Bluetooth.');
    }
    if (this.isConnected) await this.disconnect();

    this._disconnectEmitted = false;
    this._assembler.reset();
    this._txSeq = 1;
    this._handshakeOk = false;
    this._lastRecordId = null;
    this._lastStoppedTimeMs = null;
    this._lastStoppedAt = 0;
    this._lastEmittedState = null;
    this._usingFd50 = false;

    const device = opts.device || await navigator.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'QY-Timer' },
        { namePrefix: 'QY-Adapter' },
        { namePrefix: 'QY' },
        { namePrefix: 'QiYi' },
        { namePrefix: 'SmartTimer' }
      ],
      optionalServices: LEGACY_TIMER_SERVICES
    });

    this._device = device;
    this.deviceName = device.name || 'QiYi Smart Timer';

    // Thử bắt gói quảng bá BLE nhanh để lấy MAC tự động (nếu trình duyệt cho phép)
    const advInfo = await tryReadQiYiAdvertisement(device, 750);
    this._customMagic = advInfo?.customMagic || null;

    device.addEventListener('gattserverdisconnected', this._onGattDisconnect);

    try {
      await this._openGattChannels(device);
    } catch (err) {
      this._cleanup(false);
      throw err;
    }

    this.isConnected = true;

    if (this._usingFd50 && this._writeChar) {
      const ok = await this._performSmartHandshake({
        explicitMac: opts.macAddress,
        advMac: advInfo?.mac || null
      });
      if (!ok && !this.isConnected) {
        throw new Error('Đã huỷ kết nối hoặc không thể xác thực địa chỉ MAC của QiYi Smart Timer.');
      }
    }

    this._emitState({ state: 'IDLE' });
    return {
      deviceName: this.deviceName,
      mac: this._activeMac,
      handshakeOk: this._handshakeOk
    };
  }

  async _openGattChannels(device) {
    for (const ch of this._notifyChars) {
      ch.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      await ch.stopNotifications().catch(() => {});
    }
    this._notifyChars = [];
    this._writeChar = null;
    this._usingFd50 = false;

    const server = await device.gatt.connect();

    // Ưu tiên dịch vụ chuẩn 0xFD50 của QiYi Smart Timer / QY-Adapter
    const fd50 = await server.getPrimaryService(QIYI_TIMER_SERVICE_UUID).catch(() => null);
    if (fd50) {
      const writeChar = await fd50.getCharacteristic(QIYI_TIMER_WRITE_CHAR_UUID);
      const notifyChar = await fd50.getCharacteristic(QIYI_TIMER_NOTIFY_CHAR_UUID);
      notifyChar.addEventListener('characteristicvaluechanged', this._onValueChanged);
      await notifyChar.startNotifications();
      this._writeChar = writeChar;
      this._notifyChars = [notifyChar];
      this._usingFd50 = true;
      return;
    }

    // Dự phòng cho các bộ chuyển đổi Stackmat BLE dùng dịch vụ 0xFFF0 / 0xFFE0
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
        if (!this._writeChar && (ch.properties?.write || ch.properties?.writeWithoutResponse)) {
          this._writeChar = ch;
        }
      }
    }

    if (this._notifyChars.length === 0) {
      throw new Error(`Không tìm thấy kênh nhận dữ liệu BLE trên "${this.deviceName}".`);
    }
  }

  async _writeChunk(chunk) {
    if (!this._writeChar) return;
    if (typeof this._writeChar.writeValueWithResponse === 'function' && this._writeChar.properties?.write) {
      try {
        await this._writeChar.writeValueWithResponse(chunk);
        return;
      } catch {
        // Thử tiếp phương thức dự phòng bên dưới
      }
    }
    if (typeof this._writeChar.writeValueWithoutResponse === 'function') {
      await this._writeChar.writeValueWithoutResponse(chunk);
      return;
    }
    await this._writeChar.writeValue(chunk);
  }

  async _sendEncryptedCommand(code, payloadBytes, responseTo = 0) {
    if (!this._writeChar) return;
    const sn = this._txSeq++;
    const chunks = encodeQiYiTimerPackets(sn, responseTo, code, payloadBytes);
    for (const chunk of chunks) {
      await this._writeChunk(chunk);
    }
  }

  _waitForHandshake(timeoutMs = 1250) {
    if (this._handshakeOk) return Promise.resolve(true);
    return new Promise((resolve) => {
      const waiter = (val) => {
        clearTimeout(timer);
        this._handshakeWaiters.delete(waiter);
        resolve(val);
      };
      const timer = setTimeout(() => {
        this._handshakeWaiters.delete(waiter);
        resolve(this._handshakeOk);
      }, timeoutMs);
      this._handshakeWaiters.add(waiter);
    });
  }

  _markHandshakeConfirmed() {
    if (!this._handshakeOk) {
      this._handshakeOk = true;
      if (this._device && this._activeMac) {
        saveCachedMac(this._device, this._activeMac);
      }
    }
    for (const w of [...this._handshakeWaiters]) {
      try { w(true); } catch {}
    }
  }

  async _tryHelloWithMac(mac, { isV2, timeoutMs = 1250 } = {}) {
    const norm = normalizeMac(mac);
    if (!norm || !this._device) return false;

    if (!this._device.gatt?.connected) {
      await this._openGattChannels(this._device);
    }

    this._activeMac = norm;
    this._txSeq = 1;
    const payload = buildQiYiTimerHelloPayload(norm, {
      isV2,
      customMagic: this._customMagic
    });
    await this._sendEncryptedCommand(CMD_HELLO, payload, 0);
    const ok = await this._waitForHandshake(timeoutMs);
    if (ok) return true;

    // Nếu thiết bị không phản hồi với header mặc định, thử đổi sang biến thể V1/V2 còn lại
    if (!this._customMagic) {
      this._txSeq = 1;
      const altPayload = buildQiYiTimerHelloPayload(norm, { isV2: !isV2 });
      await this._sendEncryptedCommand(CMD_HELLO, altPayload, 0);
      return this._waitForHandshake(Math.min(1000, timeoutMs));
    }
    return false;
  }

  async _performSmartHandshake({ explicitMac = null, advMac = null } = {}) {
    const isV2 = /v2/i.test(this.deviceName);
    const cached = getCachedMac(this._device);
    const derived = deriveQiYiTimerMacCandidates(this.deviceName);

    const orderedCandidates = [];
    const pushUnique = (m) => {
      const norm = normalizeMac(m);
      if (norm && !orderedCandidates.includes(norm)) orderedCandidates.push(norm);
    };

    pushUnique(explicitMac);
    pushUnique(advMac);
    pushUnique(cached);
    for (const d of derived) pushUnique(d);

    for (const cand of orderedCandidates) {
      try {
        const ok = await this._tryHelloWithMac(cand, {
          isV2,
          timeoutMs: cand === cached || cand === advMac ? 1350 : 950
        });
        if (ok) return true;
      } catch (err) {
        console.debug('[QiYi Timer] Thử MAC thất bại:', cand, err);
      }
    }

    // Nếu không ứng viên tự động nào được timer phản hồi (thường gặp trên QY-Timer-V2 trên desktop), hỏi MAC 1 lần
    const suggested = cached || derived[0] || '';
    const entered = await promptMacAddress(this._device, {
      suggestedMac: suggested,
      hint: `Đồng hồ ${this.deviceName} cần nhập đúng địa chỉ MAC thực tế để mở khoá dữ liệu bấm giờ (sau lần này web sẽ tự lưu lại).`
    });

    if (!entered) {
      await this.disconnect();
      return false;
    }

    try {
      const ok = await this._tryHelloWithMac(entered, { isV2, timeoutMs: 2200 });
      if (ok) return true;
    } catch (err) {
      console.warn('[QiYi Timer] Lỗi gửi Hello sau khi nhập MAC:', err);
    }

    // Vẫn giữ kết nối để người dùng có thể bấm "Đổi MAC" nếu lỡ gõ nhầm 1 ký tự
    return false;
  }

  async changeMacInteractive() {
    if (!this._device) return false;
    const isV2 = /v2/i.test(this.deviceName);
    const entered = await promptMacAddress(this._device, {
      suggestedMac: this._activeMac || getCachedMac(this._device) || '',
      hint: `Nhập lại địa chỉ MAC của ${this.deviceName} để gửi lại gói đồng bộ Hello.`
    });
    if (!entered) return false;
    clearCachedMac(this._device);
    this._handshakeOk = false;
    const ok = await this._tryHelloWithMac(entered, { isV2, timeoutMs: 2200 });
    if (ok) {
      saveCachedMac(this._device, entered);
      this._emitState({ state: 'IDLE' });
    }
    return ok;
  }

  _emitState(payload) {
    if (!payload?.state) return;
    if (payload.state !== 'STOPPED' && payload.state === this._lastEmittedState) return;
    this._lastEmittedState = payload.state;
    this._emit('state', payload);
  }

  _handleNotification(dataView) {
    if (!dataView || dataView.byteLength === 0) return;
    const raw = new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength);

    if (!this._usingFd50) {
      const ascii = parseAsciiStackmat(raw);
      if (ascii) this._emitState(ascii);
      return;
    }

    const envelope = this._assembler.pushChunk(raw);
    if (!envelope) return;

    let decoded = null;
    try {
      decoded = decodeQiYiTimerEnvelope(envelope);
    } catch (err) {
      console.warn('[QiYi Timer] Lỗi giải mã gói BLE:', err);
      return;
    }
    if (!decoded) return;

    this._markHandshakeConfirmed();

    for (const ev of decoded.events) {
      if (ev.type === 'BATTERY') {
        this._emit('battery', ev.battery);
      } else if (ev.type === 'RECORD') {
        // Phản hồi ACK 0x1003 ngay lập tức để đồng hồ ngừng gửi lặp bản ghi
        this._sendEncryptedCommand(CMD_DP_REPORT, new Uint8Array([0x00]), ev.sn).catch(() => {});

        if (ev.recordId !== this._lastRecordId && Number.isFinite(ev.timeMs) && ev.timeMs > 0) {
          this._lastRecordId = ev.recordId;
          this._lastStoppedTimeMs = ev.timeMs;
          this._lastStoppedAt = performance.now();
          this._emitState({ state: 'STOPPED', timeMs: ev.timeMs });
        }
      } else if (ev.type === 'STATE') {
        if (ev.state === 'INSPECTION') {
          // Quan sát WCA được điều khiển đồng nhất trên giao diện web
          continue;
        }
        if (ev.state === 'RUNNING') {
          this._lastStoppedTimeMs = null;
          this._emitState({ state: 'RUNNING', timeMs: ev.timeMs });
        } else if (ev.state === 'STOPPED') {
          const recentlyRecordedSame =
            this._lastStoppedTimeMs !== null &&
            Math.abs(this._lastStoppedTimeMs - ev.timeMs) <= 5 &&
            performance.now() - this._lastStoppedAt < 4000;
          if (!recentlyRecordedSame && Number.isFinite(ev.timeMs) && ev.timeMs > 0) {
            this._lastStoppedTimeMs = ev.timeMs;
            this._lastStoppedAt = performance.now();
            this._emitState({ state: 'STOPPED', timeMs: ev.timeMs });
          }
        } else {
          this._emitState({ state: ev.state });
        }
      }
    }
  }

  _cleanup(emitDisconnect) {
    for (const w of [...this._handshakeWaiters]) {
      try { w(false); } catch {}
    }
    this._handshakeWaiters.clear();

    if (this._device) {
      this._device.removeEventListener('gattserverdisconnected', this._onGattDisconnect);
    }
    for (const ch of this._notifyChars) {
      ch.removeEventListener('characteristicvaluechanged', this._onValueChanged);
      ch.stopNotifications().catch(() => {});
    }
    this._notifyChars = [];
    this._writeChar = null;
    this._assembler.reset();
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
