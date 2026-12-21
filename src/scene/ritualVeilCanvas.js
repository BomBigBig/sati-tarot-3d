/**
 * SATI Ritual Veil & 5-Second Jupiter Breathing Thaksa Mandala Engine
 * - Mode 'ambient': Warm sacred plum-crimson candlelight halo, subtle 8-direction Thai Thaksa
 *   kanok-lotus mandala rotating serenely, and rising gold dust embers (hides 3D table on login & ledger).
 * - Mode 'ritual': 5,000ms auspicious Jupiter (ดาวพฤหัสบดี — เลข 5) 1-breath mind-centering ritual:
 *     0.0s - 2.0s  Inhale (mandala & golden core expand gently)
 *     2.0s - 3.0s  Focus / Hold (sacred peak warm radiance)
 *     3.0s - 5.0s  Exhale & Radial Portal Iris Dissolve (smoothly reveals 3D sanctuary + camera glide)
 * - Mode 'resume': 1,500ms smooth radial portal reveal for mid-session deck resume (zero hard cut).
 * - Mode 'hidden': Fully stops rAF loop (0% CPU/GPU cost once inside 3D table).
 */

export const RITUAL_DURATION_MS = 5000;
export const RESUME_DURATION_MS = 1500;

export const RITUAL_BREATH_PHASES = Object.freeze([
  { id: 'inhale', key: 'ritualCueInhale', startMs: 0, endMs: 2000 },
  { id: 'focus', key: 'ritualCueFocus', startMs: 2000, endMs: 3000 },
  { id: 'exhale', key: 'ritualCueExhale', startMs: 3000, endMs: 5000 }
]);

function clamp01(v) {
  if (!Number.isFinite(v)) return 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInOutSine(t) {
  const x = clamp01(t);
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function getRitualPhaseIndex(elapsedMs, durationMs = RITUAL_DURATION_MS) {
  const dur = Math.max(1, Number(durationMs) || RITUAL_DURATION_MS);
  const ratio = clamp01((Number(elapsedMs) || 0) / dur);
  if (ratio < 0.4) return 0; // 0.0s - 2.0s of 5.0s
  if (ratio < 0.6) return 1; // 2.0s - 3.0s of 5.0s
  return 2; // 3.0s - 5.0s of 5.0s
}

export function lerpRitualEntry(from, to, elapsedMs, blendMs = 650) {
  if (!from || !to) return to;
  const k = easeInOutCubic(clamp01((Number(elapsedMs) || 0) / Math.max(1, Number(blendMs) || 650)));
  if (k <= 0) return { ...from };
  if (k >= 1) return { ...to };
  const mix = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * k : b);
  return {
    cy: mix(from.cy, to.cy),
    radius: mix(from.radius, to.radius),
    mandalaAlpha: mix(from.mandalaAlpha, to.mandalaAlpha),
    orbGlow: mix(from.orbGlow, to.orbGlow),
    dimFactor: mix(from.dimFactor, to.dimFactor)
  };
}

export function computeRitualRevealMetrics(elapsedMs, durationMs = RITUAL_DURATION_MS, quickResume = false) {
  const dur = Math.max(1, Number(durationMs) || (quickResume ? RESUME_DURATION_MS : RITUAL_DURATION_MS));
  const t = clamp01((Number(elapsedMs) || 0) / dur);

  if (quickResume) {
    const portalOpen = easeInOutCubic(clamp01((t - 0.08) / 0.86));
    const veilOpacity = 1 - easeOutCubic(clamp01((t - 0.14) / 0.86));
    return {
      progress: t,
      phaseIndex: 2,
      breathScale: 1 + portalOpen * 0.42,
      orbGlow: Math.max(0, 1 - portalOpen * 1.15),
      mandalaAlpha: Math.max(0, (1 - portalOpen) * 0.72),
      portalOpen,
      veilOpacity,
      warmup3D: true,
      revealStarted: t >= 0.05
    };
  }

  // 5-second Jupiter breath choreography:
  // 0.00 -> 0.40 (0.0s - 2.0s): Inhale (gentle rise from 0.88 -> 1.08)
  // 0.40 -> 0.60 (2.0s - 3.0s): Focus hold (calm luminous resonance around 1.08 -> 1.11)
  // 0.60 -> 1.00 (3.0s - 5.0s): Exhale & Radial Iris Portal Dissolve (1.11 -> 1.56 outward)
  let breathScale = 1;
  let orbGlow = 0.55;
  let mandalaAlpha = 0.88;

  if (t < 0.4) {
    const k = easeInOutSine(t / 0.4);
    breathScale = 0.88 + k * 0.20;
    orbGlow = 0.42 + k * 0.48;
    mandalaAlpha = 0.52 + k * 0.42;
  } else if (t < 0.6) {
    const k = easeInOutSine((t - 0.4) / 0.2);
    breathScale = 1.08 + Math.sin(k * Math.PI) * 0.03;
    orbGlow = 0.90 + Math.sin(k * Math.PI) * 0.10;
    mandalaAlpha = 0.94 + Math.sin(k * Math.PI) * 0.06;
  } else {
    const k = easeInOutCubic((t - 0.6) / 0.4);
    breathScale = 1.08 + k * 0.52;
    orbGlow = Math.max(0, 0.90 * (1 - k * 1.25));
    mandalaAlpha = Math.max(0, 0.94 * (1 - clamp01((t - 0.74) / 0.26)));
  }

  // Radial portal starts opening smoothly at t = 0.66 (~3.3s) while 3D camera glides forward
  const portalOpen = t < 0.66 ? 0 : easeInOutCubic((t - 0.66) / 0.34);
  const veilOpacity = t < 0.72 ? 1 : 1 - easeOutCubic((t - 0.72) / 0.28);

  return {
    progress: t,
    phaseIndex: getRitualPhaseIndex(elapsedMs, dur),
    breathScale,
    orbGlow,
    mandalaAlpha,
    portalOpen,
    veilOpacity,
    warmup3D: t >= 0.56,
    revealStarted: t >= 0.64
  };
}

function createEmbers(count) {
  const list = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 2.1,
      speedY: 0.012 + Math.random() * 0.026,
      driftAmp: 0.008 + Math.random() * 0.018,
      driftFreq: 0.45 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.28 + Math.random() * 0.62,
      warmth: Math.random()
    });
  }
  return list;
}

