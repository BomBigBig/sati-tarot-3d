/**
 * SATI Luxury Shareable Reading Card Generator (.png)
 * วาดการ์ดสรุปคำทำนายพร้อมหน้าไพ่ทาโรต์จริงในธีม Obsidian & Antique Gold สำหรับบันทึกเก็บในเครื่องและแชร์
 */
import { createCardFrontTexture, hydrateDeckCards } from '../data/tarot78.js';
import { normalizeLang, getLocalizedCardShortName, formatCardOrientationBadge } from '../data/tarot78I18n.js';
import { generateQrMatrix } from './qrMatrix.js';

export const CANONICAL_SATI_ORIGIN = 'https://sati-tarot-3d.vercel.app';
const MAX_COMPACT_SHARE_URL_BYTES = 96;

export function buildInviteShareUrl({
  origin = CANONICAL_SATI_ORIGIN,
  cardUid = '',
  ref = 'share',
  utmSource = ''
} = {}) {
  const baseOrigin = String(origin || CANONICAL_SATI_ORIGIN).trim().replace(/\/+$/, '') || CANONICAL_SATI_ORIGIN;
  const cleanRef = String(ref || '').trim().slice(0, 16);
  const cleanCard = String(cardUid || '').trim().slice(0, 24);
  let cleanUtm = String(utmSource || '').trim().slice(0, 24);

  const buildUrl = (utm) => {
    const params = new URLSearchParams();
    if (cleanRef) params.set('ref', cleanRef);
    if (cleanCard) params.set('card', cleanCard);
    if (utm) params.set('utm_source', utm);
    const qs = params.toString();
    return qs ? `${baseOrigin}/?${qs}` : `${baseOrigin}/`;
  };

  let url = buildUrl(cleanUtm);
  while (cleanUtm && url.length > MAX_COMPACT_SHARE_URL_BYTES) {
    cleanUtm = cleanUtm.slice(0, -1);
    url = buildUrl(cleanUtm);
  }
  return url;
}

function drawQrBadge(ctx, text, x, y, boxSize) {
  if (!ctx || typeof ctx.fillRect !== 'function' || !text) return;
  const { size, modules } = generateQrMatrix(text);
  if (!size || !Array.isArray(modules)) return;

  // Guarantee at least 4 modules of white quiet zone around the QR symbol
  const modulePx = Math.max(1, Math.floor(boxSize / (size + 8)));
  const qrPixelSize = size * modulePx;
  const offsetX = Math.floor(x + (boxSize - qrPixelSize) / 2);
  const offsetY = Math.floor(y + (boxSize - qrPixelSize) / 2);

  ctx.save?.();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, boxSize, boxSize);

  ctx.fillStyle = '#090b16';
  for (let r = 0; r < size; r += 1) {
    const row = modules[r];
    if (!row) continue;
    for (let c = 0; c < size; c += 1) {
      if (row[c]) {
        ctx.fillRect(offsetX + c * modulePx, offsetY + r * modulePx, modulePx, modulePx);
      }
    }
  }

  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = 'rgba(223, 184, 107, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, boxSize, boxSize);
  }
  ctx.restore?.();
}

function segmentTextWords(text, lang = 'th') {
  const str = String(text || '');
  if (!str) return [];
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const locale = lang === 'en' ? 'en' : lang === 'zh' ? 'zh' : 'th';
      const seg = new Intl.Segmenter(locale, { granularity: 'word' });
      const tokens = [];
      for (const part of seg.segment(str)) {
        tokens.push(part.segment);
      }
      return tokens;
    }
  } catch {
    // Fallback below
  }
  return str.split(/(\s+)/);
}

function wrapLines(ctx, text, maxWidth, lang = 'th') {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const tokens = segmentTextWords(trimmed, lang);
    let current = '';
    for (const tok of tokens) {
      const candidate = current + tok;
      if (current && ctx.measureText(candidate).width > maxWidth) {
        lines.push(current.trimEnd());
        current = tok.trimStart();
      } else {
        current = candidate;
      }
    }
    if (current.trim()) lines.push(current.trimEnd());
  }
  return lines;
}

function drawChamferRect(ctx, x, y, w, h, cut = 18) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

const brandLogoCache = new Map();

