import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { bus } from '../core/bus.js';
import { formatTime, escapeHtml } from '../core/utils.js';
import { showModal } from '../core/ui.js';
import { xpForLevel } from '../gamify/xp.js';
import { getDailyMissions } from '../gamify/missions.js';
import { getRankInfo, getCurrentSeasonInfo } from '../data/ranks.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { computeStats } from '../stats/stats.js';
import { hasFirebaseConfig } from '../online/firebase-config.js';

const NEWS_SLIDES = [
  {
    badge: 'KANJICUBE STUDIO • HÙNGKANJI',
    title: 'Đạo quán Speedcubing Toàn diện — Hệ thống Kiếm đạo 10 Cấp',
    desc: 'Rèn luyện từ 6 Kyū đến Kiếm Thánh HùngKanji với Timer 240Hz, Cross Lab, 3D Studio, CFOP/COLL/CMLL và Đấu tập Bot 3D.'
  },
  {
    badge: 'CROSS LAB & SOLVER',
    title: 'Cross, Cross+1, X-Cross, XX-Cross & So sánh 6 hướng màu',
    desc: 'Tìm lời giải ngắn nhất hoặc dễ xoay theo fingertrick, giải nhanh Kociemba, CFOP từng bước và Pyraminx tối ưu.'
  },
  {
    badge: 'PLL ATTACK & KHOÁ HỌC 7 BƯỚC',
    title: 'Port trọn vẹn 21 PLL Attack + Khoá học tương tác 3D',
    desc: 'Chấm split 21 PLL, nhận diện F2L bằng tô màu, học 2×2 Ortega/CLL, 4×4–5×5 Yau/Hoya và BLD Speffz.'
  },
  {
    badge: 'BLUETOOTH & ĐẠO TRƯỜNG ONLINE',
    title: 'Smart Cube GAN / GiiKER / GoCube / QiYi / MoYu + Thăng hạng',
    desc: 'Ghi reconstruction từng move, tính TPS tự động và giao đấu trực tuyến 1v1/2v2 qua WebRTC.'
  }
];

let slideIdx = 0;
let slideTimer = null;
let unsubs = [];

