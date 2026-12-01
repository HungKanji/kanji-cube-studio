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

let unsubs = [];

const MISSION_COLORS = [
  'linear-gradient(90deg, #38bdf8, #60a5fa)',
  'linear-gradient(90deg, #a78bfa, #f472b6)',
  'linear-gradient(90deg, #fbbf24, #fb923c)'
];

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

      el.innerHTML = `
        <div class="lobby-hero">
          <div class="card hero-profile-card">
            <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;">
              <div class="player-avatar-sm" style="width:66px;height:66px;font-size:1.45rem;box-shadow:0 8px 22px rgba(56,189,248,0.28);">
                ${p.avatar ? `<img src="${p.avatar}" alt="">` : escapeHtml((p.name || 'HK').slice(0, 2).toUpperCase())}
              </div>
              <div style="flex:1;min-width:200px;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <strong style="font-size:1.35rem;letter-spacing:-0.02em;">${escapeHtml(p.name || 'HùngKanji')}</strong>
                  <span class="badge badge-accent">Lv.${lv}</span>
                  <span class="badge badge-gold">${rank.tier.icon} ${rank.fullName}</span>
                </div>
                <div class="muted" style="font-size:0.84rem;margin-top:4px;">
                  3×3 PB: <strong style="color:var(--gold);" class="mono">${pbStr}</strong> •
                  Ao5: <strong style="color:var(--cyan);" class="mono">${ao5Str}</strong> •
                  Tổng <strong style="color:var(--text);">${solves.length}</strong> lượt giải
                </div>
                <div style="margin-top:10px;">
                  <div style="display:flex;justify-content:space-between;font-size:0.76rem;" class="muted">
                    <span>EXP: ${g.xp || 0} / ${xpNeed} (${xpPct}%)</span>
                    <span>ELO ${g.elo ?? 1000} • ⚔ ${g.swordPoints ?? 0} Điểm Kiếm</span>
                  </div>
                  <div class="xp-bar-track" style="margin-top:5px;">
                    <div class="xp-bar-fill" style="width:${xpPct}%;"></div>
                  </div>
                </div>
              </div>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding-top:4px;">
              <a class="btn btn-primary btn-lg" href="#/timer">⏱ Bấm giờ ngay</a>
              <a class="btn btn-gold btn-lg" href="#/trainers">🎯 PLL Attack</a>
              <a class="btn" href="#/arena">⚔ Đạo trường</a>
              <button id="openAchBtn" type="button" class="btn">🏆 Thành tựu (${unlockedCount}/${ACHIEVEMENTS.length})</button>
              <a class="btn btn-ghost" href="#/invite">📷 Mã QR</a>
            </div>
          </div>

          <div class="card hero-missions-card">
            <div>
              <div class="card-title-row" style="margin-bottom:10px;">
                <h3 style="margin:0;font-size:1rem;">🎯 Nhiệm vụ hôm nay</h3>
                <span class="badge badge-gold">${season.label}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:9px;">
                ${dm.items.map((m, idx) => {
                  const pct = Math.min(100, Math.round(((m.progress || 0) / m.target) * 100));
                  const barBg = MISSION_COLORS[idx % MISSION_COLORS.length];
                  return `
                    <div class="mission-row">
                      <div style="display:flex;justify-content:space-between;font-size:0.83rem;gap:8px;">
                        <span>${m.claimed ? '✅' : '✨'} ${escapeHtml(m.title)}</span>
                        <span class="mono muted" style="white-space:nowrap;">${m.progress || 0}/${m.target} <strong style="color:var(--gold);">+${m.xp}XP</strong></span>
                      </div>
                      <div class="xp-bar-track" style="margin-top:6px;height:6px;">
                        <div class="xp-bar-fill" style="width:${pct}%;background:${barBg};"></div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border);">
              <span class="muted" style="font-size:0.8rem;">
                ${rank.nextTier ? `Cấp tiếp: ${rank.nextTier.icon} ${rank.nextTier.name} (còn ${rank.neededForNext} ⚔)` : 'Đã đạt đỉnh Kiếm Thánh!'}
              </span>
              <a class="btn btn-sm" href="#/rank">Bảng Đẳng cấp ›</a>
            </div>
          </div>
        </div>

        <!-- Phân vùng 1: Tốc độ & Bấm giờ -->
        <section class="lobby-section">
          <div class="lobby-section-head">
            <h3 class="lobby-section-title">
              <span class="lobby-section-dot" style="background:var(--cyan);box-shadow:0 0 10px var(--cyan);"></span>
              Luyện tốc độ &amp; Phân tích phong độ
            </h3>
            <span class="muted" style="font-size:0.8rem;">Tập trung bấm giờ, phản xạ PLL &amp; thống kê</span>
          </div>
          <div class="mode-big-grid">
            <a class="mode-card" data-tone="cyan" href="#/timer">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">⏱</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Bấm giờ Pro</strong>
                    <span class="badge badge-accent">Smart Timer BT</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">17 môn WCA, quan sát 15s, kết nối GAN / QiYi Smart Timer &amp; Smart Cube 3D.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>PB: ${pbStr} • Ao5: ${ao5Str}</span><span>Mở ›</span></div>
            </a>

            <a class="mode-card" data-tone="coral" href="#/trainers">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">⚡</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>PLL Attack &amp; Luyện tập</strong>
                    <span class="badge badge-coral">6 chế độ</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">21 PLL Time Attack, SRS từng case, Nhận diện nhanh, BLD Speffz &amp; Metronome.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Rèn phản xạ tay</span><span>Tập ngay ›</span></div>
            </a>

            <a class="mode-card" data-tone="violet" href="#/cross">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">➕</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Cross &amp; X-Cross Lab</strong>
                    <span class="badge badge-violet">6 mặt màu</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">So sánh 6 hướng màu, chấm điểm dễ xoay fingertrick cho Cross, C+1 &amp; X-Cross.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Tối ưu ≤ 8 bước</span><span>Khám phá ›</span></div>
            </a>

            <a class="mode-card" data-tone="blue" href="#/stats">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">📊</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Thống kê &amp; Heatmap</strong>
                    <span class="badge">csTimer Sync</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Biểu đồ tiến bộ Ao5/Ao12/Ao100, phân bố thời gian, lịch nhiệt &amp; nhập xuất dữ liệu.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>${solves.length} lượt đã lưu</span><span>Xem biểu đồ ›</span></div>
            </a>
          </div>
        </section>

        <!-- Phân vùng 2: Công thức & Mô phỏng 3D -->
        <section class="lobby-section">
          <div class="lobby-section-head">
            <h3 class="lobby-section-title">
              <span class="lobby-section-dot" style="background:var(--emerald);box-shadow:0 0 10px var(--emerald);"></span>
              Kho công thức &amp; Giải thông minh 3D
            </h3>
            <span class="muted" style="font-size:0.8rem;">Học trực quan từng bước xoay trên mô hình 3D</span>
          </div>
          <div class="mode-big-grid">
            <a class="mode-card" data-tone="violet" href="#/algs">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">📘</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Thư viện Công thức</strong>
                    <span class="badge badge-violet">${learnedCount}/119 đã thuộc</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">F2L 4 góc nhìn, OLL 57, PLL 21, COLL, Roux CMLL/LSE kèm tô màu nhận diện.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>CFOP &amp; Roux đầy đủ</span><span>Tra cứu ›</span></div>
            </a>

            <a class="mode-card" data-tone="emerald" href="#/solver">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">🧠</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Giải Cube (Solver)</strong>
                    <span class="badge badge-pass">Camera + 2D</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Quét màu bằng camera hoặc tô phẳng 2D để giải ngắn nhất Kociemba &amp; từng bước CFOP.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span> Kiểm tra lỗi lắp sai cube</span><span>Giải ngay ›</span></div>
            </a>

            <a class="mode-card" data-tone="cyan" href="#/studio">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">🧊</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Rubik 3D Studio</strong>
                    <span class="badge badge-accent">2×2 – 7×7</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Xoay tự do bằng bàn phím/chuột với 9 chế độ ẩn mặt nạ luyện F2L, OLL, Roux.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Không gian 3D mượt</span><span>Mở Studio ›</span></div>
            </a>

            <a class="mode-card" data-tone="emerald" href="#/course">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">🧭</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Khoá học 7 Bước</strong>
                    <span class="badge badge-pass">Nhập môn</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Lộ trình cầm tay chỉ việc giải hoàn chỉnh khối 3×3 từ con số 0 có mô phỏng 3D.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Dễ hiểu &amp; trực quan</span><span>Bắt đầu học ›</span></div>
            </a>
          </div>
        </section>

        <!-- Phân vùng 3: Biến thể & Đạo trường Kiếm đạo -->
        <section class="lobby-section" style="margin-bottom:8px;">
          <div class="lobby-section-head">
            <h3 class="lobby-section-title">
              <span class="lobby-section-dot" style="background:var(--gold);box-shadow:0 0 10px var(--gold);"></span>
              Biến thể WCA &amp; Đạo trường Giao đấu
            </h3>
            <span class="muted" style="font-size:0.8rem;">Mở rộng sang 2×2–5×5, Pyraminx, đấu Bot &amp; Online</span>
          </div>
          <div class="mode-big-grid">
            <a class="mode-card" data-tone="gold" href="#/arena">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">⛩</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Đạo trường Online</strong>
                    <span class="badge ${fbReady ? 'badge-pass' : 'badge-gold'}">${fbReady ? 'Trực tuyến' : 'Chế độ Offline'}</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Đấu phòng 1v1 / 2v2 / Tự do, chia sẻ Handcam WebRTC, kết bạn &amp; leo bảng xếp hạng.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Giao lưu tốc độ</span><span>Vào sảnh ›</span></div>
            </a>

            <a class="mode-card" data-tone="coral" href="#/bot">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">🪵</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Đấu tập Bot 3D</strong>
                    <span class="badge badge-coral">${g.aiWins || 0}T - ${g.aiLosses || 0}B</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">So tài trực tiếp cùng Mộc Kiếm, Phong Ảnh, Hắc Kiếm giải 3D thời gian thực.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Chuỗi thắng: ${g.aiStreak || 0}</span><span>Khiêu chiến ›</span></div>
            </a>

            <a class="mode-card" data-tone="cyan" href="#/puzzles">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">🧩</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>2×2 · 4×4 · 5×5 &amp; Pyraminx</strong>
                    <span class="badge badge-accent">Đa biến thể</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Ortega, CLL, Yau, Hoya, công thức xử lý Parity chẵn/lẻ &amp; bộ giải tối ưu Pyraminx.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Mở rộng nội dung WCA</span><span>Xem ngay ›</span></div>
            </a>

            <a class="mode-card" data-tone="violet" href="#/coach">
              <div style="display:flex;gap:14px;align-items:flex-start;">
                <span class="mode-icon-box">🤖</span>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong>Coach AI &amp; Lộ trình</strong>
                    <span class="badge badge-violet">Gemini Flash</span>
                  </div>
                  <div class="muted" style="font-size:0.83rem;margin-top:4px;">Phân tích lịch sử thời gian thực tế để chỉ ra khâu yếu nhất và gợi ý bài tập mỗi ngày.</div>
                </div>
              </div>
              <div class="mode-card-cta"><span>Huấn luyện viên cá nhân</span><span>Trò chuyện ›</span></div>
            </a>
          </div>
        </section>
      `;

      el.querySelector('#openAchBtn')?.addEventListener('click', () => {
        const map = store.get().gamify?.unlockedAchievements || {};
        const body = `
          <div class="grid-2">
            ${ACHIEVEMENTS.map((a) => {
              const ok = Boolean(map[a.id]);
              return `
                <div style="padding:12px;border-radius:12px;border:1px solid ${ok ? 'var(--emerald)' : 'var(--border)'};background:var(--surface-2);opacity:${ok ? '1' : '0.6'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <strong>${a.icon} ${escapeHtml(a.name)}</strong>
                    <span class="badge ${ok ? 'badge-pass' : 'badge-gold'}">${ok ? 'Đã mở' : `+${a.xp} XP`}</span>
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

    unsubs.push(
      bus.on('gamify:updated', render),
      bus.on('missions:updated', render)
    );
  },
  unmount() {
    while (unsubs.length) {
      const fn = unsubs.pop();
      fn?.();
    }
  }
};
