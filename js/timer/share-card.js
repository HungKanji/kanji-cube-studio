// Tạo & xem trước thẻ chia sẻ PNG (Share Card) với 2 phong cách: "Mực tàu" & "Neon kiếm"
import { store } from '../core/store.js';
import { getEvent } from '../data/events.js';
import { escapeHtml, formatSolveTime, downloadFile } from '../core/utils.js';
import { showModal, copyToClipboard, toast } from '../core/ui.js';
import { Cube, WCA_COLORS } from '../cube/sim.js';

export const SHARE_CARD_STYLES = [
  { id: 'Mực tàu', label: '🖌 Mực tàu' },
  { id: 'Neon kiếm', label: '⚔ Neon kiếm' }
];

export const SHARE_CARD_RATIOS = [
  { id: '9:16', label: '9:16', width: 1080, height: 1920 },
  { id: '4:5', label: '4:5', width: 1080, height: 1350 },
  { id: '1:1', label: '1:1', width: 1080, height: 1080 }
];

const WATERMARK_TEXT = 'KanjiCube Studio · HùngKanji';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth, maxLines = 4) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return ['(Không có scramble)'];
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed.length < rest.length ? `${trimmed}…` : trimmed);
        return lines;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawNet2DOnCanvas(ctx, scramble, size, isNxN, scheme, box, isInkStyle) {
  if (!isNxN || size < 2 || size > 7) {
    // Khối không phải NxN (Pyraminx, Skewb, Megaminx, Clock, SQ-1)
    drawRoundedRect(ctx, box.x, box.y, box.w, box.h, 20);
    ctx.fillStyle = isInkStyle ? 'rgba(20, 19, 17, 0.05)' : 'rgba(0, 229, 163, 0.06)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isInkStyle ? 'rgba(20, 19, 17, 0.25)' : 'rgba(0, 184, 255, 0.32)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isInkStyle ? '#1f1d1a' : '#00e5a3';
    ctx.font = '700 32px sans-serif';
    ctx.fillText('WCA Puzzle Event', box.x + box.w / 2, box.y + box.h / 2 - 18);
    ctx.fillStyle = isInkStyle ? '#5c554c' : '#93a3b8';
    ctx.font = '22px monospace';
    const moveCount = String(scramble || '').trim().split(/\s+/).filter(Boolean).length;
    ctx.fillText(`${moveCount} bước scramble`, box.x + box.w / 2, box.y + box.h / 2 + 22);
    return;
  }

  let cube;
  try {
    cube = new Cube(size).apply(scramble || '');
  } catch {
    cube = new Cube(size);
  }
  const N = cube.size;
  const faceGapRatio = 0.22;
  const cellGapRatio = 0.14;

  // 4 mặt ngang, 3 mặt dọc
  const unitSpanX = 4 * N + 3 * N * faceGapRatio;
  const unitSpanY = 3 * N + 2 * N * faceGapRatio;
  const rawStep = Math.min(box.w / unitSpanX, box.h / unitSpanY);
  const cell = rawStep / (1 + cellGapRatio);
  const gap = cell * cellGapRatio;
  const faceSize = N * cell + (N - 1) * gap;
  const faceGap = faceSize * (faceGapRatio * 0.65);

  const totalW = 4 * faceSize + 3 * faceGap;
  const totalH = 3 * faceSize + 2 * faceGap;
  const startX = box.x + (box.w - totalW) / 2;
  const startY = box.y + (box.h - totalH) / 2;

  const positions = {
    U: [1, 0],
    L: [0, 1],
    F: [1, 1],
    R: [2, 1],
    B: [3, 1],
    D: [1, 2]
  };

  for (const face of Object.keys(positions)) {
    const [fx, fy] = positions[face];
    const ox = startX + fx * (faceSize + faceGap);
    const oy = startY + fy * (faceSize + faceGap);
    const grid = cube.faceGrid(face);

    const pad = Math.max(3, cell * 0.18);
    drawRoundedRect(ctx, ox - pad, oy - pad, faceSize + pad * 2, faceSize + pad * 2, Math.max(5, cell * 0.28));
    ctx.fillStyle = isInkStyle ? '#1b1916' : '#080d16';
    ctx.fill();

    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const fChar = grid[r][c];
        const color = scheme[fChar] || '#777777';
        const sx = ox + c * (cell + gap);
        const sy = oy + r * (cell + gap);
        drawRoundedRect(ctx, sx, sy, cell, cell, Math.max(2.5, cell * 0.16));
        ctx.fillStyle = color;
        ctx.fill();
        if (isInkStyle && (fChar === 'U' || color.toLowerCase() === '#ffffff')) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = 'rgba(20, 19, 17, 0.25)';
          ctx.stroke();
        }
      }
    }
  }
}

