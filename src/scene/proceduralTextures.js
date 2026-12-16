/**
 * Procedural Studio Textures for SATI 3D Low-Poly Sanctuary & Fortune-Teller
 * สร้าง CanvasTexture ความละเอียดสูงสำหรับ:
 * - ลายปักทองพระจันทร์-ดวงดาวบนเสื้อคลุมหมอดูสติ
 * - ผ้ากำมะหยี่ปูโต๊ะแปดเหลี่ยมขอบทอง
 * - พรมแขวนผนังกระโจม 3 ผืน (ดวงตาแห่งแสง, เรขาคณิตศักดิ์สิทธิ์, ดวงดาวแปดแฉก)
 * - เนื้อไม้โอ๊คแกะสลักและผ้าใบกระโจม
 */
import * as THREE from 'three';

function drawStar8(ctx, cx, cy, outerR, innerR, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 8 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCrescent(ctx, cx, cy, r, rot, bgColor, fgColor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = fgColor;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.arc(r * 0.42, -r * 0.1, r * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRobeEmbroideryTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Rich Wine-Burgundy Ceremonial Velvet Base
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#6f2138');
  grad.addColorStop(0.65, '#541629');
  grad.addColorStop(1, '#3e0f1e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle geometric low-poly weave facets
  ctx.fillStyle = 'rgba(255, 232, 200, 0.028)';
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      if (((x + y) / 64) % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 64, y);
        ctx.lineTo(x + 32, y + 64);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Refined Champagne-Gold Geometric Chevron-Diamond Hem Trim (hairline elegance, not blocky yellow)
  ctx.fillStyle = '#330c18';
  ctx.fillRect(0, 448, 512, 56);
  ctx.strokeStyle = '#dfc074';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 449);
  ctx.lineTo(512, 449);
  ctx.moveTo(0, 456);
  ctx.lineTo(512, 456);
  ctx.moveTo(0, 498);
  ctx.lineTo(512, 498);
  ctx.stroke();

  // Delicate diamond-lattice gold embroidery inside hem band
  ctx.strokeStyle = '#e8cc82';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 0; x <= 512; x += 32) {
    ctx.moveTo(x, 477);
    ctx.lineTo(x + 16, 461);
    ctx.lineTo(x + 32, 477);
    ctx.lineTo(x + 16, 493);
    ctx.closePath();
  }
  ctx.stroke();

  // Delicate Champagne-Gold 8-Point Stars & Crescent Moons scattered subtly across lower skirt
  const motifs = [
    { type: 'moon', x: 75, y: 315, r: 20, rot: -0.3 },
    { type: 'star', x: 145, y: 270, r: 15 },
    { type: 'star', x: 120, y: 385, r: 18 },
    { type: 'moon', x: 205, y: 345, r: 17, rot: 0.4 },
    { type: 'star', x: 265, y: 280, r: 14 },
    { type: 'moon', x: 325, y: 375, r: 20, rot: -0.2 },
    { type: 'star', x: 385, y: 300, r: 17 },
    { type: 'moon', x: 445, y: 365, r: 18, rot: 0.5 },
    { type: 'star', x: 60, y: 215, r: 12 },
    { type: 'star', x: 256, y: 395, r: 13 },
    { type: 'star', x: 448, y: 230, r: 14 }
  ];

  motifs.forEach((m) => {
    if (m.type === 'star') {
      drawStar8(ctx, m.x, m.y, m.r, m.r * 0.34, '#e5c478');
    } else {
      drawCrescent(ctx, m.x, m.y, m.r, m.rot, '#541629', '#e5c478');
    }
  });

  // Tiny warm gold pinpoint glints
  ctx.fillStyle = '#f3dfa2';
  [[95, 250], [175, 410], [235, 240], [310, 295], [375, 400], [420, 275]].forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function drawCardBracket(ctx, cx, cy, w, h, goldColor) {
  ctx.save();
  ctx.strokeStyle = goldColor;
  ctx.lineWidth = 1.5;
  const hw = w / 2;
  const hh = h / 2;
  const corner = 7;
  // Corner L-brackets
  ctx.beginPath();
  // Top-left
  ctx.moveTo(cx - hw, cy - hh + corner);
  ctx.lineTo(cx - hw, cy - hh);
  ctx.lineTo(cx - hw + corner, cy - hh);
  // Top-right
  ctx.moveTo(cx + hw - corner, cy - hh);
  ctx.lineTo(cx + hw, cy - hh);
  ctx.lineTo(cx + hw, cy - hh + corner);
  // Bottom-right
  ctx.moveTo(cx + hw, cy + hh - corner);
  ctx.lineTo(cx + hw, cy + hh);
  ctx.lineTo(cx + hw - corner, cy + hh);
  // Bottom-left
  ctx.moveTo(cx - hw + corner, cy + hh);
  ctx.lineTo(cx - hw, cy + hh);
  ctx.lineTo(cx - hw, cy + hh - corner);
  ctx.stroke();

  // Subtle center crosshair
  ctx.strokeStyle = 'rgba(224, 179, 71, 0.20)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 3, cy);
  ctx.lineTo(cx + 3, cy);
  ctx.moveTo(cx, cy - 3);
  ctx.lineTo(cx, cy + 3);
  ctx.stroke();
  ctx.restore();
}

export function createVelvetTableClothTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.scale(2, 2);

  // 1. Warm Dusty Rose-Mauve Velvet Radial Shading (harmonizes with cream cards & chestnut rim)
  const grad = ctx.createRadialGradient(256, 256, 28, 256, 256, 260);
  grad.addColorStop(0, '#8b485b');
  grad.addColorStop(0.38, '#74384a');
  grad.addColorStop(0.74, '#5e2b3b');
  grad.addColorStop(1, '#4a1f2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 2. Soft Plush Velvet Microfiber Nap
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 240, 228, 0.022)';
  ctx.lineWidth = 1.0;
  for (let offset = -512; offset < 1024; offset += 6) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + 512 * 0.7, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(38, 12, 22, 0.028)';
  ctx.lineWidth = 0.9;
  for (let offset = -256; offset < 768; offset += 8) {
    ctx.beginPath();
    ctx.moveTo(offset, 512);
    ctx.lineTo(offset + 512 * 0.7, 0);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Soft Champagne-Gold Octagonal Hairline Double Rim
  ctx.save();
  ctx.strokeStyle = 'rgba(224, 192, 132, 0.56)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = 256 + Math.cos(a) * 242;
    const y = 256 + Math.sin(a) * 242;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(224, 192, 132, 0.30)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = 256 + Math.cos(a) * 233;
    const y = 256 + Math.sin(a) * 233;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  // Subtle Lotus-Star Florets at the 8 vertices
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = 256 + Math.cos(a) * 237;
    const y = 256 + Math.sin(a) * 237;
    drawStar8(ctx, x, y, 4.6, 1.8, 'rgba(228, 198, 138, 0.54)');
  }
  ctx.restore();

  // 4. Fine Champagne-Gold Thai Thaksa Celestial Compass & Sacred Geometry Wheel
  const ringRadii = [218, 198, 154, 112, 70];
  ctx.save();
  ringRadii.forEach((r, idx) => {
    ctx.strokeStyle = idx === 0 || idx === 1 ? 'rgba(224, 192, 132, 0.42)' : 'rgba(224, 192, 132, 0.28)';
    ctx.lineWidth = idx === 0 ? 1.3 : 0.85;
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Astrological degree ticks (32 ticks)
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI * 2) / 32;
    const isMajor = i % 4 === 0;
    const rIn = isMajor ? 198 : 206;
    const rOut = 218;
    ctx.strokeStyle = isMajor ? 'rgba(224, 192, 132, 0.46)' : 'rgba(224, 192, 132, 0.28)';
    ctx.lineWidth = isMajor ? 1.2 : 0.75;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * rIn, 256 + Math.sin(a) * rIn);
    ctx.lineTo(256 + Math.cos(a) * rOut, 256 + Math.sin(a) * rOut);
    ctx.stroke();
  }

  // 8 Sacred Thai Thaksa Directional Compass Rays
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    ctx.strokeStyle = 'rgba(224, 192, 132, 0.34)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(256 + cosA * 42, 256 + sinA * 42);
    ctx.lineTo(256 + cosA * 196, 256 + sinA * 196);
    ctx.stroke();

    ctx.fillStyle = 'rgba(228, 198, 138, 0.50)';
    ctx.beginPath();
    ctx.arc(256 + cosA * 176, 256 + sinA * 176, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Intersecting Sacred Geometry Lotus Arcs
  ctx.strokeStyle = 'rgba(224, 192, 132, 0.18)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(256 + Math.cos(a) * 70, 256 + Math.sin(a) * 70, 70, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle Center 8-pointed Thaksa Compass Mark
  drawStar8(ctx, 256, 256, 28, 10, 'rgba(224, 192, 132, 0.22)');
  drawStar8(ctx, 256, 256, 14, 5.5, 'rgba(232, 204, 144, 0.38)');
  ctx.restore();

  // 5. Celtic Cross Tarot Card Placement Brackets
  const goldBracketColor = 'rgba(224, 192, 132, 0.32)';
  drawCardBracket(ctx, 256, 256, 44, 68, goldBracketColor);
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(Math.PI / 2);
  drawCardBracket(ctx, 0, 0, 44, 68, 'rgba(204, 170, 104, 0.20)');
  ctx.restore();
  drawCardBracket(ctx, 256, 332, 42, 64, goldBracketColor);
  drawCardBracket(ctx, 182, 256, 42, 64, goldBracketColor);
  drawCardBracket(ctx, 256, 180, 42, 64, goldBracketColor);
  drawCardBracket(ctx, 330, 256, 42, 64, goldBracketColor);
  const staffX = 404;
  [156, 222, 288, 354].forEach((sy) => {
    drawCardBracket(ctx, staffX, sy, 36, 56, 'rgba(204, 170, 104, 0.24)');
  });

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTapestryTexture(variant = 'sun_eye') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');

  // Harmonized Warm Ivory-Cream, Soft Wine-Burgundy, Twilight Indigo & Champagne Gold
  const palettes = {
    sun_eye: { bg: '#5e1f33', border: '#dfc074', accent: '#ebd088', sub: '#3e1221', gem: '#9e3a54' },
    sacred_orb: { bg: '#e8dac4', border: '#c59b45', accent: '#c9a04c', sub: '#cbb89c', gem: '#6b2137' },
    star_night: { bg: '#282242', border: '#dfc074', accent: '#ebd088', sub: '#1a152e', gem: '#4a3d6e' }
  };
  const pal = palettes[variant] || palettes.sun_eye;

  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, pal.bg);
  grad.addColorStop(0.55, pal.bg);
  grad.addColorStop(1, pal.sub);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 384);

  // Subtle woven diamond grain
  ctx.fillStyle = variant === 'sacred_orb' ? 'rgba(92, 54, 34, 0.04)' : 'rgba(255, 232, 198, 0.032)';
  for (let gy = 0; gy < 384; gy += 32) {
    for (let gx = 0; gx < 256; gx += 32) {
      if (((gx + gy) / 32) % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 32, gy);
        ctx.lineTo(gx + 16, gy + 32);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // Ornamental refined champagne-gold frame
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, 232, 344);
  ctx.lineWidth = 1.6;
  ctx.strokeRect(24, 24, 208, 320);

  // Top & bottom geometric frieze band
  ctx.fillStyle = pal.sub;
  ctx.fillRect(24, 24, 208, 20);
  ctx.fillRect(24, 324, 208, 20);
  ctx.fillStyle = pal.border;
  for (let fx = 36; fx < 224; fx += 20) {
    ctx.beginPath();
    ctx.moveTo(fx, 29);
    ctx.lineTo(fx + 5, 34);
    ctx.lineTo(fx, 39);
    ctx.lineTo(fx - 5, 34);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(fx, 329);
    ctx.lineTo(fx + 5, 334);
    ctx.lineTo(fx, 339);
    ctx.lineTo(fx - 5, 334);
    ctx.closePath();
    ctx.fill();
  }
  // Bottom gold fringe comb along lower hem
  for (let tx = 14; tx <= 242; tx += 10) {
    ctx.fillStyle = pal.border;
    ctx.fillRect(tx - 1, 356, 2.5, 22);
  }

  // Corner filigree geometry
  [[24, 44, 1, 1], [232, 44, -1, 1], [24, 324, 1, -1], [232, 324, -1, -1]].forEach(([x, y, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * 22, y);
    ctx.lineTo(x, y + dy * 22);
    ctx.closePath();
    ctx.fill();
  });

  if (variant === 'sun_eye') {
    drawStar8(ctx, 128, 186, 82, 38, pal.accent);
    ctx.fillStyle = pal.bg;
    ctx.beginPath();
    ctx.arc(128, 186, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(96, 186);
    ctx.quadraticCurveTo(128, 162, 160, 186);
    ctx.quadraticCurveTo(128, 210, 96, 186);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(128, 186, 10, 0, Math.PI * 2);
    ctx.fill();
    drawCrescent(ctx, 68, 76, 16, -0.4, pal.bg, pal.accent);
    drawCrescent(ctx, 188, 76, 16, 0.4, pal.bg, pal.accent);
    drawStar8(ctx, 128, 294, 15, 6, pal.accent);
  } else if (variant === 'sacred_orb') {
    // Serene warm ivory-cream sacred mandala crest
    ctx.strokeStyle = pal.gem;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(128, 184, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(128, 184, 62, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * 32, 184 + Math.sin(a) * 32, 28, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = pal.gem;
    ctx.beginPath();
    ctx.arc(128, 184, 16, 0, Math.PI * 2);
    ctx.fill();
    drawStar8(ctx, 128, 184, 12, 5, '#f6ebd4');
    drawStar8(ctx, 128, 76, 16, 6, pal.gem);
    drawStar8(ctx, 128, 292, 16, 6, pal.gem);
  } else {
    drawStar8(ctx, 128, 184, 86, 36, pal.accent);
    ctx.fillStyle = pal.sub;
    ctx.beginPath();
    ctx.arc(128, 184, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(128, 184, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(128, 184, 11, 0, Math.PI * 2);
    ctx.fill();
    drawCrescent(ctx, 64, 76, 15, -0.3, pal.bg, pal.accent);
    drawCrescent(ctx, 192, 294, 15, 0.3, pal.bg, pal.accent);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTentWallTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Top half (Canvas y 0..270 -> UV v 0.47..1.0): Twilight Indigo-Plum Starlit Sky + Warm Horizon Glow
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 276);
  skyGrad.addColorStop(0, '#1e1933');
  skyGrad.addColorStop(0.58, '#2e2647');
  skyGrad.addColorStop(1, '#4c3448');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 512, 276);

  // Twinkling warm golden star pinpoints across twilight sky
  for (let i = 0; i < 64; i++) {
    const sx = ((i * 79 + 23) % 496) + 8;
    const sy = ((i * 53 + 11) % 240) + 10;
    const sr = i % 7 === 0 ? 2.1 : i % 3 === 0 ? 1.4 : 0.9;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 244, 210, 0.78)' : 'rgba(243, 219, 156, 0.45)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom half (Canvas y 276..512 -> UV v 0..0.46): Warm Walnut Wood Pavilion Paneling
  const woodGrad = ctx.createLinearGradient(0, 276, 0, 512);
  woodGrad.addColorStop(0, '#5a3624');
  woodGrad.addColorStop(0.55, '#4b2c1d');
  woodGrad.addColorStop(1, '#392014');
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, 276, 512, 236);

  // Subtle vertical wooden wainscoting plank grooves
  ctx.strokeStyle = 'rgba(32, 16, 10, 0.34)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 276);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(223, 192, 116, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 280);
  ctx.lineTo(512, 280);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeTiledCanvasTexture(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createWoodGrainPBR() {
  const size = 256;
  const colC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  colC.width = colC.height = size;
  bumpC.width = bumpC.height = size;
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  // Neutral-warm multiplied albedo base so Blender walnut/oak material colors stay rich & true
  ctx.fillStyle = '#eee6dc';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Seamless hand-painted low-poly vertical plank grain + subtle organic wood rings
  const planks = 4;
  const plankW = size / planks;
  for (let p = 0; p < planks; p++) {
    const px = p * plankW;
    const toneShift = [242, 230, 246, 224][p];
    ctx.fillStyle = `rgb(${toneShift}, ${toneShift - 7}, ${toneShift - 14})`;
    ctx.fillRect(px, 0, plankW, size);

    // Subtle wavy wood fiber streaks (seamless vertically via 2*PI harmonics)
    for (let i = 0; i < 16; i++) {
      const lx = px + 3 + ((i * 3.8 + p * 5) % (plankW - 6));
      const dark = i % 3 === 0;
      ctx.strokeStyle = dark ? 'rgba(92, 62, 42, 0.24)' : 'rgba(255, 246, 232, 0.16)';
      ctx.lineWidth = dark ? 1.5 : 1.0;
      bCtx.strokeStyle = dark ? 'rgba(55, 55, 55, 0.55)' : 'rgba(205, 205, 205, 0.35)';
      bCtx.lineWidth = dark ? 1.6 : 1.0;

      ctx.beginPath();
      bCtx.beginPath();
      for (let y = 0; y <= size; y += 8) {
        const wave = Math.sin((y / size) * Math.PI * 2 + i * 0.9 + p * 1.7) * 2.4
          + Math.sin((y / size) * Math.PI * 4 + i * 2.1) * 1.1;
        const x = Math.max(px + 1.5, Math.min(px + plankW - 1.5, lx + wave));
        if (y === 0) {
          ctx.moveTo(x, y);
          bCtx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
          bCtx.lineTo(x, y);
        }
      }
      ctx.stroke();
      bCtx.stroke();
    }

    // Crisp plank seam groove + subtle chamfer highlight
    ctx.fillStyle = 'rgba(54, 34, 22, 0.34)';
    ctx.fillRect(px, 0, 2, size);
    ctx.fillStyle = 'rgba(255, 246, 234, 0.14)';
    ctx.fillRect(px + 2, 0, 1.5, size);
    bCtx.fillStyle = '#262626';
    bCtx.fillRect(px, 0, 2.5, size);
  }

  // Stylized low-poly diagonal chisel grain highlights
  for (let i = 0; i < 24; i++) {
    const x = (i * 47 + 13) % size;
    const y = (i * 71 + 9) % size;
    const w = 12 + (i % 4) * 5;
    const h = 28 + (i % 5) * 10;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 236, 0.06)' : 'rgba(72, 46, 28, 0.08)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h * 0.35);
    ctx.lineTo(x + w * 0.4, y + h);
    ctx.closePath();
    ctx.fill();
  }

  return {
    map: makeTiledCanvasTexture(colC, true),
    bumpMap: makeTiledCanvasTexture(bumpC, false),
    bumpScale: 0.022
  };
}

function createSandstonePBR() {
  const size = 256;
  const colC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  colC.width = colC.height = size;
  bumpC.width = bumpC.height = size;
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  ctx.fillStyle = '#ece4d8';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8e8e8e';
  bCtx.fillRect(0, 0, size, size);

  // Subtle carved ashlar stone courses + warm mineral flecks
  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 64;
    const blockW = 128;
    for (let c = -1; c <= 2; c++) {
      const bx = c * blockW + offset;
      const shade = 228 + (((r * 7 + (c + 3) * 13) % 5) * 4);
      ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
      ctx.fillRect(bx + 1, y + 1, blockW - 2, rowH - 2);
      ctx.strokeStyle = 'rgba(76, 58, 46, 0.24)';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, y, blockW, rowH);
      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(bx, y, blockW, rowH);
    }
  }

  // Faceted sandstone pitting & warm geological grain
  for (let i = 0; i < 180; i++) {
    const sx = (i * 67 + 19) % size;
    const sy = (i * 97 + 29) % size;
    const sr = 2 + (i % 5) * 1.4;
    const isLight = i % 3 === 0;
    ctx.fillStyle = isLight ? 'rgba(255, 250, 240, 0.14)' : 'rgba(90, 70, 56, 0.14)';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx + sr * 1.1, sy);
    ctx.lineTo(sx, sy + sr * 0.9);
    ctx.lineTo(sx - sr, sy + sr * 0.2);
    ctx.closePath();
    ctx.fill();

    bCtx.fillStyle = isLight ? 'rgba(200, 200, 200, 0.32)' : 'rgba(52, 52, 52, 0.42)';
    bCtx.fillRect(sx - sr * 0.5, sy - sr * 0.5, sr, sr);
  }

  return {
    map: makeTiledCanvasTexture(colC, true),
    bumpMap: makeTiledCanvasTexture(bumpC, false),
    bumpScale: 0.026
  };
}

