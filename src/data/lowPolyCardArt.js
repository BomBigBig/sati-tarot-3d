/**
 * High-Craft 512x768 Warm Antique Parchment & Gold Faceted Low-Poly Tarot Art Engine
 * Renders all 78 Tarot card fronts + matching Sanctuary Card Back on 256x384 logical grid (2x scale).
 * Harmonized with the SATI Warm Sanctuary palette (Antique Ivory-Parchment, Burgundy-Walnut, Dusty Rose & Antique Gold).
 */
import * as THREE from 'three';

export const CARD_W = 512;
export const CARD_H = 768;
export const VW = 256;
export const VH = 384;
const SCALE_X = CARD_W / VW;
const SCALE_Y = CARD_H / VH;

const ROMAN = [
  '0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'
];

export const MAJOR_PALETTES = {
  0:  { top: '#5d8e99', mid: '#c7a978', bot: '#ebd09a', glow: '#fff1b8', land: '#8c6642', landHi: '#ba8f5e' },
  1:  { top: '#c48f47', mid: '#d9b066', bot: '#a65446', glow: '#fff0b3', land: '#613c2b', landHi: '#8a5940' },
  2:  { top: '#59293b', mid: '#803e52', bot: '#b58d72', glow: '#f7e4b5', land: '#472a36', landHi: '#704455' },
  3:  { top: '#b88a42', mid: '#deb96e', bot: '#c29e53', glow: '#fff2ba', land: '#7a6330', landHi: '#a68946' },
  4:  { top: '#6e232c', mid: '#9c3e36', bot: '#cf7d4a', glow: '#ffd98c', land: '#5c2d23', landHi: '#874636' },
  5:  { top: '#4f2640', mid: '#7a4159', bot: '#b58165', glow: '#fae09b', land: '#4a2b38', landHi: '#704454' },
  6:  { top: '#5b7299', mid: '#bd7882', bot: '#e3b384', glow: '#ffebad', land: '#4d6b47', landHi: '#739465' },
  7:  { top: '#2b3863', mid: '#485c8c', bot: '#8c99b0', glow: '#fae294', land: '#474c63', landHi: '#6b728f' },
  8:  { top: '#a66529', mid: '#d49644', bot: '#e8c77d', glow: '#fff2b3', land: '#5e733b', landHi: '#859e54' },
  9:  { top: '#232e4a', mid: '#3c4f73', bot: '#6e809e', glow: '#ffe994', land: '#475269', landHi: '#6f7d99' },
  10: { top: '#2d3b6b', mid: '#4e5f94', bot: '#9c8f9e', glow: '#ffe794', land: '#3b3759', landHi: '#5c5582' },
  11: { top: '#691f34', mid: '#913448', bot: '#c26d5e', glow: '#ffe696', land: '#4d1f2d', landHi: '#753346' },
  12: { top: '#315e66', mid: '#588a8c', bot: '#a8b8a4', glow: '#fff0a8', land: '#3b5752', landHi: '#5b8078' },
  13: { top: '#2d1e33', mid: '#6b3b4b', bot: '#d48f50', glow: '#ffd285', land: '#3b3342', landHi: '#5e5266' },
  14: { top: '#46738a', mid: '#78a3a8', bot: '#d6c496', glow: '#fff0ad', land: '#4f6e4b', landHi: '#74996d' },
  15: { top: '#2b131b', mid: '#541e27', bot: '#8c352b', glow: '#ff905c', land: '#33191f', landHi: '#522a32' },
  16: { top: '#262440', mid: '#572a3a', bot: '#9e473c', glow: '#ffe57a', land: '#36334a', landHi: '#544f6e' },
  17: { top: '#2a365c', mid: '#695275', bot: '#c48a84', glow: '#fff0b3', land: '#3a5d66', landHi: '#5a878f' },
  18: { top: '#282c52', mid: '#4b4675', bot: '#8a7794', glow: '#ffeba3', land: '#3b3b5c', landHi: '#5e5c85' },
  19: { top: '#d69942', mid: '#ebc26e', bot: '#f5dfa6', glow: '#fff8cc', land: '#6e8745', landHi: '#96b360' },
  20: { top: '#3e5785', mid: '#788ab0', bot: '#d6bc96', glow: '#fff2ba', land: '#475c73', landHi: '#6b849e' },
  21: { top: '#353161', mid: '#3a6b65', bot: '#8ea386', glow: '#ffefa8', land: '#36574c', landHi: '#548070' }
};

export const SUIT_PALETTES = {
  Wands:     { top: '#782928', mid: '#ad4f32', bot: '#de9552', glow: '#ffe08a', land: '#7d4728', landHi: '#ab693e', accent: '#f0a64b' },
  Cups:      { top: '#295263', mid: '#48828f', bot: '#9bc2bc', glow: '#d1fff9', land: '#335d69', landHi: '#528794', accent: '#6cd6d4' },
  Swords:    { top: '#323e5c', mid: '#58698a', bot: '#a1adc2', glow: '#e8f0ff', land: '#424b63', landHi: '#66728f', accent: '#a8bce0' },
  Pentacles: { top: '#385438', mid: '#618250', bot: '#b5b874', glow: '#fff099', land: '#4d6636', landHi: '#749452', accent: '#9cc769' }
};

const cardTextureCache = {};
const cardDataUrlCache = {};
let cachedBackTex = null;

function poly(ctx, pts, fill, stroke = null, lw = 1.0) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i === 0) ctx.moveTo(pts[i], pts[i + 1]);
    else ctx.lineTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function adjustHex(hex, delta) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return hex;
  let clean = hex.slice(1);
  if (clean.length === 3) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (clean.length !== 6) return hex;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function chamferPath(ctx, x, y, w, h, c) {
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function strokeChamferBox(ctx, x, y, w, h, c, strokeStyle, lw = 1.4) {
  chamferPath(ctx, x, y, w, h, c);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'miter';
  ctx.stroke();
}

function fillChamferBox(ctx, x, y, w, h, c, fillStyle, strokeStyle = null, lw = 1.4) {
  chamferPath(ctx, x, y, w, h, c);
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'miter';
    ctx.stroke();
  }
}

function archWindowPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(176, 26);
  ctx.lineTo(214, 41);
  ctx.lineTo(234, 66);
  ctx.lineTo(234, 276);
  ctx.lineTo(224, 286);
  ctx.lineTo(32, 286);
  ctx.lineTo(22, 276);
  ctx.lineTo(22, 66);
  ctx.lineTo(42, 41);
  ctx.lineTo(80, 26);
  ctx.closePath();
}

function drawFacetedStar(ctx, cx, cy, outerR, innerR, points, lightCol, darkCol, stroke = null, lw = 0.8) {
  for (let i = 0; i < points; i++) {
    const aTip = (i * 2 * Math.PI) / points - Math.PI / 2;
    const aPrev = ((i * 2 - 1) * Math.PI) / points - Math.PI / 2;
    const aNext = ((i * 2 + 1) * Math.PI) / points - Math.PI / 2;
    const tx = cx + Math.cos(aTip) * outerR;
    const ty = cy + Math.sin(aTip) * outerR;
    const px = cx + Math.cos(aPrev) * innerR;
    const py = cy + Math.sin(aPrev) * innerR;
    const nx = cx + Math.cos(aNext) * innerR;
    const ny = cy + Math.sin(aNext) * innerR;

    const litLeft = Math.cos(aTip + Math.PI * 0.75) >= 0;
    poly(ctx, [cx, cy, px, py, tx, ty], litLeft ? lightCol : darkCol);
    poly(ctx, [cx, cy, tx, ty, nx, ny], litLeft ? darkCol : lightCol);
  }
  if (stroke) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const vx = cx + Math.cos(a) * r;
      const vy = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawStarPolygon(ctx, cx, cy, outerR, innerR, points, fill, stroke = null, lw = 0.9) {
  if (fill && typeof fill === 'string' && fill.startsWith('#') && outerR >= 5) {
    drawFacetedStar(ctx, cx, cy, outerR, innerR, points, fill, adjustHex(fill, -28), stroke, lw);
    return;
  }
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function drawFacetedGem(ctx, cx, cy, r, coreCol = '#e6c26e', hiCol = '#fbf0d1', midCol = '#b88d3e', darkCol = '#7a5418') {
  const segs = 8;
  const innerR = r * 0.52;
  const outerPts = [];
  const innerPts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i * Math.PI * 2) / segs + Math.PI / 8;
    outerPts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    innerPts.push([cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR]);
  }
  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    const midAngle = ((i + 0.5) * Math.PI * 2) / segs + Math.PI / 8;
    const lightDot = -Math.cos(midAngle) * 0.7 - Math.sin(midAngle) * 0.7;
    const bevelCol = lightDot > 0.35 ? hiCol : lightDot > -0.25 ? midCol : darkCol;
    poly(
      ctx,
      [
        outerPts[i][0], outerPts[i][1],
        outerPts[next][0], outerPts[next][1],
        innerPts[next][0], innerPts[next][1],
        innerPts[i][0], innerPts[i][1]
      ],
      bevelCol,
      'rgba(122, 84, 24, 0.32)',
      0.5
    );
  }
  const flatInner = innerPts.flat();
  poly(ctx, flatInner, coreCol, hiCol, 0.55);
  poly(ctx, [innerPts[4][0], innerPts[4][1], innerPts[5][0], innerPts[5][1], innerPts[6][0], innerPts[6][1], cx, cy], hiCol);
  poly(ctx, [innerPts[0][0], innerPts[0][1], innerPts[1][0], innerPts[1][1], innerPts[2][0], innerPts[2][1], cx, cy], midCol);
}

function drawFacetedCrescent(ctx, cx, cy, r, fill, _cutCol, rot = -0.35, stroke = '#7d5618') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const segs = 10;
  const hiCol = adjustHex(fill, 24);
  const darkCol = adjustHex(fill, -26);
  const outer = [];
  const inner = [];
  for (let i = 0; i <= segs; i++) {
    const aO = -Math.PI * 0.64 + (i / segs) * Math.PI * 1.28;
    const aI = -Math.PI * 0.56 + (i / segs) * Math.PI * 1.12;
    outer.push([Math.cos(aO) * r, Math.sin(aO) * r]);
    inner.push([Math.cos(aI) * r * 0.72 + r * 0.34, Math.sin(aI) * r * 0.88]);
  }
  for (let i = 0; i < segs; i++) {
    const quadCol = i < segs / 2 ? hiCol : darkCol;
    poly(
      ctx,
      [outer[i][0], outer[i][1], outer[i + 1][0], outer[i + 1][1], inner[i + 1][0], inner[i + 1][1], inner[i][0], inner[i][1]],
      quadCol,
      'rgba(255, 244, 208, 0.25)',
      0.45
    );
  }
  if (stroke) {
    const outline = [...outer.flat(), ...inner.slice().reverse().flat()];
    poly(ctx, outline, null, stroke, 0.85);
  }
  ctx.restore();
}