function drawInkWashBackdrop(ctx, W, H) {
  // Nền giấy dó trắng ngà tối giản
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#f8f4eb');
  bg.addColorStop(0.55, '#f2ecde');
  bg.addColorStop(1, '#e8dfd0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Vầng mực loang nhẹ (Sumi-e mist)
  const wash1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, W * 0.55);
  wash1.addColorStop(0, 'rgba(22, 20, 18, 0.08)');
  wash1.addColorStop(0.55, 'rgba(22, 20, 18, 0.03)');
  wash1.addColorStop(1, 'rgba(22, 20, 18, 0)');
  ctx.fillStyle = wash1;
  ctx.fillRect(0, 0, W, H);

  const wash2 = ctx.createRadialGradient(W * 0.15, H * 0.82, 20, W * 0.15, H * 0.82, W * 0.5);
  wash2.addColorStop(0, 'rgba(22, 20, 18, 0.07)');
  wash2.addColorStop(1, 'rgba(22, 20, 18, 0)');
  ctx.fillStyle = wash2;
  ctx.fillRect(0, 0, W, H);

  // Vòng tròn Enso mờ sau phần thời gian
  ctx.save();
  ctx.beginPath();
  ctx.arc(W * 0.5, H * 0.29, W * 0.26, 0.25, Math.PI * 1.92);
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(20, 19, 17, 0.06)';
  ctx.stroke();
  ctx.restore();

  // Viền nét cọ 2 lớp
  const m = 42;
  ctx.strokeStyle = '#181613';
  ctx.lineWidth = 4;
  ctx.strokeRect(m, m, W - m * 2, H - m * 2);

  ctx.strokeStyle = 'rgba(24, 22, 19, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(m + 14, m + 14, W - (m + 14) * 2, H - (m + 14) * 2);

  // Góc nhấn nét cọ đậm
  const arm = 54;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#141311';
  const corners = [
    [m, m, 1, 1],
    [W - m, m, -1, 1],
    [m, H - m, 1, -1],
    [W - m, H - m, -1, -1]
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * arm);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * arm, cy);
    ctx.stroke();
  }

  // Triện đỏ (Hanko seal) góc trên phải
  const sx = W - 134;
  const sy = 88;
  drawRoundedRect(ctx, sx, sy, 58, 58, 8);
  ctx.fillStyle = '#b91c1c';
  ctx.fill();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fdf8ef';
  ctx.font = '700 30px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('速', sx + 29, sy + 30);
}