function createFabricWeavePBR() {
  const size = 256;
  const colC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  colC.width = colC.height = size;
  bumpC.width = bumpC.height = size;
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  ctx.fillStyle = '#ece6e4';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Fine woven velvet / tapestry twill cross-hatch
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255, 250, 246, 0.10)' : 'rgba(68, 34, 46, 0.10)';
    ctx.fillRect(0, y, size, 2);
    bCtx.fillStyle = y % 8 === 0 ? 'rgba(182, 182, 182, 0.32)' : 'rgba(92, 92, 92, 0.32)';
    bCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255, 248, 242, 0.08)' : 'rgba(64, 30, 42, 0.09)';
    ctx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = x % 8 === 0 ? 'rgba(176, 176, 176, 0.28)' : 'rgba(98, 98, 98, 0.28)';
    bCtx.fillRect(x, 0, 2, size);
  }

  // Subtle low-poly diamond jacquard shimmer woven into cloth
  ctx.strokeStyle = 'rgba(255, 244, 224, 0.075)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 32) {
    for (let x = 0; x < size; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 2);
      ctx.lineTo(x + 30, y + 16);
      ctx.lineTo(x + 16, y + 30);
      ctx.lineTo(x + 2, y + 16);
      ctx.closePath();
      ctx.stroke();
    }
  }

  return {
    map: makeTiledCanvasTexture(colC, true),
    bumpMap: makeTiledCanvasTexture(bumpC, false),
    bumpScale: 0.014
  };
}