function loadBrandLogoImage(url = '/images/brand/sati-wordmark-gold.png') {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  if (brandLogoCache.has(url)) return Promise.resolve(brandLogoCache.get(url));
  return new Promise((resolve) => {
    let settled = false;
    const finish = (img) => {
      if (settled) return;
      settled = true;
      if (img) brandLogoCache.set(url, img);
      resolve(img);
    };
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => finish(null), 2000);
      img.onload = () => {
        clearTimeout(timer);
        finish(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      img.src = url;
    } catch {
      finish(null);
    }
  });
}

function drawConcaveFourPointStar(ctx, cx, cy, r = 10, color = '#dfb86b') {
  ctx.save?.();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  if (typeof ctx.quadraticCurveTo === 'function') {
    ctx.quadraticCurveTo(cx + r * 0.16, cy - r * 0.16, cx + r, cy);
    ctx.quadraticCurveTo(cx + r * 0.16, cy + r * 0.16, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.16, cy + r * 0.16, cx - r, cy);
    ctx.quadraticCurveTo(cx - r * 0.16, cy - r * 0.16, cx, cy - r);
  } else {
    const ir = r * 0.24;
    ctx.lineTo(cx + ir, cy - ir);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + ir, cy + ir);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - ir, cy + ir);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - ir, cy - ir);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore?.();
}

function drawStarEmblem(ctx, cx, cy, outerR, _innerR, _points = 4, color = '#dfb86b') {
  drawConcaveFourPointStar(ctx, cx, cy, outerR, color);
}