function drawNeonBladeBackdrop(ctx, W, H) {
  // Nền obsidian tối sâu
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#05070e');
  bg.addColorStop(0.5, '#0a1120');
  bg.addColorStop(1, '#060a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Lưới kỹ thuật mờ
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 184, 255, 0.045)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let x = 0; x <= W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();

  // Luồng sáng Cyan & Ngọc lục bảo
  const glowTop = ctx.createRadialGradient(W * 0.2, H * 0.16, 10, W * 0.2, H * 0.16, W * 0.6);
  glowTop.addColorStop(0, 'rgba(0, 229, 163, 0.20)');
  glowTop.addColorStop(1, 'rgba(0, 229, 163, 0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, W, H);

  const glowBot = ctx.createRadialGradient(W * 0.84, H * 0.84, 10, W * 0.84, H * 0.84, W * 0.58);
  glowBot.addColorStop(0, 'rgba(0, 184, 255, 0.22)');
  glowBot.addColorStop(1, 'rgba(0, 184, 255, 0)');
  ctx.fillStyle = glowBot;
  ctx.fillRect(0, 0, W, H);

  // Vệt kiếm phát sáng chéo
  ctx.save();
  const slashGrad = ctx.createLinearGradient(W * 0.1, H * 0.32, W * 0.92, H * 0.18);
  slashGrad.addColorStop(0, 'rgba(0, 229, 163, 0)');
  slashGrad.addColorStop(0.5, 'rgba(0, 229, 163, 0.35)');
  slashGrad.addColorStop(1, 'rgba(0, 184, 255, 0)');
  ctx.strokeStyle = slashGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W * 0.08, H * 0.33);
  ctx.lineTo(W * 0.92, H * 0.17);
  ctx.stroke();
  ctx.restore();

  // Khung vát góc công nghệ (chamfered HUD)
  const m = 40;
  const ch = 36;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(m + ch, m);
  ctx.lineTo(W - m - ch, m);
  ctx.lineTo(W - m, m + ch);
  ctx.lineTo(W - m, H - m - ch);
  ctx.lineTo(W - m - ch, H - m);
  ctx.lineTo(m + ch, H - m);
  ctx.lineTo(m, H - m - ch);
  ctx.lineTo(m, m + ch);
  ctx.closePath();

  ctx.fillStyle = 'rgba(11, 17, 30, 0.56)';
  ctx.fill();

  const borderGrad = ctx.createLinearGradient(0, 0, W, H);
  borderGrad.addColorStop(0, '#00e5a3');
  borderGrad.addColorStop(0.5, '#00b8ff');
  borderGrad.addColorStop(1, '#00e5a3');
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(0, 229, 163, 0.5)';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = borderGrad;
  ctx.stroke();
  ctx.restore();
}

/**
 * Vẽ thẻ Share Card PNG lên Canvas kích thước chuẩn (1080×1920, 1080×1350 hoặc 1080×1080).
 */