function createBrushedMetalPBR() {
  const size = 256;
  const colC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  colC.width = colC.height = size;
  bumpC.width = bumpC.height = size;
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  ctx.fillStyle = '#ede8de';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Fine horizontal brushed brass/gold streaks + subtle antique patina mottling
  for (let y = 0; y < size; y += 2) {
    const bright = (y * 17) % 5 === 0;
    ctx.fillStyle = bright ? 'rgba(255, 252, 236, 0.16)' : 'rgba(94, 72, 34, 0.12)';
    ctx.fillRect(0, y, size, 1.5);
    bCtx.fillStyle = bright ? 'rgba(186, 186, 186, 0.30)' : 'rgba(84, 84, 84, 0.30)';
    bCtx.fillRect(0, y, size, 1.5);
  }
  for (let i = 0; i < 42; i++) {
    const px = (i * 59 + 11) % size;
    const py = (i * 83 + 17) % size;
    const r = 6 + (i % 4) * 4;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 248, 224, 0.08)' : 'rgba(72, 52, 24, 0.10)';
    ctx.fillRect(px, py, r * 2, r * 0.7);
  }

  return {
    map: makeTiledCanvasTexture(colC, true),
    bumpMap: makeTiledCanvasTexture(bumpC, false),
    bumpScale: 0.012
  };
}

