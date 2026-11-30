import { ensureFirebase, getFirebaseErrorBannerHtml } from '../online/firebase.js';
import { getCurrentUser, openAuthModal } from '../online/auth.js';
import { findRoomByCode, joinRoom, generateRoomCode } from '../online/rooms.js';
import { navigate } from '../core/router.js';
import { copyToClipboard, toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

function renderQrHtml(url) {
  if (typeof window.qrcode !== 'function') {
    return `<div class="badge badge-warn">Không tải được thư viện QR Code.</div>`;
  }
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  return qr.createSvgTag(6, 4);
}

export default {
  async mount(el, params = {}) {
    const routeCode = params.code ? String(params.code).trim().toUpperCase() : '';
    const queryCode = params.query?.code ? String(params.query.code).trim().toUpperCase() : '';

    // Nếu truy cập #/join/:code -> tự động tìm và vào phòng
    if (routeCode) {
      el.innerHTML = `
        <div class="card">
          <h2>🚪 Đang tham gia phòng <span class="mono badge badge-accent">${escapeHtml(routeCode)}</span></h2>
          <p class="muted" id="joinStatus">Đang kiểm tra thông tin phòng...</p>
          <div id="joinActionArea"></div>
        </div>
      `;

      const statusEl = el.querySelector('#joinStatus');
      const actionArea = el.querySelector('#joinActionArea');

      const fb = await ensureFirebase();
      if (!fb.configured || !fb.db) {
        el.innerHTML = getFirebaseErrorBannerHtml('Cần cấu hình Firebase để vào phòng Online', fb.error || '');
        return;
      }

      const me = getCurrentUser();
      if (!me) {
        statusEl.textContent = 'Bạn cần đăng nhập tài khoản KanjiCube Online trước khi tham gia phòng.';
        actionArea.innerHTML = `
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="joinLoginBtn">🔑 Đăng nhập ngay</button>
            <a class="btn" href="#/arena">← Về Đấu Online</a>
          </div>
        `;
        actionArea.querySelector('#joinLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
        return;
      }

      try {
        const room = await findRoomByCode(routeCode);
        if (!room) {
          statusEl.textContent = `Không tìm thấy phòng nào có mã ${routeCode}.`;
          actionArea.innerHTML = `<a class="btn" href="#/arena">← Quay lại sảnh Đấu Online</a>`;
          return;
        }
        if (room.hasPassword && !(room.players || []).includes(me.uid)) {
          statusEl.textContent = `Phòng "${room.name}" có đặt mật khẩu. Nhập mật khẩu để vào:`;
          actionArea.innerHTML = `
            <form id="joinPassForm" style="display:flex; gap:8px; max-width:360px;">
              <input class="input" id="joinPassInput" type="password" placeholder="Mật khẩu phòng..." required>
              <button type="submit" class="btn btn-primary">Vào phòng</button>
            </form>
          `;
          actionArea.querySelector('#joinPassForm').addEventListener('submit', async (ev) => {
            ev.preventDefault();
            try {
              await joinRoom(room.id, actionArea.querySelector('#joinPassInput').value);
              navigate(`/room/${room.id}`);
            } catch (err) {
              toast(err.message || 'Sai mật khẩu', 'error');
            }
          });
          return;
        }
        await joinRoom(room.id);
        navigate(`/room/${room.id}`);
      } catch (err) {
        statusEl.textContent = err.message || 'Không thể tham gia phòng.';
        actionArea.innerHTML = `<a class="btn" href="#/arena">← Về sảnh Đấu Online</a>`;
      }
      return;
    }

    // Trang #/invite: tạo mã mời, QR code & nhập mã 6 ký tự
    let currentCode = queryCode || generateRoomCode(6);
    const buildUrl = (c) => `${window.location.origin}${window.location.pathname}#/join/${c}`;

    function renderInvite() {
      const link = buildUrl(currentCode);
      el.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-title-row">
              <h2>📲 Mã mời & QR Code</h2>
              <button type="button" class="btn btn-sm" id="invRegenBtn">🎲 Tạo mã mới</button>
            </div>
            <p class="muted" style="margin-top:0;">Chia sẻ mã phòng hoặc quét QR để bạn bè vào thẳng phòng đấu của bạn.</p>

            <div style="display:flex; flex-direction:column; align-items:center; gap:12px; padding:14px; border-radius:12px; border:1px solid var(--border); background:rgba(0,0,0,0.2);">
              <div style="background:#ffffff; padding:10px; border-radius:12px; display:inline-flex;">
                ${renderQrHtml(link)}
              </div>
              <div class="mono" style="font-size:1.6rem; font-weight:800; letter-spacing:0.18em; color:var(--accent);">${escapeHtml(currentCode)}</div>
              <div style="display:flex; gap:8px; width:100%;">
                <input class="input mono" id="invLinkOut" readonly value="${escapeHtml(link)}">
                <button type="button" class="btn btn-primary" id="invCopyBtn">📋 Chép</button>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-title-row">
              <h3>🚪 Nhập mã phòng 6 ký tự</h3>
            </div>
            <p class="muted" style="margin-top:0;">Bạn nhận được mã mời từ bạn bè? Nhập 6 ký tự bên dưới để vào phòng ngay:</p>
            <form id="invJoinForm" style="display:flex; flex-direction:column; gap:10px;">
              <input class="input mono" id="invCodeInput" maxlength="6" minlength="6" placeholder="VD: KJC7A9" style="text-transform:uppercase; font-size:1.2rem; letter-spacing:0.15em; text-align:center;" required>
              <button type="submit" class="btn btn-primary btn-lg">Vào phòng đấu →</button>
            </form>
            <div style="margin-top:14px; display:flex; gap:8px; flex-wrap:wrap;">
              <a class="btn" href="#/arena">🏟 Mở Sảnh Đấu Online</a>
              <a class="btn" href="#/friends">👥 Mời bạn bè trực tiếp</a>
            </div>
          </div>
        </div>
      `;

      el.querySelector('#invRegenBtn')?.addEventListener('click', () => {
        currentCode = generateRoomCode(6);
        renderInvite();
      });

      el.querySelector('#invCopyBtn')?.addEventListener('click', (ev) => {
        copyToClipboard(link, ev.currentTarget);
      });

      el.querySelector('#invJoinForm')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const code = el.querySelector('#invCodeInput').value.trim().toUpperCase();
        if (code.length !== 6) {
          toast('Mã phòng phải gồm đúng 6 ký tự.', 'warn');
          return;
        }
        navigate(`/join/${code}`);
      });
    }

    renderInvite();
  },
  unmount() {}
};