export async function renderShareCardCanvas(solve, opts = {}) {
  const styleName = opts.style === 'Neon kiếm' ? 'Neon kiếm' : 'Mực tàu';
  const ratioDef = SHARE_CARD_RATIOS.find((r) => r.id === opts.ratio) || SHARE_CARD_RATIOS[1];
  const W = ratioDef.width;
  const H = ratioDef.height;

  const cfg = store.get();
  const precision = opts.precision ?? (cfg.precision === 3 ? 3 : 2);
  const profile = cfg.profile || {};
  const playerName = profile.name || 'HùngKanji';
  const motto = profile.motto || profile.bio || 'Speedcuber • Tối giản & Kỷ luật';
  const avatarSrc = profile.avatar || '';
  const scheme = cfg.cubeScheme || WCA_COLORS;
  const ev = getEvent(solve?.event || '333');

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const isInk = styleName === 'Mực tàu';
  if (isInk) {
    drawInkWashBackdrop(ctx, W, H);
  } else {
    drawNeonBladeBackdrop(ctx, W, H);
  }

  const padX = 86;
  const innerW = W - padX * 2;
  const isTall = ratioDef.id === '9:16';
  const isSquare = ratioDef.id === '1:1';

  const inkPrimary = '#141311';
  const inkMuted = '#595248';
  const neonPrimary = '#eef6ff';
  const neonMuted = '#8fa4bf';
  const textMain = isInk ? inkPrimary : neonPrimary;
  const textSub = isInk ? inkMuted : neonMuted;
  const accentColor = isInk ? '#b91c1c' : '#00e5a3';
  const secondaryAccent = isInk ? '#181613' : '#00b8ff';

  // 1. Header: Event & Date/Time
  const headerY = isTall ? 116 : 96;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const evBadgeText = `${ev.name} (${ev.short})`;
  ctx.font = '700 26px sans-serif';
  const badgeW = Math.min(innerW - 100, ctx.measureText(evBadgeText).width + 44);
  drawRoundedRect(ctx, padX, headerY - 24, badgeW, 48, 999);
  if (isInk) {
    ctx.fillStyle = '#181613';
    ctx.fill();
    ctx.fillStyle = '#f8f4eb';
  } else {
    ctx.fillStyle = 'rgba(0, 229, 163, 0.16)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0, 229, 163, 0.55)';
    ctx.stroke();
    ctx.fillStyle = '#00e5a3';
  }
  ctx.fillText(evBadgeText, padX + 22, headerY + 1);

  const dateText = solve?.createdAt
    ? new Date(solve.createdAt).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })
    : new Date().toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
  ctx.fillStyle = textSub;
  ctx.font = '600 24px sans-serif';
  ctx.fillText(dateText, padX, headerY + 56);

  // 2. Time Hero
  const timeCenterY = isTall ? 430 : isSquare ? 286 : 340;
  const timeText = formatSolveTime(solve, precision);
  const timeFontSize = timeText.length > 7 ? (isSquare ? 132 : 148) : (isTall ? 196 : isSquare ? 156 : 176);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${timeFontSize}px "JetBrains Mono", "Consolas", monospace`;
  if (!isInk) {
    ctx.shadowColor = solve?.penalty === 'DNF' ? 'rgba(248, 81, 73, 0.45)' : 'rgba(0, 229, 163, 0.42)';
    ctx.shadowBlur = 28;
  }
  if (solve?.penalty === 'DNF') {
    ctx.fillStyle = isInk ? '#991b1b' : '#ff6b6b';
  } else if (solve?.penalty === '+2') {
    ctx.fillStyle = isInk ? '#92400e' : '#f0b429';
  } else {
    ctx.fillStyle = isInk ? '#12110f' : '#ffffff';
  }
  ctx.fillText(timeText, W / 2, timeCenterY);
  ctx.restore();

  // Sub-label dưới thời gian
  const penLabel = solve?.penalty === 'DNF'
    ? 'LƯỢT DNF'
    : solve?.penalty === '+2'
      ? 'ĐÃ CỘNG PHẠT +2 GIÂY'
      : 'SOLVE TIME';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentColor;
  ctx.font = '700 22px sans-serif';
  ctx.fillText(penLabel, W / 2, timeCenterY + timeFontSize * 0.52 + 16);

  // Đường phân tách kiểu cọ / kiếm
  const divY = timeCenterY + timeFontSize * 0.52 + (isTall ? 66 : 48);
  const divGrad = ctx.createLinearGradient(padX, divY, W - padX, divY);
  divGrad.addColorStop(0, 'transparent');
  divGrad.addColorStop(0.5, isInk ? 'rgba(24, 22, 19, 0.55)' : 'rgba(0, 184, 255, 0.75)');
  divGrad.addColorStop(1, 'transparent');
  ctx.strokeStyle = divGrad;
  ctx.lineWidth = isInk ? 3 : 2;
  ctx.beginPath();
  ctx.moveTo(padX, divY);
  ctx.lineTo(W - padX, divY);
  ctx.stroke();

  // 3. 2D Net + Scramble Card
  const footerTop = H - (isTall ? 260 : 218);
  const midTop = divY + (isTall ? 46 : 24);
  const midAvail = footerTop - midTop - 20;

  const netH = isTall ? Math.min(460, midAvail * 0.56) : isSquare ? Math.min(265, midAvail * 0.54) : Math.min(340, midAvail * 0.56);
  const netBox = {
    x: padX + (isSquare ? 140 : 60),
    y: midTop,
    w: innerW - (isSquare ? 280 : 120),
    h: netH
  };
  drawNet2DOnCanvas(ctx, solve?.scramble || '', ev.size, ev.isNxN, scheme, netBox, isInk);

  // Hộp Scramble
  const scramTop = netBox.y + netBox.h + (isTall ? 44 : 22);
  const scramH = Math.max(115, footerTop - scramTop - 22);
  drawRoundedRect(ctx, padX, scramTop, innerW, scramH, 18);
  if (isInk) {
    ctx.fillStyle = 'rgba(20, 19, 17, 0.055)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(20, 19, 17, 0.22)';
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(0, 184, 255, 0.28)';
    ctx.stroke();
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = secondaryAccent;
  ctx.font = '700 20px sans-serif';
  ctx.fillText('SCRAMBLE', padX + 26, scramTop + 20);

  const scramFontSize = isTall ? 31 : isSquare ? 24 : 27;
  const lineHeight = Math.round(scramFontSize * 1.42);
  const maxLines = Math.max(2, Math.floor((scramH - 64) / lineHeight));
  ctx.font = `700 ${scramFontSize}px "JetBrains Mono", "Consolas", monospace`;
  const scramLines = wrapTextLines(ctx, solve?.scramble || '', innerW - 52, maxLines);
  ctx.fillStyle = textMain;
  scramLines.forEach((line, idx) => {
    ctx.fillText(line, padX + 26, scramTop + 54 + idx * lineHeight);
  });

  // 4. Footer: Player Avatar, Name, Motto & Watermark
  const avatarR = isSquare ? 42 : 48;
  const avatarCx = padX + avatarR;
  const avatarCy = footerTop + avatarR + 8;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  let drewAvatar = false;
  if (avatarSrc) {
    try {
      const img = await loadImage(avatarSrc);
      ctx.drawImage(img, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
      drewAvatar = true;
    } catch {
      drewAvatar = false;
    }
  }
  if (!drewAvatar) {
    if (isInk) {
      ctx.fillStyle = '#181613';
      ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
      ctx.fillStyle = '#f8f4eb';
    } else {
      const ag = ctx.createLinearGradient(avatarCx - avatarR, avatarCy - avatarR, avatarCx + avatarR, avatarCy + avatarR);
      ag.addColorStop(0, '#00e5a3');
      ag.addColorStop(1, '#00b8ff');
      ctx.fillStyle = ag;
      ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
      ctx.fillStyle = '#051310';
    }
    ctx.font = `800 ${Math.round(avatarR * 0.72)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(playerName.slice(0, 2).toUpperCase(), avatarCx, avatarCy + 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 3, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = isInk ? '#181613' : '#00e5a3';
  ctx.stroke();

  const textX = avatarCx + avatarR + 24;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = textMain;
  ctx.font = '800 32px sans-serif';
  ctx.fillText(playerName, textX, avatarCy - 4);

  ctx.fillStyle = textSub;
  ctx.font = '500 22px sans-serif';
  const mottoLine = wrapTextLines(ctx, motto, innerW - (avatarR * 2 + 40), 1)[0];
  ctx.fillText(mottoLine, textX, avatarCy + 30);

  // Watermark cố định dưới đáy thẻ
  const wmY = H - (isTall ? 84 : 74);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isInk ? 'rgba(20, 19, 17, 0.72)' : 'rgba(0, 229, 163, 0.85)';
  ctx.font = '700 22px "JetBrains Mono", "Consolas", monospace';
  ctx.fillText(WATERMARK_TEXT, W / 2, wmY);

  return canvas;
}

export function buildShareText(solve, precision = 2) {
  const cfg = store.get();
  const profile = cfg.profile || {};
  const ev = getEvent(solve?.event || '333');
  const timeStr = formatSolveTime(solve, precision);
  const dt = solve?.createdAt
    ? new Date(solve.createdAt).toLocaleString('vi-VN')
    : new Date().toLocaleString('vi-VN');
  const lines = [
    `⚡ ${timeStr} (${ev.name})`,
    `🧩 Scramble: ${solve?.scramble || 'Không có'}`,
    `🕒 Thời điểm: ${dt}`,
    `👤 ${profile.name || 'HùngKanji'}${profile.motto || profile.bio ? ` — ${profile.motto || profile.bio}` : ''}`
  ];
  if (solve?.comment) {
    lines.push(`📝 Ghi chú: ${solve.comment}`);
  }
  lines.push(`— ${WATERMARK_TEXT}`);
  return lines.join('\n');
}

export function openShareCardModal(solve, opts = {}) {
  if (!solve) {
    toast('Chưa có lượt giải để chia sẻ', 'warn');
    return null;
  }

  const cfg = store.get();
  const precision = opts.precision ?? (cfg.precision === 3 ? 3 : 2);
  let selectedStyle = SHARE_CARD_STYLES[0].id;
  let selectedRatio = SHARE_CARD_RATIOS[1].id; // '4:5' mặc định cân đối
  let latestCanvas = null;
  let renderSeq = 0;

  const body = document.createElement('div');
  body.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="muted" style="font-size:0.8rem;">Phong cách:</span>
          ${SHARE_CARD_STYLES.map((st) => `
            <button type="button" class="tab-chip ${st.id === selectedStyle ? 'active' : ''}" data-sc-style="${escapeHtml(st.id)}" style="padding:5px 12px;font-size:0.8rem;">
              ${escapeHtml(st.label)}
            </button>
          `).join('')}
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="muted" style="font-size:0.8rem;">Tỷ lệ:</span>
          ${SHARE_CARD_RATIOS.map((rt) => `
            <button type="button" class="tab-chip ${rt.id === selectedRatio ? 'active' : ''}" data-sc-ratio="${rt.id}" style="padding:5px 11px;font-size:0.8rem;">
              ${rt.label}
            </button>
          `).join('')}
        </div>
      </div>

      <div id="scPreviewWrap" style="display:flex;align-items:center;justify-content:center;min-height:260px;padding:12px;border-radius:12px;background:rgba(4,7,14,0.65);border:1px solid var(--border);">
        <span class="muted" style="font-size:0.84rem;">Đang vẽ thẻ chia sẻ…</span>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <span id="scDimLabel" class="muted mono" style="font-size:0.78rem;">1080 × 1350 px</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="scCopyTextBtn" type="button" class="btn btn-sm">📋 Sao chép chữ</button>
          <button id="scDownloadBtn" type="button" class="btn btn-sm btn-primary">⬇ Tải ảnh PNG</button>
        </div>
      </div>
    </div>
  `;

  const modal = showModal({
    title: `Chia sẻ lượt giải • ${formatSolveTime(solve, precision)}`,
    body,
    size: 'md'
  });

  const previewWrap = body.querySelector('#scPreviewWrap');
  const dimLabel = body.querySelector('#scDimLabel');
  const dlBtn = body.querySelector('#scDownloadBtn');
  const copyTextBtn = body.querySelector('#scCopyTextBtn');

  async function refreshPreview() {
    const mySeq = ++renderSeq;
    const ratioInfo = SHARE_CARD_RATIOS.find((r) => r.id === selectedRatio) || SHARE_CARD_RATIOS[1];
    dimLabel.textContent = `${ratioInfo.width} × ${ratioInfo.height} px • ${selectedStyle}`;

    const canvas = await renderShareCardCanvas(solve, {
      style: selectedStyle,
      ratio: selectedRatio,
      precision
    });
    if (mySeq !== renderSeq || !document.body.contains(body)) return;
    latestCanvas = canvas;

    canvas.style.maxWidth = '100%';
    canvas.style.maxHeight = '52vh';
    canvas.style.width = 'auto';
    canvas.style.height = 'auto';
    canvas.style.borderRadius = '10px';
    canvas.style.boxShadow = '0 14px 36px rgba(0, 0, 0, 0.45)';
    canvas.style.display = 'block';

    previewWrap.innerHTML = '';
    previewWrap.appendChild(canvas);
  }

  body.querySelectorAll('[data-sc-style]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedStyle = btn.getAttribute('data-sc-style');
      body.querySelectorAll('[data-sc-style]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-sc-style') === selectedStyle)
      );
      refreshPreview();
    });
  });

  body.querySelectorAll('[data-sc-ratio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedRatio = btn.getAttribute('data-sc-ratio');
      body.querySelectorAll('[data-sc-ratio]').forEach((b) =>
        b.classList.toggle('active', b.getAttribute('data-sc-ratio') === selectedRatio)
      );
      refreshPreview();
    });
  });

  dlBtn.addEventListener('click', async () => {
    try {
      const canvas = latestCanvas || await renderShareCardCanvas(solve, {
        style: selectedStyle,
        ratio: selectedRatio,
        precision
      });
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const ev = getEvent(solve?.event || '333');
      const safeTime = formatSolveTime(solve, precision).replace(/[^a-zA-Z0-9._-]/g, '_');
      const fileName = `kanjicube-${ev.id}-${safeTime}-${selectedRatio.replace(':', 'x')}.png`;
      if (blob) {
        downloadFile(fileName, blob, 'image/png');
      } else {
        const res = await fetch(canvas.toDataURL('image/png'));
        downloadFile(fileName, await res.blob(), 'image/png');
      }
      toast('Đã tải ảnh thẻ PNG', 'success', 2000);
    } catch (err) {
      toast(err.message || 'Không thể xuất ảnh PNG', 'error');
    }
  });

  copyTextBtn.addEventListener('click', () => {
    copyToClipboard(buildShareText(solve, precision), copyTextBtn);
  });

  refreshPreview();
  return modal;
}