function createLeatherWaxPBR() {
  const size = 128;
  const colC = document.createElement('canvas');
  const bumpC = document.createElement('canvas');
  colC.width = colC.height = size;
  bumpC.width = bumpC.height = size;
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  ctx.fillStyle = '#f0eae2';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = (i * 37 + 7) % size;
    const y = (i * 53 + 11) % size;
    const r = 2 + (i % 4) * 1.4;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 240, 0.14)' : 'rgba(80, 62, 48, 0.12)';
    ctx.fillRect(x, y, r, r * 1.3);
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(176, 176, 176, 0.34)' : 'rgba(76, 76, 76, 0.34)';
    bCtx.fillRect(x, y, r, r);
  }

  return {
    map: makeTiledCanvasTexture(colC, true),
    bumpMap: makeTiledCanvasTexture(bumpC, false),
    bumpScale: 0.014
  };
}

/**
 * Create Stylized Low-Poly PBR Surface Map Library (Color Grain + Bump Depth)
 * Preserves each Blender material's exact authored Base Color while adding organic wood,
 * sandstone, velvet fabric, brushed brass/gold, and leather/wax micro-detail.
 */
export function createSanctuaryPBRSurfaceMaps() {
  return {
    wood: createWoodGrainPBR(),
    sandstone: createSandstonePBR(),
    fabric: createFabricWeavePBR(),
    metal: createBrushedMetalPBR(),
    leatherWax: createLeatherWaxPBR()
  };
}