const ZODIAC_LABELS = Object.freeze({
  th: ['เมษ', 'พฤษภ', 'เมถุน', 'กรกฎ', 'สิงห์', 'กันย์', 'ตุลย์', 'พิจิก', 'ธนู', 'มังกร', 'กุมภ์', 'มีน'],
  en: ['ARIES', 'TAURUS', 'GEMINI', 'CANCER', 'LEO', 'VIRGO', 'LIBRA', 'SCORPIO', 'SAGITTARIUS', 'CAPRICORN', 'AQUARIUS', 'PISCES'],
  zh: ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼']
});

export const ZODIAC_RULERS = Object.freeze([
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
  'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'
]);

export const THAKSA_NUMERALS = Object.freeze(['๑', '๒', '๓', '๔', '๗', '๕', '๘', '๖']);

export function drawFourPointStar(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function drawZodiacGlyph(ctx, signIdx, s) {
  ctx.beginPath();
  switch (signIdx) {
    case 0: // Aries
      ctx.moveTo(0, s * 0.85);
      ctx.lineTo(0, -s * 0.15);
      ctx.moveTo(0, -s * 0.10);
      ctx.bezierCurveTo(-s * 0.12, -s * 0.95, -s * 0.92, -s * 0.82, -s * 0.72, -s * 0.25);
      ctx.moveTo(0, -s * 0.10);
      ctx.bezierCurveTo(s * 0.12, -s * 0.95, s * 0.92, -s * 0.82, s * 0.72, -s * 0.25);
      break;
    case 1: // Taurus
      ctx.arc(0, s * 0.24, s * 0.50, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.72, -s * 0.65);
      ctx.bezierCurveTo(-s * 0.55, -s * 0.08, s * 0.55, -s * 0.08, s * 0.72, -s * 0.65);
      break;
    case 2: // Gemini
      ctx.moveTo(-s * 0.68, -s * 0.70);
      ctx.quadraticCurveTo(0, -s * 0.45, s * 0.68, -s * 0.70);
      ctx.moveTo(-s * 0.68, s * 0.70);
      ctx.quadraticCurveTo(0, s * 0.45, s * 0.68, s * 0.70);
      ctx.moveTo(-s * 0.30, -s * 0.58);
      ctx.lineTo(-s * 0.30, s * 0.58);
      ctx.moveTo(s * 0.30, -s * 0.58);
      ctx.lineTo(s * 0.30, s * 0.58);
      break;
    case 3: // Cancer
      ctx.arc(-s * 0.38, -s * 0.24, s * 0.26, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.46, -s * 0.48);
      ctx.bezierCurveTo(s * 0.12, -s * 0.76, s * 0.76, -s * 0.52, s * 0.80, -s * 0.16);
      ctx.moveTo(s * 0.64, s * 0.24);
      ctx.arc(s * 0.38, s * 0.24, s * 0.26, 0, Math.PI * 2);
      ctx.moveTo(s * 0.46, s * 0.48);
      ctx.bezierCurveTo(-s * 0.12, s * 0.76, -s * 0.76, s * 0.52, -s * 0.80, s * 0.16);
      break;
    case 4: // Leo
      ctx.arc(-s * 0.44, s * 0.28, s * 0.24, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.22, s * 0.16);
      ctx.bezierCurveTo(-s * 0.34, -s * 0.82, s * 0.48, -s * 0.90, s * 0.38, -s * 0.08);
      ctx.bezierCurveTo(s * 0.30, s * 0.52, s * 0.44, s * 0.84, s * 0.78, s * 0.58);
      break;
    case 5: // Virgo
      ctx.moveTo(-s * 0.74, -s * 0.50);
      ctx.quadraticCurveTo(-s * 0.54, -s * 0.72, -s * 0.48, -s * 0.28);
      ctx.lineTo(-s * 0.48, s * 0.50);
      ctx.moveTo(-s * 0.48, -s * 0.18);
      ctx.bezierCurveTo(-s * 0.34, -s * 0.76, -s * 0.04, -s * 0.70, -s * 0.02, -s * 0.18);
      ctx.lineTo(-s * 0.02, s * 0.50);
      ctx.moveTo(-s * 0.02, -s * 0.18);
      ctx.bezierCurveTo(s * 0.12, -s * 0.76, s * 0.42, -s * 0.70, s * 0.42, -s * 0.14);
      ctx.lineTo(s * 0.42, s * 0.44);
      ctx.quadraticCurveTo(s * 0.46, s * 0.78, s * 0.76, s * 0.78);
      ctx.moveTo(s * 0.42, -s * 0.02);
      ctx.bezierCurveTo(s * 0.82, -s * 0.52, s * 0.88, s * 0.22, s * 0.16, s * 0.78);
      break;
    case 6: // Libra
      ctx.moveTo(-s * 0.76, s * 0.52);
      ctx.lineTo(s * 0.76, s * 0.52);
      ctx.moveTo(-s * 0.76, s * 0.12);
      ctx.lineTo(-s * 0.32, s * 0.12);
      ctx.arc(0, s * 0.12, s * 0.32, Math.PI, 0, false);
      ctx.lineTo(s * 0.76, s * 0.12);
      break;
    case 7: // Scorpio
      ctx.moveTo(-s * 0.78, -s * 0.48);
      ctx.quadraticCurveTo(-s * 0.58, -s * 0.70, -s * 0.52, -s * 0.26);
      ctx.lineTo(-s * 0.52, s * 0.48);
      ctx.moveTo(-s * 0.52, -s * 0.16);
      ctx.bezierCurveTo(-s * 0.38, -s * 0.74, -s * 0.08, -s * 0.68, -s * 0.06, -s * 0.16);
      ctx.lineTo(-s * 0.06, s * 0.48);
      ctx.moveTo(-s * 0.06, -s * 0.16);
      ctx.bezierCurveTo(s * 0.08, -s * 0.74, s * 0.38, -s * 0.68, s * 0.38, -s * 0.14);
      ctx.lineTo(s * 0.38, s * 0.38);
      ctx.quadraticCurveTo(s * 0.40, s * 0.70, s * 0.72, s * 0.66);
      ctx.lineTo(s * 0.88, s * 0.42);
      ctx.moveTo(s * 0.88, s * 0.42);
      ctx.lineTo(s * 0.60, s * 0.42);
      ctx.moveTo(s * 0.88, s * 0.42);
      ctx.lineTo(s * 0.84, s * 0.70);
      break;
    case 8: // Sagittarius
      ctx.moveTo(-s * 0.62, s * 0.62);
      ctx.lineTo(s * 0.62, -s * 0.62);
      ctx.moveTo(s * 0.12, -s * 0.62);
      ctx.lineTo(s * 0.62, -s * 0.62);
      ctx.lineTo(s * 0.62, -s * 0.12);
      ctx.moveTo(-s * 0.52, -s * 0.06);
      ctx.lineTo(s * 0.06, s * 0.52);
      break;
    case 9: // Capricorn
      ctx.moveTo(-s * 0.70, -s * 0.42);
      ctx.lineTo(-s * 0.46, -s * 0.56);
      ctx.lineTo(-s * 0.12, s * 0.48);
      ctx.lineTo(s * 0.22, -s * 0.48);
      ctx.bezierCurveTo(s * 0.30, -s * 0.08, s * 0.18, s * 0.78, -s * 0.18, s * 0.78);
      ctx.moveTo(s * 0.24, s * 0.44);
      ctx.arc(s * 0.48, s * 0.34, s * 0.26, 0, Math.PI * 2);
      break;
    case 10: // Aquarius
      for (const oy of [-s * 0.24, s * 0.24]) {
        ctx.moveTo(-s * 0.76, oy + s * 0.14);
        ctx.lineTo(-s * 0.46, oy - s * 0.16);
        ctx.lineTo(-s * 0.16, oy + s * 0.14);
        ctx.lineTo(s * 0.16, oy - s * 0.16);
        ctx.lineTo(s * 0.46, oy + s * 0.14);
        ctx.lineTo(s * 0.76, oy - s * 0.16);
      }
      break;
    case 11: // Pisces
    default:
      ctx.moveTo(-s * 0.58, -s * 0.70);
      ctx.quadraticCurveTo(-s * 0.06, 0, -s * 0.58, s * 0.70);
      ctx.moveTo(s * 0.58, -s * 0.70);
      ctx.quadraticCurveTo(s * 0.06, 0, s * 0.58, s * 0.70);
      ctx.moveTo(-s * 0.74, 0);
      ctx.lineTo(s * 0.74, 0);
      break;
  }
  ctx.stroke();
}

export function drawPlanetGlyph(ctx, planetKey, s) {
  ctx.beginPath();
  switch (planetKey) {
    case 'sun':
      ctx.arc(0, 0, s * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.2, s * 0.16), 0, Math.PI * 2);
      ctx.fill();
      return;
    case 'moon':
      ctx.moveTo(s * 0.20, -s * 0.74);
      ctx.bezierCurveTo(-s * 0.64, -s * 0.58, -s * 0.64, s * 0.58, s * 0.20, s * 0.74);
      ctx.bezierCurveTo(-s * 0.16, s * 0.36, -s * 0.16, -s * 0.36, s * 0.20, -s * 0.74);
      ctx.closePath();
      break;
    case 'mercury':
      ctx.arc(0, -s * 0.10, s * 0.42, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.42, -s * 0.76);
      ctx.quadraticCurveTo(0, -s * 0.36, s * 0.42, -s * 0.76);
      ctx.moveTo(0, s * 0.32);
      ctx.lineTo(0, s * 0.86);
      ctx.moveTo(-s * 0.32, s * 0.60);
      ctx.lineTo(s * 0.32, s * 0.60);
      break;
    case 'venus':
      ctx.arc(0, -s * 0.22, s * 0.44, 0, Math.PI * 2);
      ctx.moveTo(0, s * 0.22);
      ctx.lineTo(0, s * 0.86);
      ctx.moveTo(-s * 0.34, s * 0.56);
      ctx.lineTo(s * 0.34, s * 0.56);
      break;
    case 'mars':
      ctx.arc(-s * 0.16, s * 0.18, s * 0.46, 0, Math.PI * 2);
      ctx.moveTo(s * 0.16, -s * 0.14);
      ctx.lineTo(s * 0.66, -s * 0.64);
      ctx.moveTo(s * 0.28, -s * 0.64);
      ctx.lineTo(s * 0.66, -s * 0.64);
      ctx.lineTo(s * 0.66, -s * 0.26);
      break;
    case 'jupiter':
      ctx.moveTo(-s * 0.50, -s * 0.38);
      ctx.bezierCurveTo(-s * 0.44, -s * 0.84, s * 0.16, -s * 0.82, s * 0.04, -s * 0.18);
      ctx.quadraticCurveTo(-s * 0.08, s * 0.26, -s * 0.52, s * 0.28);
      ctx.lineTo(s * 0.58, s * 0.28);
      ctx.moveTo(s * 0.26, -s * 0.52);
      ctx.lineTo(s * 0.26, s * 0.80);
      break;
    case 'saturn':
    default:
      ctx.moveTo(-s * 0.28, -s * 0.82);
      ctx.lineTo(-s * 0.28, s * 0.58);
      ctx.moveTo(-s * 0.62, -s * 0.48);
      ctx.lineTo(s * 0.06, -s * 0.48);
      ctx.moveTo(-s * 0.28, s * 0.08);
      ctx.bezierCurveTo(-s * 0.08, -s * 0.24, s * 0.36, -s * 0.20, s * 0.26, s * 0.28);
      ctx.quadraticCurveTo(s * 0.16, s * 0.68, s * 0.46, s * 0.72);
      break;
  }
  ctx.stroke();
}

