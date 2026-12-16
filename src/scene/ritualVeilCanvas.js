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

/**
 * Draws a high-craft procedural 8-direction Thai Thaksa Kanok-Lotus Mandala
 * matching SATI's antique gold (#dfb86b / #f7df9d) aesthetic.
 */
function drawThaiThaksaMandala(ctx, cx, cy, radius, rotation, alpha, orbGlow, breathPulse, portalOpen) {
  if (alpha <= 0.004 || radius <= 4) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = clamp01(alpha);

  const goldStroke = 'rgba(229, 194, 115, 0.88)';
  const goldBright = 'rgba(247, 223, 157, 0.96)';
  const goldSoft = 'rgba(223, 184, 107, 0.42)';

  // Outer celestial aura rings (breathing ripple waves)
  if (orbGlow > 0.05) {
    for (let rIdx = 0; rIdx < 2; rIdx++) {
      const ripple = (breathPulse + rIdx * 0.5) % 1;
      const rr = radius * (1.02 + ripple * 0.28 + portalOpen * 0.35);
      const ra = (1 - ripple) * 0.26 * orbGlow;
      if (ra > 0.005) {
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(247, 223, 157, ${ra.toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }
  }

  // Layer 1: Outer rotating ring with 8 cardinal/intercardinal Thai Thaksa star rays + dotted orbit
  ctx.save();
  ctx.rotate(rotation);

  // Dotted celestial circumference
  ctx.beginPath();
  ctx.setLineDash([1.5, 6.5]);
  ctx.arc(0, 0, radius * 1.07, 0, Math.PI * 2);
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.setLineDash([]);

  // Twin antique-gold framing rings
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.98, 0, Math.PI * 2);
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.91, 0, Math.PI * 2);
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 8-direction Thaksa outer kanok-lotus spires (ทิศทั้ง 8 แห่งทักษา)
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    ctx.save();
    ctx.rotate(angle);

    // Subtle directional meridian ray
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.98);
    ctx.lineTo(0, -radius * 1.19);
    ctx.strokeStyle = i % 2 === 0 ? goldBright : goldSoft;
    ctx.lineWidth = i % 2 === 0 ? 1.2 : 0.85;
    ctx.stroke();

    // Small sacred star dot at tip
    ctx.beginPath();
    ctx.arc(0, -radius * 1.22, i % 2 === 0 ? 2.1 : 1.4, 0, Math.PI * 2);
    ctx.fillStyle = goldBright;
    ctx.fill();

    // Thai pointed lotus-kanok petal pointing outward
    const baseR = radius * 0.64;
    const tipR = radius * 1.05;
    const w = radius * 0.16;
    ctx.beginPath();
    ctx.moveTo(0, -tipR);
    ctx.bezierCurveTo(w * 0.45, -radius * 0.90, w * 1.05, -radius * 0.78, w * 0.78, -baseR);
    ctx.quadraticCurveTo(0, -radius * 0.71, -w * 0.78, -baseR);
    ctx.bezierCurveTo(-w * 1.05, -radius * 0.78, -w * 0.45, -radius * 0.90, 0, -tipR);
    ctx.strokeStyle = goldBright;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Inner nested kanok flame line inside each petal
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.96);
    ctx.bezierCurveTo(w * 0.28, -radius * 0.85, w * 0.56, -radius * 0.76, w * 0.36, -radius * 0.68);
    ctx.quadraticCurveTo(0, -radius * 0.73, -w * 0.36, -radius * 0.68);
    ctx.bezierCurveTo(-w * 0.56, -radius * 0.76, -w * 0.28, -radius * 0.85, 0, -radius * 0.96);
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.restore();
  }

  // 8 secondary interleaved lotus petals (offset by 22.5 deg)
  for (let i = 0; i < 8; i++) {
    const angle = ((i + 0.5) * Math.PI) / 4;
    ctx.save();
    ctx.rotate(angle);
    const w = radius * 0.125;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.91);
    ctx.quadraticCurveTo(w, -radius * 0.78, w * 0.62, -radius * 0.64);
    ctx.quadraticCurveTo(0, -radius * 0.69, -w * 0.62, -radius * 0.64);
    ctx.quadraticCurveTo(-w, -radius * 0.78, 0, -radius * 0.91);
    ctx.strokeStyle = goldSoft;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Tiny diamond accent in the secondary petal
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.82);
    ctx.lineTo(3.2, -radius * 0.77);
    ctx.lineTo(0, -radius * 0.72);
    ctx.lineTo(-3.2, -radius * 0.77);
    ctx.closePath();
    ctx.strokeStyle = goldStroke;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // Layer 2: Counter-rotating inner lotus sanctum ring
  ctx.save();
  ctx.rotate(-rotation * 0.72);

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = goldStroke;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
  ctx.strokeStyle = goldSoft;
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // 16 fine inner lotus petals around the breath core
  for (let i = 0; i < 16; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 8);
    const pw = radius * 0.068;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.54);
    ctx.quadraticCurveTo(pw, -radius * 0.43, pw * 0.65, -radius * 0.31);
    ctx.quadraticCurveTo(0, -radius * 0.34, -pw * 0.65, -radius * 0.31);
    ctx.quadraticCurveTo(-pw, -radius * 0.43, 0, -radius * 0.54);
    ctx.strokeStyle = i % 2 === 0 ? goldStroke : goldSoft;
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.restore();
  }

  // Innermost sacred gold halo ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.29, 0, Math.PI * 2);
  ctx.strokeStyle = goldBright;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.restore();

  // Layer 3: Warm Jupiter Breathing Core Orb (fades gracefully as the portal opens)
  if (orbGlow > 0.02) {
    const coreR = radius * (0.27 + orbGlow * 0.08);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 1.85);
    grad.addColorStop(0, `rgba(255, 248, 224, ${(0.92 * orbGlow).toFixed(3)})`);
    grad.addColorStop(0.32, `rgba(247, 223, 157, ${(0.62 * orbGlow).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(223, 184, 107, ${(0.24 * orbGlow).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(223, 184, 107, 0)');
    ctx.beginPath();
    ctx.arc(0, 0, coreR * 1.85, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  ctx.restore();
}

export function createRitualVeilController(options = {}) {
  const {
    canvas,
    overlayEl,
    badgeEl,
    textEl,
    getQualityMode = () => 'auto',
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

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
      // On landing screen, position mandala softly behind the SATI title & upper-center space
      const cy = ambientContext === 'login' ? height * 0.36 : height * 0.46;
      const warmPulse = 0.5 + 0.5 * Math.sin(ambientTime * 1.15);
      const dimFactor = ambientContext === 'ledger' ? 0.85 : 0.15;

      drawBackdrop(cx, cy, maxDim, warmPulse, dimFactor, 1, 0);

      const baseRadius = Math.min(255, Math.max(122, minDim * (ambientContext === 'login' ? 0.35 : 0.32)));
      const rot = ambientTime * 0.055;
      const mandalaAlpha = ambientContext === 'login' ? 0.44 + warmPulse * 0.08 : 0.24 + warmPulse * 0.05;
      const orbGlow = ambientContext === 'login' ? 0.36 + warmPulse * 0.12 : 0.18;

      lastAmbientPose = {
        cy,
        radius: baseRadius,
        mandalaAlpha: mandalaAlpha * fadeInAlpha,
        orbGlow,
        dimFactor
      };

      drawThaiThaksaMandala(ctx, cx, cy, baseRadius, rot, mandalaAlpha * fadeInAlpha, orbGlow, (ambientTime * 0.16) % 1, 0);
      drawEmbers(dt, reduced, ambientContext === 'login' ? 0.88 : 0.52, 0, cx, cy);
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
      metrics.portalOpen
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
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', resize, { passive: true });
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