function drawFacetedInfinity(ctx, cx, cy, rx, ry, colLight = '#ffe78a', colDark = '#b8851e', stroke = '#7c5416') {
  const segs = 16;
  const outer = [];
  const inner = [];
  const thick = 3.2;
  for (let i = 0; i < segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const denom = 1 + Math.sin(t) * Math.sin(t);
    const x = (rx * Math.cos(t)) / denom;
    const y = (ry * Math.sin(t) * Math.cos(t)) / denom;
    const nx = x === 0 && y === 0 ? 0 : x / (Math.hypot(x, y) || 1);
    const ny = x === 0 && y === 0 ? 1 : y / (Math.hypot(x, y) || 1);
    outer.push([cx + x + nx * thick * 0.6, cy + y + ny * thick * 0.8]);
    inner.push([cx + x - nx * thick * 0.6, cy + y - ny * thick * 0.8]);
  }
  for (let i = 0; i < segs; i++) {
    const n = (i + 1) % segs;
    const col = i < segs / 2 ? colLight : colDark;
    poly(
      ctx,
      [outer[i][0], outer[i][1], outer[n][0], outer[n][1], inner[n][0], inner[n][1], inner[i][0], inner[i][1]],
      col,
      stroke,
      0.55
    );
  }
}

function drawFacetedDiamondPlaque(ctx, cx, cy, r, accentCol = '#f7d87c') {
  poly(ctx, [cx, cy - r, cx + r * 0.88, cy, cx, cy + r, cx - r * 0.88, cy], '#3d1724', '#c99b42', 1.1);
  poly(ctx, [cx, cy - r, cx, cy, cx - r * 0.88, cy], '#5c2436');
  poly(ctx, [cx, cy - r, cx + r * 0.88, cy, cx, cy], '#4a1c2b');
  poly(ctx, [cx, cy, cx + r * 0.88, cy, cx, cy + r], '#2e101b');
  drawFacetedStar(ctx, cx, cy, r * 0.62, r * 0.25, 4, accentCol, adjustHex(accentCol, -36), '#fff4d1', 0.65);
}

function shadeTriByLight(p0, p1, p2, baseHex, seedBias) {
  const ux = p1[0] - p0[0];
  const uy = p1[1] - p0[1];
  const uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0];
  const vy = p2[1] - p0[1];
  const vz = p2[2] - p0[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  if (nz < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;
  // Top-left sanctuary light direction
  const dot = nx * -0.65 + ny * -0.65 + nz * 0.39;
  const delta = Math.max(-22, Math.min(22, Math.round((dot - 0.10) * 34 + seedBias)));
  return adjustHex(baseHex, delta);
}

function drawLowPolyBackdrop(ctx, pal, uid, hasHills = true) {
  const s0 = hashSeed(uid);
  const cols = 8;
  const rows = 10;
  const x0 = 20;
  const y0 = 20;
  const w = 216;
  const h = 268;
  const dx = w / cols;
  const dy = h / rows;

  const grid = [];
  for (let ry = 0; ry <= rows; ry++) {
    const rowPts = [];
    for (let cx = 0; cx <= cols; cx++) {
      let px = x0 + cx * dx;
      let py = y0 + ry * dy;
      if (cx > 0 && cx < cols) px += Math.sin(s0 * 37 + cx * 3.1 + ry * 2.3) * 7.8;
      if (ry > 0 && ry < rows) py += Math.cos(s0 * 23 + cx * 1.9 + ry * 4.1) * 7.0;
      const pz = Math.sin(s0 * 59 + cx * 2.7 + ry * 3.5) * 14;
      rowPts.push([px, py, pz]);
    }
    grid.push(rowPts);
  }

  for (let ry = 0; ry < rows; ry++) {
    const t = (ry + 0.5) / rows;
    const baseHex = t < 0.35 ? pal.top : t < 0.68 ? pal.mid : pal.bot;
    for (let cx = 0; cx < cols; cx++) {
      const p00 = grid[ry][cx];
      const p10 = grid[ry][cx + 1];
      const p01 = grid[ry + 1][cx];
      const p11 = grid[ry + 1][cx + 1];
      const biasA = Math.sin(s0 * 73 + cx * 7 + ry * 11) * 6;
      const biasB = Math.cos(s0 * 53 + cx * 5 + ry * 13) * 6;
      const wire = 'rgba(252, 236, 198, 0.16)';

      if ((cx + ry) % 2 === 0) {
        const colA = shadeTriByLight(p00, p10, p11, baseHex, biasA);
        const colB = shadeTriByLight(p00, p11, p01, baseHex, biasB);
        poly(ctx, [p00[0], p00[1], p10[0], p10[1], p11[0], p11[1]], colA, wire, 0.45);
        poly(ctx, [p00[0], p00[1], p11[0], p11[1], p01[0], p01[1]], colB, wire, 0.45);
      } else {
        const colA = shadeTriByLight(p00, p10, p01, baseHex, biasA);
        const colB = shadeTriByLight(p10, p11, p01, baseHex, biasB);
        poly(ctx, [p00[0], p00[1], p10[0], p10[1], p01[0], p01[1]], colA, wire, 0.45);
        poly(ctx, [p10[0], p10[1], p11[0], p11[1], p01[0], p01[1]], colB, wire, 0.45);
      }
    }
  }

  // Warm sanctuary luminous halo inside arch window
  const g = ctx.createRadialGradient(128, 122, 8, 128, 130, 128);
  g.addColorStop(0, `${pal.glow}66`);
  g.addColorStop(0.45, `${pal.glow}24`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);

  // Subtle faceted sunburst rays
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const a1 = (i * Math.PI) / 5 + s0 * 0.35;
    const a2 = a1 + 0.13;
    ctx.globalAlpha = i % 2 === 0 ? 0.12 : 0.055;
    poly(
      ctx,
      [128, 118, 128 + Math.cos(a1) * 180, 118 + Math.sin(a1) * 180, 128 + Math.cos(a2) * 180, 118 + Math.sin(a2) * 180],
      i % 2 === 0 ? '#fff0bd' : pal.glow,
      'rgba(255, 240, 196, 0.09)',
      0.4
    );
  }
  ctx.restore();

  if (hasHills) {
    const ridgeY = 216 + Math.round(Math.sin(s0 * 9) * 7);
    // Distant faceted ridge
    poly(ctx, [20, ridgeY + 6, 72, ridgeY - 26, 128, ridgeY + 2, 20, 286], adjustHex(pal.land, -18), 'rgba(250, 232, 188, 0.18)', 0.5);
    poly(ctx, [72, ridgeY - 26, 128, ridgeY + 2, 98, 286, 44, 286], adjustHex(pal.landHi, 10), 'rgba(250, 232, 188, 0.2)', 0.5);
    poly(ctx, [128, ridgeY + 2, 188, ridgeY - 24, 236, ridgeY + 8, 236, 286, 98, 286], adjustHex(pal.land, -10), 'rgba(250, 232, 188, 0.18)', 0.5);
    poly(ctx, [188, ridgeY - 24, 236, ridgeY + 8, 166, 286, 128, ridgeY + 2], pal.landHi, null);
    // Foreground terraced low-poly ground
    poly(ctx, [20, 246, 86, 232, 152, 244, 236, 230, 236, 286, 20, 286], adjustHex(pal.land, 14), 'rgba(235, 206, 145, 0.38)', 0.75);
    poly(ctx, [86, 232, 152, 244, 128, 286, 54, 286], adjustHex(pal.landHi, 6), null);
  }
}

/**
 * Refined Sculpted Low-Poly Human Figure:
 * Articulated shoulder mantle, elbowed arms, 5-plane chiseled face, layered low-poly hair, and draped multi-facet robes.
 */