/**
 * Draws a museum-grade 3-Ring Thai-Western Lahiri Zodiac & Thaksa Rotating Wheel
 * matching SATI's antique gold (#dfb86b / #f7df9d) aesthetic with pure vector glyphs.
 */
function drawThaiThaksaMandala(ctx, cx, cy, radius, rotation, alpha, orbGlow, breathPulse, portalOpen, lang = 'th') {
  if (alpha <= 0.004 || radius <= 4) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = clamp01(alpha);

  const goldStroke = 'rgba(229, 194, 115, 0.84)';
  const goldBright = 'rgba(247, 223, 157, 0.95)';
  const goldSoft = 'rgba(223, 184, 107, 0.40)';
  const labels = ZODIAC_LABELS[lang] || ZODIAC_LABELS.th;
  const lineBase = Math.max(0.95, Math.min(1.65, radius * 0.0062));

  // Outer celestial aura rings (breathing ripple waves)
  if (orbGlow > 0.05) {
    for (let rIdx = 0; rIdx < 2; rIdx++) {
      const ripple = (breathPulse + rIdx * 0.5) % 1;
      const rr = radius * (1.03 + ripple * 0.26 + portalOpen * 0.34);
      const ra = (1 - ripple) * 0.24 * orbGlow;
      if (ra > 0.005) {
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(247, 223, 157, ${ra.toFixed(3)})`;
        ctx.lineWidth = lineBase * 0.95;
        ctx.stroke();
      }
    }
  }

  // Ring 1-3: Clockwise 12-Sign Lahiri Zodiac + Vector Glyphs + Planetary Rulers
  ctx.save();
  ctx.rotate(rotation);

  // Subtle 36 outer compass ticks + 4 cardinal 4-point brand stars
  for (let tIdx = 0; tIdx < 36; tIdx++) {
    const a = (tIdx * Math.PI * 2) / 36;
    const isMajor = tIdx % 3 === 0;
    const rIn = radius * 1.005;
    const rOut = radius * (isMajor ? 1.045 : 1.028);
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * rIn, -Math.cos(a) * rIn);
    ctx.lineTo(Math.sin(a) * rOut, -Math.cos(a) * rOut);
    ctx.strokeStyle = isMajor ? goldStroke : goldSoft;
    ctx.lineWidth = isMajor ? lineBase : lineBase * 0.7;
    ctx.stroke();
  }
  for (let sIdx = 0; sIdx < 4; sIdx++) {
    const sa = (sIdx * Math.PI) / 2;
    drawFourPointStar(ctx, Math.sin(sa) * radius * 1.08, -Math.cos(sa) * radius * 1.08, Math.max(3.2, radius * 0.025), goldBright);
  }

  // Concentric framing rings
  const rings = [
    { r: 1.00, color: goldBright, lw: lineBase * 1.25 },
    { r: 0.84, color: goldStroke, lw: lineBase * 1.0 },
    { r: 0.58, color: goldStroke, lw: lineBase * 0.95 },
    { r: 0.37, color: goldBright, lw: lineBase * 1.05 }
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(0, 0, radius * ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.lw;
    ctx.stroke();
  }

  // 12 radial wedge dividers
  const step = Math.PI / 6;
  for (let i = 0; i < 12; i++) {
    const divA = i * step - step * 0.5;
    ctx.beginPath();
    ctx.moveTo(Math.sin(divA) * radius * 0.37, -Math.cos(divA) * radius * 0.37);
    ctx.lineTo(Math.sin(divA) * radius * 1.00, -Math.cos(divA) * radius * 1.00);
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = lineBase * 0.8;
    ctx.stroke();
  }

  // 12 zodiac wedge labels, vector zodiac glyphs, and planetary ruler glyphs
  const labelFontSize = Math.max(7.5, Math.min(13.5, radius * (lang === 'en' ? 0.052 : 0.064)));
  ctx.font = `600 ${labelFontSize.toFixed(1)}px "Kanit", "Sarabun", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < 12; i++) {
    const centerA = i * step;
    const isBottom = centerA > Math.PI * 0.5 && centerA < Math.PI * 1.5;

    // Outer localized zodiac name
    ctx.save();
    ctx.rotate(centerA);
    ctx.translate(0, -radius * 0.92);
    if (isBottom) ctx.rotate(Math.PI);
    ctx.fillStyle = goldBright;
    ctx.fillText(labels[i] || '', 0, 0);
    ctx.restore();

    // Middle pure-vector zodiac symbol
    ctx.save();
    ctx.rotate(centerA);
    ctx.translate(0, -radius * 0.71);
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = lineBase * 1.08;
    drawZodiacGlyph(ctx, i, radius * 0.072);
    ctx.restore();

    // Inner classical planetary ruler symbol
    ctx.save();
    ctx.rotate(centerA);
    ctx.translate(0, -radius * 0.475);
    ctx.strokeStyle = goldStroke;
    ctx.fillStyle = goldBright;
    ctx.lineWidth = lineBase * 0.95;
    drawPlanetGlyph(ctx, ZODIAC_RULERS[i], radius * 0.050);
    ctx.restore();
  }

  ctx.restore();

  // Ring 4: Counter-rotating Thai Thaksa 8-Direction Sanctum Ring
  ctx.save();
  ctx.rotate(-rotation * 0.65);

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = lineBase * 0.85;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.265, 0, Math.PI * 2);
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = lineBase * 0.9;
  ctx.stroke();

  const thaksaFontSize = Math.max(7.5, Math.min(12.5, radius * 0.052));
  ctx.font = `600 ${thaksaFontSize.toFixed(1)}px "Kanit", "Sarabun", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = goldBright;

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.rotate(a);
    ctx.fillText(THAKSA_NUMERALS[i], 0, -radius * 0.308);
    ctx.rotate(Math.PI / 8);
    const dm = Math.max(1.8, radius * 0.011);
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.308 - dm);
    ctx.lineTo(dm, -radius * 0.308);
    ctx.lineTo(0, -radius * 0.308 + dm);
    ctx.lineTo(-dm, -radius * 0.308);
    ctx.closePath();
    ctx.fillStyle = goldSoft;
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Center Warm Jupiter Breathing Core Glow + 16-Point Sunburst Emblem
  if (orbGlow > 0.02) {
    const coreR = radius * (0.24 + orbGlow * 0.08);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 1.9);
    grad.addColorStop(0, `rgba(255, 248, 224, ${(0.82 * orbGlow).toFixed(3)})`);
    grad.addColorStop(0.32, `rgba(247, 223, 157, ${(0.48 * orbGlow).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(223, 184, 107, ${(0.18 * orbGlow).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(223, 184, 107, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.9, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.save();
  ctx.rotate(-rotation * 0.35);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
  ctx.strokeStyle = goldBright;
  ctx.lineWidth = lineBase * 1.05;
  ctx.stroke();

  const rays = 16;
  ctx.beginPath();
  for (let i = 0; i < rays * 2; i++) {
    const a = (i * Math.PI) / rays;
    const rr = i % 2 === 0 ? radius * 0.215 : radius * 0.095;
    const px = Math.sin(a) * rr;
    const py = -Math.cos(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = goldBright;
  ctx.lineWidth = lineBase * 1.1;
  ctx.lineJoin = 'miter';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.055, 0, Math.PI * 2);
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = lineBase * 0.85;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function createRitualVeilController(options = {}) {
  const {
    canvas,
    overlayEl,
    badgeEl,
    textEl,
    getQualityMode = () => 'auto',
    getLang = () => 'th',
    getTexts = () => ({
      badge: 'จังหวะแห่งสติ',
      cues: [
        'สูดลมหายใจลึก... วางความกังวลลง',
        'ตั้งจิตให้มั่น... นึกถึงคำถามในใจ',
        'ผ่อนลมหายใจช้าๆ... เปิดรับพลังงานดีจากสำรับ'
      ]
    })
  } = options;

  const ctx = canvas ? canvas.getContext('2d', { alpha: true }) : null;
  let width = 1;
  let height = 1;
  let dpr = 1;

  let mode = 'ambient'; // 'ambient' | 'ritual' | 'resume' | 'hidden'
  let ambientContext = 'login'; // 'login' | 'ledger'
  let rafId = 0;
  let lastFrameTs = 0;
  let ambientTime = 0;
  let fadeInAlpha = 1;
  let isFadingIn = false;

  let ritualStartTs = 0;
  let ritualDurationMs = RITUAL_DURATION_MS;
  let ritualQuickResume = false;
  let ritualWarmupNotified = false;
  let ritualOnWarmup3D = null;
  let ritualRevealNotified = false;
  let ritualOnRevealStart = null;
  let ritualResolve = null;
  let ritualEntryFrom = null;
  let lastAmbientPose = null;
  let lastPhaseIndex = -1;
  let isDisposed = false;
  let targetParallaxX = 0;
  let targetParallaxY = 0;
  let currentParallaxX = 0;
  let currentParallaxY = 0;

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const onPointerMove = (e) => {
    if (isDisposed || mode !== 'ambient' || ambientContext !== 'login' || prefersReducedMotion()) return;
    if (e && e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    const vw = Math.max(1, window.innerWidth || 1280);
    const vh = Math.max(1, window.innerHeight || 720);
    const nx = ((e.clientX || vw * 0.5) / vw) * 2 - 1;
    const ny = ((e.clientY || vh * 0.5) / vh) * 2 - 1;
    targetParallaxX = Math.max(-1, Math.min(1, nx)) * 18;
    targetParallaxY = Math.max(-1, Math.min(1, ny)) * 12;
  };

  let embers = createEmbers(getQualityMode() === 'low' ? 18 : 42);

  function syncEmberCount() {
    const target = getQualityMode() === 'low' ? 18 : 42;
    if (embers.length !== target) {
      embers = createEmbers(target);
    }
  }

  function resize() {
    if (!canvas || !ctx || typeof window === 'undefined') return;
    const w = Math.max(1, window.innerWidth || 390);
    const h = Math.max(1, window.innerHeight || 844);
    const maxDpr = getQualityMode() === 'low' ? 1.0 : 1.75;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setCanvasVisible(visible) {
    if (!canvas) return;
    canvas.classList.toggle('hidden', !visible);
  }

  function setOverlayVisible(visible) {
    if (!overlayEl) return;
    overlayEl.classList.toggle('hidden', !visible);
  }

  function updateOverlayText(phaseIndex, portalOpen, elapsedMs = 0) {
    if (!overlayEl || !textEl) return;
    const pack = getTexts();
    if (badgeEl && pack?.badge) {
      badgeEl.textContent = pack.badge;
    }
    const cues = Array.isArray(pack?.cues) ? pack.cues : [];
    const nextText = cues[phaseIndex] || cues[0] || '';
    if (phaseIndex !== lastPhaseIndex) {
      lastPhaseIndex = phaseIndex;
      textEl.classList.add('ritual-cue-swap');
      textEl.textContent = nextText;
      // Trigger smooth reflow transition
      void textEl.offsetWidth;
      textEl.classList.remove('ritual-cue-swap');
    }
    // Fade meditation copy in gently after the pre-game screen fades out, then dissolve with the portal
    const fadeIn = easeInOutSine(clamp01((elapsedMs - 220) / 480));
    const fadeOut = portalOpen <= 0.15 ? 1 : Math.max(0, 1 - (portalOpen - 0.15) / 0.75);
    overlayEl.style.opacity = (fadeIn * fadeOut).toFixed(3);
  }

  function drawBackdrop(cx, cy, maxDim, warmPulse, dimFactor, veilOpacity, portalOpen) {
    ctx.save();
    ctx.globalAlpha = clamp01(veilOpacity * fadeInAlpha);

    // Rich deep sacred plum-burgundy base gradient
    const bg = ctx.createRadialGradient(cx, cy, maxDim * 0.04, cx, cy, maxDim * 0.92);
    bg.addColorStop(0, dimFactor > 0.5 ? '#26101e' : '#3a1426');
    bg.addColorStop(0.38, dimFactor > 0.5 ? '#1c0c19' : '#250f1f');
    bg.addColorStop(0.76, '#140b18');
    bg.addColorStop(1, '#0d0610');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Warm candlelight golden-crimson ambient halo behind center
    const haloR = Math.min(width, height) * (0.56 + warmPulse * 0.07);
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    const haloBoost = dimFactor > 0.5 ? 0.62 : 1.0;
    halo.addColorStop(0, `rgba(247, 223, 157, ${(0.22 * haloBoost * (0.9 + warmPulse * 0.18)).toFixed(3)})`);
    halo.addColorStop(0.35, `rgba(223, 184, 107, ${(0.12 * haloBoost).toFixed(3)})`);
    halo.addColorStop(0.68, `rgba(142, 27, 44, ${(0.14 * haloBoost).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(20, 11, 24, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);

    // Radial Portal Iris Dissolve (Frame 3): softly carves a warm luminous opening from center
    // revealing the live Three.js 3D sanctuary gliding forward behind the canvas!
    if (portalOpen > 0.002) {
      const diag = Math.hypot(width, height) * 0.68;
      const holeOuter = Math.max(12, portalOpen * diag * 1.15);
      const holeInner = Math.max(2, holeOuter * 0.52);

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const cut = ctx.createRadialGradient(cx, cy, holeInner * 0.35, cx, cy, holeOuter);
      cut.addColorStop(0, 'rgba(0, 0, 0, 1)');
      cut.addColorStop(0.62, `rgba(0, 0, 0, ${(0.92 * clamp01(portalOpen * 1.45)).toFixed(3)})`);
      cut.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cut;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Golden luminous mist rim framing the opening iris
      const rimAlpha = Math.sin(portalOpen * Math.PI) * 0.55;
      if (rimAlpha > 0.01) {
        const rimGrad = ctx.createRadialGradient(cx, cy, holeOuter * 0.48, cx, cy, holeOuter * 1.05);
        rimGrad.addColorStop(0, 'rgba(247, 223, 157, 0)');
        rimGrad.addColorStop(0.62, `rgba(247, 223, 157, ${(rimAlpha * 0.55).toFixed(3)})`);
        rimGrad.addColorStop(0.84, `rgba(223, 184, 107, ${(rimAlpha * 0.32).toFixed(3)})`);
        rimGrad.addColorStop(1, 'rgba(223, 184, 107, 0)');
        ctx.fillStyle = rimGrad;
        ctx.fillRect(0, 0, width, height);
      }
    }

    ctx.restore();
  }

  function drawEmbers(dt, reducedMotion, opacityMult, portalOpen, cx, cy) {
    if (opacityMult <= 0.01) return;
    ctx.save();
    for (let i = 0; i < embers.length; i++) {
      const p = embers[i];
      if (!reducedMotion) {
        p.y -= p.speedY * dt * (1 + portalOpen * 1.4);
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
      }
      const pxBase = (p.x + Math.sin(ambientTime * p.driftFreq + p.phase) * p.driftAmp) * width;
      const pyBase = p.y * height;

      // During portal dissolve, embers gently drift radially outward with the parting mist
      const dx = pxBase - cx;
      const dy = pyBase - cy;
      const px = pxBase + dx * portalOpen * 0.22;
      const py = pyBase + dy * portalOpen * 0.22;

      const twinkle = 0.65 + 0.35 * Math.sin(ambientTime * 2.2 + p.phase);
      const a = clamp01(p.alpha * twinkle * opacityMult * fadeInAlpha);
      if (a <= 0.01) continue;

      const r = p.r * (1 + portalOpen * 0.35);
      const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 3.2);
      if (p.warmth > 0.45) {
        glow.addColorStop(0, `rgba(255, 244, 206, ${a.toFixed(3)})`);
        glow.addColorStop(0.45, `rgba(247, 223, 157, ${(a * 0.48).toFixed(3)})`);
      } else {
        glow.addColorStop(0, `rgba(247, 212, 138, ${a.toFixed(3)})`);
        glow.addColorStop(0.45, `rgba(223, 168, 92, ${(a * 0.42).toFixed(3)})`);
      }
      glow.addColorStop(1, 'rgba(223, 184, 107, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderFrame(ts) {
    if (isDisposed || mode === 'hidden') {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    if (!ctx) return;
    if (typeof document !== 'undefined' && document.hidden) {
      lastFrameTs = ts;
      return;
    }

    const dt = lastFrameTs ? Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000)) : 0.016;
    lastFrameTs = ts;
    const reduced = prefersReducedMotion();
    ambientTime += reduced ? dt * 0.15 : dt;

    if (isFadingIn) {
      fadeInAlpha = Math.min(1, fadeInAlpha + dt / 0.42);
      if (fadeInAlpha >= 1) isFadingIn = false;
    }

    ctx.clearRect(0, 0, width, height);

    const minDim = Math.min(width, height);
    const maxDim = Math.max(width, height);
    const cx = width * 0.5;

    if (mode === 'ambient') {
      const pLerp = 1 - Math.exp(-5.0 * dt);
      const wantParallax = ambientContext === 'login' && !reduced;
      currentParallaxX += ((wantParallax ? targetParallaxX : 0) - currentParallaxX) * pLerp;
      currentParallaxY += ((wantParallax ? targetParallaxY : 0) - currentParallaxY) * pLerp;
      const wheelCx = cx + currentParallaxX;
      // On landing screen, position zodiac wheel softly behind the SATI title & upper-center space
      const cy = (ambientContext === 'login' ? height * 0.36 : height * 0.46) + currentParallaxY;
      const warmPulse = 0.5 + 0.5 * Math.sin(ambientTime * 1.15);
      const dimFactor = ambientContext === 'ledger' ? 0.85 : 0.15;

      drawBackdrop(wheelCx, cy, maxDim, warmPulse, dimFactor, 1, 0);

      const baseRadius = Math.min(278, Math.max(132, minDim * (ambientContext === 'login' ? 0.37 : 0.33)));
      const rot = ambientTime * 0.048;
      const mandalaAlpha = ambientContext === 'login' ? 0.46 + warmPulse * 0.08 : 0.24 + warmPulse * 0.05;
      const orbGlow = ambientContext === 'login' ? 0.34 + warmPulse * 0.10 : 0.18;

      lastAmbientPose = {
        cy,
        radius: baseRadius,
        mandalaAlpha: mandalaAlpha * fadeInAlpha,
        orbGlow,
        dimFactor
      };

      drawThaiThaksaMandala(ctx, wheelCx, cy, baseRadius, rot, mandalaAlpha * fadeInAlpha, orbGlow, (ambientTime * 0.16) % 1, 0, getLang());
      drawEmbers(dt, reduced, ambientContext === 'login' ? 0.88 : 0.52, 0, wheelCx, cy);
      return;
    }

    // Active ritual ('ritual' 5s or 'resume' 1.5s)
    const nowMs = typeof performance !== 'undefined' ? performance.now() : ts;
    const elapsedMs = Math.max(0, nowMs - ritualStartTs);
    const metrics = computeRitualRevealMetrics(elapsedMs, ritualDurationMs, ritualQuickResume);

    if (metrics.warmup3D && !ritualWarmupNotified) {
      ritualWarmupNotified = true;
      if (typeof ritualOnWarmup3D === 'function') {
        try {
          ritualOnWarmup3D();
        } catch {
          // non-blocking
        }
      }
    }

    if (metrics.revealStarted && !ritualRevealNotified) {
      ritualRevealNotified = true;
      if (typeof ritualOnRevealStart === 'function') {
        try {
          ritualOnRevealStart();
        } catch {
          // non-blocking
        }
      }
    }

    const targetCy = ritualQuickResume ? height * 0.5 : height * 0.40;
    const baseRadius = Math.min(195, Math.max(96, Math.min(width * 0.30, height * 0.22)));
    const targetPose = {
      cy: targetCy,
      radius: baseRadius * metrics.breathScale,
      mandalaAlpha: metrics.mandalaAlpha,
      orbGlow: metrics.orbGlow,
      dimFactor: 0.05
    };
    const blended = ritualEntryFrom
      ? lerpRitualEntry(ritualEntryFrom, targetPose, elapsedMs, ritualQuickResume ? 260 : 650)
      : targetPose;

    const warmPulse = 0.5 + 0.5 * Math.sin(metrics.progress * Math.PI);

    drawBackdrop(cx, blended.cy, maxDim, warmPulse, blended.dimFactor, metrics.veilOpacity, metrics.portalOpen);

    const rot = ambientTime * 0.11 + metrics.portalOpen * 0.38;

    drawThaiThaksaMandala(
      ctx,
      cx,
      blended.cy,
      blended.radius,
      rot,
      blended.mandalaAlpha,
      blended.orbGlow,
      (ambientTime * 0.32) % 1,
      metrics.portalOpen,
      getLang()
    );

    const emberOpacity = Math.max(0, 1 - metrics.portalOpen * 0.92);
    drawEmbers(dt, reduced, emberOpacity, metrics.portalOpen, cx, blended.cy);

    if (!ritualQuickResume) {
      updateOverlayText(metrics.phaseIndex, metrics.portalOpen, elapsedMs);
    }

    if (elapsedMs >= ritualDurationMs) {
      finishRitual();
    }
  }

  function finishRitual() {
    const resolve = ritualResolve;
    ritualResolve = null;
    ritualOnWarmup3D = null;
    ritualOnRevealStart = null;
    ritualEntryFrom = null;
    mode = 'hidden';
    setOverlayVisible(false);
    if (overlayEl) overlayEl.style.opacity = '1';
    setCanvasVisible(false);
    if (ctx) ctx.clearRect(0, 0, width, height);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (typeof resolve === 'function') resolve();
  }

  function ensureRunning() {
    if (isDisposed || mode === 'hidden') return;
    if (!rafId && typeof requestAnimationFrame === 'function') {
      lastFrameTs = 0;
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function showAmbient(context = 'login', { fadeIn = false } = {}) {
    if (isDisposed) return;
    syncEmberCount();
    ambientContext = context === 'ledger' ? 'ledger' : 'login';
    mode = 'ambient';
    if (fadeIn) {
      fadeInAlpha = 0.01;
      isFadingIn = true;
    } else {
      fadeInAlpha = 1;
      isFadingIn = false;
    }
    setOverlayVisible(false);
    setCanvasVisible(true);
    resize();
    ensureRunning();
  }

  function startRitual({ quickResume = false, durationMs, onWarmup3D, onRevealStart } = {}) {
    if (isDisposed) return Promise.resolve();
    syncEmberCount();
    const resolvedDuration = Number.isFinite(durationMs)
      ? Math.max(200, durationMs)
      : (quickResume ? RESUME_DURATION_MS : RITUAL_DURATION_MS);

    // If a previous ritual promise was somehow pending, settle it cleanly first
    if (typeof ritualResolve === 'function') {
      const prev = ritualResolve;
      ritualResolve = null;
      prev();
    }

    mode = quickResume ? 'resume' : 'ritual';
    ritualQuickResume = Boolean(quickResume);
    ritualDurationMs = resolvedDuration;
    ritualWarmupNotified = false;
    ritualOnWarmup3D = typeof onWarmup3D === 'function' ? onWarmup3D : null;
    ritualRevealNotified = false;
    ritualOnRevealStart = typeof onRevealStart === 'function' ? onRevealStart : null;
    ritualEntryFrom = lastAmbientPose ? { ...lastAmbientPose } : null;
    ritualStartTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    lastPhaseIndex = -1;
    fadeInAlpha = 1;
    isFadingIn = false;

    setCanvasVisible(true);
    resize();

    if (ritualQuickResume) {
      setOverlayVisible(false);
    } else {
      if (overlayEl) overlayEl.style.opacity = '0';
      setOverlayVisible(true);
      updateOverlayText(0, 0, 0);
    }

    ensureRunning();

    return new Promise((resolve) => {
      ritualResolve = resolve;
    });
  }

  function hideImmediate() {
    if (typeof ritualResolve === 'function') {
      const prev = ritualResolve;
      ritualResolve = null;
      prev();
    }
    mode = 'hidden';
    setOverlayVisible(false);
    setCanvasVisible(false);
    if (ctx) ctx.clearRect(0, 0, width, height);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function refreshTexts() {
    if (mode === 'ritual' && lastPhaseIndex >= 0) {
      const prevIdx = lastPhaseIndex;
      lastPhaseIndex = -1;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      updateOverlayText(prevIdx, 0, Math.max(0, nowMs - ritualStartTs));
    }
  }

  function dispose() {
    isDisposed = true;
    hideImmediate();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    resize();
  }

  return {
    showAmbient,
    startRitual,
    hideImmediate,
    refreshTexts,
    syncQuality: () => {
      syncEmberCount();
      resize();
    },
    getMode: () => mode,
    dispose
  };
}
