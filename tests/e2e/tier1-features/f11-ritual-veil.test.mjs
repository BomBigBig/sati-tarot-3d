import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RITUAL_DURATION_MS,
  RESUME_DURATION_MS,
  RITUAL_BREATH_PHASES,
  getRitualPhaseIndex,
  lerpRitualEntry,
  computeRitualRevealMetrics
} from '../../../src/scene/ritualVeilCanvas.js';
import { t } from '../../../src/i18n/translations.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../../..');

test('F11: Jupiter auspicious ritual constants and 3 breath phase windows', () => {
  assert.equal(RITUAL_DURATION_MS, 5000);
  assert.equal(RESUME_DURATION_MS, 1500);
  assert.equal(RITUAL_BREATH_PHASES.length, 3);

  assert.equal(getRitualPhaseIndex(0), 0);
  assert.equal(getRitualPhaseIndex(1999), 0);
  assert.equal(getRitualPhaseIndex(2000), 1);
  assert.equal(getRitualPhaseIndex(2999), 1);
  assert.equal(getRitualPhaseIndex(3000), 2);
  assert.equal(getRitualPhaseIndex(5000), 2);
});

test('F11: 5s ritual conceals 3D sanctuary during inhale/focus then smoothly dissolves portal', () => {
  const m0 = computeRitualRevealMetrics(0, 5000, false);
  const m2 = computeRitualRevealMetrics(2500, 5000, false);
  const m3 = computeRitualRevealMetrics(3100, 5000, false);
  const m4 = computeRitualRevealMetrics(4200, 5000, false);
  const m5 = computeRitualRevealMetrics(5000, 5000, false);

  // Fully opaque veil throughout meditation before reveal starts (~3.3s)
  assert.equal(m0.portalOpen, 0);
  assert.equal(m0.veilOpacity, 1);
  assert.equal(m2.portalOpen, 0);
  assert.equal(m2.veilOpacity, 1);
  assert.equal(m3.portalOpen, 0);
  assert.equal(m3.revealStarted, false);

  // Breath expands from start to focus peak
  assert.ok(m2.breathScale > m0.breathScale, 'Breath scale should expand during inhale/focus');
  assert.ok(m2.orbGlow > m0.orbGlow, 'Jupiter core glow should intensify at focus peak');

  // Mid-reveal smooth portal dissolve
  assert.equal(m4.revealStarted, true);
  assert.ok(m4.portalOpen > 0.2 && m4.portalOpen < 0.95, 'Portal should be partially open at 4.2s');
  assert.ok(m4.veilOpacity > 0 && m4.veilOpacity < 1, 'Veil should fade smoothly at 4.2s');

  // Fully dissolved at 5.0s
  assert.equal(m5.portalOpen, 1);
  assert.equal(m5.veilOpacity, 0);

  // 3D GPU warmup fires ahead of portal dissolve (at ~2.8s vs 3.3s)
  assert.equal(m2.warmup3D, false);
  assert.equal(computeRitualRevealMetrics(2850, 5000, false).warmup3D, true);
});

test('F11: lerpRitualEntry blends smoothly from ambient pose with zero jump at t=0', () => {
  const from = { cy: 400, radius: 140, mandalaAlpha: 0.24, orbGlow: 0.18, dimFactor: 0.85 };
  const to = { cy: 320, radius: 180, mandalaAlpha: 0.90, orbGlow: 0.80, dimFactor: 0.05 };
  const at0 = lerpRitualEntry(from, to, 0, 650);
  const atMid = lerpRitualEntry(from, to, 325, 650);
  const atEnd = lerpRitualEntry(from, to, 650, 650);

  assert.deepEqual(at0, from);
  assert.ok(atMid.cy < from.cy && atMid.cy > to.cy);
  assert.ok(atMid.mandalaAlpha > from.mandalaAlpha && atMid.mandalaAlpha < to.mandalaAlpha);
  assert.deepEqual(atEnd, to);
});

test('F11: Quick resume (1.5s) opens smoothly without meditation hold', () => {
  const start = computeRitualRevealMetrics(0, 1500, true);
  const mid = computeRitualRevealMetrics(800, 1500, true);
  const end = computeRitualRevealMetrics(1500, 1500, true);

  assert.equal(start.portalOpen, 0);
  assert.equal(mid.revealStarted, true);
  assert.ok(mid.portalOpen > 0.2 && mid.portalOpen < 0.95);
  assert.equal(end.portalOpen, 1);
  assert.equal(end.veilOpacity, 0);
});

test('F11: Ritual i18n keys exist across th/en/zh with zero emojis and zero AI words', () => {
  const keys = ['ritualBadge', 'ritualCueInhale', 'ritualCueFocus', 'ritualCueExhale'];
  const emojiRegex = /\p{Extended_Pictographic}/u;
  for (const lang of ['th', 'en', 'zh']) {
    for (const key of keys) {
      const val = t(lang, key);
      assert.equal(typeof val, 'string');
      assert.ok(val.trim().length >= 4, `${lang}.${key} should be non-empty`);
      assert.equal(/ดาวพฤหัสบดี|Jupiter|木星/i.test(val), false, `${lang}.${key} must not include Jupiter/planet text`);
      assert.equal(emojiRegex.test(val), false, `${lang}.${key} must not contain emojis`);
      assert.equal(/\bAI\b|บอท/i.test(val), false, `${lang}.${key} must not contain AI/bot copy`);
    }
  }
});

test('F11: index.html includes ritual veil canvas and no-skip meditation overlay', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="sati-ritual-veil"'), 'Must render #sati-ritual-veil canvas');
  assert.ok(html.includes('id="screen-ritual-meditation"'), 'Must render #screen-ritual-meditation overlay');
  const overlayMatch = html.match(/<section id="screen-ritual-meditation"[\s\S]*?<\/section>/);
  assert.ok(overlayMatch, 'Should match #screen-ritual-meditation section');
  assert.equal(/<button/i.test(overlayMatch[0]), false, 'Meditation overlay must NOT contain any skip button');
  assert.ok(html.includes('id="btn-pregame-mute"'), 'Must render synced pre-game sound toggle');
  assert.ok(html.includes('.sati-screen-fade-out'), 'Must define smooth pre-game screen fade-out class');
});