function drawFacetedPerson(ctx, {
  x = 128, y = 138, scale = 1,
  skin = '#e6b896', hair = '#593b2c',
  robe = '#8f2939', cloak = '#4f1b2b', sash = '#d8b467',
  crown = null, beard = null, veil = null, wings = null,
  leftArm = [-24, 24], rightArm = [24, -22], mirror = false
}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -scale : scale, scale);

  const skinLight = adjustHex(skin, 14);
  const skinDark = adjustHex(skin, -26);
  const robeLight = adjustHex(robe, 24);
  const robeDark = adjustHex(robe, -28);
  const cloakLight = adjustHex(cloak, 20);
  const cloakDark = adjustHex(cloak, -24);
  const trimGold = '#e0bc66';
  const outlineWarm = 'rgba(64, 34, 24, 0.55)';

  if (wings) {
    poly(ctx, [-8, -6, -70, -48, -56, 12, -12, 18], wings, '#f7e4b2', 0.9);
    poly(ctx, [-8, -6, -70, -48, -34, -14], adjustHex(wings, 22), null);
    poly(ctx, [-8, 2, -56, 12, -40, 40, -10, 24], adjustHex(wings, -22), '#f7e4b2', 0.8);
    poly(ctx, [8, -6, 70, -48, 56, 12, 12, 18], adjustHex(wings, -12), '#f7e4b2', 0.9);
    poly(ctx, [8, 2, 56, 12, 40, 40, 10, 24], adjustHex(wings, -32), '#f7e4b2', 0.8);
  }

  // Faceted Back Cloak Silhouette
  poly(ctx, [-20, -12, 0, -16, -6, 94, -44, 94], cloak, outlineWarm, 0.8);
  poly(ctx, [0, -16, 20, -12, 44, 94, -6, 94], cloakDark, outlineWarm, 0.8);

  // Sculpted 4-Facet Draped Robes (Lit Left / Center Highlight / Mid / Deep Right)
  poly(ctx, [-16, -12, 0, -12, -4, 96, -34, 96], robeLight, outlineWarm, 0.75);
  poly(ctx, [-16, -12, -5, 28, -34, 96], adjustHex(robeLight, 10), null);
  poly(ctx, [0, -12, 16, -12, 34, 96, -4, 96], robe, outlineWarm, 0.75);
  poly(ctx, [5, 16, 18, 16, 34, 96, 12, 96], robeDark, null);

  // Tailored Shoulder Mantle / Collar V-Lapel & Gold Stole (Harmonized with Option-A Sati Craft!)
  poly(ctx, [-22, -10, -8, -16, 0, 2, -18, 4], cloakLight, trimGold, 0.85);
  poly(ctx, [22, -10, 8, -16, 0, 2, 18, 4], cloakDark, trimGold, 0.85);
  poly(ctx, [-9, -12, 9, -12, 12, 94, -12, 94], '#f0e4ce', trimGold, 0.8);
  poly(ctx, [0, -12, 9, -12, 12, 94, 0, 94], '#ded0b6', null);

  // Chest Medallion Diamond + Woven Gold Waist Sash
  poly(ctx, [0, -10, 6.5, 2, 0, 14, -6.5, 2], adjustHex(sash, 16), '#fff4cf', 0.65);
  poly(ctx, [-16, 18, 0, 18, 0, 27, -15, 27], adjustHex(sash, 14), '#f7e4b2', 0.75);
  poly(ctx, [0, 18, 16, 18, 15, 27, 0, 27], adjustHex(sash, -18), '#f7e4b2', 0.75);

  // Articulated Elbowed Arms (Upper Sleeve + Forearm Cuff + Warm Hand)
  const lElbowX = (-18 + leftArm[0]) * 0.5 - 3;
  const lElbowY = (-6 + leftArm[1]) * 0.5 + 3;
  const rElbowX = (18 + rightArm[0]) * 0.5 + 3;
  const rElbowY = (-6 + rightArm[1]) * 0.5 + 3;

  poly(ctx, [-19, -9, -12, -1, lElbowX + 4, lElbowY + 3, lElbowX - 4, lElbowY - 3], cloakLight, outlineWarm, 0.7);
  poly(ctx, [lElbowX - 4, lElbowY - 3, lElbowX + 4, lElbowY + 3, leftArm[0] + 3, leftArm[1] + 3, leftArm[0] - 3, leftArm[1] - 3], '#efe3cc', trimGold, 0.75);
  poly(ctx, [19, -9, 12, -1, rElbowX - 4, rElbowY + 3, rElbowX + 4, rElbowY - 3], robeLight, outlineWarm, 0.7);
  poly(ctx, [rElbowX + 4, rElbowY - 3, rElbowX - 4, rElbowY + 3, rightArm[0] - 3, rightArm[1] + 3, rightArm[0] + 3, rightArm[1] - 3], '#dfd1b6', trimGold, 0.75);

  poly(ctx, [leftArm[0] - 4, leftArm[1] - 3, leftArm[0] + 4, leftArm[1] - 3, leftArm[0] + 3, leftArm[1] + 4, leftArm[0] - 3, leftArm[1] + 4], skinLight, outlineWarm, 0.5);
  poly(ctx, [rightArm[0] - 4, rightArm[1] - 3, rightArm[0] + 4, rightArm[1] - 3, rightArm[0] + 3, rightArm[1] + 4, rightArm[0] - 3, rightArm[1] + 4], skin, outlineWarm, 0.5);

  // Neck
  poly(ctx, [-4.5, -19, 4.5, -19, 6, -11, -6, -11], skinDark, null);

  // Veil or Sculpted Layered Low-Poly Hair Behind Head
  if (veil) {
    poly(ctx, [-18, -45, 0, -47, 0, -9, -24, -9], veil, trimGold, 0.85);
    poly(ctx, [0, -47, 18, -45, 24, -9, 0, -9], adjustHex(veil, -20), trimGold, 0.85);
  } else {
    poly(ctx, [-15, -42, -9, -49, 0, -50, 0, -18, -16, -20], hair, outlineWarm, 0.65);
    poly(ctx, [0, -50, 9, -49, 15, -42, 16, -20, 0, -18], adjustHex(hair, -20), outlineWarm, 0.65);
  }

  // Sculpted 5-Plane Low-Poly Face (Forehead, Lit Cheek, Shaded Cheek, Chin)
  poly(ctx, [0, -45, -12, -39, -11, -24, 0, -16], skinLight, null);
  poly(ctx, [0, -45, 12, -39, 11, -24, 0, -16], skinDark, outlineWarm, 0.6);
  poly(ctx, [-11, -24, 0, -21, 0, -16], skin, null);
  poly(ctx, [-10, -37, 0, -39, 10, -37, 0, -34], adjustHex(skin, -10), null); // brow plane

  // Hair Swept Fringe Across Upper Forehead (when un-veiled)
  if (!veil) {
    poly(ctx, [-13, -40, -6, -48, 8, -47, 13, -40, 4, -41, -7, -42], adjustHex(hair, 14), outlineWarm, 0.55);
  }

  // Expressive Eyes, Brows & Sculpted Nose
  poly(ctx, [-8.5, -36, -2.5, -36.5, -2.5, -35, -8.5, -34.5], adjustHex(hair, -10), null);
  poly(ctx, [2.5, -36.5, 8.5, -36, 8.5, -34.5, 2.5, -35], adjustHex(hair, -10), null);
  poly(ctx, [-7.5, -33.2, -3, -33.8, -3, -31.2, -7.5, -31.2], '#241418', null);
  poly(ctx, [3, -33.8, 7.5, -33.2, 7.5, -31.2, 3, -31.2], '#241418', null);
  poly(ctx, [0, -34, -2.2, -25.5, 2.2, -25.5], adjustHex(skin, -36), null);

  if (beard) {
    poly(ctx, [-11, -25, 0, -22, 0, -4, -7, -9], beard, outlineWarm, 0.6);
    poly(ctx, [0, -22, 11, -25, 7, -9, 0, -4], adjustHex(beard, -22), outlineWarm, 0.6);
    poly(ctx, [-8, -24, 0, -25, 8, -24, 0, -21], adjustHex(beard, 10), null);
  } else {
    poly(ctx, [-4, -22, 4, -22, 0, -20], '#a85a56', null);
  }

  // Headwear / Crown
  if (crown === 'points') {
    poly(ctx, [-13, -43, -10, -56, -4, -46, 0, -59, 0, -43], '#fae082', '#fff4cc', 0.8);
    poly(ctx, [0, -43, 0, -59, 4, -46, 10, -56, 13, -43], '#c79326', '#fff4cc', 0.8);
  } else if (crown === 'miter') {
    poly(ctx, [-12, -42, 0, -68, 0, -42], '#f5ebd6', '#b88d3e', 0.9);
    poly(ctx, [0, -42, 0, -68, 12, -42], '#d4c6ab', '#b88d3e', 0.9);
    poly(ctx, [-10, -47, 10, -47, 7, -54, -7, -54], '#d4af37', '#fff2bd', 0.6);
  } else if (crown === 'turban') {
    poly(ctx, [-15, -43, 0, -54, 15, -43, 13, -37, -13, -37], '#8a2534', '#ffd966', 0.9);
    poly(ctx, [0, -52, 4, -46, 0, -40, -4, -46], '#e8a856', '#fff0b3', 0.8);
  } else if (crown === 'horns') {
    poly(ctx, [-14, -42, -5, -43, 5, -43, 14, -42, 12, -37, -12, -37], '#d4af37', '#fff2bd', 0.8);
    poly(ctx, [-18, -55, -10, -44, -14, -42], '#f7e5b4', null);
    poly(ctx, [18, -55, 10, -44, 14, -42], '#d4b876', null);
    poly(ctx, [0, -53, 6, -45, 0, -39, -6, -45], '#ffe57f', '#ffffff', 0.7);
  } else if (crown === 'feather') {
    poly(ctx, [-13, -43, 13, -43, 11, -38, -11, -38], '#a6333d', '#e5be53', 0.8);
    poly(ctx, [-9, -43, -24, -58, -14, -41], '#f7f1e3', '#d4af37', 0.55);
  }

  ctx.restore();
}

function drawLowPolyHorse(ctx, x, y, sc = 1, col = '#f0e6d5', mirror = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -sc : sc, sc);
  const light = adjustHex(col, 14);
  const dark = adjustHex(col, -28);
  const deep = adjustHex(col, -46);
  const outline = 'rgba(84, 52, 24, 0.55)';
  // Torso lit upper flank + shaded belly + burgundy-gold saddle blanket
  poly(ctx, [-30, 12, 18, 4, 21, 16, -27, 20], light, outline, 0.8);
  poly(ctx, [-27, 20, 21, 16, 24, 26, -24, 28], dark, outline, 0.75);
  poly(ctx, [-14, 7, 10, 5, 12, 20, -12, 21], '#7d2233', '#e5be53', 0.85);
  // Neck crest + mane facets
  poly(ctx, [14, 4, 34, -24, 41, -20, 23, 12], light, outline, 0.8);
  poly(ctx, [23, 12, 41, -20, 48, -18, 30, 18], dark, null);
  poly(ctx, [11, 3, 28, -23, 34, -24, 18, 5], adjustHex(col, -16), null);
  // Sculpted Head & Bridle
  poly(ctx, [34, -24, 52, -16, 46, -4, 34, -8], dark, outline, 0.8);
  poly(ctx, [34, -24, 44, -20, 42, -12, 34, -14], light, null);
  // Legs & Flowing Tail
  poly(ctx, [-24, 28, -32, 54, -22, 54, -14, 28], deep, null);
  poly(ctx, [-10, 27, -14, 52, -6, 52, -2, 27], dark, null);
  poly(ctx, [14, 26, 26, 52, 34, 48, 22, 24], light, outline, 0.6);
  poly(ctx, [-30, 12, -46, 24, -40, 38, -26, 20], deep, '#c99b42', 0.6);
  ctx.restore();
}

function drawSuitItem(ctx, suit, x, y, sc = 1, rot = 0, spilled = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + (spilled ? Math.PI / 2.2 : 0));
  ctx.scale(sc, sc);
  const darkEdge = 'rgba(72, 42, 18, 0.65)';

  if (suit === 'Wands') {
    poly(ctx, [-4.5, -34, 0, -34, 0, 36, -5, 36], '#c97b3a', darkEdge, 0.8);
    poly(ctx, [0, -34, 4.5, -34, 5, 36, 0, 36], '#7d4117', darkEdge, 0.8);
    poly(ctx, [-5.5, -34, 5.5, -34, 5, -29, -5, -29], '#e6c266', '#fff5cc', 0.7);
    poly(ctx, [-5.5, 31, 5.5, 31, 5.5, 36, -5.5, 36], '#c99b42', '#fff5cc', 0.7);
    poly(ctx, [-5, -34, 0, -46, 0, -34], '#fff0a6', '#fffbe6', 0.7);
    poly(ctx, [0, -46, 5, -34, 0, -34], '#eb9634', '#fff0ba', 0.7);
    poly(ctx, [4, -18, 17, -28, 11, -18], '#7cc76d', '#e4fae0', 0.65);
    poly(ctx, [4, -18, 11, -18, 11, -11], '#3d7d3a', null);
    poly(ctx, [-4, 2, -17, -8, -11, 2], '#64b058', '#e4fae0', 0.65);
    poly(ctx, [-4, 2, -11, 2, -11, 9], '#316930', null);
    poly(ctx, [4, 16, 15, 8, 10, 22], '#64b058', '#e4fae0', 0.6);
  } else if (suit === 'Cups') {
    poly(ctx, [-20, -24, -6, -24, -4, 6, -13, 6], '#fae084', darkEdge, 0.8);
    poly(ctx, [-6, -24, 6, -24, 4, 6, -4, 6], '#deb245', darkEdge, 0.65);
    poly(ctx, [6, -24, 20, -24, 13, 6, 4, 6], '#9e6e1c', darkEdge, 0.8);
    poly(ctx, [-16, -22, 0, -22, 0, -11, -11, -11], '#73e8e0', '#e0fffe', 0.65);
    poly(ctx, [0, -22, 16, -22, 11, -11, 0, -11], '#2b8a87', '#c4fffc', 0.65);
    poly(ctx, [-6, 11, 0, 8, 6, 11, 0, 14], '#fae084', darkEdge, 0.6);
    poly(ctx, [-4, 6, 0, 6, 0, 20, -4, 20], '#f2ce6b', null);
    poly(ctx, [0, 6, 4, 6, 4, 20, 0, 20], '#9e6b18', null);
    poly(ctx, [-14, 20, 0, 20, 0, 26, -19, 26], '#ebc154', darkEdge, 0.8);
    poly(ctx, [0, 20, 14, 20, 19, 26, 0, 26], '#a3711c', darkEdge, 0.8);
    if (spilled) {
      poly(ctx, [-2, -24, -14, -48, 0, -44, 4, -24], '#73e8e0', '#e0feff', 0.7);
      poly(ctx, [0, -44, 14, -42, 4, -24], '#2e9996', '#e0feff', 0.6);
    }
  } else if (suit === 'Swords') {
    poly(ctx, [0, -42, 0, 11, -6.5, 9], '#f7f4ec', '#5e6b85', 0.8);
    poly(ctx, [0, -42, 6.5, 9, 0, 11], '#9ca9bf', '#495670', 0.8);
    poly(ctx, [0, -34, 0, 7], null, '#ffffff', 0.7);
    poly(ctx, [-19, 8, 0, 6, 0, 12, -14, 15], '#fae084', darkEdge, 0.8);
    poly(ctx, [0, 6, 19, 8, 14, 15, 0, 12], '#b58424', darkEdge, 0.8);
    poly(ctx, [-3, 13, 0, 13, 0, 28, -3, 28], '#752936', '#d4af37', 0.7);
    poly(ctx, [0, 13, 3, 13, 3, 28, 0, 28], '#4a1822', '#b88d3e', 0.7);
    poly(ctx, [0, 26, 0, 40, -7, 33], '#fae084', darkEdge, 0.8);
    poly(ctx, [0, 26, 7, 33, 0, 40], '#b07e1e', darkEdge, 0.8);
  } else {
    const outerR = 22;
    const bevelR = 16.5;
    for (let i = 0; i < 8; i++) {
      const a1 = (i * Math.PI) / 4 + Math.PI / 8;
      const a2 = ((i + 1) * Math.PI) / 4 + Math.PI / 8;
      const midA = (a1 + a2) / 2;
      const lit = -Math.cos(midA) * 0.7 - Math.sin(midA) * 0.7;
      const rimTone = lit > 0.25 ? '#fae28c' : lit > -0.25 ? '#d1a847' : '#8a5f18';
      poly(
        ctx,
        [
          Math.cos(a1) * outerR, Math.sin(a1) * outerR,
          Math.cos(a2) * outerR, Math.sin(a2) * outerR,
          Math.cos(a2) * bevelR, Math.sin(a2) * bevelR,
          Math.cos(a1) * bevelR, Math.sin(a1) * bevelR
        ],
        rimTone,
        'rgba(105, 68, 16, 0.48)',
        0.55
      );
      poly(
        ctx,
        [0, 0, Math.cos(a1) * bevelR, Math.sin(a1) * bevelR, Math.cos(a2) * bevelR, Math.sin(a2) * bevelR],
        i % 2 === 0 ? '#2b452f' : '#1e3322',
        'rgba(216, 180, 103, 0.38)',
        0.4
      );
    }
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      const rx = Math.cos(a) * 14.5;
      const ry = Math.sin(a) * 14.5;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.strokeStyle = '#f5d26b';
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
    poly(ctx, [0, -4.5, 0, 4.5, -4.5, 0], '#85e89e', '#ffffff', 0.5);
    poly(ctx, [0, -4.5, 4.5, 0, 0, 4.5], '#398f55', '#ffffff', 0.5);
  }
  ctx.restore();
}