export default {
  async mount(el) {
    const solves = await db.getAll('solves');
    const s333 = solves.filter((s) => s.event === '333');
    const stats333 = computeStats(s333);

    function render() {
      const st = store.get();
      const p = st.profile || {};
      const g = st.gamify || {};
      const lv = g.level || 1;
      const xpNeed = xpForLevel(lv);
      const xpPct = Math.min(100, Math.round(((g.xp || 0) / xpNeed) * 100));
      const rank = getRankInfo(g.swordPoints || 0);
      const season = getCurrentSeasonInfo();
      const dm = getDailyMissions();
      const learnedCount = Object.values(st.algStatus || {}).filter((v) => v === 'learned').length;
      const unlockedCount = Object.keys(g.unlockedAchievements || {}).length;
      const fbReady = hasFirebaseConfig();
      const precision = st.precision || 2;

      const pbStr = stats333.best && Number.isFinite(stats333.best) ? `${formatTime(stats333.best, precision)}s` : '—';
      const ao5Str = stats333.ao5 && Number.isFinite(stats333.ao5) ? `${formatTime(stats333.ao5, precision)}s` : '—';
      const slide = NEWS_SLIDES[slideIdx % NEWS_SLIDES.length];

      el.innerHTML = `
        <div class="lobby-hero">
          <div class="card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
            <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;">
              <div class="player-avatar-sm" style="width:62px;height:62px;font-size:1.4rem;">
                ${p.avatar ? `<img src="${p.avatar}" alt="">` : escapeHtml((p.name || 'HK').slice(0, 2).toUpperCase())}
              </div>
              <div style="flex:1;min-width:190px;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong style="font-size:1.25rem;">${escapeHtml(p.name || 'HùngKanji')}</strong>
                  <span class="badge badge-accent">Lv.${lv}</span>
                  <span class="badge" style="color:${rank.tier.color};">${rank.tier.icon} ${rank.fullName}</span>
                </div>
                <div style="margin-top:6px;">
                  <div style="display:flex;justify-content:space-between;font-size:0.76rem;" class="muted">
                    <span>EXP: ${g.xp || 0} / ${xpNeed} (${xpPct}%)</span>
                    <span>Thượng võ: ${g.trust ?? 100}/100 • ELO ${g.elo ?? 1000} • ⚔ ${g.swordPoints ?? 0} Điểm Kiếm</span>
                  </div>
                  <div class="xp-bar-track" style="margin-top:4px;">
                    <div class="xp-bar-fill" style="width:${xpPct}%;"></div>
                  </div>
                </div>
                ${(g.unlockedBadges || []).length ? `
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                    ${g.unlockedBadges.map((b) => `<span class="badge badge-warn">${escapeHtml(b)}</span>`).join('')}
                  </div>
                ` : ''}
              </div>
            </div>

            <div id="newsBannerBox" style="background:rgba(0,0,0,0.28);border:1px solid var(--border);border-radius:12px;padding:12px 14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
                <span class="badge badge-accent">${slide.badge}</span>
                <div style="display:flex;gap:4px;">
                  ${NEWS_SLIDES.map((_, i) => `<button type="button" class="icon-btn" data-slide="${i}" style="width:22px;height:22px;font-size:0.7rem;${i === slideIdx ? 'border-color:var(--accent);color:var(--accent);' : ''}">${i + 1}</button>`).join('')}
                </div>
              </div>
              <div style="font-weight:700;font-size:0.98rem;">${slide.title}</div>
              <div class="muted" style="font-size:0.83rem;margin-top:2px;">${slide.desc}</div>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <a class="btn btn-gold btn-lg" href="#/arena?quick=1">⚔ Tìm đối thủ</a>
              <a class="btn btn-primary" href="#/arena">🏟 Vào sảnh phòng</a>
              <button id="openAchBtn" type="button" class="btn">🏆 Thành tựu (${unlockedCount}/${ACHIEVEMENTS.length})</button>
              <a class="btn" href="#/invite">📷 Mã QR</a>
              <a class="btn" href="#/friends">👥 Bạn bè</a>
            </div>
          </div>

          <div class="card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
            <div>
              <div class="card-title-row" style="margin-bottom:8px;">
                <h3 style="margin:0;">Nhiệm vụ hôm nay</h3>
                <span class="badge">${season.label}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${dm.items.map((m) => {
                  const pct = Math.min(100, Math.round(((m.progress || 0) / m.target) * 100));
                  return `
                    <div style="background:rgba(0,0,0,0.24);border:1px solid var(--border);border-radius:10px;padding:8px 10px;">
                      <div style="display:flex;justify-content:space-between;font-size:0.82rem;">
                        <span>${m.claimed ? '✅' : '🎯'} ${escapeHtml(m.title)}</span>
                        <span class="mono">${m.progress || 0}/${m.target} (+${m.xp} XP)</span>
                      </div>
                      <div class="xp-bar-track" style="margin-top:5px;height:6px;">
                        <div class="xp-bar-fill" style="width:${pct}%;"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--border);">
              <span class="muted" style="font-size:0.8rem;">Đẳng cấp kế tiếp: ${rank.nextTier ? `${rank.nextTier.icon} ${rank.nextTier.name} (cần thêm ${rank.neededForNext} ⚔)` : 'Đã đạt đỉnh Kiếm Thánh!'}</span>
              <a class="btn btn-sm" href="#/rank">Xem Đẳng cấp ›</a>
            </div>
          </div>
        </div>

        <div class="mode-big-grid">
          <a class="mode-card" href="#/timer">
            <div>
              <div class="card-title-row"><strong>⏱ BẤM GIỜ PRO</strong><span class="badge badge-accent">⚡ ${st.refreshHz || 120}Hz</span></div>
              <div class="muted" style="font-size:0.83rem;">17 event WCA, quan sát 15s, ảnh 2D/3D, thẻ chia sẻ PNG, Smart Cube/Timer Bluetooth.</div>
            </div>
            <div class="mono" style="font-size:0.82rem;color:var(--accent);">3×3 PB: ${pbStr} • Ao5: ${ao5Str} • ${solves.length} solves</div>
          </a>

          <a class="mode-card" href="#/trainers">
            <div>
              <div class="card-title-row"><strong>🎯 LUYỆN TẬP &amp; PLL ATTACK</strong><span class="badge badge-pass">6 chế độ</span></div>
              <div class="muted" style="font-size:0.83rem;">PLL Attack 21 case, SRS từng case, Nhận diện, Cross, BLD Speffz, Metronome.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Vào luyện tập ›</div>
          </a>

          <a class="mode-card" href="#/cross">
            <div>
              <div class="card-title-row"><strong>➕ CROSS LAB</strong><span class="badge badge-accent">X-Cross / 6 màu</span></div>
              <div class="muted" style="font-size:0.83rem;">So sánh 6 hướng màu, chấm điểm Dễ xoay, giải Cross / C+1 / X-Cross / XX-Cross.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Mở Cross Lab ›</div>
          </a>

          <a class="mode-card" href="#/algs">
            <div>
              <div class="card-title-row"><strong>📘 THƯ VIỆN CÔNG THỨC</strong><span class="badge">${learnedCount}/119</span></div>
              <div class="muted" style="font-size:0.83rem;">F2L 4 khe, OLL, PLL, COLL 40, CMLL 42, LSE, nhận diện F2L tô màu + phát 3D.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Mở thư viện ›</div>
          </a>

          <a class="mode-card" href="#/puzzles">
            <div>
              <div class="card-title-row"><strong>🧩 2×2 · 4×4 · 5×5 &amp; PYRAMINX</strong><span class="badge">Đa biến thể</span></div>
              <div class="muted" style="font-size:0.83rem;">Ortega, CLL, Yau, Reduction, Hoya, Parity, L2E và bộ giải Pyraminx tối ưu.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Khám phá ›</div>
          </a>

          <a class="mode-card" href="#/course">
            <div>
              <div class="card-title-row"><strong>🧭 KHOÁ HỌC 7 BƯỚC</strong><span class="badge badge-pass">Người mới</span></div>
              <div class="muted" style="font-size:0.83rem;">Hướng dẫn tương tác từng tình huống có 3D trực quan cho người mới bắt đầu.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Học ngay ›</div>
          </a>

          <a class="mode-card" href="#/solver">
            <div>
              <div class="card-title-row"><strong>🧠 GIẢI CUBE (SOLVER)</strong><span class="badge">Camera + 2D</span></div>
              <div class="muted" style="font-size:0.83rem;">Tô màu, quét camera, nhập scramble hoặc Smart Cube → Giải Kociemba &amp; CFOP.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Giải ngay ›</div>
          </a>

          <a class="mode-card" href="#/studio">
            <div>
              <div class="card-title-row"><strong>🧊 RUBIK 3D STUDIO</strong><span class="badge">2×2 – 7×7</span></div>
              <div class="muted" style="font-size:0.83rem;">Xoay phím/kéo chuột trực tiếp, 9 Mask CFOP/Roux và ví dụ giải trực tiếp.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Mở Studio 3D ›</div>
          </a>

          <a class="mode-card" href="#/bot">
            <div>
              <div class="card-title-row"><strong>🪵 ĐẤU TẬP BOT 3D</strong><span class="badge">${g.aiWins || 0}T - ${g.aiLosses || 0}B</span></div>
              <div class="muted" style="font-size:0.83rem;">Đấu với Mộc Kiếm, Phong Ảnh, Hắc Kiếm giải 3D + nghi thức Rei &amp; Webcam.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Chuỗi thắng: ${g.aiStreak || 0} (Max ${g.aiBestStreak || 0})</div>
          </a>

          <a class="mode-card" href="#/arena">
            <div>
              <div class="card-title-row">
                <strong>⛩ ĐẠO TRƯỜNG ONLINE</strong>
                <span class="badge ${fbReady ? 'badge-pass' : 'badge-warn'}">${fbReady ? 'Sẵn sàng' : 'Cần cấu hình Firebase'}</span>
              </div>
              <div class="muted" style="font-size:0.83rem;">Phòng 1v1 / 2v2 / FFA, Handcam WebRTC, BXH Đẳng cấp và Chat bạn bè.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Vào Đạo trường ›</div>
          </a>

          <a class="mode-card" href="#/stats">
            <div>
              <div class="card-title-row"><strong>📊 THỐNG KÊ &amp; HEATMAP</strong><span class="badge">Median + Filter</span></div>
              <div class="muted" style="font-size:0.83rem;">Lọc theo ngày, Median, Ao5/12/100/1000, biểu đồ, Heatmap &amp; Import csTimer.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Xem chi tiết ›</div>
          </a>

          <a class="mode-card" href="#/engine">
            <div>
              <div class="card-title-row"><strong>⚙ CÁCH KANJICUBE GIẢI CUBE</strong><span class="badge">Kiến trúc</span></div>
              <div class="muted" style="font-size:0.83rem;">Tìm hiểu Sticker Sim, Cubie, bảng BFS 190.080 trạng thái &amp; Pyraminx MITM.</div>
            </div>
            <div style="font-size:0.82rem;color:var(--accent);">Xem tài liệu &amp; Ghi công ›</div>
          </a>
        </div>
      `;

      el.querySelectorAll('[data-slide]').forEach((b) => {
        b.addEventListener('click', () => {
          slideIdx = Number(b.getAttribute('data-slide'));
          render();
        });
      });

      el.querySelector('#openAchBtn')?.addEventListener('click', () => {
        const map = store.get().gamify?.unlockedAchievements || {};
        const body = `
          <div class="grid-2">
            ${ACHIEVEMENTS.map((a) => {
              const ok = Boolean(map[a.id]);
              return `
                <div style="padding:10px;border-radius:10px;border:1px solid ${ok ? 'var(--green)' : 'var(--border)'};background:rgba(0,0,0,0.25);opacity:${ok ? '1' : '0.55'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${a.icon} ${escapeHtml(a.name)}</strong>
                    <span class="badge ${ok ? 'badge-pass' : ''}">${ok ? 'Đã mở' : `+${a.xp} XP`}</span>
                  </div>
                  <div class="muted" style="font-size:0.8rem;margin-top:4px;">${escapeHtml(a.desc)}</div>
                </div>
              `;
            }).join('')}
          </div>
        `;
        showModal({ title: `Thành tựu (${Object.keys(map).length}/${ACHIEVEMENTS.length})`, body, size: 'lg' });
      });
    }

    render();

    slideTimer = setInterval(() => {
      slideIdx = (slideIdx + 1) % NEWS_SLIDES.length;
      render();
    }, 5000);

    unsubs.push(
      bus.on('gamify:updated', render),
      bus.on('missions:updated', render)
    );
  },
  unmount() {
    if (slideTimer) {
      clearInterval(slideTimer);
      slideTimer = null;
    }
    while (unsubs.length) {
      const fn = unsubs.pop();
      fn?.();
    }
  }
};
