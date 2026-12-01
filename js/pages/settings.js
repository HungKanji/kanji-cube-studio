import { store, DEFAULT_SCHEME } from '../core/store.js';
import { PRESET_GRADIENTS, PRESET_WALLPAPERS, saveMediaBlob, deleteMediaBlob, resizeImageToDataUrl } from '../core/media.js';
import { openWallpaperStudioModal } from '../core/theme-picker.js';
import { setBgMusicBlob, setBgMusicVolume, stopBgMusic, toggleBgMusic, isBgMusicPlaying } from '../core/audio.js';
import { toast, confirmDialog } from '../core/ui.js';
import { redeemPromoCode } from '../gamify/xp.js';
import { startTour } from '../core/tour.js';
import { EVENTS } from '../data/events.js';

const SETTINGS_TABS = [
  { id: 'appearance', label: 'Giao diện & Hình nền' },
  { id: 'timer', label: 'Timer & Phím' },
  { id: 'audio', label: 'Âm thanh & Nhạc' },
  { id: 'profile', label: 'Hồ sơ Cuber' },
  { id: 'bluetooth', label: 'Bluetooth' },
  { id: 'firebase', label: 'Kết nối Firebase & Coach AI' },
  { id: 'data', label: 'Dữ liệu & Ngôn ngữ' }
];

let activeTab = 'appearance';