function drawMajorArcanaScene(ctx, id) {
  switch (id) {
    case 0: // The Fool
      drawFacetedStar(ctx, 192, 62, 34, 15, 12, '#fff5bd', '#ebad38', '#ffffff', 0.7);
      poly(ctx, [192, 46, 206, 62, 192, 78, 178, 62], '#fffbe3', '#f5cb5c', 0.8);
      poly(ctx, [20, 198, 128, 190, 154, 286, 20, 286], '#7a5838', '#d4af37', 1.1);
      poly(ctx, [86, 193, 128, 190, 154, 286, 102, 286], '#ad8154', null);
      drawFacetedPerson(ctx, { x: 108, y: 122, scale: 0.74, robe: '#b5463b', cloak: '#7d2431', hair: '#8c5a32', crown: 'feather', leftArm: [-24, -18], rightArm: [24, 6] });
      poly(ctx, [74, 146, 78, 150, 142, 84, 138, 80], '#d4af37', '#fff4cc', 0.6);
      poly(ctx, [132, 82, 154, 92, 142, 110, 126, 98], '#9e3b38', '#f5e4be', 1);
      poly(ctx, [142, 188, 166, 174, 176, 196, 146, 204], '#f7f1e3', '#b88d3e', 0.9);
      poly(ctx, [158, 179, 176, 196, 162, 200], '#d6cab4', null);
      break;
    case 1: // The Magician
      drawFacetedInfinity(ctx, 128, 50, 26, 11, '#ffe885', '#b8851e', '#7c5416');
      // Corner low-poly roses & greenery arch accents
      [[38, 62], [218, 62], [38, 110], [218, 110]].forEach(([rx, ry]) => {
        poly(ctx, [rx, ry - 8, rx + 7, ry, rx, ry + 8, rx - 7, ry], '#b83948', '#f5d794', 0.6);
        poly(ctx, [rx - 9, ry + 5, rx - 2, ry + 11, rx + 3, ry + 6], '#4d7d47', null);
      });
      drawFacetedPerson(ctx, { x: 128, y: 126, scale: 0.80, robe: '#f2e8d5', cloak: '#8f2232', sash: '#c99b42', hair: '#4a2e20', beard: '#4a2e20', leftArm: [-28, -28], rightArm: [28, 22] });
      poly(ctx, [101, 52, 108, 52, 109, 114, 104, 114], '#fff4d4', '#d4af37', 0.9);
      poly(ctx, [104.5, 44, 109, 52, 100, 52], '#ffe57f', '#ffffff', 0.6);
      poly(ctx, [40, 218, 216, 218, 224, 272, 32, 272], '#523424', '#d8b467', 1.4);
      poly(ctx, [40, 218, 216, 218, 204, 206, 52, 206], '#7a5038', '#d8b467', 1);
      drawSuitItem(ctx, 'Wands', 68, 204, 0.44);
      drawSuitItem(ctx, 'Cups', 108, 206, 0.46);
      drawSuitItem(ctx, 'Swords', 148, 204, 0.44);
      drawSuitItem(ctx, 'Pentacles', 188, 206, 0.46);
      break;
    case 2: // The High Priestess
      // Twin classical sandstone-walnut & ivory pillars framing pomegranate tapestry
      poly(ctx, [34, 44, 50, 44, 50, 272, 34, 272], '#6e5242', '#c99b42', 1);
      poly(ctx, [50, 44, 66, 44, 66, 272, 50, 272], '#4d362b', '#c99b42', 1);
      poly(ctx, [190, 44, 206, 44, 206, 272, 190, 272], '#f2e8d5', '#c99b42', 1);
      poly(ctx, [206, 44, 222, 44, 222, 272, 206, 272], '#d4c3a7', '#c99b42', 1);
      poly(ctx, [66, 68, 190, 68, 190, 180, 66, 180], 'rgba(110, 32, 54, 0.65)', '#d8b467', 0.9);
      [[84, 94], [172, 94], [84, 144], [172, 144]].forEach(([px, py]) => {
        poly(ctx, [px, py - 7, px + 6, py, px, py + 7, px - 6, py], '#b83b50', '#f5d794', 0.6);
      });
      drawFacetedPerson(ctx, { x: 128, y: 140, scale: 0.82, robe: '#3e7880', cloak: '#689ea3', crown: 'horns', veil: '#f0e4ce', leftArm: [-18, 12], rightArm: [18, 12] });
      poly(ctx, [104, 168, 128, 168, 128, 208, 106, 208], '#faf2df', '#b88d3e', 1);
      poly(ctx, [128, 168, 152, 168, 150, 208, 128, 208], '#e0cfa9', '#b88d3e', 1);
      drawFacetedCrescent(ctx, 128, 248, 22, '#f7d674', null, -Math.PI / 2, '#7d5618');
      break;
    case 3: // The Empress
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i / 5) * Math.PI;
        drawFacetedStar(ctx, 128 + Math.cos(a) * 44, 78 + Math.sin(a) * 32, 6.5, 2.8, 6, '#ffe68a', '#b8851e', '#ffffff', 0.5);
      }
      poly(ctx, [56, 172, 200, 172, 210, 232, 46, 232], '#782231', '#d8b467', 1.1);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.84, robe: '#d47c87', cloak: '#a63a4d', hair: '#b88948', crown: 'points', leftArm: [-24, 10], rightArm: [24, -12] });
      poly(ctx, [154, 186, 186, 170, 206, 190, 180, 238, 150, 204], '#e5be53', '#fff4cc', 1.2);
      poly(ctx, [180, 173, 206, 190, 180, 238, 178, 204], '#b8861d', null);
      poly(ctx, [172, 198, 184, 198, 178, 212], '#b54653', '#ffe4c4', 0.6);
      break;
    case 4: // The Emperor
      poly(ctx, [56, 56, 128, 56, 128, 260, 48, 260], '#615048', '#d8b467', 1.3);
      poly(ctx, [128, 56, 200, 56, 208, 260, 128, 260], '#40342f', '#d8b467', 1.3);
      poly(ctx, [48, 56, 68, 42, 76, 68, 52, 76], '#e5be53', '#fff2bd', 1);
      poly(ctx, [208, 56, 188, 42, 180, 68, 204, 76], '#b88820', '#fff2bd', 1);
      drawFacetedPerson(ctx, { x: 128, y: 140, scale: 0.86, robe: '#94222c', cloak: '#541520', beard: '#ede9e1', hair: '#dedad0', crown: 'points', leftArm: [-26, -6], rightArm: [26, 6] });
      drawFacetedStar(ctx, 100, 128, 10, 4, 4, '#ffe57f', '#bf8c1d', '#ffffff', 0.7);
      break;
    case 5: // The Hierophant
      poly(ctx, [46, 38, 72, 38, 72, 264, 46, 264], '#6e5866', '#d8b467', 1);
      poly(ctx, [184, 38, 210, 38, 210, 264, 184, 264], '#4a3a45', '#d8b467', 1);
      drawFacetedPerson(ctx, { x: 128, y: 128, scale: 0.78, robe: '#f0e7d5', cloak: '#8f2530', beard: '#e3dfd5', hair: '#d4cfc4', crown: 'miter', leftArm: [-22, 8], rightArm: [22, -18] });
      poly(ctx, [98, 74, 102, 74, 102, 182, 98, 182], '#f2cc66', '#fff5cc', 0.6);
      poly(ctx, [90, 88, 110, 88, 110, 92, 90, 92], '#f2cc66', null);
      poly(ctx, [92, 102, 108, 102, 108, 106, 92, 106], '#f2cc66', null);
      poly(ctx, [112, 240, 144, 262, 138, 268, 106, 246], '#e5be53', '#fff2bd', 0.6);
      poly(ctx, [144, 240, 112, 262, 118, 268, 150, 246], '#e3dfd5', '#ffffff', 0.6);
      break;
    case 6: // The Lovers
      drawFacetedStar(ctx, 128, 66, 32, 15, 12, '#ffe585', '#d98a36', '#fff5cc', 0.8);
      drawFacetedPerson(ctx, { x: 128, y: 80, scale: 0.45, robe: '#9c4c6e', cloak: '#6e2c4b', wings: '#c9566e', leftArm: [-28, 16], rightArm: [28, 16] });
      drawFacetedPerson(ctx, { x: 76, y: 178, scale: 0.62, robe: '#3d708c', cloak: '#274c61', leftArm: [-14, 16], rightArm: [18, -4] });
      drawFacetedPerson(ctx, { x: 180, y: 178, scale: 0.62, robe: '#bf5466', cloak: '#873041', leftArm: [-18, -4], rightArm: [14, 16] });
      poly(ctx, [118, 250, 128, 174, 138, 250], '#78563c', '#d8b467', 0.9);
      poly(ctx, [128, 174, 138, 250, 128, 250], '#4d3626', null);
      break;
    case 7: // The Chariot
      poly(ctx, [46, 56, 210, 56, 198, 92, 58, 92], '#29355e', '#e5be53', 1.2);
      for (let i = 0; i < 6; i++) drawFacetedStar(ctx, 64 + i * 25, 74, 5.5, 2.2, 5, '#ffe896', '#b8861d', null);
      drawFacetedPerson(ctx, { x: 128, y: 122, scale: 0.72, robe: '#47578a', cloak: '#7a2538', crown: 'points' });
      poly(ctx, [72, 162, 128, 162, 128, 230, 82, 230], '#785a40', '#e5be53', 1.3);
      poly(ctx, [128, 162, 184, 162, 174, 230, 128, 230], '#4f3a28', '#e5be53', 1.3);
      poly(ctx, [114, 186, 128, 178, 142, 186, 128, 202], '#ffe173', '#fff6d4', 0.7);
      drawLowPolyHorse(ctx, 70, 224, 0.75, '#333040');
      drawLowPolyHorse(ctx, 186, 224, 0.75, '#f2eadc', true);
      break;
    case 8: // Strength
      drawFacetedInfinity(ctx, 108, 52, 23, 10, '#ffe885', '#b8851e', '#7c5416');
      drawFacetedPerson(ctx, { x: 102, y: 138, scale: 0.76, robe: '#f5efe2', cloak: '#d4a64c', sash: '#598c54', hair: '#8c5a32', leftArm: [24, 6], rightArm: [32, 22] });
      poly(ctx, [120, 152, 196, 142, 212, 248, 118, 248], '#d48233', '#ffe48f', 1.2);
      poly(ctx, [158, 147, 196, 142, 212, 248, 162, 248], '#a35d1c', null);
      poly(ctx, [112, 130, 156, 118, 166, 174, 124, 176], '#a65319', '#f2cf68', 1.1);
      poly(ctx, [132, 146, 154, 142, 150, 164, 128, 162], '#f0b259', '#fff2cc', 0.6);
      break;
    case 9: // The Hermit
      poly(ctx, [20, 278, 128, 168, 236, 278], '#465878', '#e3ebf7', 1.2);
      poly(ctx, [128, 168, 236, 278, 168, 278], '#778db3', '#f2f6ff', 0.8);
      poly(ctx, [20, 278, 92, 210, 118, 278], '#2d3952', null);
      drawFacetedPerson(ctx, { x: 134, y: 136, scale: 0.82, robe: '#474f66', cloak: '#2c3245', beard: '#ebe7de', hair: '#dedad0', leftArm: [-36, -6], rightArm: [24, 16] });
      poly(ctx, [120, 74, 136, 62, 154, 78, 146, 102, 118, 102], '#596380', '#d1daf0', 1);
      poly(ctx, [174, 98, 178, 98, 158, 250, 154, 250], '#c4964e', '#f5d98e', 0.6);
      poly(ctx, [74, 124, 28, 168, 72, 196], 'rgba(255, 228, 128, 0.22)', null);
      drawStarPolygon(ctx, 74, 124, 26, 11, 6, 'rgba(255,226,115,0.44)', null);
      poly(ctx, [74, 104, 92, 124, 74, 144, 56, 124], '#2b2028', '#ffe48a', 1.6);
      drawFacetedStar(ctx, 74, 124, 11, 4.5, 6, '#ffffff', '#ffe066', '#ffffff', 0.6);
      break;
    case 10: { // Wheel of Fortune (Collector's Sanctuary Mandala Wheel)
      ctx.save();
      ctx.translate(128, 150);

      poly(ctx, [-42, 74, 42, 74, 58, 98, -58, 98], '#4a1d2c', '#d8b467', 1.1);
      poly(ctx, [-42, 74, 0, 74, 0, 98, -58, 98], '#63293c');
      poly(ctx, [-12, 66, 12, 66, 20, 82, -20, 82], '#d4af37', '#fff4c4', 0.8);

      poly(ctx, [-38, -94, 38, -94, 48, -74, -48, -74], '#3d1c2e', '#e5be53', 1.1);
      poly(ctx, [-18, -96, 18, -96, 12, -74, -12, -74], '#e5be53', '#fff4cc', 0.9);
      poly(ctx, [-34, -88, -12, -88, -16, -74], '#ffe378', null);
      poly(ctx, [34, -88, 12, -88, 16, -74], '#b8851d', null);

      const outerR = 72;
      const midR = 52;
      const segs16 = 16;
      for (let i = 0; i < segs16; i++) {
        const a1 = (i * Math.PI * 2) / segs16 - Math.PI / 2;
        const a2 = ((i + 1) * Math.PI * 2) / segs16 - Math.PI / 2;
        const midA = (a1 + a2) / 2;
        const lightDot = -Math.cos(midA) * 0.7 - Math.sin(midA) * 0.7;
        const rimCol = lightDot > 0.25 ? '#fae48e' : lightDot > -0.25 ? '#d1a847' : '#8f6216';
        poly(
          ctx,
          [
            Math.cos(a1) * outerR, Math.sin(a1) * outerR,
            Math.cos(a2) * outerR, Math.sin(a2) * outerR,
            Math.cos(a2) * midR, Math.sin(a2) * midR,
            Math.cos(a1) * midR, Math.sin(a1) * midR
          ],
          rimCol,
          'rgba(255, 245, 204, 0.52)',
          0.65
        );
      }

      const hubR = 23;
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4 - Math.PI / 2;
        const a2 = ((i + 1) * Math.PI) / 4 - Math.PI / 2;
        const midA = (a1 + a2) / 2;
        const secTone = i % 2 === 0 ? '#5c1f34' : '#2a3763';
        const secHi = i % 2 === 0 ? '#7d2d48' : '#3d4f8a';
        poly(ctx, [Math.cos(a1) * midR, Math.sin(a1) * midR, Math.cos(midA) * midR, Math.sin(midA) * midR, 0, 0], secHi, 'rgba(216, 180, 103, 0.35)', 0.5);
        poly(ctx, [Math.cos(midA) * midR, Math.sin(midA) * midR, Math.cos(a2) * midR, Math.sin(a2) * midR, 0, 0], secTone, 'rgba(216, 180, 103, 0.35)', 0.5);
        const sL = a1 - 0.045;
        const sR = a1 + 0.045;
        poly(ctx, [Math.cos(sL) * hubR, Math.sin(sL) * hubR, Math.cos(a1) * (midR + 2), Math.sin(a1) * (midR + 2), Math.cos(sR) * hubR, Math.sin(sR) * hubR], i < 4 ? '#ffe484' : '#c99322', '#fff6d6', 0.6);
      }

      [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((a) => {
        const mx = Math.cos(a) * 62;
        const my = Math.sin(a) * 62;
        poly(ctx, [mx, my - 6, mx + 6, my, mx, my + 6, mx - 6, my], '#3b1622', '#fff5cc', 0.9);
        poly(ctx, [mx, my - 3, mx + 3, my, mx, my + 3, mx - 3, my], '#ffe48a');
      });

      drawFacetedGem(ctx, 0, 0, hubR, '#7d283f', '#fff4c4', '#e5be53', '#8c6112');
      drawFacetedStar(ctx, 0, 0, 17, 7, 8, '#ffe78a', '#bf8c1d', '#ffffff', 0.65);
      ctx.restore();

      drawFacetedDiamondPlaque(ctx, 48, 52, 15, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 52, 15, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 48, 250, 15, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 250, 15, '#ffe178');
      break;
    }
    case 11: // Justice
      poly(ctx, [46, 46, 128, 46, 128, 182, 56, 182], '#692242', '#d8b467', 1);
      poly(ctx, [128, 46, 210, 46, 200, 182, 128, 182], '#47152c', '#d8b467', 1);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.82, robe: '#a62b38', cloak: '#356b4f', crown: 'points', leftArm: [-34, -8], rightArm: [36, -24] });
      drawSuitItem(ctx, 'Swords', 184, 134, 1.45, 0);
      poly(ctx, [40, 128, 98, 128, 96, 132, 42, 132], '#ffe278', '#fff5cc', 0.7);
      poly(ctx, [67, 118, 71, 118, 71, 154, 67, 154], '#d4af37', null);
      poly(ctx, [44, 132, 32, 168, 56, 168], null, '#e5be53', 1);
      poly(ctx, [94, 132, 82, 168, 106, 168], null, '#e5be53', 1);
      poly(ctx, [32, 168, 56, 168, 49, 180, 39, 180], '#e5be53', '#fff5cc', 0.9);
      poly(ctx, [82, 168, 106, 168, 99, 180, 89, 180], '#e5be53', '#fff5cc', 0.9);
      break;
    case 12: // The Hanged Man
      poly(ctx, [40, 42, 216, 42, 216, 58, 40, 58], '#78502d', '#d8b467', 1.1);
      poly(ctx, [186, 58, 204, 58, 204, 266, 186, 266], '#5c3c21', '#d8b467', 1.1);
      poly(ctx, [44, 58, 64, 58, 58, 86, 36, 78], '#5aa35c', '#e0fae0', 0.8);
      drawStarPolygon(ctx, 128, 206, 38, 24, 12, 'rgba(255,222,102,0.45)', '#ffffff', 0.8);
      drawFacetedStar(ctx, 128, 206, 24, 11, 12, '#ffe885', '#d4af37', '#ffffff', 0.7);
      ctx.save(); ctx.translate(128, 152); ctx.rotate(Math.PI);
      drawFacetedPerson(ctx, { x: 0, y: 0, scale: 0.72, robe: '#35668c', cloak: '#ad3b42', leftArm: [-18, -14], rightArm: [18, -14] });
      ctx.restore();
      poly(ctx, [126, 58, 130, 58, 130, 100, 126, 100], '#e5be53', '#fff2bd', 0.6);
      break;
    case 13: // Death
      drawFacetedStar(ctx, 188, 176, 42, 20, 10, '#ffe47a', '#eb9b2d', '#fff5cc', 0.8);
      poly(ctx, [156, 165, 194, 150, 236, 198, 134, 198], '#ffc454', '#fff2ba', 1);
      poly(ctx, [172, 104, 192, 104, 196, 178, 168, 178], '#4a3d4f', '#d8b467', 1);
      poly(ctx, [202, 104, 222, 104, 226, 178, 198, 178], '#332938', '#d8b467', 1);
      drawLowPolyHorse(ctx, 118, 198, 0.92, '#f0e7d8');
      drawFacetedPerson(ctx, { x: 118, y: 138, scale: 0.68, robe: '#292230', cloak: '#3f344a', skin: '#ebe4d8', leftArm: [-28, -28], rightArm: [18, 12] });
      poly(ctx, [76, 62, 80, 62, 90, 178, 86, 178], '#e5be53', '#fff4cc', 0.5);
      poly(ctx, [36, 62, 82, 62, 74, 108, 36, 108], '#241826', '#f0e7d5', 1);
      drawFacetedStar(ctx, 56, 84, 12, 5, 5, '#ffffff', '#d4af37', '#fff5cc', 0.6);
      break;
    case 14: // Temperance
      poly(ctx, [188, 124, 218, 124, 206, 176, 184, 176], '#ffcf54', '#ffffff', 0.9);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.82, robe: '#f2eadc', cloak: '#5694a3', wings: '#c9576a', leftArm: [-32, -10], rightArm: [32, 22] });
      poly(ctx, [86, 124, 172, 192, 160, 202, 76, 134], '#75ebe2', '#e0fffe', 0.9);
      poly(ctx, [86, 124, 128, 158, 118, 168, 76, 134], '#b5fff9', null);
      drawSuitItem(ctx, 'Cups', 78, 124, 0.62, 0.52);
      drawSuitItem(ctx, 'Cups', 176, 198, 0.62, -0.32);
      break;
    case 15: // The Devil
      poly(ctx, [66, 192, 190, 192, 200, 268, 56, 268], '#29151d', '#d8b467', 1.4);
      poly(ctx, [66, 192, 128, 192, 128, 268, 56, 268], '#3d202b', null);
      drawFacetedPerson(ctx, { x: 128, y: 118, scale: 0.84, skin: '#63414f', hair: '#26141c', robe: '#3d1c27', cloak: '#291119', wings: '#4f2230', leftArm: [-32, -22], rightArm: [32, 18] });
      poly(ctx, [96, 68, 112, 84, 102, 88], '#e5be53', '#fff2bd', 0.6);
      poly(ctx, [160, 68, 144, 84, 154, 88], '#b8851d', '#fff2bd', 0.6);
      poly(ctx, [170, 132, 184, 114, 192, 134], '#ff7342', '#ffe066', 0.9);
      drawFacetedStar(ctx, 128, 76, 12, 5, 5, '#ff594d', '#991f1f', '#ffe073', 0.7);
      for (let i = 0; i < 4; i++) {
        const cx = 82 + i * 24;
        poly(ctx, [cx, 224, cx + 10, 224, cx + 12, 232, cx - 2, 232], null, '#e5be53', 1.2);
      }
      break;
    case 16: // The Tower
      poly(ctx, [82, 92, 128, 92, 128, 274, 66, 274], '#544a5e', '#d8b467', 1.4);
      poly(ctx, [128, 92, 174, 92, 190, 274, 128, 274], '#362e3d', '#d8b467', 1.4);
      poly(ctx, [100, 136, 118, 136, 118, 166, 100, 166], '#ffc04a', '#fff0a8', 0.8);
      poly(ctx, [138, 178, 156, 178, 156, 208, 138, 208], '#ffa133', '#fff0a8', 0.8);
      poly(ctx, [212, 36, 138, 80, 162, 86, 86, 144, 146, 102, 122, 96], '#ffe873', '#ffffff', 1.3);
      poly(ctx, [44, 52, 88, 36, 98, 72, 52, 84], '#e5be53', '#fff4cc', 1.1);
      poly(ctx, [52, 152, 84, 132, 78, 174], '#ff7142', '#ffdf6b', 0.9);
      poly(ctx, [204, 162, 172, 142, 178, 184], '#ff7142', '#ffdf6b', 0.9);
      break;
    case 17: // The Star (Harmonized with Guideline: twilight indigo-rose sky + 8-point gold star + turquoise pond)
      poly(ctx, [20, 224, 236, 224, 236, 286, 20, 286], '#296373', '#96f0e6', 1.1);
      poly(ctx, [20, 224, 128, 224, 104, 286, 20, 286], '#3a8294', null);
      poly(ctx, [92, 244, 164, 244, 148, 258, 108, 258], '#a6fff6', '#ffffff', 0.5);
      drawFacetedStar(ctx, 128, 86, 40, 12, 8, '#fff4ad', '#dba83b', '#ffffff', 1.0);
      [[56, 56], [200, 56], [46, 108], [210, 108], [76, 138], [180, 138], [128, 144]].forEach(([sx, sy]) => {
        drawFacetedStar(ctx, sx, sy, 10.5, 3.6, 8, '#fff7cc', '#d4a342', '#ffffff', 0.55);
      });
      drawFacetedPerson(ctx, { x: 118, y: 186, scale: 0.62, robe: '#f2eadc', cloak: '#d4c3a3', hair: '#9e6b3b', leftArm: [-28, 14], rightArm: [28, 10] });
      poly(ctx, [72, 206, 90, 206, 94, 252, 68, 252], '#8cf5ec', '#e0fffe', 0.6);
      poly(ctx, [148, 206, 164, 206, 168, 252, 144, 252], '#8cf5ec', '#e0fffe', 0.6);
      break;
    case 18: // The Moon
      poly(ctx, [32, 122, 50, 122, 50, 240, 28, 240], '#6e6a82', '#d8b467', 1);
      poly(ctx, [50, 122, 66, 122, 70, 240, 50, 240], '#4a4759', '#d8b467', 1);
      poly(ctx, [190, 122, 206, 122, 206, 240, 186, 240], '#59556b', '#d8b467', 1);
      poly(ctx, [206, 122, 224, 122, 228, 240, 206, 240], '#3a3747', '#d8b467', 1);
      drawStarPolygon(ctx, 128, 86, 52, 36, 12, 'rgba(255,228,125,0.38)', null);
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4;
        const a2 = ((i + 1) * Math.PI) / 4;
        poly(ctx, [128, 86, 128 + Math.cos(a1) * 36, 86 + Math.sin(a1) * 36, 128 + Math.cos(a2) * 36, 86 + Math.sin(a2) * 36], i < 4 ? '#ffe685' : '#e0ad3d', '#fff5cc', 0.6);
      }
      drawFacetedCrescent(ctx, 122, 86, 27, '#c78c24', null, 0.25, '#7c5416');
      poly(ctx, [104, 278, 122, 182, 134, 182, 152, 278], '#cfa144', '#ffe48f', 0.8);
      poly(ctx, [128, 182, 134, 182, 152, 278, 128, 278], '#a37826', null);
      poly(ctx, [52, 212, 74, 190, 82, 232, 50, 234], '#878ea8', '#e3e8f5', 0.8);
      poly(ctx, [204, 212, 182, 190, 174, 232, 206, 234], '#d9b882', '#f5e4be', 0.8);
      break;
    case 19: // The Sun (Harmonized with Guideline: luminous faceted golden sun, brick wall, sunflowers & white horse)
      drawFacetedStar(ctx, 128, 92, 68, 32, 16, '#ffe880', '#e3902b', '#fff8d4', 0.85);
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4;
        const a2 = ((i + 1) * Math.PI) / 4;
        poly(ctx, [128, 92, 128 + Math.cos(a1) * 28, 92 + Math.sin(a1) * 28, 128 + Math.cos(a2) * 28, 92 + Math.sin(a2) * 28], i < 4 ? '#fff7c2' : '#ffd557', '#d98f26', 0.65);
      }
      poly(ctx, [28, 202, 228, 202, 228, 236, 28, 236], '#c4a17c', '#b88d3e', 1);
      poly(ctx, [28, 202, 128, 202, 128, 236, 28, 236], '#d9bc98', null);
      [[52, 180], [92, 176], [168, 176], [204, 182]].forEach(([sx, sy]) => {
        drawFacetedStar(ctx, sx, sy, 13, 6, 8, '#ffd24d', '#b87614', '#5c3f14', 0.7);
        poly(ctx, [sx, sy - 4, sx + 4, sy, sx, sy + 4, sx - 4, sy], '#4a2e12', null);
      });
      drawLowPolyHorse(ctx, 118, 202, 0.74, '#f7f2e6');
      drawFacetedPerson(ctx, { x: 118, y: 158, scale: 0.48, robe: '#d97b38', cloak: '#f0b84d', leftArm: [-24, -22], rightArm: [24, -18] });
      break;
    case 20: // Judgement
      poly(ctx, [36, 36, 220, 36, 200, 96, 56, 96], '#5a73ad', '#fff0c7', 1.1);
      poly(ctx, [36, 36, 128, 36, 128, 96, 56, 96], '#738ec9', null);
      drawFacetedPerson(ctx, { x: 128, y: 82, scale: 0.62, robe: '#f2eadc', cloak: '#7d8fd4', wings: '#c94c56', leftArm: [-20, 8], rightArm: [20, 8] });
      poly(ctx, [118, 86, 138, 86, 152, 146, 104, 146], '#f2cf66', '#ffffff', 1.1);
      poly(ctx, [102, 114, 154, 114, 154, 144, 102, 144], '#f7f3eb', '#b8353d', 1.4);
      poly(ctx, [56, 202, 92, 202, 98, 268, 50, 268], '#6e7e94', '#d8b467', 1);
      poly(ctx, [164, 202, 200, 202, 206, 268, 158, 268], '#526075', '#d8b467', 1);
      break;
    case 21: // The World
      for (let i = 0; i < 16; i++) {
        const a1 = (i * Math.PI * 2) / 16 - Math.PI / 2;
        const a2 = ((i + 1) * Math.PI * 2) / 16 - Math.PI / 2;
        const rxIn = 52;
        const ryIn = 80;
        const rxOut = 66;
        const ryOut = 96;
        const leafCol = i % 2 === 0 ? '#64b86e' : '#3a7d48';
        poly(
          ctx,
          [
            128 + Math.cos(a1) * rxIn, 148 + Math.sin(a1) * ryIn,
            128 + Math.cos((a1 + a2) / 2) * rxOut, 148 + Math.sin((a1 + a2) / 2) * ryOut,
            128 + Math.cos(a2) * rxIn, 148 + Math.sin(a2) * ryIn
          ],
          leafCol,
          '#f2d685',
          0.75
        );
      }
      poly(ctx, [114, 52, 142, 52, 136, 68, 120, 68], '#b8394c', '#ffe48a', 0.8);
      poly(ctx, [114, 230, 142, 230, 136, 246, 120, 246], '#b8394c', '#ffe48a', 0.8);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.72, robe: '#9c4c7d', cloak: '#c95773', sash: '#ffe48f', leftArm: [-28, -14], rightArm: [28, 12] });
      drawFacetedDiamondPlaque(ctx, 48, 52, 15, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 52, 15, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 48, 250, 15, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 250, 15, '#ffe178');
      break;
  }
}