function drawBrandHeaderLockup(ctx, { brandLogo, centerX, centerY, targetH, fontFamily, fallbackFontSize }) {
  if (brandLogo && brandLogo.width > 0 && brandLogo.height > 0 && typeof ctx.drawImage === 'function') {
    const drawW = Math.round(brandLogo.width * (targetH / brandLogo.height));
    ctx.drawImage(brandLogo, Math.round(centerX - drawW / 2), Math.round(centerY - targetH / 2), drawW, targetH);
    return;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbf4e9';
  ctx.font = `700 ${fallbackFontSize}px ${fontFamily}`;
  ctx.fillText('SATI · สำรับแห่งสติ', centerX, centerY + Math.round(fallbackFontSize * 0.34));
  drawConcaveFourPointStar(ctx, centerX - 240, centerY, 10, '#dfb86b');
  drawConcaveFourPointStar(ctx, centerX + 240, centerY, 10, '#dfb86b');
}

export function formatShareTimestamp(isoOrDate, lang = 'th') {
  const dt = isoOrDate ? new Date(isoOrDate) : new Date();
  const safeDt = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const locale = lang === 'en' ? 'en-US' : lang === 'zh' ? 'zh-CN' : 'th-TH';
  return safeDt.toLocaleString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

const SHARE_COPY = {
  th: {
    brandSub: 'บันทึกคำทำนายเฉพาะบุคคล · โดยหมอดูสติ',
    seekerPrefix: 'เจ้าชะตา:',
    natalBadge: 'ผังพื้นดวง 10 ใบแรก (อดีต - ปัจจุบัน - อนาคต)',
    questionPrefix: 'คำถาม:',
    cardsTitle: 'หน้าไพ่ที่เปิดได้ในรอบนี้',
    readingTitle: 'คำทำนายและคำแนะนำจากสติ',
    footerLeft: 'SATI 3D TAROT & THAKSA',
    footerRight: (ts) => `บันทึกเมื่อ ${ts}`,
    scanQrPrompt: 'สแกน QR ลองหยิบไพ่ของคุณฟรี'
  },
  en: {
    brandSub: 'Personal Tarot & Thaksa Reading Archive · Master Sati',
    seekerPrefix: 'Seeker:',
    natalBadge: 'Initial 10-Card Natal Spread (Past – Present – Future)',
    questionPrefix: 'Question:',
    cardsTitle: 'Cards Drawn in This Reading',
    readingTitle: "Sati's Reading & Practical Guidance",
    footerLeft: 'SATI 3D TAROT & THAKSA',
    footerRight: (ts) => `Saved ${ts}`,
    scanQrPrompt: 'Scan QR to draw your free card'
  },
  zh: {
    brandSub: '思谛（SATI）个人专属塔罗命理记录卡',
    seekerPrefix: '问卜者：',
    natalBadge: '最初十张本命牌阵（过去 · 现在 · 未来）',
    questionPrefix: '所问问题：',
    cardsTitle: '本轮抽出的牌面',
    readingTitle: '思谛解读与行动建议',
    footerLeft: 'SATI 3D TAROT & THAKSA',
    footerRight: (ts) => `记录于 ${ts}`,
    scanQrPrompt: '扫码免费抽取你的专属塔罗牌'
  }
};

const SHORT_NATAL_POS = {
  th: ['1. ปัจจุบัน', '2. อุปสรรค', '3. รากฐาน', '4. อดีต', '5. เป้าหมาย', '6. อนาคต', '7. ท่าทีเรา', '8. รอบข้าง', '9. ในใจ', '10. บทสรุป'],
  en: ['1. Present', '2. Challenge', '3. Root', '4. Past', '5. Goal', '6. Near Future', '7. Self', '8. Surroundings', '9. Hope/Fear', '10. Outcome'],
  zh: ['1. 现状', '2. 阻力', '3. 根基', '4. 过去', '5. 目标', '6. 近期', '7. 态度', '8. 环境', '9. 隐忧', '10. 结局']
};

/**
 * Draw a single tarot card slot (rotated 180deg when reversed + localized reversed badge)
 */
function drawShareTarotCardSlot(ctx, {
  cx,
  cy,
  cardW,
  cardH,
  card,
  posShort,
  targetLang,
  fontFamily,
  borderColor,
  borderWidth,
  shadowBlur,
  shadowOffsetY,
  posFontSize,
  titleFontSize,
  posOffsetY,
  titleOffsetY,
  maxTextWidth
}) {
  const isReversed = Boolean(card?.reversed);

  // Ambient sanctuary gold glow behind the card rectangle
  const glowPad = Math.max(12, Math.round(cardW * 0.1));
  const centerX = cx + cardW / 2;
  const centerY = cy + cardH / 2;
  ctx.save();
  const glowGrad = ctx.createRadialGradient(
    centerX,
    centerY,
    Math.max(8, cardW * 0.18),
    centerX,
    centerY,
    Math.hypot(cardW, cardH) * 0.54 + glowPad
  );
  glowGrad.addColorStop(0, isReversed ? 'rgba(253, 164, 175, 0.24)' : 'rgba(243, 210, 102, 0.28)');
  glowGrad.addColorStop(0.6, isReversed ? 'rgba(212, 175, 55, 0.08)' : 'rgba(212, 175, 55, 0.12)');
  glowGrad.addColorStop(1, 'rgba(9, 11, 22, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(cx - glowPad, cy - glowPad, cardW + glowPad * 2, cardH + glowPad * 2);
  ctx.restore();

  // Subtle drop shadow + obsidian backing plate before drawing card artwork
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.84)';
  ctx.shadowBlur = shadowBlur;
  ctx.shadowOffsetY = shadowOffsetY;
  ctx.fillStyle = '#110913';
  ctx.fillRect(cx, cy, cardW, cardH);
  ctx.restore();

  // Architectural hairline outer gold frame around the card
  const outerPad = Math.max(4, Math.round(cardW * 0.025));
  const innerPad = Math.max(2, Math.round(outerPad * 0.5));
  const chamferOuter = 3;
  const chamferInner = 2;
  ctx.save();
  drawChamferRect(
    ctx,
    cx - outerPad,
    cy - outerPad,
    cardW + outerPad * 2,
    cardH + outerPad * 2,
    chamferOuter
  );
  ctx.strokeStyle = isReversed ? 'rgba(253, 164, 175, 0.45)' : 'rgba(223, 184, 107, 0.50)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawChamferRect(
    ctx,
    cx - innerPad,
    cy - innerPad,
    cardW + innerPad * 2,
    cardH + innerPad * 2,
    chamferInner
  );
  ctx.strokeStyle = isReversed ? 'rgba(254, 205, 211, 0.25)' : 'rgba(247, 223, 157, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const tex = createCardFrontTexture(card);
  if (tex?.image) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isReversed) {
      ctx.translate(cx + cardW / 2, cy + cardH / 2);
      ctx.rotate(Math.PI);
      ctx.drawImage(tex.image, -cardW / 2, -cardH / 2, cardW, cardH);
    } else {
      ctx.drawImage(tex.image, cx, cy, cardW, cardH);
    }
    ctx.restore();
  }

  // Crisp primary border + inner gold hairline highlight so low-poly obsidian-gold cards pop sharply
  ctx.save();
  ctx.strokeStyle = isReversed ? '#fda4af' : borderColor;
  ctx.lineWidth = borderWidth;
  ctx.strokeRect(cx, cy, cardW, cardH);

  ctx.strokeStyle = isReversed ? 'rgba(254, 205, 211, 0.55)' : 'rgba(248, 232, 176, 0.60)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 2, cy + 2, cardW - 4, cardH - 4);
  ctx.restore();

  const titleShort = getLocalizedCardShortName(card, targetLang);
  const revBadge = formatCardOrientationBadge(card, targetLang);
  const titleWithBadge = revBadge ? `${titleShort} ${revBadge}` : titleShort;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#d4af37';
  ctx.font = `600 ${posFontSize}px ${fontFamily}`;
  ctx.fillText(posShort, cx + cardW / 2, cy + cardH + posOffsetY, maxTextWidth);
  ctx.fillStyle = isReversed ? '#fecdd3' : '#f4efe6';
  ctx.font = `600 ${titleFontSize}px ${fontFamily}`;
  ctx.fillText(titleWithBadge, cx + cardW / 2, cy + cardH + titleOffsetY, maxTextWidth);
}