export default {
  mount(el) {
    function render() {
      const st = store.get();
      el.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <h2>Cài đặt Hệ thống</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button id="replayTourBtn" type="button" class="btn btn-sm">🗺️ Xem lại hướng dẫn</button>
              <a class="btn btn-sm" href="#/home">← Về sảnh</a>
            </div>
          </div>
          <div class="tabs-bar">
            ${SETTINGS_TABS.map((t) => `<button type="button" class="tab-chip ${activeTab === t.id ? 'active' : ''}" data-stab="${t.id}">${t.label}</button>`).join('')}
          </div>
          <div id="settingsBody"></div>
        </div>
      `;
      el.querySelector('#replayTourBtn').addEventListener('click', () => startTour(true));
      el.querySelectorAll('[data-stab]').forEach((b) => {
        b.addEventListener('click', () => {
          activeTab = b.getAttribute('data-stab');
          render();
        });
      });
      renderBody(el.querySelector('#settingsBody'), st, render);
    }
    render();
  },
  unmount() {}
};

function renderBody(host, st, rerender) {
  if (activeTab === 'appearance') {
    host.innerHTML = `
      <div class="grid-2">
        <div>
          <h3>Chế độ &amp; Màu sắc</h3>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <label>Chế độ hiển thị:
              <select id="setThemeMode" class="input">
                <option value="dark" ${st.themeMode === 'dark' ? 'selected' : ''}>Tối (Dark Glass)</option>
                <option value="light" ${st.themeMode === 'light' ? 'selected' : ''}>Sáng (Light Glass)</option>
                <option value="system" ${st.themeMode === 'system' ? 'selected' : ''}>Theo hệ thống</option>
                <option value="tet" ${st.themeMode === 'tet' ? 'selected' : ''}>Tết (Hoa mai / đào)</option>
              </select>
            </label>
            <label><input id="setTetEff" type="checkbox" ${st.tetEffects !== false ? 'checked' : ''}> Bật hiệu ứng hoa Tết rơi (khi dùng theme Tết)</label>
            <label>Màu nhấn (Accent):
              <input id="setAccent" type="color" value="${st.accentColor || '#00e5a3'}" style="height:38px;width:100%;border-radius:8px;border:1px solid var(--border);background:none;">
            </label>
            <label>Độ mờ kính (Blur): <span class="mono" id="blurVal">${st.glassBlur ?? 14}px</span>
              <input id="setBlur" type="range" min="0" max="28" value="${st.glassBlur ?? 14}" style="width:100%;">
            </label>
          </div>
          <h4 style="margin-top:16px;">Phối màu Cube (WCA)</h4>
          <div class="grid-3">
            ${['U', 'F', 'R', 'L', 'B', 'D'].map((f) => `
              <label style="display:flex;align-items:center;gap:8px;">
                <strong class="mono">${f}</strong>
                <input type="color" data-scheme="${f}" value="${st.cubeScheme?.[f] || DEFAULT_SCHEME[f]}" style="width:46px;height:30px;border:none;background:none;">
              </label>
            `).join('')}
          </div>
          <button id="resetSchemeBtn" type="button" class="btn btn-sm" style="margin-top:8px;">Khôi phục màu chuẩn WCA</button>
        </div>

        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <h3 style="margin:0;">Hình nền &amp; Chủ đề Đa sắc</h3>
            <button id="openWpStudioBtn" type="button" class="btn-rainbow-pill">🎨 Mở Kho Hình Nền Đầy Đủ</button>
          </div>
          <div style="margin-bottom:12px;">
            <span class="muted" style="font-size:0.8rem;">Kho Hình nền HD (${PRESET_WALLPAPERS.length} cảnh):</span>
            <div class="wp-thumb-grid" style="margin-top:6px;">
              ${PRESET_WALLPAPERS.map((w) => `
                <button type="button" class="wp-thumb-card ${st.wallpaperType === 'preset' && st.wallpaperValue === w.id ? 'active' : ''}" data-wp="${w.id}">
                  <div class="wp-thumb-img" style="height:68px;background-image:url('${w.path}');">
                    <span class="wp-thumb-tag">${w.tag}</span>
                  </div>
                  <div class="wp-thumb-title">${w.name}</div>
                </button>
              `).join('')}
            </div>
          </div>
          <div style="margin-bottom:12px;">
            <span class="muted" style="font-size:0.8rem;">Nền Chuyển màu Đa sắc (${PRESET_GRADIENTS.length} mẫu):</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              ${PRESET_GRADIENTS.map((g) => `<button type="button" class="btn btn-sm" data-grad="${g.id}">${g.name}</button>`).join('')}
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <label>Chất lượng hiển thị:
              <select id="setWpQuality" class="input">
                ${['1080p', '2K', '4K', '8K'].map((q) => `<option value="${q}" ${st.wallpaperQuality === q ? 'selected' : ''}>${q}</option>`).join('')}
              </select>
            </label>
            <label>Dán URL ảnh hoặc video (MP4/WEBM):
              <div style="display:flex;gap:6px;">
                <input id="setWpUrl" class="input" placeholder="https://..." value="${st.wallpaperType === 'url' ? st.wallpaperValue : ''}">
                <button id="applyWpUrlBtn" class="btn btn-primary btn-sm" type="button">Áp dụng</button>
              </div>
            </label>
            <label>Tải ảnh nền từ máy (JPG/PNG/WEBP):
              <input id="uploadWpImg" type="file" accept="image/*" class="input">
            </label>
            <label>Tải video nền từ máy (MP4/WEBM):
              <input id="uploadWpVid" type="file" accept="video/*" class="input">
            </label>
          </div>
        </div>
      </div>
    `;

    host.querySelector('#setThemeMode').addEventListener('change', (e) => store.update({ themeMode: e.target.value }));
    host.querySelector('#setTetEff').addEventListener('change', (e) => store.update({ tetEffects: e.target.checked }));
    host.querySelector('#setAccent').addEventListener('input', (e) => store.update({ accentColor: e.target.value }));
    host.querySelector('#setAccent').addEventListener('change', (e) => store.update({ accentColor: e.target.value }));
    host.querySelector('#setBlur').addEventListener('input', (e) => {
      host.querySelector('#blurVal').textContent = e.target.value + 'px';
      store.update({ glassBlur: Number(e.target.value) });
    });
    host.querySelectorAll('[data-scheme]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const face = inp.getAttribute('data-scheme');
        store.update({ cubeScheme: { ...store.get().cubeScheme, [face]: inp.value } });
      });
    });
    host.querySelector('#resetSchemeBtn').addEventListener('click', () => {
      store.update({ cubeScheme: { ...DEFAULT_SCHEME } });
      rerender();
    });
    host.querySelector('#openWpStudioBtn')?.addEventListener('click', () => openWallpaperStudioModal());
    host.querySelectorAll('[data-grad]').forEach((b) => {
      b.addEventListener('click', () => {
        store.update({ wallpaperType: 'gradient', wallpaperValue: b.getAttribute('data-grad'), userPickedWallpaper: true });
        rerender();
      });
    });
    host.querySelectorAll('[data-wp]').forEach((b) => {
      b.addEventListener('click', () => {
        store.update({ wallpaperType: 'preset', wallpaperValue: b.getAttribute('data-wp'), userPickedWallpaper: true });
        rerender();
      });
    });
    host.querySelector('#setWpQuality').addEventListener('change', (e) => store.update({ wallpaperQuality: e.target.value }));
    host.querySelector('#applyWpUrlBtn').addEventListener('click', () => {
      const url = host.querySelector('#setWpUrl').value.trim();
      if (!url) return;
      store.update({ wallpaperType: 'url', wallpaperValue: url });
      toast('Đã áp dụng hình nền URL', 'success');
    });
    host.querySelector('#uploadWpImg').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      await saveMediaBlob('wallpaper', f, { name: f.name });
      store.update({ wallpaperType: 'custom-image', wallpaperValue: f.name });
      toast('Đã lưu ảnh nền vào IndexedDB!', 'success');
    });
    host.querySelector('#uploadWpVid').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      await saveMediaBlob('wallpaper-video', f, { name: f.name });
      store.update({ wallpaperType: 'custom-video', wallpaperValue: f.name });
      toast('Đã lưu video nền vào IndexedDB!', 'success');
    });
  } else if (activeTab === 'timer') {
    host.innerHTML = `
      <div class="grid-2">
        <div style="display:flex;flex-direction:column;gap:10px;">
          <label>Ngưỡng giữ phím Space / chạm (ms):
            <select id="setHold" class="input">
              ${[0, 120, 250, 300, 400, 550].map((v) => `<option value="${v}" ${st.holdThreshold === v ? 'selected' : ''}>${v}ms${v === 300 ? ' (Mặc định)' : ''}</option>`).join('')}
            </select>
          </label>
          <label>Tần số quét hiển thị đồng hồ (Hz):
            <select id="setHz" class="input">
              ${[30, 50, 60, 90, 120, 144, 240].map((hz) => `<option value="${hz}" ${st.refreshHz === hz ? 'selected' : ''}>${hz}Hz</option>`).join('')}
            </select>
          </label>
          <label>Số chữ số thập phân:
            <select id="setPrec" class="input">
              <option value="2" ${st.precision === 2 ? 'selected' : ''}>0.00 (2 chữ số)</option>
              <option value="3" ${st.precision === 3 ? 'selected' : ''}>0.000 (3 chữ số / 1ms)</option>
            </select>
          </label>
          <label>Font chữ đồng hồ:
            <select id="setFont" class="input">
              <option value="dseg7" ${st.timerFont === 'dseg7' ? 'selected' : ''}>7-Đoạn (DSEG7 Classic)</option>
              <option value="mono" ${st.timerFont === 'mono' ? 'selected' : ''}>Monospace hiện đại</option>
              <option value="sans" ${st.timerFont === 'sans' ? 'selected' : ''}>Sans-serif</option>
            </select>
          </label>
          <label>Cỡ chữ đồng hồ: <span class="mono" id="szVal">${st.timerSize}%</span>
            <input id="setTimerSz" type="range" min="60" max="150" value="${st.timerSize || 100}" style="width:100%;">
          </label>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <label><input id="setInsp" type="checkbox" ${st.inspection ? 'checked' : ''}> Bật quan sát 15s chuẩn WCA</label>
          <label><input id="setInspVoice" type="checkbox" ${st.inspectionVoice ? 'checked' : ''}> Đọc mốc 8 giây &amp; 12 giây bằng giọng nói</label>
          <label><input id="setHide" type="checkbox" ${st.hideWhileRunning ? 'checked' : ''}> Ẩn số thời gian khi đang giải</label>
          <label><input id="setSusp" type="checkbox" ${st.suspiciousCheck ? 'checked' : ''}> Cảnh báo nghi vấn nếu 3×3 dưới 2.50s</label>
          <label>Số giai đoạn (Multi-phase splits):
            <select id="setPhase" class="input">
              ${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}" ${st.multiPhaseCount === n ? 'selected' : ''}>${n} giai đoạn</option>`).join('')}
            </select>
          </label>
        </div>
      </div>
    `;
    host.querySelector('#setHold').addEventListener('change', (e) => store.update({ holdThreshold: Number(e.target.value) }));
    host.querySelector('#setHz').addEventListener('change', (e) => store.update({ refreshHz: Number(e.target.value) }));
    host.querySelector('#setPrec').addEventListener('change', (e) => store.update({ precision: Number(e.target.value) }));
    host.querySelector('#setFont').addEventListener('change', (e) => store.update({ timerFont: e.target.value }));
    host.querySelector('#setTimerSz').addEventListener('input', (e) => {
      host.querySelector('#szVal').textContent = e.target.value + '%';
      store.update({ timerSize: Number(e.target.value) });
    });
    host.querySelector('#setInsp').addEventListener('change', (e) => store.update({ inspection: e.target.checked }));
    host.querySelector('#setInspVoice').addEventListener('change', (e) => store.update({ inspectionVoice: e.target.checked }));
    host.querySelector('#setHide').addEventListener('change', (e) => store.update({ hideWhileRunning: e.target.checked }));
    host.querySelector('#setSusp').addEventListener('change', (e) => store.update({ suspiciousCheck: e.target.checked }));
    host.querySelector('#setPhase').addEventListener('change', (e) => store.update({ multiPhaseCount: Number(e.target.value) }));
  } else if (activeTab === 'audio') {
    host.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;max-width:540px;">
        <label><input id="setSound" type="checkbox" ${st.soundEnabled ? 'checked' : ''}> Bật hiệu ứng âm thanh &amp; giọng đọc</label>
        <label>Tải nhạc nền luyện tập (MP3 / MP4 / WAV):
          <input id="uploadMusic" type="file" accept="audio/*,video/mp4" class="input">
        </label>
        <label>Âm lượng nhạc nền:
          <input id="musicVol" type="range" min="0" max="1" step="0.05" value="${st.musicVolume ?? 0.35}" style="width:100%;">
        </label>
        <div style="display:flex;gap:8px;">
          <button id="toggleMusicBtn" type="button" class="btn btn-primary">${isBgMusicPlaying() ? '⏸ Tạm dừng nhạc' : '▶ Phát nhạc'}</button>
          <button id="clearMusicBtn" type="button" class="btn btn-danger">Xoá nhạc đã tải</button>
        </div>
      </div>
    `;
    host.querySelector('#setSound').addEventListener('change', (e) => store.update({ soundEnabled: e.target.checked }));
    host.querySelector('#uploadMusic').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      await saveMediaBlob('music', f, { name: f.name });
      setBgMusicBlob(f, store.get().musicVolume ?? 0.35, true);
      toast('Đã lưu và phát nhạc nền!', 'success');
      rerender();
    });
    host.querySelector('#musicVol').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      store.update({ musicVolume: v });
      setBgMusicVolume(v);
    });
    host.querySelector('#toggleMusicBtn').addEventListener('click', () => {
      toggleBgMusic(!isBgMusicPlaying());
      rerender();
    });
    host.querySelector('#clearMusicBtn').addEventListener('click', async () => {
      stopBgMusic();
      await deleteMediaBlob('music');
      toast('Đã xoá nhạc nền', 'info');
      rerender();
    });
  } else if (activeTab === 'profile') {
    const p = st.profile || {};
    host.innerHTML = `
      <div class="grid-2">
        <div style="display:flex;flex-direction:column;gap:10px;">
          <label>Tên Cuber: <input id="pName" class="input" value="${p.name || 'HùngKanji'}"></label>
          <label>Châm ngôn: <textarea id="pMotto" class="input" rows="2">${p.motto || ''}</textarea></label>
          <label>Phương pháp chính: <input id="pMethod" class="input" value="${p.method || 'CFOP'}"></label>
          <label>Mục tiêu hiện tại: <input id="pSub" class="input" value="${p.sub || 'Sub-15'}"></label>
          <label>Cube &amp; setup (nam châm/tension): <input id="pCube" class="input" value="${p.mainCube || ''}"></label>
          <label>Môn sở trường:
            <select id="pFav" class="input">
              ${EVENTS.map((ev) => `<option value="${ev.id}" ${p.favEvent === ev.id ? 'selected' : ''}>${ev.name}</option>`).join('')}
            </select>
          </label>
          <label>Tay thuận fingertrick:
            <select id="pHand" class="input">
              ${['Phải', 'Trái', 'Hai tay'].map((h) => `<option value="${h}" ${(p.handedness || 'Phải') === h ? 'selected' : ''}>${h}</option>`).join('')}
            </select>
          </label>
          <button id="saveProfileBtn" type="button" class="btn btn-primary">Lưu Thẻ Cuber</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <label>Đổi Avatar (tự nén ≤ 256px):
            <input id="pAvatarFile" type="file" accept="image/*" class="input">
          </label>
          <label>URL Ảnh bìa thẻ Cuber:
            <input id="pCoverUrl" class="input" value="${p.coverUrl || ''}" placeholder="https://...">
          </label>
          <div class="card" style="margin:0;">
            <h4>Mã quà tặng (Promo Code)</h4>
            <div style="display:flex;gap:8px;">
              <input id="promoInp" class="input" placeholder="Nhập mã (VD: HUNGKANJI, KENDO333)">
              <button id="promoBtn" class="btn btn-gold" type="button">Nhận</button>
            </div>
          </div>
        </div>
      </div>
    `;
    host.querySelector('#saveProfileBtn').addEventListener('click', () => {
      store.update({
        profile: {
          name: host.querySelector('#pName').value.trim() || 'HùngKanji',
          motto: host.querySelector('#pMotto').value.trim(),
          method: host.querySelector('#pMethod').value.trim(),
          sub: host.querySelector('#pSub').value.trim(),
          mainCube: host.querySelector('#pCube').value.trim(),
          favEvent: host.querySelector('#pFav').value,
          handedness: host.querySelector('#pHand').value,
          coverUrl: host.querySelector('#pCoverUrl').value.trim()
        }
      });
      toast('Đã lưu Thẻ Cuber!', 'success');
    });
    host.querySelector('#pAvatarFile').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const dataUrl = await resizeImageToDataUrl(f, 256, 75 * 1024);
      store.update({ profile: { avatar: dataUrl } });
      toast('Đã cập nhật Avatar!', 'success');
    });
    host.querySelector('#promoBtn').addEventListener('click', () => {
      const res = redeemPromoCode(host.querySelector('#promoInp').value);
      toast(res.message, res.ok ? 'success' : 'warn', 3500);
    });
  } else if (activeTab === 'bluetooth') {
    host.innerHTML = `
      <div style="max-width:620px;">
        <p>Kết nối Smart Cube (GAN, GiiKER, GoCube, QiYi/Tornado V4-i, MoYu) hoặc Smart Timer (GAN, QiYi), hoặc bật chế độ Giả lập bàn phím để test reconstruction.</p>
        <button id="openBtBtn" type="button" class="btn btn-primary">📡 Mở Trình quản lý Bluetooth</button>
      </div>
    `;
    host.querySelector('#openBtBtn').addEventListener('click', async () => {
      try {
        const { openBluetoothModal } = await import('../bluetooth/manager.js');
        openBluetoothModal();
      } catch (e) {
        toast('Không thể tải module Bluetooth: ' + e.message, 'error');
      }
    });
  } else if (activeTab === 'firebase') {
    host.innerHTML = `
      <div class="grid-2">
        <div>
          <h3>Kết nối Firebase (Đạo Trường Online, Bạn bè, Đẳng cấp)</h3>
          <p class="muted" style="font-size:0.84rem;">Dán đối tượng JSON <code>firebaseConfig</code> từ Firebase Console (xem file <code>SETUP_FIREBASE.md</code>).</p>
          <textarea id="fbJson" class="input mono" rows="8" placeholder='{"apiKey":"...","authDomain":"...","projectId":"..."}'>${st.firebaseConfig ? JSON.stringify(st.firebaseConfig, null, 2) : ''}</textarea>
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button id="saveFbBtn" type="button" class="btn btn-primary">Lưu Firebase Config</button>
            <button id="clearFbBtn" type="button" class="btn btn-danger">Ngắt cấu hình</button>
          </div>
        </div>
        <div>
          <h3>Coach AI (Gemini API Key)</h3>
          <p class="muted" style="font-size:0.84rem;">API key chỉ lưu trên <code>localStorage</code> trình duyệt của bạn, gọi trực tiếp Gemini 2.5 Flash. Không chia sẻ máy công cộng khi lưu key.</p>
          <input id="gemKey" type="password" class="input mono" placeholder="AIza..." value="${st.geminiApiKey || ''}">
          <button id="saveGemBtn" type="button" class="btn btn-primary" style="margin-top:8px;">Lưu Gemini Key</button>
        </div>
      </div>
    `;
    host.querySelector('#saveFbBtn').addEventListener('click', () => {
      try {
        const raw = host.querySelector('#fbJson').value.trim();
        const cfg = raw ? JSON.parse(raw) : null;
        if (cfg && (!cfg.apiKey || !cfg.projectId)) throw new Error('Thiếu apiKey hoặc projectId');
        store.update({ firebaseConfig: cfg });
        toast('Đã lưu Firebase Config! Tải lại hoặc vào Đạo Trường Online để kết nối.', 'success');
      } catch (e) {
        toast('JSON không hợp lệ: ' + e.message, 'error');
      }
    });
    host.querySelector('#clearFbBtn').addEventListener('click', () => {
      store.update({ firebaseConfig: null });
      rerender();
      toast('Đã xoá cấu hình Firebase cục bộ', 'info');
    });
    host.querySelector('#saveGemBtn').addEventListener('click', () => {
      store.update({ geminiApiKey: host.querySelector('#gemKey').value.trim() });
      toast('Đã lưu Gemini API Key!', 'success');
    });
  } else if (activeTab === 'data') {
    host.innerHTML = `
      <div class="grid-2">
        <div style="display:flex;flex-direction:column;gap:10px;">
          <label>Ngôn ngữ giao diện:
            <select id="setLang" class="input">
              <option value="vi" ${st.lang === 'vi' ? 'selected' : ''}>Tiếng Việt</option>
              <option value="en" ${st.lang === 'en' ? 'selected' : ''}>English</option>
            </select>
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button id="expJsonBtn" type="button" class="btn btn-primary">⬇ Xuất dữ liệu App (JSON)</button>
            <label class="btn">⬆ Nhập dữ liệu JSON / csTimer <input id="impFile" type="file" accept=".json,.txt" class="hidden"></label>
          </div>
        </div>
        <div>
          <h4 style="color:var(--red);margin-top:0;">Vùng nguy hiểm</h4>
          <button id="wipeAllBtn" type="button" class="btn btn-danger">Xoá toàn bộ cài đặt &amp; dữ liệu cục bộ</button>
        </div>
      </div>
    `;
    host.querySelector('#setLang').addEventListener('change', (e) => {
      store.update({ lang: e.target.value });
      toast('Đã đổi ngôn ngữ!', 'success');
    });
    host.querySelector('#expJsonBtn').addEventListener('click', async () => {
      try {
        const { exportAppJSON } = await import('../stats/import-export.js');
        await exportAppJSON();
      } catch (e) {
        toast('Lỗi xuất dữ liệu: ' + e.message, 'error');
      }
    });
    host.querySelector('#impFile').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const parsed = JSON.parse(text);
        const { importAppJSON, importCsTimerToDB } = await import('../stats/import-export.js');
        if (parsed.session1 || parsed.properties) {
          await importCsTimerToDB(text);
          toast('Đã nhập dữ liệu csTimer!', 'success');
        } else {
          await importAppJSON(text);
          toast('Đã nhập bản sao lưu App!', 'success');
        }
      } catch (err) {
        toast('Lỗi nhập file: ' + err.message, 'error');
      }
    });
    host.querySelector('#wipeAllBtn').addEventListener('click', async () => {
      const ok = await confirmDialog('Bạn có chắc chắn muốn xoá toàn bộ cài đặt, lịch sử solve và session cục bộ không?');
      if (!ok) return;
      const { db } = await import('../core/db.js');
      await db.clear('solves');
      await db.clear('sessions');
      await db.clear('media');
      await db.clear('kv');
      store.reset();
      toast('Đã đặt lại toàn bộ dữ liệu!', 'info');
      rerender();
    });
  }
}