function drawMinorArcanaScene(ctx, card) {
  const suit = card.suit;
  const rankName = card.name.split(' ')[0];
  const rankMap = { Ace: 1, Two: 2, Three: 3, Four: 4, Five: 5, Six: 6, Seven: 7, Eight: 8, Nine: 9, Ten: 10 };
  const num = rankMap[rankName] || 0;
  const pal = SUIT_PALETTES[suit];

  if (suit === 'Swords' && num === 3) {
    poly(ctx, [40, 38, 216, 38, 198, 76, 58, 76], '#475675', '#d8e3f5', 1);
    poly(ctx, [128, 114, 174, 86, 202, 130, 128, 228, 54, 130, 82, 86], '#bd3143', '#fff2d6', 1.4);
    poly(ctx, [128, 114, 174, 86, 202, 130, 128, 228], '#821c2a', null);
    drawSuitItem(ctx, 'Swords', 128, 152, 1.38, 0);
    drawSuitItem(ctx, 'Swords', 118, 152, 1.32, -0.44);
    drawSuitItem(ctx, 'Swords', 138, 152, 1.32, 0.44);
    return;
  }
  if (suit === 'Cups' && num === 10) {
    ['#c9494c', '#f2c857', '#66b068', '#4b8fc2', '#9462bd'].forEach((col, idx) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(128, 176, 86 - idx * 4.6, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    });
    for (let i = 0; i < 10; i++) {
      const a = Math.PI * 1.1 + (i / 9) * Math.PI * 0.8;
      drawSuitItem(ctx, 'Cups', 128 + Math.cos(a) * 73, 176 + Math.sin(a) * 73, 0.36);
    }
    poly(ctx, [92, 226, 128, 198, 164, 226, 164, 264, 92, 264], '#d49d3b', '#f5e4be', 1.1);
    poly(ctx, [128, 198, 164, 226, 164, 264, 128, 264], '#9e701f', null);
    return;
  }
  if (suit === 'Cups' && num === 5) {
    drawFacetedPerson(ctx, { x: 118, y: 136, scale: 0.72, robe: '#2b2d42', cloak: '#3e425e', skin: '#d1b5a0', leftArm: [-18, 22], rightArm: [18, 22] });
    drawSuitItem(ctx, 'Cups', 54, 228, 0.54, 0, true);
    drawSuitItem(ctx, 'Cups', 94, 244, 0.54, 0, true);
    drawSuitItem(ctx, 'Cups', 142, 236, 0.54, 0, true);
    drawSuitItem(ctx, 'Cups', 194, 158, 0.58, 0, false);
    drawSuitItem(ctx, 'Cups', 194, 212, 0.58, 0, false);
    return;
  }
  if (suit === 'Pentacles' && num === 2) {
    poly(ctx, [20, 232, 86, 206, 168, 236, 236, 208, 236, 286, 20, 286], '#2d637d', '#b8eef7', 1);
    drawFacetedInfinity(ctx, 128, 143, 48, 72, '#c9494c', '#822229', '#f2d685');
    drawSuitItem(ctx, 'Pentacles', 128, 108, 0.86);
    drawSuitItem(ctx, 'Pentacles', 128, 178, 0.86);
    return;
  }
  if (suit === 'Pentacles' && num === 10) {
    const pts = [[128, 52], [68, 82], [188, 82], [68, 132], [188, 132], [128, 148], [68, 188], [188, 188], [128, 205], [128, 248]];
    ctx.strokeStyle = 'rgba(250, 224, 138, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    pts.forEach(([x, y]) => drawSuitItem(ctx, 'Pentacles', x, y, 0.55));
    return;
  }
  if (suit === 'Swords' && num === 10) {
    poly(ctx, [20, 204, 236, 198, 236, 246, 20, 246], '#f2ba4d', '#fff2ba', 0.9);
    for (let i = 0; i < 10; i++) {
      drawSuitItem(ctx, 'Swords', 42 + i * 19, 138 + Math.sin(i * 0.7) * 14, 0.62, Math.PI + (i - 4.5) * 0.04);
    }
    return;
  }
  if (suit === 'Wands' && num === 8) {
    for (let i = 0; i < 8; i++) {
      drawSuitItem(ctx, 'Wands', 68 + i * 17, 94 + i * 16, 0.72, 0.62);
    }
    return;
  }

  if (num === 1) {
    drawStarPolygon(ctx, 128, 146, 78, 26, 12, 'rgba(255,235,158,0.28)', null);
    drawFacetedStar(ctx, 130, 144, 52, 22, 8, 'rgba(255,242,178,0.24)', 'rgba(212,175,55,0.12)', 'rgba(255,235,140,0.40)', 0.6);
    poly(ctx, [36, 174, 86, 158, 108, 176, 86, 198, 36, 194], '#f5ecd9', '#b88d3e', 1.1);
    poly(ctx, [36, 184, 86, 174, 108, 176, 86, 198, 36, 194], '#d9ccb2', null);
    drawSuitItem(ctx, suit, 132, 142, 1.88);
    return;
  }

  if (num >= 2 && num <= 10) {
    // Warm Burgundy-Gold Sanctuary Lozenge behind Minor Arcana Pips
    poly(ctx, [128, 40, 208, 152, 128, 264, 48, 152], 'rgba(54, 20, 32, 0.24)', 'rgba(232, 196, 114, 0.58)', 1.1);
    poly(ctx, [128, 64, 188, 152, 128, 240, 68, 152], 'rgba(250, 232, 185, 0.10)', 'rgba(245, 218, 148, 0.32)', 0.75);
    const layouts = {
      2: [[128, 96], [128, 206]],
      3: [[128, 80], [74, 196], [182, 196]],
      4: [[76, 94], [180, 94], [76, 204], [180, 204]],
      5: [[72, 86], [184, 86], [128, 150], [72, 214], [184, 214]],
      6: [[76, 78], [180, 78], [76, 150], [180, 150], [76, 222], [180, 222]],
      7: [[128, 58], [74, 108], [182, 108], [74, 168], [182, 168], [74, 228], [182, 228]],
      8: [[74, 66], [182, 66], [74, 122], [182, 122], [74, 178], [182, 178], [74, 234], [182, 234]],
      9: [[66, 72], [128, 72], [190, 72], [66, 150], [128, 150], [190, 150], [66, 228], [128, 228], [190, 228]],
      10: [[66, 62], [190, 62], [128, 92], [66, 122], [190, 122], [66, 182], [190, 182], [128, 212], [66, 242], [190, 242]]
    };
    const sc = num <= 4 ? 0.96 : num <= 7 ? 0.72 : 0.58;
    layouts[num].forEach(([px, py]) => drawSuitItem(ctx, suit, px, py, sc, 0));
    return;
  }

  // Court Cards: Stylized Low-Poly Page, Knight, Queen, King
  if (rankName === 'Page') {
    drawFacetedPerson(ctx, { x: 108, y: 146, scale: 0.78, robe: card.color, cloak: pal.top, crown: 'feather', leftArm: [-20, 14], rightArm: [28, -14] });
    drawSuitItem(ctx, suit, 176, 142, 1.15);
  } else if (rankName === 'Knight') {
    const horseCol = suit === 'Swords' ? '#ebe6dc' : suit === 'Cups' ? '#f5eee0' : suit === 'Wands' ? '#d98f4e' : '#3d363c';
    drawLowPolyHorse(ctx, 114, 186, 0.92, horseCol);
    drawFacetedPerson(ctx, { x: 112, y: 132, scale: 0.68, robe: '#6b7285', cloak: card.color, crown: 'feather', leftArm: [-22, -2], rightArm: [28, -24] });
    drawSuitItem(ctx, suit, 184, 118, 1.2, 0.25);
  } else if (rankName === 'Queen') {
    poly(ctx, [48, 66, 128, 66, 128, 260, 58, 260], '#5c4138', '#d8b467', 1.3);
    poly(ctx, [128, 66, 208, 66, 198, 260, 128, 260], '#3d2a24', '#d8b467', 1.3);
    drawFacetedPerson(ctx, { x: 122, y: 146, scale: 0.82, robe: card.color, cloak: pal.top, crown: 'points', leftArm: [-20, 16], rightArm: [28, -8] });
    drawSuitItem(ctx, suit, 172, 158, 1.12);
  } else {
    poly(ctx, [42, 54, 128, 54, 128, 264, 42, 264], '#543a31', '#e5be53', 1.5);
    poly(ctx, [128, 54, 214, 54, 214, 264, 128, 264], '#36231e', '#e5be53', 1.5);
    drawFacetedPerson(ctx, { x: 122, y: 144, scale: 0.86, robe: card.color, cloak: '#7a2534', beard: '#ebe6dc', hair: '#ded8cc', crown: 'points', leftArm: [-22, 14], rightArm: [30, -14] });
    drawSuitItem(ctx, suit, 176, 152, 1.18);
  }
}