const STORY_FOOTER_COPY = {
  th: {
    cta: 'ลองเปิดไพ่ของคุณฟรีที่ sati-tarot-3d.vercel.app',
    subBadge: 'ไพ่ทาโรต์ 3 มิติ · ทักษาไทย · หมอดูสติ'
  },
  en: {
    cta: 'Draw your own 3D tarot reading free at sati-tarot-3d.vercel.app',
    subBadge: '3D Tarot · Thai Thaksa · Master Sati'
  },
  zh: {
    cta: '免费体验思谛 3D 塔罗占卜 · sati-tarot-3d.vercel.app',
    subBadge: '3D 立体塔罗 · 泰式命理 · 思谛'
  }
};

function renderStory9x16ShareCard({
  targetLang,
  copy,
  user,
  qLines,
  cardsList,
  isNatal10,
  rLines,
  timestamp,
  targetShareUrl,
  brandLogo
}) {
  const W = 1080;
  const H = 1920;
  const PAD = 58;
  const INNER_W = W - PAD * 2;
  const fontFamily = '"Noto Serif Thai", "Noto Serif SC", Georgia, serif';

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Deep Velvet-Plum Editorial Monograph Background
  ctx.fillStyle = '#110913';
  ctx.fillRect(0, 0, W, H);

  const radGlow = ctx.createRadialGradient(W / 2, 460, 40, W / 2, 460, 640);
  radGlow.addColorStop(0, 'rgba(34, 16, 31, 0.90)');
  radGlow.addColorStop(0.55, 'rgba(28, 14, 34, 0.55)');
  radGlow.addColorStop(1, 'rgba(17, 9, 19, 0)');
  ctx.fillStyle = radGlow;
  ctx.fillRect(0, 0, W, H);

  // 2. Architectural Double Brass Hairline Border (3px corners)
  ctx.save();
  drawChamferRect(ctx, 24, 24, W - 48, H - 48, 3);
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawChamferRect(ctx, 34, 34, W - 68, H - 68, 2);
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]].forEach(([sx, sy]) => {
    drawConcaveFourPointStar(ctx, sx, sy, 9, '#dfb86b');
  });

  // 3. Calligraphic Brand Header Lockup
  drawBrandHeaderLockup(ctx, {
    brandLogo,
    centerX: W / 2,
    centerY: 96,
    targetH: 68,
    fontFamily,
    fallbackFontSize: 40
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfb86b';
  ctx.font = `500 20px ${fontFamily}`;
  ctx.fillText(STORY_FOOTER_COPY[targetLang]?.subBadge || STORY_FOOTER_COPY.th.subBadge, W / 2, 158);

  const formattedTs = formatShareTimestamp(timestamp, targetLang);
  const seekerLabel = [
    user?.nickname ? `${copy.seekerPrefix} ${user.nickname}` : '',
    user?.dayName || '',
    user?.birthCard || '',
    formattedTs
  ].filter(Boolean).join('  ·  ');
  ctx.fillStyle = '#d6c5bc';
  ctx.font = `400 18px ${fontFamily}`;
  ctx.fillText(seekerLabel, W / 2, 190, INNER_W);

  ctx.strokeStyle = 'rgba(223, 184, 107, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, 212);
  ctx.lineTo(W / 2 - 22, 212);
  ctx.moveTo(W / 2 + 22, 212);
  ctx.lineTo(W - PAD, 212);
  ctx.stroke();
  drawConcaveFourPointStar(ctx, W / 2, 212, 7, '#dfb86b');

  // 4. Compact Editorial Question Plaque (max 3 lines with ellipsis)
  let curY = 234;
  const maxQLines = qLines.slice(0, 3);
  if (qLines.length > 3 && maxQLines[2]) {
    maxQLines[2] = `${maxQLines[2].slice(0, Math.max(8, maxQLines[2].length - 3))}...`;
  }
  const qBoxH = Math.max(70, 32 + maxQLines.length * 36);
  ctx.save();
  drawChamferRect(ctx, PAD, curY, INNER_W, qBoxH, 3);
  ctx.fillStyle = 'rgba(23, 13, 27, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#dfb86b';
  ctx.fillRect(PAD, curY, 3, qBoxH);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f3d266';
  ctx.font = `600 25px ${fontFamily}`;
  let qY = curY + 42;
  for (const ql of maxQLines) {
    ctx.fillText(ql, PAD + 26, qY, INNER_W - 44);
    qY += 36;
  }
  curY += qBoxH + 26;

  // 5. Tarot Card Artwork Showcase
  if (cardsList.length > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d4af37';
    ctx.font = `600 21px ${fontFamily}`;
    ctx.fillText(copy.cardsTitle, W / 2, curY + 18);
    const gridTop = curY + 38;

    if (cardsList.length > 3) {
      const cols = 5;
      const cardW = 166;
      const cardH = 249;
      const gapX = 22;
      const rowStep = 314;
      const totalRowW = cols * cardW + (cols - 1) * gapX;
      const startX = (W - totalRowW) / 2;

      cardsList.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = startX + col * (cardW + gapX);
        const cy = gridTop + row * rowStep;
        const shortList = SHORT_NATAL_POS[targetLang] || SHORT_NATAL_POS.th;
        const posShort = (isNatal10 || cardsList.length === 10) && shortList[idx]
          ? shortList[idx]
          : String(item.posLabel || `${idx + 1}`).split(':')[0];

        drawShareTarotCardSlot(ctx, {
          cx, cy, cardW, cardH,
          card: item.card,
          posShort,
          targetLang,
          fontFamily,
          borderColor: item.isCited ? '#f3d266' : 'rgba(212, 175, 55, 0.65)',
          borderWidth: item.isCited ? 3 : 2,
          shadowBlur: 12,
          shadowOffsetY: 5,
          posFontSize: 16,
          titleFontSize: 17,
          posOffsetY: 22,
          titleOffsetY: 46,
          maxTextWidth: cardW + 8
        });
      });
      curY = gridTop + Math.ceil(cardsList.length / 5) * rowStep + 18;
    } else {
      const count = cardsList.length;
      const cardW = count === 1 ? 264 : count === 2 ? 236 : 220;
      const cardH = Math.round(cardW * 1.5);
      const gapX = count === 3 ? 58 : 74;
      const totalW = count * cardW + (count - 1) * gapX;
      const startX = (W - totalW) / 2;

      cardsList.forEach((item, idx) => {
        const cx = startX + idx * (cardW + gapX);
        const cy = gridTop;
        if (idx > 0) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#d4af37';
          ctx.font = `700 32px ${fontFamily}`;
          ctx.fillText('→', cx - gapX / 2, cy + cardH / 2 + 10);
        }
        const posShort = String(item.posLabel || `${idx + 1}`).split('·')[0].trim().slice(0, 26);
        drawShareTarotCardSlot(ctx, {
          cx, cy, cardW, cardH,
          card: item.card,
          posShort,
          targetLang,
          fontFamily,
          borderColor: '#f3d266',
          borderWidth: 3,
          shadowBlur: 18,
          shadowOffsetY: 8,
          posFontSize: 19,
          titleFontSize: 22,
          posOffsetY: 28,
          titleOffsetY: 58,
          maxTextWidth: cardW + 26
        });
      });
      curY = gridTop + cardH + 86;
    }
  }

  // 6. Highlight Reading Box fitted cleanly up to y = 1726
  const readingBottomLimit = 1726;
  const readingBoxH = Math.max(240, readingBottomLimit - curY);
  ctx.save();
  drawChamferRect(ctx, PAD, curY, INNER_W, readingBoxH, 3);
  ctx.fillStyle = 'rgba(23, 13, 27, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7df9d';
  ctx.font = `600 22px ${fontFamily}`;
  ctx.fillText(copy.readingTitle, PAD + 32, curY + 42);

  ctx.fillStyle = '#fbf4e9';
  ctx.font = `400 26px ${fontFamily}`;
  const rLineHeight = 41;
  const maxTextBottomY = curY + readingBoxH - 28;
  let ry = curY + 88;
  for (let i = 0; i < rLines.length; i += 1) {
    const rl = rLines[i];
    if (rl === '') {
      if (ry + 18 > maxTextBottomY) break;
      ry += 18;
      continue;
    }
    const isLastPossible = ry + rLineHeight > maxTextBottomY;
    const hasMoreLines = i < rLines.length - 1;
    if (isLastPossible && hasMoreLines) {
      const clipped = `${rl.slice(0, Math.max(8, rl.length - 3))}...`;
      ctx.fillText(clipped, PAD + 32, ry, INNER_W - 64);
      break;
    }
    if (ry > maxTextBottomY) break;
    ctx.fillText(rl, PAD + 32, ry, INNER_W - 64);
    ry += rLineHeight;
  }

  // 7. Bottom Viral CTA Footer (1748..1876) with embedded scannable QR badge
  const footerBoxY = 1748;
  const footerBoxH = 128;
  const qrSize = 116;
  const qrX = PAD + INNER_W - 14 - qrSize;
  const qrY = footerBoxY + Math.floor((footerBoxH - qrSize) / 2);

  ctx.save();
  drawChamferRect(ctx, PAD, footerBoxY, INNER_W, footerBoxH, 3);
  ctx.fillStyle = 'rgba(34, 16, 31, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const storyCopy = STORY_FOOTER_COPY[targetLang] || STORY_FOOTER_COPY.th;
  const textMaxW = INNER_W - qrSize - 56;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7df9d';
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText(storyCopy.cta, PAD + 24, footerBoxY + 38, textMaxW);

  ctx.fillStyle = '#fbf4e9';
  ctx.font = `600 18px ${fontFamily}`;
  ctx.fillText(copy.scanQrPrompt, PAD + 24, footerBoxY + 70, textMaxW);

  ctx.fillStyle = '#dfb86b';
  ctx.font = `500 16px ${fontFamily}`;
  ctx.fillText(`${copy.footerLeft}  ·  ${copy.footerRight(formattedTs)}`, PAD + 24, footerBoxY + 102, textMaxW);

  drawQrBadge(ctx, targetShareUrl, qrX, qrY, qrSize);

  return canvas.toDataURL('image/png');
}

