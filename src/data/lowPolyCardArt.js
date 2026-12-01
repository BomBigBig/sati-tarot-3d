/**
 * High-Craft 512x768 Obsidian & Gold Faceted Low-Poly Tarot Art Engine
 * Renders all 78 Tarot card fronts + matching Sanctuary Card Back on 256x384 logical grid (2x scale).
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
  0: { top: '#1d4c6b', mid: '#3b7e9e', bot: '#73b0bd', glow: '#ffe794', land: '#6e5033', landHi: '#9e754a' },
  1: { top: '#3d0e1a', mid: '#6b1b29', bot: '#993433', glow: '#ffd978', land: '#33201c', landHi: '#54352e' },
  2: { top: '#0d1630', mid: '#1b335c', bot: '#2c537d', glow: '#a8e6ff', land: '#141d33', landHi: '#243559' },
  3: { top: '#14382e', mid: '#265c47', bot: '#4e855c', glow: '#ffe28a', land: '#8a6b29', landHi: '#bfa045' },
  4: { top: '#400f14', mid: '#6e1d1d', bot: '#9c3a22', glow: '#ffbf5e', land: '#45211a', landHi: '#6b3629' },
  5: { top: '#211038', mid: '#3d1e61', bot: '#5c2f7d', glow: '#f5d276', land: '#201430', landHi: '#382352' },
  6: { top: '#241b4d', mid: '#5d3061', bot: '#a35465', glow: '#ffdf8c', land: '#2d4f38', landHi: '#487852' },
  7: { top: '#0f1736', mid: '#1c305e', bot: '#2b5078', glow: '#f7d877', land: '#2d354a', landHi: '#475270' },
  8: { top: '#47240d', mid: '#7d4316', bot: '#b56c26', glow: '#ffec9e', land: '#425929', landHi: '#62823b' },
  9: { top: '#0a0f21', mid: '#172342', bot: '#283c63', glow: '#ffe57f', land: '#59657d', landHi: '#8a99b8' },
  10: { top: '#11153b', mid: '#212863', bot: '#393e85', glow: '#ffdf78', land: '#1a1c45', landHi: '#2f326b' },
  11: { top: '#3b0e1c', mid: '#691b2b', bot: '#8a2b36', glow: '#ffe182', land: '#301420', landHi: '#4f2233' },
  12: { top: '#0c2b38', mid: '#174b59', bot: '#2b6e78', glow: '#ffea8f', land: '#14313b', landHi: '#224f5e' },
  13: { top: '#0a0b14', mid: '#201529', bot: '#592c3d', glow: '#ffc16e', land: '#192633', landHi: '#2b4052' },
  14: { top: '#13334d', mid: '#245b6e', bot: '#468894', glow: '#ffe896', land: '#294a36', landHi: '#417351' },
  15: { top: '#12090f', mid: '#2b0f17', bot: '#4a181d', glow: '#ff6942', land: '#1a0f13', landHi: '#2e1c21' },
  16: { top: '#0b0f21', mid: '#1c1836', bot: '#471f2b', glow: '#ffe266', land: '#142233', landHi: '#233952' },
  17: { top: '#0d2238', mid: '#17415e', bot: '#276778', glow: '#b8fff6', land: '#153b4a', landHi: '#246073' },
  18: { top: '#0f1230', mid: '#201d4f', bot: '#372d6e', glow: '#ffe994', land: '#1b1f42', landHi: '#2e3466' },
  19: { top: '#1b4b70', mid: '#387da1', bot: '#bf842b', glow: '#fff099', land: '#496b30', landHi: '#6b9645' },
  20: { top: '#152345', mid: '#2a4573', bot: '#5274a1', glow: '#fff0ad', land: '#1c3d59', landHi: '#2e5d85' },
  21: { top: '#1a113b', mid: '#321f5e', bot: '#1c5450', glow: '#ffea9c', land: '#163632', landHi: '#255750' }
};

export const SUIT_PALETTES = {
  Wands: { top: '#36101a', mid: '#611e1e', bot: '#944021', glow: '#ffce6b', land: '#733b1e', landHi: '#a3592e', accent: '#f09c42' },
  Cups: { top: '#0c2230', mid: '#154252', bot: '#236875', glow: '#99f6ff', land: '#133a4a', landHi: '#215d75', accent: '#56d1db' },
  Swords: { top: '#0f1629', mid: '#1d2b4d', bot: '#334873', glow: '#d1e4ff', land: '#1d263d', landHi: '#324063', accent: '#9bb4e6' },
  Pentacles: { top: '#0f2119', mid: '#1a3b29', bot: '#2f5e3b', glow: '#ffe680', land: '#2d4a21', landHi: '#467332', accent: '#82b55b' }
};

const cardTextureCache = {};
const cardDataUrlCache = {};
let cachedBackTex = null;

function poly(ctx, pts, fill, stroke = null, lw = 1.1) {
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
  ctx.moveTo(128, 20);
  ctx.lineTo(180, 23);
  ctx.lineTo(218, 35);
  ctx.lineTo(236, 56);
  ctx.lineTo(236, 276);
  ctx.lineTo(226, 286);
  ctx.lineTo(30, 286);
  ctx.lineTo(20, 276);
  ctx.lineTo(20, 56);
  ctx.lineTo(38, 35);
  ctx.lineTo(76, 23);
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

    // Top-left crystal directional brightness bias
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
    drawFacetedStar(ctx, cx, cy, outerR, innerR, points, fill, adjustHex(fill, -30), stroke, lw);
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

function drawFacetedGem(ctx, cx, cy, r, coreCol = '#ffe48a', hiCol = '#fff6d4', midCol = '#d4af37', darkCol = '#7d5610') {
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
      'rgba(255, 244, 196, 0.35)',
      0.5
    );
  }
  // Crown table & specular split
  const flatInner = innerPts.flat();
  poly(ctx, flatInner, coreCol, hiCol, 0.6);
  poly(ctx, [innerPts[4][0], innerPts[4][1], innerPts[5][0], innerPts[5][1], innerPts[6][0], innerPts[6][1], cx, cy], hiCol);
  poly(ctx, [innerPts[0][0], innerPts[0][1], innerPts[1][0], innerPts[1][1], innerPts[2][0], innerPts[2][1], cx, cy], midCol);
}

function drawFacetedCrescent(ctx, cx, cy, r, fill, _cutCol, rot = -0.35, stroke = '#fff4c2') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  const segs = 10;
  const hiCol = adjustHex(fill, 22);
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
      'rgba(255, 245, 204, 0.25)',
      0.45
    );
  }
  if (stroke) {
    const outline = [...outer.flat(), ...inner.slice().reverse().flat()];
    poly(ctx, outline, null, stroke, 0.85);
  }
  ctx.restore();
}

function drawFacetedInfinity(ctx, cx, cy, rx, ry, colLight = '#ffe78a', colDark = '#b8851e', stroke = '#fff5cc') {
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

function drawFacetedDiamondPlaque(ctx, cx, cy, r, accentCol = '#ffd478') {
  poly(ctx, [cx, cy - r, cx + r * 0.88, cy, cx, cy + r, cx - r * 0.88, cy], '#141936', '#e5be53', 1.1);
  poly(ctx, [cx, cy - r, cx, cy, cx - r * 0.88, cy], '#232c5c');
  poly(ctx, [cx, cy - r, cx + r * 0.88, cy, cx, cy], '#192045');
  poly(ctx, [cx, cy, cx + r * 0.88, cy, cx, cy + r], '#0e1229');
  drawFacetedStar(ctx, cx, cy, r * 0.62, r * 0.25, 4, accentCol, adjustHex(accentCol, -36), '#fff6d4', 0.65);
}

function shadeTriByLight(p0, p1, p2, baseHex, seedBias) {
  // Compute 3D cross-product face normal from perturbed [x, y, z] vertices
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
  // Top-left crystal light direction: (-0.65, -0.65, 0.39)
  const dot = nx * -0.65 + ny * -0.65 + nz * 0.39;
  const delta = Math.max(-24, Math.min(24, Math.round((dot - 0.12) * 38 + seedBias)));
  return adjustHex(baseHex, delta);
}

function drawLowPolyBackdrop(ctx, pal, uid, hasHills = true) {
  const s0 = hashSeed(uid);
  const cols = 7;
  const rows = 9;
  const x0 = 20;
  const y0 = 20;
  const w = 216;
  const h = 266;
  const dx = w / cols;
  const dy = h / rows;

  const grid = [];
  for (let ry = 0; ry <= rows; ry++) {
    const rowPts = [];
    for (let cx = 0; cx <= cols; cx++) {
      let px = x0 + cx * dx;
      let py = y0 + ry * dy;
      if (cx > 0 && cx < cols) px += Math.sin(s0 * 37 + cx * 3.1 + ry * 2.3) * 8.5;
      if (ry > 0 && ry < rows) py += Math.cos(s0 * 23 + cx * 1.9 + ry * 4.1) * 7.5;
      const pz = Math.sin(s0 * 59 + cx * 2.7 + ry * 3.5) * 14;
      rowPts.push([px, py, pz]);
    }
    grid.push(rowPts);
  }

  for (let ry = 0; ry < rows; ry++) {
    const t = (ry + 0.5) / rows;
    const baseHex = t < 0.34 ? pal.top : t < 0.68 ? pal.mid : pal.bot;
    for (let cx = 0; cx < cols; cx++) {
      const p00 = grid[ry][cx];
      const p10 = grid[ry][cx + 1];
      const p01 = grid[ry + 1][cx];
      const p11 = grid[ry + 1][cx + 1];
      const biasA = Math.sin(s0 * 73 + cx * 7 + ry * 11) * 7;
      const biasB = Math.cos(s0 * 53 + cx * 5 + ry * 13) * 7;
      const wire = 'rgba(255, 232, 163, 0.14)';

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

  // Radiant focal halo inside the gothic arch window
  const g = ctx.createRadialGradient(128, 126, 8, 128, 132, 124);
  g.addColorStop(0, `${pal.glow}66`);
  g.addColorStop(0.45, `${pal.glow}22`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x0, y0, w, h);

  // Faceted radial crystal shard rays
  ctx.save();
  for (let i = 0; i < 10; i++) {
    const a1 = (i * Math.PI) / 5 + s0 * 0.35;
    const a2 = a1 + 0.13;
    ctx.globalAlpha = i % 2 === 0 ? 0.11 : 0.055;
    poly(
      ctx,
      [128, 122, 128 + Math.cos(a1) * 180, 122 + Math.sin(a1) * 180, 128 + Math.cos(a2) * 180, 122 + Math.sin(a2) * 180],
      i % 2 === 0 ? '#ffe9a6' : pal.glow,
      'rgba(255, 232, 163, 0.09)',
      0.4
    );
  }
  ctx.restore();

  if (hasHills) {
    const ridgeY = 218 + Math.round(Math.sin(s0 * 9) * 8);
    poly(ctx, [20, ridgeY + 12, 74, ridgeY - 24, 126, ridgeY + 6, 20, 286], adjustHex(pal.land, -22), 'rgba(255,228,138,0.16)', 0.5);
    poly(ctx, [74, ridgeY - 24, 126, ridgeY + 6, 95, 286, 46, 286], adjustHex(pal.landHi, 14), 'rgba(255,228,138,0.2)', 0.5);
    poly(ctx, [126, ridgeY + 6, 186, ridgeY - 22, 236, ridgeY + 10, 236, 286, 95, 286], adjustHex(pal.land, -12), 'rgba(255,228,138,0.16)', 0.5);
    poly(ctx, [186, ridgeY - 22, 236, ridgeY + 10, 162, 286, 126, ridgeY + 6], pal.landHi, null);
    poly(ctx, [20, 248, 86, 234, 152, 246, 236, 232, 236, 286, 20, 286], adjustHex(pal.land, 12), 'rgba(255, 228, 138, 0.35)', 0.75);
  }
}

function drawFacetedPerson(ctx, {
  x = 128, y = 138, scale = 1,
  skin = '#e6b89c', hair = '#523428',
  robe = '#7c2b3a', cloak = '#3c255e', sash = '#e5be53',
  crown = null, beard = null, veil = null, wings = null,
  leftArm = [-22, 26], rightArm = [22, -24], mirror = false
}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -scale : scale, scale);

  const skinLight = adjustHex(skin, 12);
  const skinDark = adjustHex(skin, -28);
  const robeLight = adjustHex(robe, 26);
  const robeDark = adjustHex(robe, -30);
  const cloakLight = adjustHex(cloak, 16);
  const cloakDark = adjustHex(cloak, -26);

  if (wings) {
    poly(ctx, [-8, -6, -68, -46, -54, 10, -12, 18], wings, '#f7e4b2', 0.9);
    poly(ctx, [-8, -6, -68, -46, -34, -14], adjustHex(wings, 18), null);
    poly(ctx, [-8, 2, -54, 10, -38, 38, -10, 24], adjustHex(wings, -24), '#f7e4b2', 0.8);
    poly(ctx, [8, -6, 68, -46, 54, 10, 12, 18], adjustHex(wings, -12), '#f7e4b2', 0.9);
    poly(ctx, [8, 2, 54, 10, 38, 38, 10, 24], adjustHex(wings, -34), '#f7e4b2', 0.8);
  }

  // Faceted Back Cloak Silhouette (Lit Left + Shaded Right)
  poly(ctx, [-18, -14, 0, -16, -6, 92, -42, 92], cloak, '#f0dec0', 0.85);
  poly(ctx, [0, -16, 18, -14, 42, 92, -6, 92], cloakDark, '#f0dec0', 0.85);

  // Robes with 3-Plane Left-Light / Center / Right-Shadow Facets
  poly(ctx, [-15, -12, 0, -12, -3, 94, -34, 94], robeLight, '#f3e4ca', 0.85);
  poly(ctx, [-15, -12, -4, 24, -34, 94], adjustHex(robeLight, 10), null);
  poly(ctx, [0, -12, 15, -12, 34, 94, -3, 94], robe, '#f3e4ca', 0.85);
  poly(ctx, [4, 14, 18, 14, 34, 94, 12, 94], robeDark, null);

  // Draped Tabard & Faceted Chest Diamond + Gold Sash
  poly(ctx, [-10, -12, 10, -12, 14, 92, -14, 92], cloakLight, '#e5be53', 0.8);
  poly(ctx, [0, -11, 8, 2, 0, 15, -8, 2], adjustHex(sash, 12), '#fff5d1', 0.65);
  poly(ctx, [-15, 18, 0, 18, 0, 27, -14, 27], adjustHex(sash, 14), '#fff0ba', 0.75);
  poly(ctx, [0, 18, 15, 18, 14, 27, 0, 27], adjustHex(sash, -18), '#fff0ba', 0.75);

  // Arms with shoulder bevels
  poly(ctx, [-16, -9, -11, 2, leftArm[0] - 4, leftArm[1] + 4, leftArm[0] + 4, leftArm[1] - 4], cloakLight, '#f0dec0', 0.85);
  poly(ctx, [16, -9, 11, 2, rightArm[0] + 4, rightArm[1] + 4, rightArm[0] - 4, rightArm[1] - 4], robeLight, '#f0dec0', 0.85);
  poly(ctx, [leftArm[0] - 4, leftArm[1] - 3, leftArm[0] + 4, leftArm[1] - 3, leftArm[0] + 3, leftArm[1] + 4, leftArm[0] - 3, leftArm[1] + 4], skinLight, null);
  poly(ctx, [rightArm[0] - 4, rightArm[1] - 3, rightArm[0] + 4, rightArm[1] - 3, rightArm[0] + 3, rightArm[1] + 4, rightArm[0] - 3, rightArm[1] + 4], skin, null);

  // Neck
  poly(ctx, [-5, -18, 5, -18, 6, -11, -6, -11], skinDark, null);

  // Veil / Hair behind head
  if (veil) {
    poly(ctx, [-18, -44, 0, -46, 0, -10, -24, -10], veil, '#e5be53', 0.85);
    poly(ctx, [0, -46, 18, -44, 24, -10, 0, -10], adjustHex(veil, -20), '#e5be53', 0.85);
  } else {
    poly(ctx, [-14, -44, 0, -46, 0, -18, -16, -18], hair, null);
    poly(ctx, [0, -46, 14, -44, 16, -18, 0, -18], adjustHex(hair, -18), null);
  }

  // Sculpted 3D Low-Poly Face (Lit Left Plane + Shaded Right Plane + Chin Facet)
  poly(ctx, [0, -45, -13, -38, -11, -22, 0, -15], skinLight, null);
  poly(ctx, [0, -45, 13, -38, 11, -22, 0, -15], skinDark, '#f3e4ca', 0.7);
  poly(ctx, [-11, -22, 0, -20, 0, -15], skin, null);
  // Stylized Eyes & Nose
  poly(ctx, [-7, -33, -3, -34, -3, -31, -7, -31], '#1c1219', null);
  poly(ctx, [3, -34, 7, -33, 7, -31, 3, -31], '#1c1219', null);
  poly(ctx, [0, -33, -2, -25, 2, -25], adjustHex(skin, -42), null);

  if (beard) {
    poly(ctx, [-11, -24, 0, -22, 0, -2, -6, -7], beard, '#ffffff', 0.7);
    poly(ctx, [0, -22, 11, -24, 6, -7, 0, -2], adjustHex(beard, -22), '#ffffff', 0.7);
  } else {
    poly(ctx, [-4, -22, 4, -22, 0, -20], '#a85a56', null);
  }

  // Headwear / Crown
  if (crown === 'points') {
    poly(ctx, [-13, -43, -10, -56, -4, -46, 0, -59, 0, -43], '#ffe680', '#fff4c4', 0.85);
    poly(ctx, [0, -43, 0, -59, 4, -46, 10, -56, 13, -43], '#cf9b26', '#fff4c4', 0.85);
  } else if (crown === 'miter') {
    poly(ctx, [-12, -42, 0, -68, 0, -42], '#f5ebd6', '#d4af37', 0.9);
    poly(ctx, [0, -42, 0, -68, 12, -42], '#cfc2a9', '#d4af37', 0.9);
    poly(ctx, [-10, -47, 10, -47, 7, -54, -7, -54], '#d4af37', '#fff2bd', 0.6);
  } else if (crown === 'turban') {
    poly(ctx, [-15, -43, 0, -54, 15, -43, 13, -37, -13, -37], '#8a2534', '#ffd966', 0.9);
    poly(ctx, [0, -52, 4, -46, 0, -40, -4, -46], '#b86bff', '#fff0b3', 0.8);
  } else if (crown === 'horns') {
    poly(ctx, [-14, -42, -5, -43, 5, -43, 14, -42, 12, -37, -12, -37], '#d4af37', '#fff2bd', 0.8);
    poly(ctx, [-18, -55, -10, -44, -14, -42], '#eef4ff', null);
    poly(ctx, [18, -55, 10, -44, 14, -42], '#c4d2eb', null);
    poly(ctx, [0, -53, 6, -45, 0, -39, -6, -45], '#ffe57f', '#ffffff', 0.7);
  } else if (crown === 'feather') {
    poly(ctx, [-13, -43, 13, -43, 11, -38, -11, -38], '#c94a4a', '#ffd966', 0.8);
    poly(ctx, [-9, -43, -24, -58, -14, -41], '#f7f3eb', '#ffd966', 0.55);
  }

  ctx.restore();
}

function drawLowPolyHorse(ctx, x, y, sc = 1, col = '#ebe4d6', mirror = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(mirror ? -sc : sc, sc);
  const light = adjustHex(col, 14);
  const dark = adjustHex(col, -32);
  const deep = adjustHex(col, -52);
  // Torso lit upper flank + shaded lower belly
  poly(ctx, [-30, 12, 18, 4, 21, 16, -27, 20], light, '#e5be53', 0.85);
  poly(ctx, [-27, 20, 21, 16, 24, 26, -24, 28], dark, '#e5be53', 0.8);
  // Neck crest + chest shadow
  poly(ctx, [14, 4, 34, -24, 41, -20, 23, 12], light, '#e5be53', 0.85);
  poly(ctx, [23, 12, 41, -20, 48, -18, 30, 18], dark, null);
  // Faceted Head + Gold Bridle
  poly(ctx, [34, -24, 52, -16, 46, -4, 34, -8], dark, '#e5be53', 0.8);
  poly(ctx, [34, -24, 44, -20, 42, -12, 34, -14], light, null);
  // Legs & Flowing Tail
  poly(ctx, [-24, 28, -32, 54, -22, 54, -14, 28], deep, null);
  poly(ctx, [14, 26, 26, 52, 34, 48, 22, 24], light, '#e5be53', 0.6);
  poly(ctx, [-30, 12, -46, 24, -40, 38, -26, 20], deep, '#d4af37', 0.6);
  ctx.restore();
}

function drawSuitItem(ctx, suit, x, y, sc = 1, rot = 0, spilled = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot + (spilled ? Math.PI / 2.2 : 0));
  ctx.scale(sc, sc);

  if (suit === 'Wands') {
    // Faceted beveled oak shaft + gold collars + crystal flame tip + two-tone leaves
    poly(ctx, [-4.5, -34, 0, -34, 0, 36, -5, 36], '#cc7a38', '#f5e4be', 0.85);
    poly(ctx, [0, -34, 4.5, -34, 5, 36, 0, 36], '#7a3c12', '#f5e4be', 0.8);
    poly(ctx, [-5.5, -34, 5.5, -34, 5, -29, -5, -29], '#e5be53', '#fff5cc', 0.7);
    poly(ctx, [-5.5, 31, 5.5, 31, 5.5, 36, -5.5, 36], '#d4af37', '#fff5cc', 0.7);
    // Faceted crystal flame prism at tip
    poly(ctx, [-5, -34, 0, -46, 0, -34], '#fff3a8', '#fffbe6', 0.7);
    poly(ctx, [0, -46, 5, -34, 0, -34], '#f2a238', '#fff3c4', 0.7);
    // Two-tone faceted leaves
    poly(ctx, [4, -18, 17, -28, 11, -18], '#6ed97e', '#dcfce0', 0.65);
    poly(ctx, [4, -18, 11, -18, 11, -11], '#328a41', null);
    poly(ctx, [-4, 2, -17, -8, -11, 2], '#52b862', '#dcfce0', 0.65);
    poly(ctx, [-4, 2, -11, 2, -11, 9], '#286e34', null);
    poly(ctx, [4, 16, 15, 8, 10, 22], '#52b862', '#dcfce0', 0.6);
  } else if (suit === 'Cups') {
    // Low-poly 3D Sculpted Faceted Golden Chalice
    poly(ctx, [-20, -24, -6, -24, -4, 6, -13, 6], '#ffe47a', '#fff5cc', 0.85);
    poly(ctx, [-6, -24, 6, -24, 4, 6, -4, 6], '#e6b839', '#fff5cc', 0.65);
    poly(ctx, [6, -24, 20, -24, 13, 6, 4, 6], '#9e6e12', '#fff5cc', 0.85);
    // Turquoise liquid prism inside chalice rim
    poly(ctx, [-16, -22, 0, -22, 0, -11, -11, -11], '#5cf7ef', '#d6fffe', 0.65);
    poly(ctx, [0, -22, 16, -22, 11, -11, 0, -11], '#1c8c88', '#b8fffb', 0.65);
    // Knopped faceted stem & stepped base
    poly(ctx, [-6, 11, 0, 8, 6, 11, 0, 14], '#ffe88a', '#fff5cc', 0.6);
    poly(ctx, [-4, 6, 0, 6, 0, 20, -4, 20], '#ffe078', null);
    poly(ctx, [0, 6, 4, 6, 4, 20, 0, 20], '#9e6b12', null);
    poly(ctx, [-14, 20, 0, 20, 0, 26, -19, 26], '#f2c74b', '#fff5cc', 0.85);
    poly(ctx, [0, 20, 14, 20, 19, 26, 0, 26], '#a67417', '#fff5cc', 0.85);
    if (spilled) {
      poly(ctx, [-2, -24, -14, -48, 0, -44, 4, -24], '#5cf7ef', '#d6feff', 0.7);
      poly(ctx, [0, -44, 14, -42, 4, -24], '#239e9c', '#d6feff', 0.6);
    }
  } else if (suit === 'Swords') {
    // Low-Poly Faceted Steel Broadsword with Ridge & Golden Hilt
    poly(ctx, [0, -42, 0, 11, -6.5, 9], '#f7faff', '#758db8', 0.85);
    poly(ctx, [0, -42, 6.5, 9, 0, 11], '#8fa3c7', '#5d73a3', 0.85);
    poly(ctx, [0, -34, 0, 7], null, '#ffffff', 0.7);
    // Sculpted winged crossguard
    poly(ctx, [-19, 8, 0, 6, 0, 12, -14, 15], '#ffe278', '#fff5c4', 0.85);
    poly(ctx, [0, 6, 19, 8, 14, 15, 0, 12], '#bd8a1e', '#fff5c4', 0.85);
    // Faceted leather grip + cut-diamond pommel
    poly(ctx, [-3, 13, 0, 13, 0, 28, -3, 28], '#754829', '#d4af37', 0.7);
    poly(ctx, [0, 13, 3, 13, 3, 28, 0, 28], '#4a2b17', '#c99a2e', 0.7);
    poly(ctx, [0, 26, 0, 40, -7, 33], '#ffe680', '#fff5c4', 0.8);
    poly(ctx, [0, 26, 7, 33, 0, 40], '#b88318', '#fff5c4', 0.8);
  } else {
    // 3D Octagonal Faceted Gold Pentacle Talisman with Recessed Emerald Core
    const outerR = 22;
    const bevelR = 16.5;
    for (let i = 0; i < 8; i++) {
      const a1 = (i * Math.PI) / 4 + Math.PI / 8;
      const a2 = ((i + 1) * Math.PI) / 4 + Math.PI / 8;
      const midA = (a1 + a2) / 2;
      const lit = -Math.cos(midA) * 0.7 - Math.sin(midA) * 0.7;
      const rimTone = lit > 0.25 ? '#ffe78a' : lit > -0.25 ? '#d4af37' : '#8a5d10';
      poly(
        ctx,
        [
          Math.cos(a1) * outerR, Math.sin(a1) * outerR,
          Math.cos(a2) * outerR, Math.sin(a2) * outerR,
          Math.cos(a2) * bevelR, Math.sin(a2) * bevelR,
          Math.cos(a1) * bevelR, Math.sin(a1) * bevelR
        ],
        rimTone,
        'rgba(255, 242, 186, 0.55)',
        0.55
      );
      poly(
        ctx,
        [0, 0, Math.cos(a1) * bevelR, Math.sin(a1) * bevelR, Math.cos(a2) * bevelR, Math.sin(a2) * bevelR],
        i % 2 === 0 ? '#183324' : '#11241a',
        'rgba(212, 175, 55, 0.35)',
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
    ctx.strokeStyle = '#f2cc5c';
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
    // Central faceted emerald diamond
    poly(ctx, [0, -4.5, 0, 4.5, -4.5, 0], '#6ef7a7', '#ffffff', 0.5);
    poly(ctx, [0, -4.5, 4.5, 0, 0, 4.5], '#2ca664', '#ffffff', 0.5);
  }
  ctx.restore();
}

function drawMajorArcanaScene(ctx, id) {
  switch (id) {
    case 0: // The Fool
      drawFacetedStar(ctx, 192, 62, 34, 15, 12, '#fff5b8', '#f2ba3d', '#ffffff', 0.7);
      poly(ctx, [192, 46, 206, 62, 192, 78, 178, 62], '#fffbe0', '#ffe375', 0.8);
      poly(ctx, [20, 198, 128, 190, 152, 286, 20, 286], '#664a32', '#e5be53', 1.1);
      poly(ctx, [86, 193, 128, 190, 152, 286, 102, 286], '#9e764f', null);
      drawFacetedPerson(ctx, { x: 108, y: 122, scale: 0.72, robe: '#2b6794', cloak: '#c94646', crown: 'feather', leftArm: [-24, -18], rightArm: [24, 6] });
      poly(ctx, [74, 146, 78, 150, 142, 84, 138, 80], '#e5be53', '#fff4cc', 0.6);
      poly(ctx, [132, 82, 154, 92, 142, 110, 126, 98], '#c94646', '#f5e4be', 1);
      poly(ctx, [142, 188, 166, 174, 176, 196, 146, 204], '#f7f3eb', '#d4af37', 0.9);
      poly(ctx, [158, 179, 176, 196, 162, 200], '#d4cbb8', null);
      break;
    case 1: // The Magician
      drawFacetedInfinity(ctx, 128, 50, 26, 11, '#ffe885', '#c48f21', '#fff8d4');
      drawFacetedPerson(ctx, { x: 128, y: 126, scale: 0.8, robe: '#ebe4d6', cloak: '#b52f35', sash: '#3e855c', leftArm: [-28, -28], rightArm: [28, 22] });
      poly(ctx, [101, 52, 108, 52, 109, 114, 104, 114], '#fff4d4', '#ffd966', 0.9);
      poly(ctx, [104.5, 44, 109, 52, 100, 52], '#ffe57f', '#ffffff', 0.6);
      poly(ctx, [40, 218, 216, 218, 224, 272, 32, 272], '#2b2024', '#e5be53', 1.4);
      poly(ctx, [40, 218, 216, 218, 204, 206, 52, 206], '#543c32', '#e5be53', 1);
      drawSuitItem(ctx, 'Wands', 68, 204, 0.44);
      drawSuitItem(ctx, 'Cups', 108, 206, 0.46);
      drawSuitItem(ctx, 'Swords', 148, 204, 0.44);
      drawSuitItem(ctx, 'Pentacles', 188, 206, 0.46);
      break;
    case 2: // The High Priestess
      poly(ctx, [34, 42, 50, 42, 50, 272, 34, 272], '#1c2138', '#d4af37', 1);
      poly(ctx, [50, 42, 66, 42, 66, 272, 50, 272], '#101424', '#d4af37', 1);
      poly(ctx, [190, 42, 206, 42, 206, 272, 190, 272], '#f5efe2', '#d4af37', 1);
      poly(ctx, [206, 42, 222, 42, 222, 272, 206, 272], '#d6ccb8', '#d4af37', 1);
      poly(ctx, [66, 72, 190, 72, 190, 178, 66, 178], 'rgba(138, 60, 148, 0.35)', '#d4af37', 0.8);
      [[84, 96], [172, 96], [84, 146], [172, 146]].forEach(([px, py]) => {
        poly(ctx, [px, py - 7, px + 6, py, px, py + 7, px - 6, py], '#c94b6b', '#ffe48a', 0.6);
      });
      drawFacetedPerson(ctx, { x: 128, y: 140, scale: 0.82, robe: '#2b61a3', cloak: '#6d8ac4', crown: 'horns', veil: '#dbe4f5', leftArm: [-18, 12], rightArm: [18, 12] });
      poly(ctx, [104, 168, 128, 168, 128, 210, 106, 210], '#faf2df', '#d4af37', 1);
      poly(ctx, [128, 168, 152, 168, 150, 210, 128, 210], '#e0d2b4', '#d4af37', 1);
      drawFacetedCrescent(ctx, 128, 248, 22, '#ffdf78', null, -Math.PI / 2);
      break;
    case 3: // The Empress
      for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i / 5) * Math.PI;
        drawFacetedStar(ctx, 128 + Math.cos(a) * 44, 78 + Math.sin(a) * 32, 6.5, 2.8, 6, '#ffe57f', '#c99322', '#ffffff', 0.5);
      }
      poly(ctx, [56, 172, 200, 172, 210, 232, 46, 232], '#782231', '#e5be53', 1.1);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.84, robe: '#cf5562', cloak: '#e0895c', crown: 'points', leftArm: [-24, 10], rightArm: [24, -12] });
      poly(ctx, [154, 186, 186, 170, 206, 190, 180, 238, 150, 204], '#e5be53', '#fff4cc', 1.2);
      poly(ctx, [180, 173, 206, 190, 180, 238, 178, 204], '#b8861d', null);
      poly(ctx, [172, 198, 184, 198, 178, 212], '#4cb87a', '#d4ffea', 0.6);
      break;
    case 4: // The Emperor
      poly(ctx, [56, 56, 128, 56, 128, 260, 48, 260], '#3e4254', '#e5be53', 1.3);
      poly(ctx, [128, 56, 200, 56, 208, 260, 128, 260], '#272a38', '#e5be53', 1.3);
      poly(ctx, [48, 56, 68, 42, 76, 68, 52, 76], '#e5be53', '#fff2bd', 1);
      poly(ctx, [208, 56, 188, 42, 180, 68, 204, 76], '#b88820', '#fff2bd', 1);
      drawFacetedPerson(ctx, { x: 128, y: 140, scale: 0.86, robe: '#9e2629', cloak: '#5e1722', beard: '#e3e8f2', crown: 'points', leftArm: [-26, -6], rightArm: [26, 6] });
      drawFacetedStar(ctx, 100, 128, 10, 4, 4, '#ffe57f', '#bf8c1d', '#ffffff', 0.7);
      break;
    case 5: // The Hierophant
      poly(ctx, [46, 38, 72, 38, 72, 264, 46, 264], '#4a4161', '#d4af37', 1);
      poly(ctx, [184, 38, 210, 38, 210, 264, 184, 264], '#2e283d', '#d4af37', 1);
      drawFacetedPerson(ctx, { x: 128, y: 128, scale: 0.78, robe: '#f0e7d5', cloak: '#b5312a', beard: '#d8dee8', crown: 'miter', leftArm: [-22, 8], rightArm: [22, -18] });
      poly(ctx, [98, 74, 102, 74, 102, 182, 98, 182], '#ffd966', '#fff5cc', 0.6);
      poly(ctx, [90, 88, 110, 88, 110, 92, 90, 92], '#ffd966', null);
      poly(ctx, [92, 102, 108, 102, 108, 106, 92, 106], '#ffd966', null);
      poly(ctx, [112, 240, 144, 262, 138, 268, 106, 246], '#e5be53', '#fff2bd', 0.6);
      poly(ctx, [144, 240, 112, 262, 118, 268, 150, 246], '#cfd6e6', '#ffffff', 0.6);
      break;
    case 6: // The Lovers
      drawFacetedStar(ctx, 128, 66, 32, 15, 12, '#ffe173', '#d97a26', '#fff5cc', 0.8);
      drawFacetedPerson(ctx, { x: 128, y: 80, scale: 0.45, robe: '#9b63ff', cloak: '#703cd4', wings: '#c94f73', leftArm: [-28, 16], rightArm: [28, 16] });
      drawFacetedPerson(ctx, { x: 76, y: 178, scale: 0.62, robe: '#39749c', cloak: '#244b66', leftArm: [-14, 16], rightArm: [18, -4] });
      drawFacetedPerson(ctx, { x: 180, y: 178, scale: 0.62, robe: '#c75669', cloak: '#8f3344', leftArm: [-18, -4], rightArm: [14, 16] });
      poly(ctx, [118, 250, 128, 174, 138, 250], '#6e4e38', '#d4af37', 0.9);
      poly(ctx, [128, 174, 138, 250, 128, 250], '#453022', null);
      break;
    case 7: // The Chariot
      poly(ctx, [46, 56, 210, 56, 198, 92, 58, 92], '#182452', '#f5d26b', 1.2);
      for (let i = 0; i < 6; i++) drawFacetedStar(ctx, 64 + i * 25, 74, 5.5, 2.2, 5, '#ffe896', '#b8861d', null);
      drawFacetedPerson(ctx, { x: 128, y: 122, scale: 0.72, robe: '#47578a', cloak: '#798bbd', crown: 'points' });
      poly(ctx, [72, 162, 128, 162, 128, 230, 82, 230], '#6e523a', '#f2cf68', 1.3);
      poly(ctx, [128, 162, 184, 162, 174, 230, 128, 230], '#473424', '#f2cf68', 1.3);
      poly(ctx, [114, 186, 128, 178, 142, 186, 128, 202], '#ffe173', '#fff6d4', 0.7);
      drawLowPolyHorse(ctx, 70, 224, 0.75, '#252a3d');
      drawLowPolyHorse(ctx, 186, 224, 0.75, '#f0eadc', true);
      break;
    case 8: // Strength
      drawFacetedInfinity(ctx, 108, 52, 23, 10, '#ffe885', '#c48f21', '#fff8d4');
      drawFacetedPerson(ctx, { x: 102, y: 138, scale: 0.76, robe: '#f2ece0', cloak: '#d9b555', sash: '#4fa36b', leftArm: [24, 6], rightArm: [32, 22] });
      poly(ctx, [120, 152, 196, 142, 212, 248, 118, 248], '#d9842e', '#ffe48f', 1.2);
      poly(ctx, [158, 147, 196, 142, 212, 248, 162, 248], '#a65d17', null);
      poly(ctx, [112, 130, 156, 118, 166, 174, 124, 176], '#a85216', '#f2cf68', 1.1);
      poly(ctx, [132, 146, 154, 142, 150, 164, 128, 162], '#f2b155', '#fff2cc', 0.6);
      break;
    case 9: // The Hermit
      poly(ctx, [20, 278, 128, 168, 236, 278], '#3b4e73', '#dce6f7', 1.2);
      poly(ctx, [128, 168, 236, 278, 168, 278], '#6e86b0', '#eef4ff', 0.8);
      poly(ctx, [20, 278, 92, 210, 118, 278], '#25314a', null);
      drawFacetedPerson(ctx, { x: 134, y: 136, scale: 0.82, robe: '#404861', cloak: '#22283b', beard: '#e2e6f0', leftArm: [-36, -6], rightArm: [24, 16] });
      poly(ctx, [120, 74, 136, 62, 154, 78, 146, 102, 118, 102], '#56607d', '#c5d0e6', 1);
      poly(ctx, [174, 98, 178, 98, 158, 250, 154, 250], '#c4964e', '#f5d98e', 0.6);
      // Lantern triangular light prism + octagonal gold housing + 6-point crystal star
      poly(ctx, [74, 124, 28, 168, 72, 196], 'rgba(255, 228, 128, 0.16)', null);
      drawStarPolygon(ctx, 74, 124, 26, 11, 6, 'rgba(255,226,115,0.42)', null);
      poly(ctx, [74, 104, 92, 124, 74, 144, 56, 124], '#1a1e33', '#ffe48a', 1.6);
      drawFacetedStar(ctx, 74, 124, 11, 4.5, 6, '#ffffff', '#ffe066', '#ffffff', 0.6);
      break;
    case 10: { // Wheel of Fortune (Flagship Sculpted 8-Facet Obsidian & Gold Mandala Wheel)
      ctx.save();
      ctx.translate(128, 150);

      // Stepped obsidian & gold sanctuary pedestal under wheel
      poly(ctx, [-42, 74, 42, 74, 58, 98, -58, 98], '#171c38', '#d4af37', 1.1);
      poly(ctx, [-42, 74, 0, 74, 0, 98, -58, 98], '#242c54');
      poly(ctx, [-12, 66, 12, 66, 20, 82, -20, 82], '#d4af37', '#fff4c4', 0.8);

      // Top faceted sphinx canopy & wings
      poly(ctx, [-38, -94, 38, -94, 48, -74, -48, -74], '#202854', '#e5be53', 1.1);
      poly(ctx, [-18, -96, 18, -96, 12, -74, -12, -74], '#e5be53', '#fff4cc', 0.9);
      poly(ctx, [-34, -88, -12, -88, -16, -74], '#ffe378', null);
      poly(ctx, [34, -88, 12, -88, 16, -74], '#b8851d', null);

      // Outer 16-segment beveled octagonal-mandala golden rim
      const outerR = 72;
      const midR = 52;
      const segs16 = 16;
      for (let i = 0; i < segs16; i++) {
        const a1 = (i * Math.PI * 2) / segs16 - Math.PI / 2;
        const a2 = ((i + 1) * Math.PI * 2) / segs16 - Math.PI / 2;
        const midA = (a1 + a2) / 2;
        const lightDot = -Math.cos(midA) * 0.7 - Math.sin(midA) * 0.7;
        const rimCol = lightDot > 0.25 ? '#ffe78a' : lightDot > -0.25 ? '#d4af37' : '#8f6212';
        poly(
          ctx,
          [
            Math.cos(a1) * outerR, Math.sin(a1) * outerR,
            Math.cos(a2) * outerR, Math.sin(a2) * outerR,
            Math.cos(a2) * midR, Math.sin(a2) * midR,
            Math.cos(a1) * midR, Math.sin(a1) * midR
          ],
          rimCol,
          'rgba(255, 245, 204, 0.55)',
          0.65
        );
      }

      // Inner 8 sapphire-obsidian faceted crystal sector triangles + sculpted golden spokes
      const hubR = 23;
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4 - Math.PI / 2;
        const a2 = ((i + 1) * Math.PI) / 4 - Math.PI / 2;
        const midA = (a1 + a2) / 2;
        const sapphireTone = i % 2 === 0 ? '#1c2d6e' : '#10183d';
        const sapphireHi = i % 2 === 0 ? '#2b4499' : '#182459';
        poly(
          ctx,
          [
            Math.cos(a1) * midR, Math.sin(a1) * midR,
            Math.cos(midA) * midR, Math.sin(midA) * midR,
            0, 0
          ],
          sapphireHi,
          'rgba(212, 175, 55, 0.35)',
          0.5
        );
        poly(
          ctx,
          [
            Math.cos(midA) * midR, Math.sin(midA) * midR,
            Math.cos(a2) * midR, Math.sin(a2) * midR,
            0, 0
          ],
          sapphireTone,
          'rgba(212, 175, 55, 0.35)',
          0.5
        );
        // Sculpted golden spoke wedge
        const sL = a1 - 0.045;
        const sR = a1 + 0.045;
        poly(
          ctx,
          [
            Math.cos(sL) * hubR, Math.sin(sL) * hubR,
            Math.cos(a1) * (midR + 2), Math.sin(a1) * (midR + 2),
            Math.cos(sR) * hubR, Math.sin(sR) * hubR
          ],
          i < 4 ? '#ffe484' : '#c99322',
          '#fff6d6',
          0.6
        );
      }

      // 4 Cardinal diamond alchemical markers on the outer ring
      [0, Math.PI / 2, Math.PI, Math.PI * 1.5].forEach((a) => {
        const mx = Math.cos(a) * 62;
        const my = Math.sin(a) * 62;
        poly(ctx, [mx, my - 6, mx + 6, my, mx, my + 6, mx - 6, my], '#131836', '#fff5cc', 0.9);
        poly(ctx, [mx, my - 3, mx + 3, my, mx, my + 3, mx - 3, my], '#ffe48a');
      });

      // Central faceted sapphire & gold star gem hub
      drawFacetedGem(ctx, 0, 0, hubR, '#213682', '#fff4c4', '#e5be53', '#8c6112');
      drawFacetedStar(ctx, 0, 0, 17, 7, 8, '#ffe78a', '#bf8c1d', '#ffffff', 0.65);
      ctx.restore();

      // 4 Corner Faceted Guardian Diamond Medallions
      drawFacetedDiamondPlaque(ctx, 48, 52, 16, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 52, 16, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 48, 250, 16, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 250, 16, '#ffe178');
      break;
    }
    case 11: // Justice
      poly(ctx, [46, 46, 128, 46, 128, 182, 56, 182], '#591e5b', '#e5be53', 1);
      poly(ctx, [128, 46, 210, 46, 200, 182, 128, 182], '#3b123d', '#e5be53', 1);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.82, robe: '#b52f37', cloak: '#2d6e4f', crown: 'points', leftArm: [-34, -8], rightArm: [36, -24] });
      drawSuitItem(ctx, 'Swords', 184, 134, 1.45, 0);
      poly(ctx, [40, 128, 98, 128, 96, 132, 42, 132], '#ffe278', '#fff5cc', 0.7);
      poly(ctx, [67, 118, 71, 118, 71, 154, 67, 154], '#d4af37', null);
      poly(ctx, [44, 132, 32, 168, 56, 168], null, '#e5be53', 1);
      poly(ctx, [94, 132, 82, 168, 106, 168], null, '#e5be53', 1);
      poly(ctx, [32, 168, 56, 168, 49, 180, 39, 180], '#e5be53', '#fff5cc', 0.9);
      poly(ctx, [82, 168, 106, 168, 99, 180, 89, 180], '#e5be53', '#fff5cc', 0.9);
      break;
    case 12: // The Hanged Man
      poly(ctx, [40, 42, 216, 42, 216, 58, 40, 58], '#78502d', '#e5be53', 1.1);
      poly(ctx, [186, 58, 204, 58, 204, 266, 186, 266], '#5c3c21', '#e5be53', 1.1);
      poly(ctx, [44, 58, 64, 58, 58, 86, 36, 78], '#4ca658', '#d4fac7', 0.8);
      drawStarPolygon(ctx, 128, 206, 38, 24, 12, 'rgba(255,222,102,0.45)', '#ffffff', 0.8);
      drawFacetedStar(ctx, 128, 206, 24, 11, 12, '#ffe885', '#d4af37', '#ffffff', 0.7);
      ctx.save(); ctx.translate(128, 152); ctx.rotate(Math.PI);
      drawFacetedPerson(ctx, { x: 0, y: 0, scale: 0.72, robe: '#2c5f99', cloak: '#bd4040', leftArm: [-18, -14], rightArm: [18, -14] });
      ctx.restore();
      poly(ctx, [126, 58, 130, 58, 130, 100, 126, 100], '#e5be53', '#fff2bd', 0.6);
      break;
    case 13: // Death
      // Faceted golden rising sun between twin obsidian-gold horizon towers
      drawFacetedStar(ctx, 188, 176, 42, 20, 10, '#ffe47a', '#eb9b2d', '#fff5cc', 0.8);
      poly(ctx, [156, 165, 194, 150, 236, 198, 134, 198], '#ffc454', '#fff2ba', 1);
      poly(ctx, [172, 104, 192, 104, 196, 178, 168, 178], '#2b3142', '#d4af37', 1);
      poly(ctx, [202, 104, 222, 104, 226, 178, 198, 178], '#1f2330', '#d4af37', 1);
      drawLowPolyHorse(ctx, 118, 198, 0.92, '#ede6d8');
      drawFacetedPerson(ctx, { x: 118, y: 138, scale: 0.68, robe: '#1a1e2b', cloak: '#2b3042', skin: '#e6dfd3', leftArm: [-28, -28], rightArm: [18, 12] });
      poly(ctx, [76, 62, 80, 62, 90, 178, 86, 178], '#e5be53', '#fff4cc', 0.5);
      poly(ctx, [36, 62, 82, 62, 74, 108, 36, 108], '#111421', '#f0e7d5', 1);
      drawFacetedStar(ctx, 56, 84, 12, 5, 5, '#ffffff', '#d4af37', '#fff5cc', 0.6);
      break;
    case 14: // Temperance
      poly(ctx, [188, 124, 218, 124, 206, 176, 184, 176], '#ffcf54', '#ffffff', 0.9);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.82, robe: '#f0eae0', cloak: '#569cb0', wings: '#cf5769', leftArm: [-32, -10], rightArm: [32, 22] });
      poly(ctx, [86, 124, 172, 192, 160, 202, 76, 134], '#63f2e8', '#e0fffe', 0.9);
      poly(ctx, [86, 124, 128, 158, 118, 168, 76, 134], '#a6fff9', null);
      drawSuitItem(ctx, 'Cups', 78, 124, 0.62, 0.52);
      drawSuitItem(ctx, 'Cups', 176, 198, 0.62, -0.32);
      break;
    case 15: // The Devil
      poly(ctx, [66, 192, 190, 192, 200, 268, 56, 268], '#121421', '#d4af37', 1.4);
      poly(ctx, [66, 192, 128, 192, 128, 268, 56, 268], '#1b1f33', null);
      drawFacetedPerson(ctx, { x: 128, y: 118, scale: 0.84, skin: '#4f3545', hair: '#1d121a', robe: '#2e1c29', cloak: '#1d1219', wings: '#402636', leftArm: [-32, -22], rightArm: [32, 18] });
      poly(ctx, [96, 68, 112, 84, 102, 88], '#e5be53', '#fff2bd', 0.6);
      poly(ctx, [160, 68, 144, 84, 154, 88], '#b8851d', '#fff2bd', 0.6);
      poly(ctx, [170, 132, 184, 114, 192, 134], '#ff6333', '#ffe066', 0.9);
      drawFacetedStar(ctx, 128, 76, 12, 5, 5, '#ff4d4d', '#991f1f', '#ffe073', 0.7);
      // Faceted loose gold chain links
      for (let i = 0; i < 4; i++) {
        const cx = 82 + i * 24;
        poly(ctx, [cx, 224, cx + 10, 224, cx + 12, 232, cx - 2, 232], null, '#e5be53', 1.2);
      }
      break;
    case 16: // The Tower
      poly(ctx, [82, 92, 128, 92, 128, 274, 66, 274], '#393e52', '#e5be53', 1.4);
      poly(ctx, [128, 92, 174, 92, 190, 274, 128, 274], '#222536', '#e5be53', 1.4);
      // Faceted masonry windows glowing amber
      poly(ctx, [100, 136, 118, 136, 118, 166, 100, 166], '#ffb73b', '#ffe894', 0.8);
      poly(ctx, [138, 178, 156, 178, 156, 208, 138, 208], '#ff9b29', '#ffe894', 0.8);
      // Jagged lightning prism shattering the crown
      poly(ctx, [212, 36, 138, 80, 162, 86, 86, 144, 146, 102, 122, 96], '#ffe466', '#ffffff', 1.3);
      poly(ctx, [44, 52, 88, 36, 98, 72, 52, 84], '#e5be53', '#fff4cc', 1.1);
      poly(ctx, [52, 152, 84, 132, 78, 174], '#ff683b', '#ffdf6b', 0.9);
      poly(ctx, [204, 162, 172, 142, 178, 184], '#ff683b', '#ffdf6b', 0.9);
      break;
    case 17: // The Star
      poly(ctx, [20, 224, 236, 224, 236, 286, 20, 286], '#174b63', '#63f2e8', 1.1);
      poly(ctx, [20, 224, 128, 224, 104, 286, 20, 286], '#226b8a', null);
      poly(ctx, [92, 244, 164, 244, 148, 258, 108, 258], '#70f5eb', '#ffffff', 0.5);
      drawFacetedStar(ctx, 128, 92, 42, 13, 8, '#fff299', '#e5b839', '#ffffff', 1.0);
      [[54, 52], [202, 52], [44, 114], [212, 114], [74, 162], [182, 162], [128, 168]].forEach(([sx, sy]) => {
        drawFacetedStar(ctx, sx, sy, 11, 3.8, 8, '#f0faff', '#63c5e6', '#ffffff', 0.6);
      });
      drawFacetedPerson(ctx, { x: 112, y: 186, scale: 0.62, robe: '#3d8aa6', cloak: '#296378', leftArm: [-28, 14], rightArm: [28, 10] });
      poly(ctx, [66, 206, 86, 206, 90, 250, 62, 250], '#70f5eb', '#d6fffe', 0.6);
      break;
    case 18: // The Moon
      poly(ctx, [32, 122, 50, 122, 50, 240, 28, 240], '#545b78', '#e5be53', 1);
      poly(ctx, [50, 122, 66, 122, 70, 240, 50, 240], '#34384a', '#e5be53', 1);
      poly(ctx, [190, 122, 206, 122, 206, 240, 186, 240], '#3d4259', '#e5be53', 1);
      poly(ctx, [206, 122, 224, 122, 228, 240, 206, 240], '#252838', '#e5be53', 1);
      drawStarPolygon(ctx, 128, 86, 52, 36, 12, 'rgba(255,222,110,0.36)', null);
      // Faceted Octagonal Gold Moon + Sculpted Crescent Core
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4;
        const a2 = ((i + 1) * Math.PI) / 4;
        poly(ctx, [128, 86, 128 + Math.cos(a1) * 36, 86 + Math.sin(a1) * 36, 128 + Math.cos(a2) * 36, 86 + Math.sin(a2) * 36], i < 4 ? '#ffe47a' : '#e0aa36', '#fff5cc', 0.6);
      }
      drawFacetedCrescent(ctx, 122, 86, 27, '#c78a1e', null, 0.25);
      poly(ctx, [104, 278, 122, 182, 134, 182, 152, 278], '#c99b38', '#ffe48f', 0.8);
      poly(ctx, [128, 182, 134, 182, 152, 278, 128, 278], '#9e7420', null);
      poly(ctx, [52, 212, 74, 190, 82, 232, 50, 234], '#78809c', '#dce2f0', 0.8);
      poly(ctx, [204, 212, 182, 190, 174, 232, 206, 234], '#d6b47c', '#f5e4be', 0.8);
      break;
    case 19: // The Sun
      // Multi-layered 16-ray faceted solar prism + octagonal solar core
      drawFacetedStar(ctx, 128, 96, 70, 34, 16, '#ffe573', '#e88b25', '#fff8d4', 0.85);
      for (let i = 0; i < 8; i++) {
        const a1 = (i * Math.PI) / 4;
        const a2 = ((i + 1) * Math.PI) / 4;
        poly(ctx, [128, 96, 128 + Math.cos(a1) * 28, 96 + Math.sin(a1) * 28, 128 + Math.cos(a2) * 28, 96 + Math.sin(a2) * 28], i < 4 ? '#fff6b8' : '#ffd24d', '#ffae33', 0.65);
      }
      poly(ctx, [28, 202, 228, 202, 228, 234, 28, 234], '#bfa07e', '#e5be53', 1);
      poly(ctx, [28, 202, 128, 202, 128, 234, 28, 234], '#d4b896', null);
      [[54, 182], [96, 176], [164, 176], [202, 184]].forEach(([sx, sy]) => {
        drawFacetedStar(ctx, sx, sy, 13, 6, 8, '#ffcf40', '#b87614', '#4d3612', 0.7);
        poly(ctx, [sx, sy - 4, sx + 4, sy, sx, sy + 4, sx - 4, sy], '#38240c', null);
      });
      drawLowPolyHorse(ctx, 118, 200, 0.72, '#f7f3eb');
      drawFacetedPerson(ctx, { x: 118, y: 158, scale: 0.48, robe: '#e88b3a', cloak: '#f7c252', leftArm: [-24, -22], rightArm: [24, 12] });
      break;
    case 20: // Judgement
      poly(ctx, [36, 36, 220, 36, 200, 96, 56, 96], '#4d66ab', '#fff0c7', 1.1);
      poly(ctx, [36, 36, 128, 36, 128, 96, 56, 96], '#6682cc', null);
      drawFacetedPerson(ctx, { x: 128, y: 82, scale: 0.62, robe: '#f0e7d5', cloak: '#7d8fd4', wings: '#d64c4c', leftArm: [-20, 8], rightArm: [20, 8] });
      poly(ctx, [118, 86, 138, 86, 152, 146, 104, 146], '#f2cf66', '#ffffff', 1.1);
      poly(ctx, [102, 114, 154, 114, 154, 144, 102, 144], '#f7f3eb', '#c93b3b', 1.4);
      poly(ctx, [56, 202, 92, 202, 98, 268, 50, 268], '#5e7087', '#e5be53', 1);
      poly(ctx, [164, 202, 200, 202, 206, 268, 158, 268], '#465469', '#e5be53', 1);
      break;
    case 21: // The World
      // Sculpted faceted emerald-and-gold octagonal laurel wreath
      for (let i = 0; i < 16; i++) {
        const a1 = (i * Math.PI * 2) / 16 - Math.PI / 2;
        const a2 = ((i + 1) * Math.PI * 2) / 16 - Math.PI / 2;
        const rxIn = 52;
        const ryIn = 80;
        const rxOut = 66;
        const ryOut = 96;
        const leafCol = i % 2 === 0 ? '#55bd6f' : '#2d7d43';
        poly(
          ctx,
          [
            128 + Math.cos(a1) * rxIn, 148 + Math.sin(a1) * ryIn,
            128 + Math.cos((a1 + a2) / 2) * rxOut, 148 + Math.sin((a1 + a2) / 2) * ryOut,
            128 + Math.cos(a2) * rxIn, 148 + Math.sin(a2) * ryIn
          ],
          leafCol,
          '#ffe48a',
          0.75
        );
      }
      poly(ctx, [114, 52, 142, 52, 136, 68, 120, 68], '#c94155', '#ffe48a', 0.8);
      poly(ctx, [114, 230, 142, 230, 136, 246, 120, 246], '#c94155', '#ffe48a', 0.8);
      drawFacetedPerson(ctx, { x: 128, y: 138, scale: 0.72, robe: '#9e66ff', cloak: '#cf557a', sash: '#ffe48f', leftArm: [-28, -14], rightArm: [28, 12] });
      drawFacetedDiamondPlaque(ctx, 48, 52, 16, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 52, 16, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 48, 250, 16, '#ffe178');
      drawFacetedDiamondPlaque(ctx, 208, 250, 16, '#ffe178');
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
    poly(ctx, [40, 38, 216, 38, 198, 76, 58, 76], '#2e3c59', '#a9c1eb', 1);
    poly(ctx, [128, 114, 174, 86, 202, 130, 128, 228, 54, 130, 82, 86], '#d13847', '#fff2d6', 1.4);
    poly(ctx, [128, 114, 174, 86, 202, 130, 128, 228], '#8c1d2b', null);
    drawSuitItem(ctx, 'Swords', 128, 152, 1.38, 0);
    drawSuitItem(ctx, 'Swords', 118, 152, 1.32, -0.44);
    drawSuitItem(ctx, 'Swords', 138, 152, 1.32, 0.44);
    return;
  }
  if (suit === 'Cups' && num === 10) {
    ['#d44848', '#ffd257', '#56b368', '#3c8cd4', '#9e68f5'].forEach((col, idx) => {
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
    drawFacetedPerson(ctx, { x: 118, y: 136, scale: 0.72, robe: '#1c2133', cloak: '#2c334d', skin: '#ccb09d', leftArm: [-18, 22], rightArm: [18, 22] });
    drawSuitItem(ctx, 'Cups', 54, 228, 0.54, 0, true);
    drawSuitItem(ctx, 'Cups', 94, 244, 0.54, 0, true);
    drawSuitItem(ctx, 'Cups', 142, 236, 0.54, 0, true);
    drawSuitItem(ctx, 'Cups', 194, 158, 0.58, 0, false);
    drawSuitItem(ctx, 'Cups', 194, 212, 0.58, 0, false);
    return;
  }
  if (suit === 'Pentacles' && num === 2) {
    poly(ctx, [20, 232, 86, 206, 168, 236, 236, 208, 236, 286, 20, 286], '#1c4a69', '#9de8ff', 1);
    drawFacetedInfinity(ctx, 128, 143, 48, 72, '#d44848', '#8a2222', '#ffe48a');
    drawSuitItem(ctx, 'Pentacles', 128, 108, 0.86);
    drawSuitItem(ctx, 'Pentacles', 128, 178, 0.86);
    return;
  }
  if (suit === 'Pentacles' && num === 10) {
    const pts = [[128, 52], [68, 82], [188, 82], [68, 132], [188, 132], [128, 148], [68, 188], [188, 188], [128, 205], [128, 248]];
    ctx.strokeStyle = 'rgba(255,220,100,0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    pts.forEach(([x, y]) => drawSuitItem(ctx, 'Pentacles', x, y, 0.55));
    return;
  }
  if (suit === 'Swords' && num === 10) {
    poly(ctx, [20, 204, 236, 198, 236, 246, 20, 246], '#ffbf47', '#fff2ba', 0.9);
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
    drawStarPolygon(ctx, 128, 146, 78, 26, 12, 'rgba(255,225,115,0.26)', null);
    drawFacetedStar(ctx, 130, 144, 52, 22, 8, 'rgba(255,235,140,0.2)', 'rgba(212,175,55,0.1)', 'rgba(255,235,140,0.35)', 0.6);
    poly(ctx, [36, 174, 86, 158, 108, 176, 86, 198, 36, 194], '#ebe4d6', '#d4af37', 1.1);
    poly(ctx, [36, 184, 86, 174, 108, 176, 86, 198, 36, 194], '#cfc5b0', null);
    drawSuitItem(ctx, suit, 132, 142, 1.88);
    return;
  }

  if (num >= 2 && num <= 10) {
    // Obsidian-gold faceted diamond-mandala watermark behind pips
    poly(ctx, [128, 40, 208, 152, 128, 264, 48, 152], 'rgba(11, 13, 27, 0.36)', `${pal.glow}66`, 1);
    poly(ctx, [128, 64, 188, 152, 128, 240, 68, 152], 'rgba(212, 175, 55, 0.06)', 'rgba(255, 228, 138, 0.25)', 0.7);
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
    drawFacetedPerson(ctx, { x: 108, y: 146, scale: 0.78, robe: card.color, cloak: pal.mid, crown: 'feather', leftArm: [-20, 14], rightArm: [28, -14] });
    drawSuitItem(ctx, suit, 176, 142, 1.15);
  } else if (rankName === 'Knight') {
    const horseCol = suit === 'Swords' ? '#dbe3f0' : suit === 'Cups' ? '#f0eadc' : suit === 'Wands' ? '#d98c4a' : '#262b38';
    drawLowPolyHorse(ctx, 114, 186, 0.92, horseCol);
    drawFacetedPerson(ctx, { x: 112, y: 132, scale: 0.68, robe: '#616d8a', cloak: card.color, crown: 'feather', leftArm: [-22, -2], rightArm: [28, -24] });
    drawSuitItem(ctx, suit, 184, 118, 1.2, 0.25);
  } else if (rankName === 'Queen') {
    poly(ctx, [48, 66, 128, 66, 128, 260, 58, 260], '#2c3147', '#e5be53', 1.3);
    poly(ctx, [128, 66, 208, 66, 198, 260, 128, 260], '#1c2033', '#e5be53', 1.3);
    drawFacetedPerson(ctx, { x: 122, y: 146, scale: 0.82, robe: card.color, cloak: pal.bot, crown: 'points', leftArm: [-20, 16], rightArm: [28, -8] });
    drawSuitItem(ctx, suit, 172, 158, 1.12);
  } else {
    poly(ctx, [42, 54, 128, 54, 128, 264, 42, 264], '#24283b', '#f2cf66', 1.5);
    poly(ctx, [128, 54, 214, 54, 214, 264, 128, 264], '#161929', '#f2cf66', 1.5);
    drawFacetedPerson(ctx, { x: 122, y: 144, scale: 0.86, robe: card.color, cloak: '#7a2534', beard: '#e3e8f2', crown: 'points', leftArm: [-22, 14], rightArm: [30, -14] });
    drawSuitItem(ctx, suit, 176, 152, 1.18);
  }
}

function drawCardBaseMargin(ctx) {
  // Deep obsidian velvet gradient across full card base (zero beige)
  const rimGrad = ctx.createLinearGradient(0, 0, VW, VH);
  rimGrad.addColorStop(0, '#0b0d1b');
  rimGrad.addColorStop(0.5, '#141730');
  rimGrad.addColorStop(1, '#0d0f20');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, VW, VH);

  // Subtle dark triangular bevel facets along the outer obsidian margin
  poly(ctx, [0, 0, VW, 0, VW - 16, 14, 16, 14], '#171b36');
  poly(ctx, [0, 0, 16, 14, 16, VH - 14, 0, VH], '#111429');
  poly(ctx, [VW, 0, VW, VH, VW - 16, VH - 14, VW - 16, 14], '#080a16');
  poly(ctx, [0, VH, 16, VH - 14, VW - 16, VH - 14, VW, VH], '#060711');

  // Subtle corner chamfer bevel accents matching SATI .chamfer
  poly(ctx, [0, 0, 13, 0, 0, 13], '#070812', 'rgba(212, 175, 55, 0.22)', 0.6);
  poly(ctx, [VW, 0, VW - 13, 0, VW, 13], '#070812', 'rgba(212, 175, 55, 0.22)', 0.6);
  poly(ctx, [0, VH, 13, VH, 0, VH - 13], '#05060e', 'rgba(212, 175, 55, 0.22)', 0.6);
  poly(ctx, [VW, VH, VW - 13, VH, VW, VH - 13], '#05060e', 'rgba(212, 175, 55, 0.22)', 0.6);
}

function drawCardFrameAndCartouche(ctx, card, topLabel) {
  // 1. Pointed Gothic Sanctuary Arch Spandrel Corners framing the scene window (x=20..236, y=20..286)
  poly(ctx, [20, 20, 128, 20, 76, 23, 38, 35, 20, 56], '#12162b', 'rgba(212, 175, 55, 0.35)', 0.7);
  poly(ctx, [20, 20, 76, 23, 38, 35], '#191f3d');
  poly(ctx, [236, 20, 128, 20, 180, 23, 218, 35, 236, 56], '#12162b', 'rgba(212, 175, 55, 0.35)', 0.7);
  poly(ctx, [236, 20, 180, 23, 218, 35], '#0d1021');
  poly(ctx, [20, 276, 30, 286, 20, 286], '#12162b', '#d4af37', 0.8);
  poly(ctx, [236, 276, 226, 286, 236, 286], '#12162b', '#d4af37', 0.8);

  // Crisp gold arch stroke
  archWindowPath(ctx);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 2. Chamfered Double Metallic Antique-Gold Outer & Inner Borders
  const goldGrad = ctx.createLinearGradient(0, 0, VW, VH);
  goldGrad.addColorStop(0, '#ffe48a');
  goldGrad.addColorStop(0.32, '#d4af37');
  goldGrad.addColorStop(0.68, '#9e731c');
  goldGrad.addColorStop(1, '#e5c158');

  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, '#7d5610', 3.2);
  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, goldGrad, 1.8);
  strokeChamferBox(ctx, 12, 12, VW - 24, VH - 24, 8, '#d4af37', 1.4);
  strokeChamferBox(ctx, 13.2, 13.2, VW - 26.4, VH - 26.4, 7.5, 'rgba(255, 228, 138, 0.65)', 0.65);

  // Midpoint antique-gold diamond anchor rivets along side rails
  drawFacetedStar(ctx, 9, 192, 3.8, 1.6, 4, '#ffe48a', '#7d5610', null);
  drawFacetedStar(ctx, VW - 9, 192, 3.8, 1.6, 4, '#ffe48a', '#7d5610', null);

  // 3. Corner Faceted Octagonal Crystal/Gold Gems
  [[18, 18], [VW - 18, 18], [18, VH - 18], [VW - 18, VH - 18]].forEach(([gx, gy]) => {
    drawFacetedGem(ctx, gx, gy, 6.8, '#ffe48a', '#fff7db', '#d4af37', '#7d5610');
  });

  // 4. Top Sculpted Obsidian-Gold Hex Ribbon
  poly(ctx, [76, 9, 180, 9, 188, 21, 180, 33, 76, 33, 68, 21], '#0f1328', '#7d5610', 2.2);
  poly(ctx, [76, 9, 180, 9, 188, 21, 128, 21, 68, 21], '#1c2347');
  poly(ctx, [76, 9, 180, 9, 188, 21, 180, 33, 76, 33, 68, 21], null, '#e5be53', 1.1);
  poly(ctx, [76, 11, 180, 11, 184, 21, 180, 31, 76, 31, 72, 21], null, 'rgba(255, 228, 138, 0.4)', 0.55);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 10.5px "Noto Serif Thai", serif';
  ctx.fillStyle = 'rgba(5, 6, 14, 0.9)';
  ctx.fillText(topLabel, 128.5, 22);
  ctx.fillStyle = '#ffe58f';
  ctx.fillText(topLabel, 128, 21.3);

  // 5. Bottom Obsidian-Velvet & Gold-Trimmed Cartouche (y=290..362)
  const cartGrad = ctx.createLinearGradient(20, 290, 236, 362);
  cartGrad.addColorStop(0, '#0e1124');
  cartGrad.addColorStop(0.5, '#171c38');
  cartGrad.addColorStop(1, '#0b0d1b');
  fillChamferBox(ctx, 20, 290, 216, 72, 8, cartGrad, '#b58624', 1.8);
  poly(ctx, [28, 290, 228, 290, 128, 326, 20, 298], 'rgba(255, 228, 138, 0.045)');
  strokeChamferBox(ctx, 23.5, 293.5, 209, 65, 6, 'rgba(255, 228, 138, 0.55)', 0.75);

  drawFacetedStar(ctx, 32, 326, 4.2, 1.8, 4, '#ffe48a', '#9e731c', null);
  drawFacetedStar(ctx, 224, 326, 4.2, 1.8, 4, '#ffe48a', '#9e731c', null);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 14.5px "Noto Serif Thai", serif';
  ctx.fillStyle = 'rgba(4, 5, 12, 0.9)';
  ctx.fillText(card.name.toUpperCase(), 128.6, 319.6, 174);
  ctx.fillStyle = '#f7e5b4';
  ctx.fillText(card.name.toUpperCase(), 128, 318.8, 174);

  // Gold filigree divider line with center diamond
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(56, 327.5);
  ctx.lineTo(200, 327.5);
  ctx.stroke();
  poly(ctx, [128, 324.5, 132, 327.5, 128, 330.5, 124, 327.5], '#ffe48a', '#9e731c', 0.5);

  ctx.font = '600 14.5px "Noto Serif Thai", serif';
  ctx.fillStyle = 'rgba(4, 5, 12, 0.9)';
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

  // Deep obsidian base margin matching front deck
  drawCardBaseMargin(ctx);

  // Clip inner sanctuary crystal prism grid inside inner chamfer
  ctx.save();
  chamferPath(ctx, 14, 14, VW - 28, VH - 28, 7);
  ctx.clip();

  const innerGrad = ctx.createRadialGradient(128, 192, 16, 128, 192, 200);
  innerGrad.addColorStop(0, '#1e224d');
  innerGrad.addColorStop(0.55, '#131633');
  innerGrad.addColorStop(1, '#0b0d1b');
  ctx.fillStyle = innerGrad;
  ctx.fillRect(14, 14, VW - 28, VH - 28);

  // Kaleidoscopic symmetric obsidian-indigo crystal prism grid (mirrored X & Y)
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

  const prismColors = ['#10132b', '#171c3d', '#202452', '#26204f', '#141836', '#1c2147'];
  const wireCol = 'rgba(212, 175, 55, 0.18)';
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
        // Mirror across 4 quadrants around (128, 192)
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy]) => {
          const mx = (x) => (sx === 1 ? x : VW - x);
          const my = (y) => (sy === 1 ? y : VH - y);
          const tone = sx === 1 && sy === 1 ? adjustHex(colHex, 4) : sx === -1 && sy === -1 ? adjustHex(colHex, -5) : colHex;
          poly(ctx, [mx(p1[0]), my(p1[1]), mx(p2[0]), my(p2[1]), mx(p3[0]), my(p3[1])], tone, wireCol, 0.55);
        });
      });
    }
  }

  // Faceted grand diamond lozenge filigree framing the central compass star
  poly(ctx, [128, 30, 224, 192, 128, 354, 32, 192], null, 'rgba(229, 190, 83, 0.42)', 1.1);
  poly(ctx, [128, 44, 212, 192, 128, 340, 44, 192], null, 'rgba(255, 228, 138, 0.24)', 0.7);
  ctx.restore();

  // Dual Metallic Chamfered Gold Borders
  const goldGrad = ctx.createLinearGradient(0, 0, VW, VH);
  goldGrad.addColorStop(0, '#ffe48a');
  goldGrad.addColorStop(0.35, '#d4af37');
  goldGrad.addColorStop(0.7, '#9e731c');
  goldGrad.addColorStop(1, '#e5c158');
  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, '#7d5610', 3.2);
  strokeChamferBox(ctx, 6, 6, VW - 12, VH - 12, 10, goldGrad, 1.8);
  strokeChamferBox(ctx, 12, 12, VW - 24, VH - 24, 8, '#d4af37', 1.4);
  strokeChamferBox(ctx, 18, 18, VW - 36, VH - 36, 6, 'rgba(255, 228, 138, 0.45)', 0.75);

  // Corner Faceted Octagonal Gold Gems + Corner Moon/Star Facets
  [[18, 18], [VW - 18, 18], [18, VH - 18], [VW - 18, VH - 18]].forEach(([gx, gy]) => {
    drawFacetedGem(ctx, gx, gy, 6.5, '#ffe48a', '#fff7db', '#d4af37', '#7d5610');
  });
  [[38, 42, -0.7], [218, 42, 0.7], [38, 342, -2.4], [218, 342, 2.4]].forEach(([cx, cy, rot]) => {
    drawFacetedCrescent(ctx, cx, cy, 8.5, '#f2d06b', null, rot, '#fff5cc');
  });
  [[54, 34], [202, 34], [54, 350], [202, 350]].forEach(([sx, sy]) => {
    drawFacetedStar(ctx, sx, sy, 6, 2.4, 4, '#ffe48a', '#b8861d', '#fff5cc', 0.45);
  });

  // Top & Bottom Sculpted Crescent Moons + Side Diamond Anchors
  drawFacetedCrescent(ctx, 128, 72, 16, '#f2d06b', null, -Math.PI / 2);
  drawFacetedCrescent(ctx, 128, 312, 16, '#f2d06b', null, Math.PI / 2);
  drawFacetedStar(ctx, 32, 192, 8, 3.2, 4, '#ffe48a', '#b8861d', '#fff5cc', 0.55);
  drawFacetedStar(ctx, 224, 192, 8, 3.2, 4, '#ffe48a', '#b8861d', '#fff5cc', 0.55);

  // Astral Compass Rings
  ctx.strokeStyle = 'rgba(229, 190, 83, 0.52)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(128, 192, 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 228, 138, 0.28)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(128, 192, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Luminous Central 8-Point Faceted Compass Star
  drawFacetedStar(ctx, 128, 192, 54, 17, 8, '#ffe78a', '#bf8c1d', '#fff4cc', 0.9);
  drawFacetedStar(ctx, 128, 192, 36, 12, 8, '#fff2ba', '#9e7012', '#ffffff', 0.55);
  poly(ctx, [128, 175, 140, 180, 145, 192, 140, 204, 128, 209, 116, 204, 111, 192, 116, 180], '#131733', '#ffe48a', 1.1);
  drawFacetedStar(ctx, 128, 192, 11, 4.5, 4, '#fff7d4', '#d4af37', '#ffffff', 0.65);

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

  // Clip scene art inside the pointed gothic sanctuary arch window (x=20..236, y=20..286)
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

export function getCardFrontDataURL(card) {
  if (!card?.uid) return '';
  if (cardDataUrlCache[card.uid]) return cardDataUrlCache[card.uid];
  const tex = createCardFrontTexture(card);
  const url = tex?.image?.toDataURL ? tex.image.toDataURL('image/png') : '';
  if (url) cardDataUrlCache[card.uid] = url;
  return url;
}