function drawCardBaseMargin(ctx) {
  // Warm Antique Ivory-Parchment base matching Sanctuary Card Back & Rose-Walnut Table
  const rimGrad = ctx.createLinearGradient(0, 0, VW, VH);
  rimGrad.addColorStop(0, '#f4ead6');
  rimGrad.addColorStop(0.5, '#eadbc0');
  rimGrad.addColorStop(1, '#decba8');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, VW, VH);

  // Subtle sculpted warm parchment bevel facets along outer card rim
  poly(ctx, [0, 0, VW, 0, VW - 16, 14, 16, 14], '#faf2e3');
  poly(ctx, [0, 0, 16, 14, 16, VH - 14, 0, VH], '#f0e3cb');
  poly(ctx, [VW, 0, VW, VH, VW - 16, VH - 14, VW - 16, 14], '#d8c39f');
  poly(ctx, [0, VH, 16, VH - 14, VW - 16, VH - 14, VW, VH], '#cbb38a');

  // Corner chamfer gold-etched bevel accents
  poly(ctx, [0, 0, 12, 0, 0, 12], '#decba8', 'rgba(154, 108, 34, 0.45)', 0.7);
  poly(ctx, [VW, 0, VW - 12, 0, VW, 12], '#decba8', 'rgba(154, 108, 34, 0.45)', 0.7);
  poly(ctx, [0, VH, 12, VH, 0, VH - 12], '#c9b187', 'rgba(154, 108, 34, 0.45)', 0.7);
  poly(ctx, [VW, VH, VW - 12, VH, VW, VH - 12], '#c9b187', 'rgba(154, 108, 34, 0.45)', 0.7);
}