/**
 * Render a styled luxury Reading Card PNG Data URL (containing actual card artwork)
 */
export async function generateReadingShareCardDataURL({
  entry,
  question = '',
  breakdown = null,
  user = {},
  lang = 'th',
  timestamp = new Date().toISOString(),
  format = 'standard',
  shareUrl = '',
  utmSource = ''
}) {
  if (typeof document === 'undefined') return '';
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with available fonts
    }
  }

  const targetLang = normalizeLang(lang);
  const copy = SHARE_COPY[targetLang] || SHARE_COPY.th;
  const W = 1080;
  const PAD = 64;
  const INNER_W = W - PAD * 2;
  const fontFamily = '"Noto Serif Thai", "Noto Serif SC", Georgia, serif';

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');

  // Resolve cards to render
  const rawList = breakdown?.fullSpreadCards?.length
    ? breakdown.fullSpreadCards
    : breakdown?.primaryCards?.length
      ? breakdown.primaryCards
      : [];
  const cardsList = rawList.length > 0
    ? rawList.slice(0, 10)
    : hydrateDeckCards(entry?.meta?.cards || []).slice(0, 10).map((card, i) => ({
        card,
        posLabel: `#${i + 1}`,
        polarity: 'balanced'
      }));

  const targetShareUrl = shareUrl || buildInviteShareUrl({
    cardUid: cardsList[0]?.card?.uid || cardsList[0]?.uid || '',
    ref: format === 'story9x16' ? 'story' : 'share',
    utmSource
  });

  // Measure Question plaque height
  const cleanQ = (question || entry?.meta?.question || '').trim();
  const isNatal10 = Boolean(breakdown?.isNatal10 || entry?.meta?.isNatal10);
  const qText = isNatal10 ? copy.natalBadge : `${copy.questionPrefix} ${cleanQ || copy.natalBadge}`;
  mCtx.font = format === 'story9x16' ? `600 25px ${fontFamily}` : `600 28px ${fontFamily}`;
  const qLines = wrapLines(mCtx, qText, INNER_W - 60, targetLang);
  const readingText = (entry?.text || '').trim();
  mCtx.font = `400 26px ${fontFamily}`;
  const rLines = wrapLines(mCtx, readingText, INNER_W - 64, targetLang);

  const brandLogo = await loadBrandLogoImage('/images/brand/sati-wordmark-gold.png');

  if (format === 'story9x16') {
    return renderStory9x16ShareCard({
      targetLang,
      copy,
      user,
      qLines,
      cardsList,
      isNatal10,
      rLines,
      timestamp,
      targetShareUrl,
      brandLogo
    });
  }

  const qBoxH = Math.max(76, 36 + qLines.length * 40);

  // Measure Cards section height
  const isGrid10 = cardsList.length > 3;
  let cardsSectionH = 0;
  if (cardsList.length > 0) {
    if (isGrid10) {
      const rows = Math.ceil(cardsList.length / 5);
      cardsSectionH = 54 + rows * 324;
    } else {
      cardsSectionH = 54 + 382;
    }
  }

  // Measure Reading text height
  const rLineHeight = 41;
  const readingBoxH = Math.max(180, 96 + rLines.reduce((acc, l) => acc + (l === '' ? 18 : rLineHeight), 0));

  const headerH = 214;
  const footerH = 148;
  const gaps = 26 + (cardsList.length > 0 ? 30 : 0) + 30 + 26;
  const H = Math.max(1080, headerH + qBoxH + cardsSectionH + readingBoxH + footerH + gaps);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Deep Velvet-Plum Editorial Monograph Background
  ctx.fillStyle = '#110913';
  ctx.fillRect(0, 0, W, H);

  // Subtle top-center warm plum vignette behind cards
  const radGlow = ctx.createRadialGradient(W / 2, 340, 40, W / 2, 340, 580);
  radGlow.addColorStop(0, 'rgba(34, 16, 31, 0.90)');
  radGlow.addColorStop(0.55, 'rgba(28, 14, 34, 0.50)');
  radGlow.addColorStop(1, 'rgba(17, 9, 19, 0)');
  ctx.fillStyle = radGlow;
  ctx.fillRect(0, 0, W, H);

  // 2. Architectural Double Brass Hairline Border (3px corners)
  ctx.save();
  drawChamferRect(ctx, 24, 24, W - 48, H - 48, 3);
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawChamferRect(ctx, 34, 34, W - 68, H - 68, 2);
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Corner concave 4-point stars
  [[54, 54], [W - 54, 54], [54, H - 54], [W - 54, H - 54]].forEach(([sx, sy]) => {
    drawConcaveFourPointStar(ctx, sx, sy, 9, '#dfb86b');
  });

  // 3. Calligraphic Brand Header Lockup
  drawBrandHeaderLockup(ctx, {
    brandLogo,
    centerX: W / 2,
    centerY: 98,
    targetH: 74,
    fontFamily,
    fallbackFontSize: 42
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfb86b';
  ctx.font = `500 22px ${fontFamily}`;
  ctx.fillText(copy.brandSub, W / 2, 168);

  const seekerLabel = [
    user?.nickname ? `${copy.seekerPrefix} ${user.nickname}` : '',
    user?.dayName || '',
    user?.elemShort ? `ธาตุ${user.elemShort}` : '',
    user?.birthCard || ''
  ].filter(Boolean).join('  ·  ');

  if (seekerLabel) {
    ctx.fillStyle = '#d6c5bc';
    ctx.font = `400 20px ${fontFamily}`;
    ctx.fillText(seekerLabel, W / 2, 200);
  }

  // Divider line
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, 222);
  ctx.lineTo(W / 2 - 22, 222);
  ctx.moveTo(W / 2 + 22, 222);
  ctx.lineTo(W - PAD, 222);
  ctx.stroke();
  drawConcaveFourPointStar(ctx, W / 2, 222, 8, '#dfb86b');

  let curY = 248;

  // 4. Editorial Question Plaque
  ctx.save();
  drawChamferRect(ctx, PAD, curY, INNER_W, qBoxH, 3);
  ctx.fillStyle = 'rgba(23, 13, 27, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Left antique brass hairline bar
  ctx.fillStyle = '#dfb86b';
  ctx.fillRect(PAD, curY, 3, qBoxH);
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7df9d';
  ctx.font = `600 28px ${fontFamily}`;
  let qY = curY + 46;
  for (const ql of qLines) {
    ctx.fillText(ql, PAD + 28, qY);
    qY += 40;
  }
  curY += qBoxH + 30;

  // 5. Tarot Card Front Artwork Showcase
  if (cardsList.length > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d4af37';
    ctx.font = `600 22px ${fontFamily}`;
    ctx.fillText(copy.cardsTitle, W / 2, curY + 20);

    const gridTop = curY + 42;
    if (isGrid10) {
      const cols = 5;
      const cardW = 166;
      const cardH = 249;
      const gapX = 24;
      const rowStep = 324;
      const totalRowW = cols * cardW + (cols - 1) * gapX;
      const startX = (W - totalRowW) / 2;

      cardsList.forEach((item, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = startX + col * (cardW + gapX);
        const cy = gridTop + row * rowStep;

        const shortList = SHORT_NATAL_POS[targetLang] || SHORT_NATAL_POS.th;
        const posShort = (isNatal10 || cardsList.length === 10) && shortList[idx]
          ? shortList[idx]
          : String(item.posLabel || `${idx + 1}`).split(':')[0];

        drawShareTarotCardSlot(ctx, {
          cx,
          cy,
          cardW,
          cardH,
          card: item.card,
          posShort,
          targetLang,
          fontFamily,
          borderColor: item.isCited ? '#f3d266' : 'rgba(212, 175, 55, 0.65)',
          borderWidth: item.isCited ? 3 : 2,
          shadowBlur: 14,
          shadowOffsetY: 6,
          posFontSize: 17,
          titleFontSize: 18,
          posOffsetY: 24,
          titleOffsetY: 49,
          maxTextWidth: cardW + 10
        });
      });
    } else {
      const count = cardsList.length;
      const cardW = count === 1 ? 228 : count === 2 ? 216 : 204;
      const cardH = Math.round(cardW * 1.5);
      const gapX = count === 3 ? 64 : 74;
      const totalW = count * cardW + (count - 1) * gapX;
      const startX = (W - totalW) / 2;

      cardsList.forEach((item, idx) => {
        const cx = startX + idx * (cardW + gapX);
        const cy = gridTop;

        if (idx > 0) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#d4af37';
          ctx.font = `700 32px ${fontFamily}`;
          ctx.fillText('→', cx - gapX / 2, cy + cardH / 2 + 10);
        }

        const posShort = String(item.posLabel || `${idx + 1}`).split('·')[0].trim().slice(0, 26);

        drawShareTarotCardSlot(ctx, {
          cx,
          cy,
          cardW,
          cardH,
          card: item.card,
          posShort,
          targetLang,
          fontFamily,
          borderColor: '#f3d266',
          borderWidth: 3,
          shadowBlur: 18,
          shadowOffsetY: 8,
          posFontSize: 19,
          titleFontSize: 22,
          posOffsetY: 28,
          titleOffsetY: 58,
          maxTextWidth: cardW + 28
        });
      });
    }
    curY += cardsSectionH + 30;
  }

  // 6. Sati Reading Editorial Box
  ctx.save();
  drawChamferRect(ctx, PAD, curY, INNER_W, readingBoxH, 3);
  ctx.fillStyle = 'rgba(23, 13, 27, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(223, 184, 107, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7df9d';
  ctx.font = `600 21px ${fontFamily}`;
  ctx.fillText(copy.readingTitle, PAD + 32, curY + 42);

  ctx.fillStyle = '#fbf4e9';
  ctx.font = `400 26px ${fontFamily}`;
  let ry = curY + 86;
  for (const rl of rLines) {
    if (rl === '') {
      ry += 18;
    } else {
      ctx.fillText(rl, PAD + 32, ry);
      ry += rLineHeight;
    }
  }

  // 7. Editorial Footer Stamp with Scannable QR Invite Badge
  const formattedTs = formatShareTimestamp(timestamp, targetLang);
  const qrSize = 108;
  const qrX = W - PAD - qrSize;
  const qrY = H - 146;
  const footerTextMaxW = INNER_W - qrSize - 28;

  ctx.strokeStyle = 'rgba(223, 184, 107, 0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, H - 156);
  ctx.lineTo(W - PAD, H - 156);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#dfb86b';
  ctx.font = `600 20px ${fontFamily}`;
  ctx.fillText(copy.footerLeft, PAD, H - 114, footerTextMaxW);

  ctx.fillStyle = '#fbf4e9';
  ctx.font = `600 18px ${fontFamily}`;
  ctx.fillText(copy.scanQrPrompt, PAD, H - 82, footerTextMaxW);

  ctx.fillStyle = '#d6c5bc';
  ctx.font = `400 17px ${fontFamily}`;
  ctx.fillText(copy.footerRight(formattedTs), PAD, H - 52, footerTextMaxW);

  drawQrBadge(ctx, targetShareUrl, qrX, qrY, qrSize);

  return canvas.toDataURL('image/png');
}
