import { store } from './store.js';
import {
  COLOR_THEMES,
  PARTICLE_EFFECTS,
  PRESET_GRADIENTS,
  PRESET_WALLPAPERS,
  saveMediaBlob
} from './media.js';
import { showModal, toast } from './ui.js';
import { escapeHtml } from './utils.js';

let activeStudioModal = null;

/**
 * Hộp thoại Kho Hình nền & Chủ đề Màu sắc mở nhanh từ mọi trang (nút 🎨 Đổi nền).
 */
export function openWallpaperStudioModal() {
  if (activeStudioModal) return activeStudioModal;
  const body = document.createElement('div');

  const render = () => {
    const st = store.get();
    const curType = st.wallpaperType || 'preset';
    const curVal = st.wallpaperValue || 'floating-aincrad';
    const curColor = st.colorPreset || 'prism-cyber';
    const curParticles = st.bgParticles || 'fireflies';
    const bgDim = st.bgDim ?? 30;
    const cardOpacity = st.cardOpacity ?? 60;
    const blur = st.glassBlur ?? 16;

    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:18px;">
        <!-- 1. Tông màu chủ đạo rực rỡ -->
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
            <strong style="font-size:0.94rem;">🌈 Tông màu Neon &amp; Hiệu ứng nút bấm</strong>
            <div style="display:flex;gap:6px;align-items:center;">
              <button type="button" class="btn btn-sm ${st.themeMode === 'dark' ? 'btn-primary' : ''}" data-mode-pick="dark">🌙 Nền Kính Tối</button>
              <button type="button" class="btn btn-sm ${st.themeMode === 'light' ? 'btn-primary' : ''}" data-mode-pick="light">☀️ Nền Kính Sáng</button>
              <button type="button" class="btn btn-sm ${st.themeMode === 'tet' ? 'btn-gold' : ''}" data-mode-pick="tet">🧧 Lễ Hội Tết</button>
            </div>
          </div>
          <div class="theme-color-grid">
            ${COLOR_THEMES.map((ct) => `
              <button type="button" class="theme-color-pill ${curColor === ct.id ? 'active' : ''}" data-color-id="${ct.id}">
                <span class="theme-color-dot" style="background:${ct.btnGrad};"></span>
                <span>${escapeHtml(ct.name)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <!-- 2. Kho Hình nền HD (có ảnh xem trước trực quan) -->
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:0.94rem;">🖼️ Kho Hình nền HD Đa phong cách (${PRESET_WALLPAPERS.length} cảnh)</strong>
            <span class="muted" style="font-size:0.78rem;">Bấm chọn để đổi nền + đồng bộ tông màu ngay lập tức</span>
          </div>
          <div class="wp-thumb-grid">
            ${PRESET_WALLPAPERS.map((w) => {
              const active = curType === 'preset' && curVal === w.id && st.themeMode !== 'tet';
              return `
                <button type="button" class="wp-thumb-card ${active ? 'active' : ''}" data-wp-id="${w.id}">
                  <div class="wp-thumb-img" style="background-image:url('${w.path}');">
                    <span class="wp-thumb-tag">${escapeHtml(w.tag)}</span>
                    ${active ? '<span class="wp-thumb-check">✓ Đang dùng</span>' : ''}
                  </div>
                  <div class="wp-thumb-title">${escapeHtml(w.name)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 3. Nền Chuyển màu Đa sắc (Mesh Gradients) -->
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:0.94rem;">🎨 Nền Chuyển màu Đa sắc (${PRESET_GRADIENTS.length} mẫu)</strong>
            <span class="muted" style="font-size:0.78rem;">Siêu nhẹ, rực rỡ nhiều tầng màu</span>
          </div>
          <div class="wp-grad-grid">
            ${PRESET_GRADIENTS.map((g) => {
              const active = curType === 'gradient' && curVal === g.id && st.themeMode !== 'tet';
              return `
                <button type="button" class="wp-grad-card ${active ? 'active' : ''}" data-grad-id="${g.id}">
                  <div class="wp-grad-preview" style="background:${g.css};">
                    ${active ? '<span class="wp-thumb-check">✓</span>' : ''}
                  </div>
                  <div class="wp-thumb-title">${escapeHtml(g.name)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- 4. Hiệu ứng hạt chuyển động & Độ trong kính + Tải ảnh/video riêng -->
        <div class="grid-2" style="padding-top:12px;border-top:1px solid var(--border);">
          <div style="display:flex;flex-direction:column;gap:10px;">
            <strong style="font-size:0.9rem;">✨ Hiệu ứng chuyển động &amp; Độ trong kính</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${PARTICLE_EFFECTS.map((p) => `
                <button type="button" class="btn btn-sm ${curParticles === p.id ? 'btn-primary' : ''}" data-pt-id="${p.id}">
                  ${escapeHtml(p.name)}
                </button>
              `).join('')}
            </div>

            <label style="font-size:0.82rem;">
              Độ tối phủ nền (càng thấp nền càng rực rỡ): <strong class="mono" id="wpDimVal">${bgDim}%</strong>
              <input id="wpDimRange" type="range" min="0" max="75" value="${bgDim}" style="width:100%;">
            </label>

            <label style="font-size:0.82rem;">
              Độ trong suốt thẻ kính (Glass): <strong class="mono" id="wpOpVal">${cardOpacity}%</strong>
              <input id="wpOpRange" type="range" min="35" max="90" value="${cardOpacity}" style="width:100%;">
            </label>

            <label style="font-size:0.82rem;">
              Độ mờ kính (Blur): <strong class="mono" id="wpBlurVal">${blur}px</strong>
              <input id="wpBlurRange" type="range" min="0" max="28" value="${blur}" style="width:100%;">
            </label>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;">
            <strong style="font-size:0.9rem;">📁 Tải Hình nền / Video Động riêng của bạn</strong>
            <label style="font-size:0.82rem;">
              Chọn ảnh từ máy (JPG / PNG / WEBP / GIF):
              <input id="wpCustomImgInp" type="file" accept="image/*" class="input" style="margin-top:4px;">
            </label>
            <label style="font-size:0.82rem;">
              Chọn video nền chuyển động (MP4 / WEBM):
              <input id="wpCustomVidInp" type="file" accept="video/*" class="input" style="margin-top:4px;">
            </label>
            <label style="font-size:0.82rem;">
              Hoặc dán link ảnh / video trực tiếp:
              <div style="display:flex;gap:6px;margin-top:4px;">
                <input id="wpCustomUrlInp" class="input" placeholder="https://..." value="${curType === 'url' ? escapeHtml(curVal) : ''}">
                <button id="wpApplyUrlBtn" type="button" class="btn btn-primary btn-sm">Áp dụng</button>
              </div>
            </label>
          </div>
        </div>
      </div>
    `;

    // Gắn sự kiện
    body.querySelectorAll('[data-mode-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.update({ themeMode: btn.getAttribute('data-mode-pick') });
        render();
      });
    });

    body.querySelectorAll('[data-color-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-color-id');
        const found = COLOR_THEMES.find((c) => c.id === id);
        if (!found) return;
        store.update({
          colorPreset: found.id,
          accentColor: found.accent,
          accentColor2: found.accent2
        });
        render();
      });
    });

    body.querySelectorAll('[data-wp-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-wp-id');
        const wp = PRESET_WALLPAPERS.find((x) => x.id === id);
        if (!wp) return;
        const ct = COLOR_THEMES.find((c) => c.id === wp.theme) || COLOR_THEMES[0];
        store.update({
          themeMode: st.themeMode === 'tet' ? 'dark' : st.themeMode,
          wallpaperType: 'preset',
          wallpaperValue: wp.id,
          userPickedWallpaper: true,
          colorPreset: ct.id,
          accentColor: ct.accent,
          accentColor2: ct.accent2,
          bgParticles: wp.particles || st.bgParticles
        });
        render();
      });
    });

    body.querySelectorAll('[data-grad-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-grad-id');
        const gr = PRESET_GRADIENTS.find((x) => x.id === id);
        if (!gr) return;
        const ct = COLOR_THEMES.find((c) => c.id === gr.theme) || COLOR_THEMES[0];
        store.update({
          themeMode: gr.light ? 'light' : 'dark',
          wallpaperType: 'gradient',
          wallpaperValue: gr.id,
          userPickedWallpaper: true,
          colorPreset: ct.id,
          accentColor: ct.accent,
          accentColor2: ct.accent2
        });
        render();
      });
    });

    body.querySelectorAll('[data-pt-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.update({ bgParticles: btn.getAttribute('data-pt-id') });
        render();
      });
    });

    const dimRange = body.querySelector('#wpDimRange');
    dimRange?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      body.querySelector('#wpDimVal').textContent = `${v}%`;
      store.update({ bgDim: v });
    });

    const opRange = body.querySelector('#wpOpRange');
    opRange?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      body.querySelector('#wpOpVal').textContent = `${v}%`;
      store.update({ cardOpacity: v });
    });

    const blurRange = body.querySelector('#wpBlurRange');
    blurRange?.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      body.querySelector('#wpBlurVal').textContent = `${v}px`;
      store.update({ glassBlur: v });
    });

    body.querySelector('#wpCustomImgInp')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      await saveMediaBlob('wallpaper', f, { name: f.name });
      store.update({ wallpaperType: 'custom-image', wallpaperValue: f.name, userPickedWallpaper: true, themeMode: 'dark' });
      toast('Đã áp dụng ảnh nền riêng của bạn!', 'success');
      render();
    });

    body.querySelector('#wpCustomVidInp')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      await saveMediaBlob('wallpaper-video', f, { name: f.name });
      store.update({ wallpaperType: 'custom-video', wallpaperValue: f.name, userPickedWallpaper: true, themeMode: 'dark' });
      toast('Đã áp dụng video nền chuyển động!', 'success');
      render();
    });

    body.querySelector('#wpApplyUrlBtn')?.addEventListener('click', () => {
      const url = body.querySelector('#wpCustomUrlInp')?.value.trim();
      if (!url) return;
      store.update({ wallpaperType: 'url', wallpaperValue: url, userPickedWallpaper: true, themeMode: 'dark' });
      toast('Đã đổi nền theo URL!', 'success');
      render();
    });
  };

  render();

  activeStudioModal = showModal({
    title: '🎨 Kho Hình Nền & Chủ Đề Đa Sắc',
    body,
    size: 'lg',
    onClose: () => {
      activeStudioModal = null;
    }
  });
  return activeStudioModal;
}