function drawCardFrameAndCartouche(ctx, card, topLabel) {
  // 1. Warm Parchment-Sandstone Faceted Arch Spandrel Corners framing the scene window
  poly(ctx, [20, 20, 128, 20, 80, 26, 42, 41, 22, 66, 20, 66], '#e6d5b7', 'rgba(154, 108, 34, 0.50)', 0.8);
  poly(ctx, [20, 20, 80, 26, 42, 41], '#f0e2c8');
  poly(ctx, [236, 20, 128, 20, 176, 26, 214, 41, 234, 66, 236, 66], '#d9c4a0', 'rgba(154, 108, 34, 0.50)', 0.8);
  poly(ctx, [236, 20, 176, 26, 214, 41], '#cdb58d');
  poly(ctx, [22, 276, 32, 286, 20, 286, 20, 276], '#dec9a4', '#b88d3e', 0.8);
  poly(ctx, [234, 276, 224, 286, 236, 286, 236, 276], '#d1ba92', '#b88d3e', 0.8);

  // Crisp antique-gold sanctuary arch stroke
  archWindowPath(ctx);
  ctx.strokeStyle = '#9c6e22';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  archWindowPath(ctx);
  ctx.strokeStyle = '#d8b467';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 2. Chamfered Double Antique Bronze-Gold Outer & Inner Borders
  const goldGrad = ctx.createLinearGradient(0, 0, VW, VH);
  goldGrad.addColorStop(0, '#d8b467');
  goldGrad.addColorStop(0.35, '#b88d3e');
  goldGrad.addColorStop(0.70, '#8f631c');
  goldGrad.addColorStop(1, '#c89b44');

  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, '#7a5216', 3.0);
  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, goldGrad, 1.8);
  strokeChamferBox(ctx, 12, 12, VW - 24, VH - 24, 8, '#a87d2e', 1.4);
  strokeChamferBox(ctx, 13.4, 13.4, VW - 26.8, VH - 26.8, 7.5, 'rgba(255, 240, 198, 0.72)', 0.65);

  // Midpoint antique-gold diamond anchor rivets along side rails
  drawFacetedStar(ctx, 9, 192, 4.0, 1.7, 4, '#d8b467', '#7c5316', null);
  drawFacetedStar(ctx, VW - 9, 192, 4.0, 1.7, 4, '#d8b467', '#7c5316', null);

  // 3. Corner Faceted Octagonal Antique-Gold Gems
  [[18, 18], [VW - 18, 18], [18, VH - 18], [VW - 18, VH - 18]].forEach(([gx, gy]) => {
    drawFacetedGem(ctx, gx, gy, 6.6, '#d8b467', '#f7e5b4', '#a67a2c', '#744c12');
  });

  // 4. Top Sculpted Deep Burgundy-Walnut & Antique-Gold Hex Ribbon
  poly(ctx, [74, 9, 182, 9, 190, 21, 182, 33, 74, 33, 66, 21], '#3b1622', '#7c5316', 2.4);
  poly(ctx, [74, 9, 182, 9, 190, 21, 128, 21, 66, 21], '#542132');
  poly(ctx, [74, 9, 182, 9, 190, 21, 182, 33, 74, 33, 66, 21], null, '#d8b467', 1.2);
  poly(ctx, [74, 11.2, 182, 11.2, 186, 21, 182, 30.8, 74, 30.8, 70, 21], null, 'rgba(247, 229, 180, 0.42)', 0.55);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 10.5px "Noto Serif Thai", serif';
  ctx.fillStyle = 'rgba(20, 6, 12, 0.88)';
  ctx.fillText(topLabel, 128.5, 22);
  ctx.fillStyle = '#fae6ad';
  ctx.fillText(topLabel, 128, 21.3);

  // 5. Bottom Warm Burgundy-Walnut & Antique-Gold Cartouche (y=290..362)
  const cartGrad = ctx.createLinearGradient(20, 290, 236, 362);
  cartGrad.addColorStop(0, '#381420');
  cartGrad.addColorStop(0.5, '#4d1d2d');
  cartGrad.addColorStop(1, '#2b0f19');
  fillChamferBox(ctx, 20, 290, 216, 72, 8, cartGrad, '#9c6e22', 2.2);
  strokeChamferBox(ctx, 20, 290, 216, 72, 8, '#d8b467', 1.15);
  poly(ctx, [28, 290, 228, 290, 128, 326, 20, 298], 'rgba(255, 234, 178, 0.055)');
  strokeChamferBox(ctx, 23.5, 293.5, 209, 65, 6, 'rgba(245, 220, 158, 0.52)', 0.75);

  drawFacetedStar(ctx, 32, 326, 4.2, 1.8, 4, '#f5d98e', '#9c6e22', null);
  drawFacetedStar(ctx, 224, 326, 4.2, 1.8, 4, '#f5d98e', '#9c6e22', null);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 14.5px "Noto Serif Thai", serif';
  ctx.fillStyle = 'rgba(18, 5, 10, 0.88)';
  ctx.fillText(card.name.toUpperCase(), 128.6, 319.6, 174);
  ctx.fillStyle = '#f7e5b4';
  ctx.fillText(card.name.toUpperCase(), 128, 318.8, 174);

  // Gold filigree divider line with center diamond
  ctx.strokeStyle = '#d8b467';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(56, 327.5);
  ctx.lineTo(200, 327.5);
  ctx.stroke();
  poly(ctx, [128, 324.5, 132, 327.5, 128, 330.5, 124, 327.5], '#fae6ad', '#9c6e22', 0.5);

  ctx.font = '600 14.5px "Noto Serif Thai", serif';
  ctx.fillStyle = 'rgba(18, 5, 10, 0.88)';
  ctx.fillText(card.th, 128.6, 349.6, 184);
  ctx.fillStyle = '#f3d266';
  ctx.fillText(card.th, 128, 348.8, 184);
}

