import { ensureFirebase } from './firebase.js';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

/**
 * WebRTC P2P Mesh Handcam/Facecam (<= 4 peers) qua Firestore `rooms/{roomId}/signals`.
 */
export function createRoomWebRTC({
  roomId,
  myUid,
  onLocalStream,
  onPeersChange,
  onStatus
}) {
  const peers = new Map(); // peerUid -> { pc, stream, makingOffer }
  let localStream = null;
  let micEnabled = true;
  let camEnabled = true;
  let speakerMuted = false;
  let facingMode = 'user';
  let signalUnsub = null;
  let fbCtx = null;
  let started = false;
  let destroyed = false;
  const seenSignals = new Set();
  const startedAtMs = Date.now() - 2000;

  function emitPeers() {
    if (!onPeersChange) return;
    const list = [];
    for (const [uid, entry] of peers.entries()) {
      list.push({ uid, stream: entry.stream, muted: speakerMuted });
    }
    onPeersChange(list);
  }

  async function sendSignal(to, type, payload = null) {
    if (!fbCtx || destroyed) return;
    const { collection, addDoc, serverTimestamp } = fbCtx.fns;
    await addDoc(collection(fbCtx.db, 'rooms', roomId, 'signals'), {
      from: myUid,
      to,
      type,
      payload,
      ts: Date.now(),
      createdAt: serverTimestamp()
    }).catch(() => {});
  }

  function getOrCreatePeer(peerUid) {
    if (peers.has(peerUid)) return peers.get(peerUid);
    if (peers.size >= 3) return null; // tối đa 4 người (1 local + 3 remote)

    const pc = new RTCPeerConnection(ICE_CONFIG);
    const remoteStream = new MediaStream();
    const entry = { pc, stream: remoteStream, makingOffer: false };
    peers.set(peerUid, entry);

    if (localStream) {
      for (const track of localStream.getTracks()) {
        pc.addTrack(track, localStream);
      }
    }

    pc.ontrack = (ev) => {
      if (ev.streams && ev.streams[0]) {
        entry.stream = ev.streams[0];
      } else if (ev.track) {
        remoteStream.addTrack(ev.track);
      }
      emitPeers();
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal(peerUid, 'ice', ev.candidate.toJSON());
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        closePeer(peerUid);
      }
    };

    emitPeers();
    return entry;
  }

  function closePeer(peerUid) {
    const entry = peers.get(peerUid);
    if (!entry) return;
    try {
      entry.pc.close();
    } catch {
      // ignore
    }
    peers.delete(peerUid);
    emitPeers();
  }

  async function initiateOffer(peerUid) {
    const entry = getOrCreatePeer(peerUid);
    if (!entry || entry.makingOffer) return;
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      await sendSignal(peerUid, 'offer', {
        type: entry.pc.localDescription.type,
        sdp: entry.pc.localDescription.sdp
      });
    } catch (e) {
      console.warn('[WebRTC] offer error:', e);
    } finally {
      entry.makingOffer = false;
    }
  }

  async function handleSignalDoc(id, data) {
    if (seenSignals.has(id) || destroyed) return;
    seenSignals.add(id);
    if (!data || data.from === myUid) return;
    if (data.to && data.to !== '*' && data.to !== myUid) return;
    if (data.ts && data.ts < startedAtMs && data.type !== 'join') return;

    const from = data.from;
    if (data.type === 'leave') {
      closePeer(from);
      return;
    }
    if (data.type === 'join') {
      getOrCreatePeer(from);
      // Quy ước deterministic tránh đụng độ offer: uid nhỏ hơn tạo offer
      if (myUid < from) {
        await initiateOffer(from);
      } else {
        await sendSignal(from, 'ready', null);
      }
      return;
    }
    if (data.type === 'ready') {
      if (myUid < from) {
        await initiateOffer(from);
      }
      return;
    }

    const entry = getOrCreatePeer(from);
    if (!entry) return;
    const pc = entry.pc;

    try {
      if (data.type === 'offer' && data.payload) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal(from, 'answer', {
          type: pc.localDescription.type,
          sdp: pc.localDescription.sdp
        });
      } else if (data.type === 'answer' && data.payload) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.payload));
        }
      } else if (data.type === 'ice' && data.payload) {
        await pc.addIceCandidate(new RTCIceCandidate(data.payload));
      }
    } catch (e) {
      console.warn('[WebRTC] signal handle error:', e);
    }
  }

  async function start() {
    if (started || destroyed) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      if (onStatus) onStatus('Trình duyệt không hỗ trợ Camera/Mic WebRTC.');
      return;
    }

    fbCtx = await ensureFirebase();
    if (!fbCtx.configured || !fbCtx.db || !fbCtx.fns) return;

    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true
      });
      micEnabled = true;
      camEnabled = true;
      if (onLocalStream) onLocalStream(localStream);
      if (onStatus) onStatus('Camera & Mic đã sẵn sàng');
    } catch {
      // Thử chỉ mở video nếu không có mic hoặc người dùng từ chối mic
      try {
        localStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
        micEnabled = false;
        camEnabled = true;
        if (onLocalStream) onLocalStream(localStream);
        if (onStatus) onStatus('Đã bật Camera (không có Mic)');
      } catch {
        localStream = null;
        micEnabled = false;
        camEnabled = false;
        if (onLocalStream) onLocalStream(null);
        if (onStatus) onStatus('Không có quyền Camera/Mic — chỉ xem luồng đối thủ');
      }
    }

    started = true;
    const { collection, onSnapshot } = fbCtx.fns;
    signalUnsub = onSnapshot(collection(fbCtx.db, 'rooms', roomId, 'signals'), (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === 'added') {
          handleSignalDoc(ch.doc.id, ch.doc.data());
        }
      });
    });

    await sendSignal('*', 'join', null);
  }

  function toggleMic() {
    if (!localStream) return false;
    micEnabled = !micEnabled;
    localStream.getAudioTracks().forEach((t) => { t.enabled = micEnabled; });
    return micEnabled;
  }

  function toggleCam() {
    if (!localStream) return false;
    camEnabled = !camEnabled;
    localStream.getVideoTracks().forEach((t) => { t.enabled = camEnabled; });
    return camEnabled;
  }

  function toggleSpeaker() {
    speakerMuted = !speakerMuted;
    emitPeers();
    return !speakerMuted;
  }

  async function switchCamera() {
    if (!navigator.mediaDevices?.getUserMedia) return facingMode;
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      const newTrack = nextStream.getVideoTracks()[0];
      if (!newTrack) return facingMode;
      newTrack.enabled = camEnabled;

      if (localStream) {
        localStream.getVideoTracks().forEach((t) => {
          t.stop();
          localStream.removeTrack(t);
        });
        localStream.addTrack(newTrack);
      } else {
        localStream = nextStream;
      }

      for (const entry of peers.values()) {
        const sender = entry.pc.getSenders().find((s) => s.track && s.track.kind === 'video');
        if (sender) await sender.replaceTrack(newTrack);
        else entry.pc.addTrack(newTrack, localStream);
      }

      if (onLocalStream) onLocalStream(localStream);
    } catch {
      if (onStatus) onStatus('Thiết bị không có camera thứ hai để chuyển.');
    }
    return facingMode;
  }

  async function destroy() {
    destroyed = true;
    if (signalUnsub) {
      signalUnsub();
      signalUnsub = null;
    }
    if (started) {
      await sendSignal('*', 'leave', null);
    }
    for (const uid of [...peers.keys()]) {
      closePeer(uid);
    }
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      localStream = null;
    }
    if (onLocalStream) onLocalStream(null);
  }

  return {
    start,
    destroy,
    toggleMic,
    toggleCam,
    switchCamera,
    toggleSpeaker,
    getState: () => ({ started, micEnabled, camEnabled, speakerMuted, facingMode })
  };
}