export function createCardBackTexture() {
  if (cachedBackTex) return cachedBackTex;
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(SCALE_X, SCALE_Y);

  // Warm Antique Parchment Cream base (harmonized with rose velvet & new parchment card fronts)
  const baseGrad = ctx.createLinearGradient(0, 0, VW, VH);
  baseGrad.addColorStop(0, '#efe2ca');
  baseGrad.addColorStop(0.5, '#e4d4b7');
  baseGrad.addColorStop(1, '#d6c29d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, VW, VH);

  strokeChamferBox(ctx, 2.5, 2.5, VW - 5, VH - 5, 11, 'rgba(156, 110, 34, 0.62)', 2.2);

  ctx.save();
  chamferPath(ctx, 14, 14, VW - 28, VH - 28, 7);
  ctx.clip();

  const innerGrad = ctx.createRadialGradient(128, 192, 16, 128, 192, 200);
  innerGrad.addColorStop(0, '#faf3e6');
  innerGrad.addColorStop(0.55, '#f2e6d1');
  innerGrad.addColorStop(1, '#dfcdac');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(14, 14, VW - 28, VH - 28);

  const qCols = 3;
  const qRows = 4;
  const xStart = 14;
  const yStart = 14;
  const qW = (128 - xStart) / qCols;
  const qH = (192 - yStart) / qRows;
  const qGrid = [];
  for (let r = 0; r <= qRows; r++) {
    const row = [];
    for (let col = 0; col <= qCols; col++) {
      let px = xStart + col * qW;
      let py = yStart + r * qH;
      if (col > 0 && col < qCols) px += Math.sin(r * 2.1 + col * 1.7) * 7;
      if (r > 0 && r < qRows) py += Math.cos(r * 1.9 + col * 2.3) * 7;
      row.push([px, py]);
    }
    qGrid.push(row);
  }

  const prismColors = ['#f4e9d6', '#ecdec4', '#e3d0ae', '#efe2ca', '#dec8a2', '#e8d7b8'];
  const wireCol = 'rgba(156, 110, 34, 0.30)';
  for (let r = 0; r < qRows; r++) {
    for (let col = 0; col < qCols; col++) {
      const a = qGrid[r][col];
      const b = qGrid[r][col + 1];
      const cPt = qGrid[r + 1][col];
      const d = qGrid[r + 1][col + 1];
      const c1 = prismColors[(r * 3 + col) % prismColors.length];
      const c2 = prismColors[(r * 3 + col + 2) % prismColors.length];
      const tris = (r + col) % 2 === 0
        ? [[a, b, d, c1], [a, d, cPt, c2]]
        : [[a, b, cPt, c1], [b, d, cPt, c2]];

      tris.forEach(([p1, p2, p3, colHex]) => {
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
          const mx = (x) => (sx === 1 ? x : VW - x);
          const my = (y) => (sy === 1 ? y : VH - y);
          const tone = sx === 1 && sy === 1 ? adjustHex(colHex, 3) : sx === -1 && sy === -1 ? adjustHex(colHex, -5) : colHex;
          poly(ctx, [mx(p1[0]), my(p1[1]), mx(p2[0]), my(p2[1]), mx(p3[0]), my(p3[1])], tone, wireCol, 0.75);
        });
      });
    }
  }

  poly(ctx, [128, 28, 226, 192, 128, 356, 30, 192], null, 'rgba(154, 108, 34, 0.72)', 1.8);
  poly(ctx, [128, 44, 212, 192, 128, 340, 44, 192], null, 'rgba(176, 128, 46, 0.56)', 1.25);
  ctx.restore();

  const goldGrad = ctx.createLinearGradient(0, 0, VW, VH);
  goldGrad.addColorStop(0, '#d8b467');
  goldGrad.addColorStop(0.35, '#b88d3e');
  goldGrad.addColorStop(0.7, '#966820');
  goldGrad.addColorStop(1, '#b88d3e');
  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, '#7c5316', 3.4);
  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, goldGrad, 2.2);
  strokeChamferBox(ctx, 12, 12, VW - 24, VH - 24, 8, '#a67a2c', 1.8);
  strokeChamferBox(ctx, 18, 18, VW - 36, VH - 36, 6, 'rgba(154, 108, 34, 0.65)', 1.15);

  [[18, 18], [VW - 18, 18], [18, VH - 18], [VW - 18, VH - 18]].forEach(([gx, gy]) => {
    drawFacetedGem(ctx, gx, gy, 7.0, '#d6af5c', '#f5dfa8', '#a67a2c', '#744c12');
  });
  [[38, 42, -0.7], [218, 42, 0.7], [38, 342, -2.4], [218, 342, 2.4]].forEach(([cx, cy, rot]) => {
    drawFacetedCrescent(ctx, cx, cy, 8.8, '#b58632', null, rot, '#7c5316');
  });
  [[54, 34], [202, 34], [54, 350], [202, 350]].forEach(([sx, sy]) => {
    drawFacetedStar(ctx, sx, sy, 6.2, 2.5, 4, '#c89b44', '#855c18', '#744c12', 0.65);
  });

  drawFacetedCrescent(ctx, 128, 72, 17.5, '#b58632', null, -Math.PI / 2, '#744c12');
  drawFacetedCrescent(ctx, 128, 312, 17.5, '#b58632', null, Math.PI / 2, '#744c12');
  drawFacetedStar(ctx, 32, 192, 9.0, 3.4, 4, '#c89b44', '#855c18', '#744c12', 0.65);
  drawFacetedStar(ctx, 224, 192, 9.0, 3.4, 4, '#c89b44', '#855c18', '#744c12', 0.65);

  ctx.strokeStyle = 'rgba(154, 108, 34, 0.78)';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(128, 192, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(166, 122, 44, 0.56)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(128, 192, 56, 0, Math.PI * 2);
  ctx.stroke();

  drawFacetedStar(ctx, 128, 192, 60, 15, 16, '#cea34e', '#8f631c', '#744c12', 0.90);
  drawFacetedStar(ctx, 128, 192, 42, 15, 8, '#dbb462', '#825916', '#744c12', 0.85);
  poly(ctx, [128, 175, 140, 180, 145, 192, 140, 204, 128, 209, 116, 204, 111, 192, 116, 180], '#f0dfc2', '#9c6e22', 1.5);
  drawFacetedStar(ctx, 128, 192, 11.5, 4.6, 4, '#c89b44', '#825916', '#744c12', 0.70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBackTex = tex;
  return tex;
}

export function createCardFrontTexture(card) {
  if (cardTextureCache[card.uid]) return cardTextureCache[card.uid];

  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(SCALE_X, SCALE_Y);

  const isMajor = card.suit === 'Major';
  const majId = isMajor ? parseInt(card.uid.replace('M_', ''), 10) : -1;
  const palette = isMajor
    ? (MAJOR_PALETTES[majId] || MAJOR_PALETTES[0])
    : (SUIT_PALETTES[card.suit] || SUIT_PALETTES.Wands);

  drawCardBaseMargin(ctx);

  // Clip scene art inside the warm arched sanctuary window
  ctx.save();
  archWindowPath(ctx);
  ctx.clip();

  const skipHills = !isMajor && !['Page', 'Knight'].includes(card.name.split(' ')[0]);
  drawLowPolyBackdrop(ctx, palette, card.uid, !skipHills);

  if (isMajor) {
    drawMajorArcanaScene(ctx, majId);
  } else {
    drawMinorArcanaScene(ctx, card);
  }
  ctx.restore();

  const topLabel = isMajor
    ? `ARCANA · ${ROMAN[majId] || majId}`
    : `${card.name.split(' ')[0].toUpperCase()} · ${card.suit.toUpperCase()}`;
  drawCardFrameAndCartouche(ctx, card, topLabel);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cardTextureCache[card.uid] = tex;
  return tex;
}

export function peekCardFrontDataURL(card) {
  if (!card?.uid) return '';
  return cardDataUrlCache[card.uid] || '';
}

export function getCardFrontDataURL(card) {
  if (!card?.uid) return '';
  if (cardDataUrlCache[card.uid]) return cardDataUrlCache[card.uid];
  const tex = createCardFrontTexture(card);
  const url = tex?.image?.toDataURL ? tex.image.toDataURL('image/png') : '';
  if (url) cardDataUrlCache[card.uid] = url;
  return url;
}

let cachedBackDataUrl = '';
export function getCardBackDataURL() {
  if (cachedBackDataUrl) return cachedBackDataUrl;
  const tex = createCardBackTexture();
  const url = tex?.image?.toDataURL ? tex.image.toDataURL('image/png') : '';
  if (url) cachedBackDataUrl = url;
  return url;
}
