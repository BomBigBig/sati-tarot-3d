import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computeThaiSiderealLagna,
  computeSiderealPlanetaryTransits
} from '../../../src/engine/divinationScience.js';
import {
  computeNatalProfile,
  buildNatalDrawerInsight
} from '../../../src/engine/satiBrain.js';
import {
  CREDIT_COSTS,
  CREDIT_PACKS,
  CREDIT_VOLUME_TIERS,
  SUBSCRIPTION_PLANS,
  applyCustomTopUp,
  applyMonthlyFreeReset,
  applySubscriptionPlan,
  applyTopUpPack,
  calculateCustomCreditPrice,
  canAffordSpread,
  deductCreditsForSpread,
  getDefaultBillingAccount,
  isSubscriptionActive,
  resolveReadingTier
} from '../../../src/engine/billingConfig.js';
import { SATI_ARTICLES } from '../../../src/data/satiArticles.js';
import { hydrateDeckCards } from '../../../src/data/tarot78.js';
import {
  FAST_GEMINI_MODEL_ORDER,
  GEMINI_MODEL_ORDER,
  buildSatiPromptBundle,
  createSatiExpressApp,
  getCandidateGeminiModels,
  hashPasswordScrypt,
  isGmailAddress,
  resetAuthRateLimitForTest,
  verifyPasswordScrypt
} from '../../../backend/geminiProxyServer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const EMOJI_RE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}|\u20E3|\uFE0F/u;
const USER_COPY_BAN_RE = /\b(?:AI|Artificial\s+Intelligence|Gemini|ChatGPT|chatbot)\b|ปัญญาประดิษฐ์|เอไอ|ค่า\s*API|เซิร์ฟเวอร์|server|服务器/i;
const HYPE_CLAIM_RE = /(?:รวยพันล้าน|แม่น\s*100%|แม่นแน่นอน|เก่งที่สุดในโลก|พร้อมใช้งาน\s*100%)/u;

function makeSpread10Cards() {
  return hydrateDeckCards([
    { name: 'The Chariot' },
    { name: 'Two of Swords', reversed: true },
    { name: 'The Fool' },
    { name: 'Wheel of Fortune' },
    { name: 'Three of Pentacles' },
    { name: 'Ace of Pentacles' },
    { name: 'Queen of Cups' },
    { name: 'Ten of Wands', reversed: true },
    { name: 'The Magician' },
    { name: 'The Sun' }
  ]);
}

test('SC-17-01: Optional birth time unlocks authentic Thai Lahiri Lagna, 06:00 cutoff, drawer badge & prompt line', () => {
  const bomLagna = computeThaiSiderealLagna({ birthDate: '1996-06-25', birthTime: '10:00' }, { lang: 'th' });
  assert.equal(bomLagna.available, true);
  assert.equal(bomLagna.sign.key, 'leo');
  assert.equal(bomLagna.lordPlanetKey, 'sun');
  assert.equal(bomLagna.beforeDawnCutoff, false);
  assert.ok(bomLagna.summaryLabel.includes('สิงห์'));

  const preDawn = computeThaiSiderealLagna({ birthDate: '1996-06-27', birthTime: '04:30' }, { lang: 'th' });
  assert.equal(preDawn.available, true);
  assert.equal(preDawn.beforeDawnCutoff, true);
  assert.equal(preDawn.sign.key, 'taurus');
  assert.equal(preDawn.lordPlanetKey, 'venus');
  const preDawnProfile = computeNatalProfile({ birthDate: '1996-06-27', birthTime: '04:30', nickname: 'Test' }, '2026-12-20');
  assert.equal(preDawnProfile.dayName, 'วันราหู');

  // Never fabricate Lagna when clock time is absent or keyword-only
  assert.equal(computeThaiSiderealLagna({ birthDate: '1996-06-25', birthTime: '' }).available, false);
  assert.equal(computeThaiSiderealLagna({ birthDate: '1996-06-26', birthTime: 'night' }).available, false);

  // Transits preserve birthSunSign/relativeHouse while adding birthLagna/lagnaHouse
  const trWith = computeSiderealPlanetaryTransits({ birthDate: '1996-06-25', birthTime: '10:00' }, '2026-12-20', { lang: 'th' });
  assert.ok(trWith.birthSunSign);
  assert.ok(trWith.transits.jupiter.relativeHouse >= 1 && trWith.transits.jupiter.relativeHouse <= 12);
  assert.ok(trWith.birthLagna?.available);
  assert.ok(trWith.transits.jupiter.lagnaHouse >= 1 && trWith.transits.jupiter.lagnaHouse <= 12);

  const trWithout = computeSiderealPlanetaryTransits({ birthDate: '1996-06-25', birthTime: '' }, '2026-12-20', { lang: 'th' });
  assert.ok(trWithout.birthSunSign);
  assert.equal(trWithout.birthLagna, undefined);
  assert.equal(trWithout.transits.jupiter.lagnaHouse, undefined);

  // Natal Drawer badges include Lagna across th/en/zh when birthTime is provided, omit when empty
  const cards10 = makeSpread10Cards();
  const userWith = computeNatalProfile({ nickname: 'บอม', birthDate: '1996-06-25', birthTime: '10:00' }, '2026-12-20');
  for (const lang of ['th', 'en', 'zh']) {
    const insight = buildNatalDrawerInsight(userWith, cards10, lang, { referenceDate: '2026-12-20' });
    const joined = insight.overview.profileBadges.join(' | ');
    if (lang === 'th') assert.ok(joined.includes('ลัคนาสิงห์'), `Missing TH Lagna badge: ${joined}`);
    if (lang === 'en') assert.ok(/Lagna\s+Leo/i.test(joined), `Missing EN Lagna badge: ${joined}`);
    if (lang === 'zh') assert.ok(joined.includes('命宫狮子宫'), `Missing ZH Lagna badge: ${joined}`);
  }
  const userWithout = computeNatalProfile({ nickname: 'บอม', birthDate: '1996-06-25', birthTime: '' }, '2026-12-20');
  const insightNoTime = buildNatalDrawerInsight(userWithout, cards10, 'th', { referenceDate: '2026-12-20' });
  assert.equal(insightNoTime.overview.profileBadges.join(' | ').includes('ลัคนา'), false);

  // Prompt bundle includes Lagna line only when exact birth time exists
  const bundleWith = buildSatiPromptBundle({
    lang: 'th',
    question: 'ช่วงนี้งานเป็นยังไงบ้าง',
    userProfile: userWith,
    cards: cards10.slice(0, 3),
    referenceDate: '2026-12-20'
  });
  assert.ok(String(bundleWith.userContext || '').includes('ลัคนากำเนิด'));

  const bundleWithout = buildSatiPromptBundle({
    lang: 'th',
    question: 'ช่วงนี้งานเป็นยังไงบ้าง',
    userProfile: userWithout,
    cards: cards10.slice(0, 3),
    referenceDate: '2026-12-20'
  });
  assert.equal(String(bundleWithout.userContext || '').includes('ลัคนากำเนิด'), false);
});

test('SC-17-02: Feature-flagged billing engine (OFF default vs ON/Preview), volume pricing, monthly reset, tier routing & Express endpoints', async () => {
  // Default OFF = 100% free beta
  let acct = getDefaultBillingAccount();
  assert.equal(acct.credits, 10);
  assert.equal(CREDIT_COSTS.natal10Initial, 0);
  assert.equal(CREDIT_COSTS.spread1, 1);
  assert.equal(CREDIT_COSTS.spread3, 3);
  assert.equal(CREDIT_COSTS.spread10, 10);
  assert.equal(CREDIT_COSTS.expand1, 1);
  assert.equal(CREDIT_COSTS.expand3, 3);
  assert.equal(CREDIT_COSTS.followUp, 1);
  assert.equal(CREDIT_VOLUME_TIERS.length, 4);
  assert.equal(SUBSCRIPTION_PLANS.length, 4);
  assert.deepEqual(
    SUBSCRIPTION_PLANS.map((p) => [p.id, p.priceTHB, p.durationDays]),
    [
      ['sub_monthly', 299, 30],
      ['sub_quarterly', 799, 90],
      ['sub_semiannual', 1399, 180],
      ['sub_yearly', 2499, 365]
    ]
  );

  // Volume pricing calculator across all 4 tiers
  for (const [qty, unit, total, pct] of [
    [1, 9, 9, 0],
    [9, 9, 81, 0],
    [10, 8, 80, 11],
    [29, 8, 232, 11],
    [30, 7, 210, 22],
    [59, 7, 413, 22],
    [60, 6, 360, 33],
    [100, 6, 600, 33]
  ]) {
    const q = calculateCustomCreditPrice(qty);
    assert.equal(q.credits, qty);
    assert.equal(q.unitPriceTHB, unit);
    assert.equal(q.totalTHB, total);
    assert.equal(q.discountPercent, pct);
  }

  assert.equal(canAffordSpread(acct, 'spread10', { enabled: false }).allowed, true);
  assert.equal(canAffordSpread(acct, 'spread10', { enabled: false }).cost, 0);
  assert.equal(deductCreditsForSpread(acct, 'spread10', { enabled: false }).credits, 10);

  // Initial 10-card natal is free even when monetization is ON
  assert.equal(canAffordSpread(acct, 'natal10Initial', { enabled: true }).cost, 0);
  assert.equal(deductCreditsForSpread(acct, 'natal10Initial', { enabled: true }).credits, 10);

  // Enabled billing deductions: spread3 (3), expand1 (1), followUp (1)
  acct = deductCreditsForSpread(acct, 'spread3', { enabled: true });
  assert.equal(acct.credits, 7);
  acct = deductCreditsForSpread(acct, 'expand1', { enabled: true });
  assert.equal(acct.credits, 6);
  acct = deductCreditsForSpread(acct, 'followUp', { enabled: true });
  assert.equal(acct.credits, 5);
  assert.equal(resolveReadingTier(acct, { enabled: true }), 'standard');

  const blocked10 = canAffordSpread(acct, 'spread10', { enabled: true });
  assert.equal(blocked10.allowed, false);
  assert.equal(blocked10.reason, 'INSUFFICIENT_CREDITS');
  assert.equal(blocked10.shortfall, 5);

  acct = applyCustomTopUp(acct, 12);
  assert.equal(acct.credits, 17);
  assert.equal(acct.history[0].priceTHB, 96);
  assert.equal(acct.history[0].unitPriceTHB, 8);
  acct = applyTopUpPack(acct, CREDIT_PACKS[0].id);
  assert.equal(acct.credits, 27);
  acct = deductCreditsForSpread(acct, 'spread10', { enabled: true });
  assert.equal(acct.credits, 17);

  // Monthly free reset floor: 0 -> 1 once per month, never stacks >= 1, skips subscribers
  const decNow = Date.parse('2026-12-20T00:00:00Z');
  const janNow = Date.parse('2027-01-05T00:00:00Z');
  const zeroAcct = { ...getDefaultBillingAccount(), credits: 0 };
  const reset1 = applyMonthlyFreeReset(zeroAcct, decNow);
  assert.equal(reset1.granted, 1);
  assert.equal(reset1.billing.credits, 1);
  const resetSameMonth = applyMonthlyFreeReset({ ...reset1.billing, credits: 0 }, decNow + 3600 * 1000);
  assert.equal(resetSameMonth.granted, 0);
  assert.equal(resetSameMonth.billing.credits, 0);
  const resetNextMonth = applyMonthlyFreeReset({ ...reset1.billing, credits: 0 }, janNow);
  assert.equal(resetNextMonth.granted, 1);
  assert.equal(resetNextMonth.billing.credits, 1);
  const noStack = applyMonthlyFreeReset({ ...getDefaultBillingAccount(), credits: 1 }, janNow);
  assert.equal(noStack.granted, 0);

  // Active subscription unlocks unlimited credits + highest tier
  const now = Date.parse('2026-12-20T00:00:00Z');
  acct = applySubscriptionPlan(acct, 'sub_semiannual', now);
  assert.equal(isSubscriptionActive(acct, now + 1000), true);
  assert.equal(resolveReadingTier(acct, { enabled: true, now: now + 1000 }), 'highest');
  assert.equal(applyMonthlyFreeReset({ ...acct, credits: 0 }, now + 1000).granted, 0);
  const subCheck = canAffordSpread(acct, 'spread10', { enabled: true, now: now + 1000 });
  assert.equal(subCheck.allowed, true);
  assert.equal(subCheck.unlimited, true);
  assert.equal(subCheck.cost, 0);
  assert.equal(deductCreditsForSpread(acct, 'spread10', { enabled: true, now: now + 1000 }).credits, 17);
  assert.equal(resolveReadingTier(getDefaultBillingAccount(), { enabled: false }), 'highest');

  // Reading tier model routing
  assert.equal(getCandidateGeminiModels({ readingTier: 'standard' })[0], FAST_GEMINI_MODEL_ORDER[0]);
  assert.equal(getCandidateGeminiModels({ readingTier: 'highest' })[0], GEMINI_MODEL_ORDER[0]);

  // Express endpoints with isolated temp DB
  const tmpDir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'sati-sc17-bill-'));
  const appLocal = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'users.json'),
    feedbackDbFile: path.join(tmpDir, 'fb.json'),
    analyticsDbFile: path.join(tmpDir, 'an.json'),
    allowBillingPreview: true,
    serveStatic: false
  });
  const appProd = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'users_prod.json'),
    feedbackDbFile: path.join(tmpDir, 'fb_prod.json'),
    analyticsDbFile: path.join(tmpDir, 'an_prod.json'),
    allowBillingPreview: false,
    serveStatic: false
  });

  const srvLocal = await new Promise((resolve) => {
    const s = appLocal.listen(0, '127.0.0.1', () => resolve(s));
  });
  const srvProd = await new Promise((resolve) => {
    const s = appProd.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const baseLocal = `http://127.0.0.1:${srvLocal.address().port}`;
    const baseProd = `http://127.0.0.1:${srvProd.address().port}`;

    const cfgRes = await fetch(`${baseLocal}/api/sati/billing/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.equal(cfg.enabled, false);
    assert.equal(cfg.previewAllowed, true);
    assert.equal(cfg.baseCreditPriceTHB, 9);
    assert.equal(cfg.monthlyFreeResetFloor, 1);
    assert.equal(cfg.volumeTiers.length, 4);
    assert.equal(cfg.creditPacks.length, 3);
    assert.equal(cfg.subscriptionPlans.length, 4);

    const customRes = await fetch(`${baseLocal}/api/sati/billing/preview-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tester@sati.local', action: 'topup_custom', credits: 12 })
    });
    assert.equal(customRes.status, 200);
    const customJson = await customRes.json();
    assert.equal(customJson.billing.credits, 22);
    assert.equal(customJson.billing.history[0].priceTHB, 96);

    const topRes = await fetch(`${baseLocal}/api/sati/billing/preview-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tester@sati.local', action: 'topup', packId: 'pack_mini' })
    });
    assert.equal(topRes.status, 200);
    const topJson = await topRes.json();
    assert.equal(topJson.billing.credits, 32);

    const subRes = await fetch(`${baseLocal}/api/sati/billing/preview-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tester@sati.local', action: 'subscribe', planId: 'sub_semiannual' })
    });
    assert.equal(subRes.status, 200);
    assert.equal((await subRes.json()).billing.subscriptionPlan, 'sub_semiannual');

    const prodBlocked = await fetch(`${baseProd}/api/sati/billing/preview-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tester@sati.local', action: 'topup_custom', credits: 12 })
    });
    assert.equal(prodBlocked.status, 403);
  } finally {
    await new Promise((r) => srvLocal.close(r));
    await new Promise((r) => srvProd.close(r));
    fsSync.rmSync(tmpDir, { recursive: true, force: true });
  }

  // DOM, i18n, zero-emoji, zero-AI/API/server copy & Tailwind v3 opacity audit
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const translations = await import('../../../src/i18n/translations.js');
  for (const id of ['portal-credit-stepper', 'portal-credit-rules', 'btn-portal-credit-dec', 'btn-portal-credit-inc', 'input-portal-credit-qty']) {
    assert.ok(html.includes(`id="${id}"`), `Missing billing DOM hook #${id}`);
  }
  for (const lockedId of ['btn-pricing-credit-cta', 'btn-pricing-sub-cta', 'btn-profile-open-billing', 'btn-portal-credit-dec', 'btn-portal-credit-inc', 'input-portal-credit-qty']) {
    const tag = html.match(new RegExp(`<(?:button|input)[^>]*id="${lockedId}"[^>]*>`));
    assert.ok(tag && /\bdisabled\b/.test(tag[0]), `Showcase billing control #${lockedId} must default to disabled`);
  }
  assert.ok(/function openBillingModal\([\s\S]*?if \(!getEffectiveBillingEnabled\(\)\) return;/.test(mainJs), 'openBillingModal must block opening when monetization is disabled');
  for (const planId of ['sub_monthly', 'sub_quarterly', 'sub_semiannual', 'sub_yearly']) {
    assert.ok(html.includes(`data-sub-plan="${planId}"`), `Missing subscription card ${planId}`);
  }
  for (const lang of ['th', 'en', 'zh']) {
    for (const key of [
      'pricingFreeF1', 'pricingFreeF2', 'pricingFreeF3', 'pricingFreeF4',
      'pricingCreditBadge', 'pricingCreditSubNudge', 'pricingRulesTitle',
      'pricingRuleNatalFree', 'pricingRuleChat', 'pricingSubSectionTitle',
      'pricingSubMonthlyFit', 'pricingSubQuarterlyFit', 'pricingSubSemiannualFit', 'pricingSubYearlyFit',
      'pricingSubBenefit1', 'pricingSubBenefit4', 'subSemiannualLabel', 'billingCustomDesc', 'billingMonthlyResetNote',
      'profileBillingOpenModalBtnBeta'
    ]) {
      const val = translations.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned AI/API/server term leaked in ${lang}.${key}`);
    }
  }
  const badOpacityRe = /(?:border|bg|text|divide|ring|from|via|to|decoration)-\[[^\]]+\]\/(\d+)\b/g;
  for (const [label, src] of [['index.html', html], ['src/main.js', mainJs]]) {
    const invalid = [...new Set([...src.matchAll(badOpacityRe)].filter((m) => Number(m[1]) % 5 !== 0).map((m) => m[0]))];
    assert.deepEqual(invalid, [], `Invalid non-5%-step Tailwind v3 opacity utilities in ${label}: ${invalid.join(', ')}`);
  }
});

test('SC-17-03: Google OAuth adapter config, verified ID token flow, and preview guard', async () => {
  const tmpDir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'sati-sc17-auth-'));
  const appUnset = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'u1.json'),
    feedbackDbFile: path.join(tmpDir, 'f1.json'),
    analyticsDbFile: path.join(tmpDir, 'a1.json'),
    googleClientId: '',
    allowAuthPreview: true,
    serveStatic: false
  });
  const appConfigured = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'u2.json'),
    feedbackDbFile: path.join(tmpDir, 'f2.json'),
    analyticsDbFile: path.join(tmpDir, 'a2.json'),
    googleClientId: 'test-client-id.apps.googleusercontent.com',
    allowAuthPreview: false,
    verifyGoogleToken: async (cred) => {
      if (cred === 'valid-token') {
        return { ok: true, email: 'bom@gmail.com', name: 'Bom', picture: '' };
      }
      return { ok: false, error: 'INVALID_GOOGLE_TOKEN' };
    },
    serveStatic: false
  });

  const s1 = await new Promise((r) => { const s = appUnset.listen(0, '127.0.0.1', () => r(s)); });
  const s2 = await new Promise((r) => { const s = appConfigured.listen(0, '127.0.0.1', () => r(s)); });

  try {
    const b1 = `http://127.0.0.1:${s1.address().port}`;
    const b2 = `http://127.0.0.1:${s2.address().port}`;

    const c1 = await (await fetch(`${b1}/api/sati/auth/config`)).json();
    assert.equal(c1.googleEnabled, false);
    assert.equal(c1.previewAllowed, true);
    assert.equal(c1.authRequired, true);

    const nonGmailPrev = await fetch(`${b1}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previewMode: true, email: 'user@yahoo.com', name: 'Other' })
    });
    assert.equal(nonGmailPrev.status, 400);
    const nonGmailJson = await nonGmailPrev.json();
    assert.equal(nonGmailJson.error, 'GMAIL_ONLY_REQUIRED');

    const p1 = await fetch(`${b1}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previewMode: true, email: 'bom.preview@gmail.com', name: 'Bom' })
    });
    assert.equal(p1.status, 200);
    const p1Json = await p1.json();
    assert.equal(p1Json.user.email, 'bom.preview@gmail.com');
    assert.equal(p1Json.user.provider, 'google_preview');
    assert.ok(p1Json.authToken.includes('.'));

    const c2 = await (await fetch(`${b2}/api/sati/auth/config`)).json();
    assert.equal(c2.googleEnabled, true);
    assert.equal(c2.previewAllowed, false);
    assert.equal(c2.authRequired, true);

    const okTok = await fetch(`${b2}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'valid-token' })
    });
    assert.equal(okTok.status, 200);
    const okJson = await okTok.json();
    assert.equal(okJson.user.email, 'bom@gmail.com');
    assert.equal(okJson.user.provider, 'google');

    const badTok = await fetch(`${b2}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'bad-token' })
    });
    assert.equal(badTok.status, 401);

    const blockedPrev = await fetch(`${b2}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previewMode: true, email: 'bom@gmail.com' })
    });
    assert.equal(blockedPrev.status, 403);
  } finally {
    await new Promise((r) => s1.close(r));
    await new Promise((r) => s2.close(r));
    fsSync.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('SC-17-04: Scrolling portal DOM, 4 trilingual articles, zero-emoji and zero-AI-copy audit', async () => {
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  for (const id of [
    'portal-nav',
    'portal-hero',
    'portal-services',
    'portal-pricing',
    'pricing-beta-ribbon',
    'portal-articles',
    'portal-articles-grid',
    'portal-faq',
    'portal-footer',
    'input-birthtime',
    'btn-clear-birthtime',
    'birthtime-lagna-preview',
    'hud-billing-pill',
    'modal-article',
    'modal-auth',
    'modal-billing',
    'btn-gmail-login',
    'btn-login-privacy-open',
    'modal-support',
    'modal-privacy',
    'modal-natal'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing DOM hook #${id} in index.html`);
  }
  assert.equal(html.includes('#0b0d19'), false, 'Legacy #0b0d19 must not appear in index.html');

  // 4 trilingual editorial articles
  assert.equal(SATI_ARTICLES.length, 4);
  for (const art of SATI_ARTICLES) {
    for (const lang of ['th', 'en', 'zh']) {
      assert.ok(art.category[lang]?.length > 1);
      assert.ok(art.title[lang]?.length > 5);
      assert.ok(art.excerpt[lang]?.length > 10);
      assert.ok(Array.isArray(art.sections[lang]) && art.sections[lang].length >= 3);
      for (const sec of art.sections[lang]) {
        assert.ok(sec.heading.length > 3 && sec.body.length > 20);
        assert.equal(EMOJI_RE.test(sec.heading + sec.body), false, `Emoji in article ${art.id}.${lang}`);
        assert.equal(USER_COPY_BAN_RE.test(sec.heading + sec.body), false, `Banned AI/server term in article ${art.id}.${lang}`);
        assert.equal(HYPE_CLAIM_RE.test(sec.heading + sec.body), false, `Hype claim in article ${art.id}.${lang}`);
      }
    }
  }

  for (const rel of [
    'index.html',
    'src/data/satiArticles.js',
    'src/engine/billingConfig.js',
    'src/engine/divinationScience.js',
    'src/engine/satiBrain.js',
    'src/i18n/translations.js',
    'src/main.js',
    'backend/geminiProxyServer.js',
    'tests/e2e/tier4-scenarios/sc17-portal-birthtime-billing-auth.test.mjs'
  ]) {
    const content = await fs.readFile(path.join(PROJECT_ROOT, rel), 'utf8');
    assert.equal(EMOJI_RE.test(content), false, `Unicode emoji detected in ${rel}`);
  }
});

test('SC-17-05: Full-page profile dashboard, 4 bespoke article illustrations, SPA back-nav & sanctuary polish hooks', async () => {
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');

  // 4 bespoke article images exist in public/ and dist/ and match SATI_ARTICLES
  assert.equal(SATI_ARTICLES.length, 4);
  for (const art of SATI_ARTICLES) {
    assert.ok(art.imageUrl && art.imageUrl.startsWith('/images/articles/'), `Missing imageUrl on ${art.id}`);
    const relImg = art.imageUrl.replace(/^\//, '');
    const pubStat = fsSync.statSync(path.join(PROJECT_ROOT, 'public', relImg));
    const distStat = fsSync.statSync(path.join(PROJECT_ROOT, 'dist', relImg));
    assert.ok(pubStat.size > 10000, `Public image too small: ${relImg}`);
    assert.ok(distStat.size > 10000, `Dist image too small: ${relImg}`);
  }
  for (const brandImg of ['images/brand/sati-wordmark-gold.png', 'images/brand/sati-emblem-th-gold.png']) {
    const pubStat = fsSync.statSync(path.join(PROJECT_ROOT, 'public', brandImg));
    const distStat = fsSync.statSync(path.join(PROJECT_ROOT, 'dist', brandImg));
    assert.ok(pubStat.size > 5000, `Public brand logo too small: ${brandImg}`);
    assert.ok(distStat.size > 5000, `Dist brand logo too small: ${brandImg}`);
    assert.ok(html.includes(`/${brandImg}`), `index.html must reference /${brandImg}`);
  }
  const iconSvg = await fs.readFile(path.join(PROJECT_ROOT, 'public', 'icon.svg'), 'utf8');
  assert.equal(iconSvg.includes('#0b0d19'), false, 'Legacy #0b0d19 must not appear in public/icon.svg');
  const shareCanvasJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'engine', 'shareCardCanvas.js'), 'utf8');
  assert.ok(shareCanvasJs.includes('/images/brand/sati-wordmark-gold.png'), 'shareCardCanvas.js must embed new gold wordmark');
  assert.equal(shareCanvasJs.includes('rgba(20, 25, 48'), false, 'Legacy navy plaque fill must be removed from shareCardCanvas.js');
  assert.equal(shareCanvasJs.includes('rgba(14, 17, 34'), false, 'Legacy navy reading box fill must be removed from shareCardCanvas.js');
  assert.equal(EMOJI_RE.test(shareCanvasJs), false, 'Emoji leaked in shareCardCanvas.js');

  for (const id of [
    'screen-profile',
    'btn-profile-back',
    'btn-ledger-back',
    'profile-tabs',
    'profile-natal-form',
    'profile-history-list',
    'profile-billing-history',
    'btn-portal-auth',
    'portal-scroll-progress',
    'portal-dust-canvas',
    'modal-article-hero-img',
    'btn-auth-open-guest-profile'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing DOM hook #${id} in index.html`);
  }

  for (const snippet of [
    'popstate',
    'pushState',
    'returnToLoginPortal(',
    'openProfileScreen(',
    'startPortalDustLoop(',
    'initPortalPolish('
  ]) {
    assert.ok(mainJs.includes(snippet), `Missing JS hook in src/main.js: ${snippet}`);
  }
  for (const panelId of [
    'profile-panel-overview',
    'profile-panel-history',
    'profile-panel-billing',
    'profile-panel-account'
  ]) {
    const panelMatch = html.match(new RegExp(`<section[^>]*id="${panelId}"[^>]*>`));
    assert.ok(panelMatch, `Missing scrolling profile section #${panelId} in index.html`);
    assert.equal(/\bhidden\b/.test(panelMatch[0]), false, `Profile section #${panelId} must be visible in single-page scrolling layout`);
  }
  assert.ok(html.includes('grid-cols-2 sm:grid-cols-5'), '#profile-saved-natal-strip must use responsive grid-cols-2 sm:grid-cols-5');
  assert.equal(html.includes('filigree-card'), false, 'Legacy filigree-card class must be removed from index.html');
  assert.ok(html.includes('id="portal-how-to-play"'), 'Missing #portal-how-to-play 4-step guide section in index.html');
  const translationsSc1705 = await import('../../../src/i18n/translations.js');
  for (const lang of ['th', 'en', 'zh']) {
    for (const key of [
      'portalStepsHeading',
      'portalStepsSub',
      'portalStep1Title',
      'portalStep1Desc',
      'portalStep1Tip',
      'portalStep2Title',
      'portalStep2Desc',
      'portalStep2Tip',
      'portalStep3Title',
      'portalStep3Desc',
      'portalStep3Tip',
      'portalStep4Title',
      'portalStep4Desc',
      'portalStep4Tip'
    ]) {
      const val = translationsSc1705.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned term leaked in ${lang}.${key}`);
      assert.equal(HYPE_CLAIM_RE.test(val), false, `Hype claim leaked in ${lang}.${key}`);
    }
  }
  assert.ok(translationsSc1705.t('th', 'portalStep1Title').includes('ผูกดวง'), 'TH Step 1 must now be birth chart & time');
  assert.ok(translationsSc1705.t('th', 'portalStep2Title').includes('ตั้งจิต'), 'TH Step 2 must now be intention & spread');
  assert.equal(html.includes('#0b0d19'), false, 'Legacy #0b0d19 must not appear in index.html');
  assert.ok(html.includes('sm:justify-center lg:justify-start'), 'Hero CTA row must center on tablet and left-align on desktop');
  const badOpacityRe = /(?:border|bg|text|divide|ring|from|via|to|decoration)-\[[^\]]+\]\/(\d+)\b/g;
  for (const [label, src] of [['index.html', html], ['src/main.js', mainJs]]) {
    const invalid = [...new Set([...src.matchAll(badOpacityRe)].filter((m) => Number(m[1]) % 5 !== 0).map((m) => m[0]))];
    assert.deepEqual(invalid, [], `Invalid non-5%-step Tailwind v3 opacity utilities in ${label}: ${invalid.join(', ')}`);
  }
  assert.equal(EMOJI_RE.test(html), false, 'Emoji leaked in index.html');
  assert.equal(EMOJI_RE.test(mainJs), false, 'Emoji leaked in src/main.js');
});

test('SC-17-06: Responsive UX/UI — hamburger slide-over drawer, mobile bottom-sheet dialogs, iPad 2-col grids & snap carousels', async () => {
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const translations = await import('../../../src/i18n/translations.js');

  for (const id of [
    'btn-portal-menu',
    'portal-mobile-drawer',
    'portal-drawer-backdrop',
    'btn-portal-drawer-close',
    'btn-nav-enter-room-mobile',
    'btn-drawer-auth',
    'btn-drawer-mute',
    'btn-drawer-enter-room',
    'portal-swipe-hint-articles'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing responsive hook #${id} in index.html`);
  }

  assert.ok(html.includes('@media (max-width: 639px)'), 'Missing mobile bottom-sheet media query');
  assert.ok(html.includes('md:grid-cols-2 lg:grid-cols-3'), 'Missing balanced iPad 2-column grid breakpoint');
  assert.ok(html.includes('snap-x snap-mandatory'), 'Missing mobile snap carousel utility');
  assert.ok(mainJs.includes('openMobileDrawer(') && mainJs.includes('closeMobileDrawer('), 'Missing mobile drawer handlers in src/main.js');

  for (const lang of ['th', 'en', 'zh']) {
    for (const key of ['navMenuOpen', 'navMenuClose', 'drawerTitle', 'drawerPrefsLabel', 'portalSwipeHint']) {
      const val = translations.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned term leaked in ${lang}.${key}`);
    }
  }
});

test('SC-17-07: Streamlined UX — unified launch overlay, merged account CTA, clean 3D HUD & settings', async () => {
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const translations = await import('../../../src/i18n/translations.js');

  for (const id of [
    'ledger-profile-summary-card',
    'ledger-personal-fields',
    'btn-ledger-edit-profile',
    'btn-settings-open-profile',
    'btn-support-open'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing streamlined hook #${id} in index.html`);
  }
  assert.equal(html.includes('data-service-launch='), false, 'Service cards in #portal-services must be informational only (no data-service-launch)');

  for (const removedId of ['modal-welcome-intro', 'btn-portal-profile', 'btn-drawer-profile', 'portal-mini-tarot', 'portal-mini-tarot-grid', 'btn-instant-try-1', 'btn-drawer-instant1']) {
    assert.equal(html.includes(`id="${removedId}"`), false, `Redundant element #${removedId} should be removed`);
  }

  const loginMatch = html.match(/<section[^>]*id="screen-login"[^>]*>/);
  assert.ok(loginMatch && /\bz-20\b/.test(loginMatch[0]), '#screen-login must include z-20 stacking class');

  const topHudMatch = html.match(/<header[^>]*id="top-hud"[\s\S]*?<\/header>/);
  assert.ok(topHudMatch, 'Missing #top-hud header block');
  assert.equal(topHudMatch[0].includes('btn-support-open'), false, '#top-hud must not contain btn-support-open');

  const footerMatch = html.match(/<footer[^>]*id="portal-footer"[\s\S]*?<\/footer>/);
  assert.ok(footerMatch, 'Missing #portal-footer block');
  assert.ok(footerMatch[0].includes('id="btn-support-open"'), '#portal-footer must contain id="btn-support-open"');

  const settingsMatch = html.match(/<dialog[^>]*id="modal-settings"[\s\S]*?<\/dialog>/);
  assert.ok(settingsMatch, 'Missing #modal-settings dialog block');
  assert.equal(settingsMatch[0].includes('btn-feedback-open'), false, '#modal-settings must not contain btn-feedback-open');
  assert.equal(settingsMatch[0].includes('btn-settings-privacy-open'), false, '#modal-settings must not contain btn-settings-privacy-open');
  assert.equal(settingsMatch[0].includes('lang-btn'), false, '#modal-settings must not contain lang-btn');

  assert.ok(mainJs.includes('hasCompleteNatalProfile('), 'Missing hasCompleteNatalProfile helper in src/main.js');
  assert.ok(mainJs.includes('toastSessionSavedHome'), 'Missing toastSessionSavedHome exit toast in src/main.js');
  assert.ok(mainJs.includes('function hideGameChrome('), 'Missing hideGameChrome helper in src/main.js');
  const returnFnMatch = mainJs.match(/function returnToLoginPortal\([\s\S]*?\n\}/);
  assert.ok(returnFnMatch && returnFnMatch[0].includes('hideGameChrome()'), 'returnToLoginPortal must invoke hideGameChrome()');
  const profileFnMatch = mainJs.match(/async function openProfileScreen\([\s\S]*?\n\}/);
  assert.ok(profileFnMatch && profileFnMatch[0].includes('hideGameChrome()'), 'openProfileScreen must invoke hideGameChrome()');

  for (const lang of ['th', 'en', 'zh']) {
    for (const key of [
      'navAccountGuest',
      'ledgerReadyTitle',
      'ledgerProfileReadyLabel',
      'ledgerEditInProfileBtn',
      'ledgerFirstTimeHint',
      'ledgerConfirmEnterBtn',
      'settingsOpenProfileBtn',
      'toastSessionSavedHome'
    ]) {
      const val = translations.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned term leaked in ${lang}.${key}`);
    }
  }

  assert.equal(html.includes('#0b0d19'), false, 'Legacy #0b0d19 must not appear in index.html');
  assert.ok(html.includes('sm:justify-center lg:justify-start'), 'Hero CTA row must center on tablet and left-align on desktop');
  const badOpacityRe = /(?:border|bg|text|divide|ring|from|via|to|decoration)-\[[^\]]+\]\/(\d+)\b/g;
  for (const [label, src] of [['index.html', html], ['src/main.js', mainJs]]) {
    const invalid = [...new Set([...src.matchAll(badOpacityRe)].filter((m) => Number(m[1]) % 5 !== 0).map((m) => m[0]))];
    assert.deepEqual(invalid, [], `Invalid non-5%-step Tailwind v3 opacity utilities in ${label}: ${invalid.join(', ')}`);
  }
  assert.equal(EMOJI_RE.test(html), false, 'Emoji leaked in index.html');
  assert.equal(EMOJI_RE.test(mainJs), false, 'Emoji leaked in src/main.js');
});

test('SC-17-08: Mandatory Gmail-only login gate blocks main portal until authenticated', async () => {
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const translations = await import('../../../src/i18n/translations.js');

  for (const id of [
    'screen-auth-gate',
    'btn-auth-gate-privacy'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing auth gate element #${id} in index.html`);
  }
  for (const removedId of [
    'auth-gate-google-slot',
    'btn-auth-gate-google-sync',
    'auth-gate-google-btn-wrap',
    'auth-google-btn-wrap',
    'auth-preview-form',
    'auth-gate-preview-form'
  ]) {
    assert.equal(html.includes(`id="${removedId}"`), false, `Google UI hook #${removedId} must be removed from index.html`);
  }
  assert.equal(mainJs.includes('accounts.google.com/gsi/client'), false, 'Google GSI client script loader must be removed from src/main.js');

  const loginTagMatch = html.match(/<section[^>]*id="screen-login"[^>]*>/);
  assert.ok(loginTagMatch && /\bhidden\b/.test(loginTagMatch[0]), '#screen-login must start hidden until Gmail login');

  assert.ok(mainJs.includes('enforceAuthGate('), 'Missing enforceAuthGate() in src/main.js');
  assert.ok(mainJs.includes('isSignedInWithGmail('), 'Missing isSignedInWithGmail() in src/main.js');

  assert.equal(isGmailAddress('bom@gmail.com'), true);
  assert.equal(isGmailAddress('bom@googlemail.com'), true);
  assert.equal(isGmailAddress('bom@GMAIL.COM'), true);
  assert.equal(isGmailAddress('bom@yahoo.com'), false);
  assert.equal(isGmailAddress('bom@hotmail.com'), false);
  assert.equal(isGmailAddress(''), false);

  for (const lang of ['th', 'en', 'zh']) {
    for (const key of [
      'authGateTitle',
      'authGateSub',
      'authGateSignInBtn',
      'authGateGmailOnlyError',
      'authGateNotConfigured',
      'authGatePrivacyBtn',
      'authGatePreviewHint'
    ]) {
      const val = translations.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned term leaked in ${lang}.${key}`);
    }
  }

  const badOpacityRe = /(?:border|bg|text|divide|ring|from|via|to|decoration)-\[[^\]]+\]\/(\d+)\b/g;
  for (const [label, src] of [['index.html', html], ['src/main.js', mainJs]]) {
    const invalid = [...new Set([...src.matchAll(badOpacityRe)].filter((m) => Number(m[1]) % 5 !== 0).map((m) => m[0]))];
    assert.deepEqual(invalid, [], `Invalid non-5%-step Tailwind v3 opacity utilities in ${label}: ${invalid.join(', ')}`);
  }
});

test('SC-17-09: Dual membership system (register + login with scrypt) & Google auto-sync persistence', async () => {
  const pwHash = hashPasswordScrypt('SatiPass!2026');
  assert.ok(pwHash.startsWith('scrypt$'));
  assert.equal(verifyPasswordScrypt('SatiPass!2026', pwHash), true);
  assert.equal(verifyPasswordScrypt('WrongPass!2026', pwHash), false);

  const tmpDir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'sati-sc17-member-'));
  resetAuthRateLimitForTest();
  const app = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'users.json'),
    feedbackDbFile: path.join(tmpDir, 'fb.json'),
    analyticsDbFile: path.join(tmpDir, 'an.json'),
    googleClientId: '',
    allowAuthPreview: true,
    serveStatic: false
  });
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;

    // Validation rejections
    const weakRes = await fetch(`${base}/api/sati/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: '123', confirmPassword: '123', termsAccepted: true, ageConfirmed: true })
    });
    assert.equal(weakRes.status, 400);
    assert.equal((await weakRes.json()).error, 'WEAK_PASSWORD');

    const mismatchRes = await fetch(`${base}/api/sati/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'Password123', confirmPassword: 'Password999', termsAccepted: true, ageConfirmed: true })
    });
    assert.equal(mismatchRes.status, 400);
    assert.equal((await mismatchRes.json()).error, 'PASSWORD_MISMATCH');

    const consentRes = await fetch(`${base}/api/sati/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'Password123', confirmPassword: 'Password123', termsAccepted: false, ageConfirmed: true })
    });
    assert.equal(consentRes.status, 400);
    assert.equal((await consentRes.json()).error, 'CONSENT_REQUIRED');

    // Successful registration (any valid email)
    const regOk = await fetch(`${base}/api/sati/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'member@example.com',
        password: 'Password123',
        confirmPassword: 'Password123',
        referralCode: 'SATI2026',
        termsAccepted: true,
        ageConfirmed: true,
        marketingConsent: false
      })
    });
    assert.equal(regOk.status, 200);
    const regJson = await regOk.json();
    assert.equal(regJson.user.email, 'member@example.com');
    assert.equal(regJson.user.provider, 'password');
    assert.equal(regJson.user.referralCode, 'SATI2026');
    assert.ok(regJson.authToken.includes('.'));

    // Duplicate registration blocked
    const dupRes = await fetch(`${base}/api/sati/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'Password123', confirmPassword: 'Password123', termsAccepted: true, ageConfirmed: true })
    });
    assert.equal(dupRes.status, 409);
    assert.equal((await dupRes.json()).error, 'EMAIL_ALREADY_EXISTS');

    // Login wrong password vs correct password
    const badLogin = await fetch(`${base}/api/sati/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'WrongPassword' })
    });
    assert.equal(badLogin.status, 401);
    assert.equal((await badLogin.json()).error, 'INVALID_CREDENTIALS');

    const okLogin = await fetch(`${base}/api/sati/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'Password123' })
    });
    assert.equal(okLogin.status, 200);
    assert.equal((await okLogin.json()).user.email, 'member@example.com');

    // POST /api/sati/state preserves _auth and GET /api/sati/state strips _auth
    const saveRes = await fetch(`${base}/api/sati/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', record: { user: { nickname: 'Bom', day: 25, month: 6, year: 1996 } } })
    });
    assert.equal(saveRes.status, 200);

    const getRes = await (await fetch(`${base}/api/sati/state?email=member@example.com`)).json();
    assert.equal(getRes.record._auth, undefined);
    assert.equal(getRes.record.user.nickname, 'Bom');

    const relogin = await fetch(`${base}/api/sati/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'member@example.com', password: 'Password123' })
    });
    assert.equal(relogin.status, 200);

    // Google preview auto-creates member record cleanly
    const gAuto = await fetch(`${base}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previewMode: true, email: 'autosync@gmail.com', name: 'AutoSync' })
    });
    assert.equal(gAuto.status, 200);
    const dbRaw = JSON.parse(fsSync.readFileSync(path.join(tmpDir, 'users.json'), 'utf8'));
    assert.equal(dbRaw['autosync@gmail.com']._auth.googleLinked, true);
  } finally {
    await new Promise((r) => srv.close(r));
    fsSync.rmSync(tmpDir, { recursive: true, force: true });
    resetAuthRateLimitForTest();
  }

  // DOM, i18n, zero-emoji, zero-AI, and Tailwind v3 opacity audit
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const translations = await import('../../../src/i18n/translations.js');
  for (const id of [
    'auth-gate-login-form',
    'auth-gate-register-form',
    'chk-auth-reg-terms',
    'chk-auth-reg-age',
    'chk-auth-reg-marketing',
    'btn-switch-to-register',
    'btn-switch-to-login'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing membership DOM hook #${id}`);
  }
  for (const lang of ['th', 'en', 'zh']) {
    for (const key of [
      'authLoginHeading',
      'authRegisterHeading',
      'authEmailLabel',
      'authPasswordLabel',
      'authConfirmPasswordLabel',
      'authReferralLabel',
      'authForgotPasswordLink',
      'authOrLoginWith',
      'authOrRegisterWith',
      'authContinueGoogleBtn',
      'authConsentTerms',
      'authConsentAge',
      'authConsentMarketing',
      'authErrWeakPassword',
      'authErrPasswordMismatch',
      'authErrConsentRequired',
      'authErrEmailExists',
      'authErrInvalidCreds',
      'authProviderMember'
    ]) {
      const val = translations.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned term leaked in ${lang}.${key}`);
    }
  }
  const badOpacityRe = /(?:border|bg|text|divide|ring|from|via|to|decoration)-\[[^\]]+\]\/(\d+)\b/g;
  for (const [label, src] of [['index.html', html], ['src/main.js', mainJs]]) {
    const invalid = [...new Set([...src.matchAll(badOpacityRe)].filter((m) => Number(m[1]) % 5 !== 0).map((m) => m[0]))];
    assert.deepEqual(invalid, [], `Invalid non-5%-step Tailwind v3 opacity utilities in ${label}: ${invalid.join(', ')}`);
  }
});

test('SC-17-10: Strict per-Gmail account isolation & cross-device Bearer token sync', async () => {
  const tmpDir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'sati-sc17-iso-'));
  resetAuthRateLimitForTest();
  const app = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'users.json'),
    feedbackDbFile: path.join(tmpDir, 'fb.json'),
    analyticsDbFile: path.join(tmpDir, 'an.json'),
    googleClientId: '',
    allowAuthPreview: true,
    serveStatic: false
  });
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    const dev1 = 'device1_token_123456';
    const dev2 = 'device2_token_987654';

    // 1. Account A logs in on Device 1 and saves natal profile + 10 natal cards + 1 archive
    const aAuth = await (await fetch(`${base}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previewMode: true, email: 'alice@gmail.com', name: 'Alice' })
    })).json();
    assert.ok(aAuth.authToken);

    const tenCards = Array.from({ length: 10 }, (_, i) => ({ uid: `major_${i}`, name: `Card ${i}` }));
    const saveA = await fetch(`${base}/api/sati/state`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-sati-sync-token': dev1,
        Authorization: `Bearer ${aAuth.authToken}`
      },
      body: JSON.stringify({
        email: 'alice@gmail.com',
        record: {
          user: { email: 'alice@gmail.com', nickname: 'Alice', day: 12, month: 4, year: 1995 },
          savedNatalCards: tenCards,
          sessionArchives: [{ id: 'arch_1', mode: 'natal10' }]
        }
      })
    });
    assert.equal(saveA.status, 200);

    // 2. Account B logs in on the SAME Device 1 -> gets null (ZERO bleed from Account A)
    const bAuth = await (await fetch(`${base}/api/sati/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ previewMode: true, email: 'bob@gmail.com', name: 'Bob' })
    })).json();
    assert.ok(bAuth.authToken);

    const getB = await (await fetch(`${base}/api/sati/state?email=bob@gmail.com`, {
      headers: {
        'x-sati-sync-token': dev1,
        Authorization: `Bearer ${bAuth.authToken}`
      }
    })).json();
    assert.equal(getB.record, null);

    // 3. Account A accesses her own data from Device 2 using her signed Bearer authToken
    const getAFromDev2 = await fetch(`${base}/api/sati/state?email=alice@gmail.com`, {
      headers: {
        'x-sati-sync-token': dev2,
        Authorization: `Bearer ${aAuth.authToken}`
      }
    });
    assert.equal(getAFromDev2.status, 200);
    const aDev2Json = await getAFromDev2.json();
    assert.equal(aDev2Json.record.user.nickname, 'Alice');
    assert.equal(aDev2Json.record.savedNatalCards.length, 10);

    // 4. Account B cannot read Account A's data from Device 2 OR even from the SAME Device 1
    const stealA = await fetch(`${base}/api/sati/state?email=alice@gmail.com`, {
      headers: {
        'x-sati-sync-token': dev2,
        Authorization: `Bearer ${bAuth.authToken}`
      }
    });
    assert.equal(stealA.status, 403);

    const stealASameDev = await fetch(`${base}/api/sati/state?email=alice@gmail.com`, {
      headers: {
        'x-sati-sync-token': dev1,
        Authorization: `Bearer ${bAuth.authToken}`
      }
    });
    assert.equal(stealASameDev.status, 403);
  } finally {
    await new Promise((r) => srv.close(r));
    fsSync.rmSync(tmpDir, { recursive: true, force: true });
    resetAuthRateLimitForTest();
  }

  // Static isolation & Vercel production config audit
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const storageJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'engine', 'storage.js'), 'utf8');
  const vercelCfg = JSON.parse(await fs.readFile(path.join(PROJECT_ROOT, 'vercel.json'), 'utf8'));
  assert.ok(vercelCfg.rewrites?.some((rw) => rw.source === '/api/(.*)' && rw.destination === '/api/index'), 'Missing /api rewrite in vercel.json');
  assert.ok(
    vercelCfg.headers?.some((h) => h.headers?.some((kv) => kv.key === 'Cross-Origin-Opener-Policy' && kv.value === 'same-origin-allow-popups')),
    'Missing COOP same-origin-allow-popups header in vercel.json for Google OAuth popups'
  );
  assert.ok(mainJs.includes('function resetInMemoryAccountState('), 'Missing resetInMemoryAccountState in src/main.js');
  const hydrateMatch = mainJs.match(/async function hydrateSignedInAccountRecord\([\s\S]*?\n\}/);
  assert.ok(hydrateMatch && !hydrateMatch[0].includes('getOrCreateDeviceAccountId'), 'hydrateSignedInAccountRecord must never fall back to device ID');
  assert.ok(storageJs.includes('Authorization'), 'storage.js must attach Bearer Authorization header');
  assert.ok(!/authAccount:\s*state\.authAccount/.test(storageJs), 'storage.js must not persist raw authToken inside state record');
  assert.ok(storageJs.includes('hasCompleteNatal'), 'hasUsableRecord must accept natal-only profiles');
});

test('SC-17-11: Public guest-browsable portal with on-demand sign-in gate before any reading', async () => {
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const translations = await import('../../../src/i18n/translations.js');

  const gateTag = html.match(/<section[^>]*id="screen-auth-gate"[^>]*>/);
  assert.ok(gateTag && /\bhidden\b/.test(gateTag[0]), '#screen-auth-gate must start hidden so guests land on the public portal');
  for (const id of ['btn-auth-gate-close', 'auth-gate-reading-notice']) {
    assert.ok(html.includes(`id="${id}"`), `Missing on-demand gate hook #${id}`);
  }

  for (const snippet of [
    'function openAuthGate(',
    'function closeAuthGate(',
    'async function completeAuthGateSuccess(',
    'pendingAuthAction'
  ]) {
    assert.ok(mainJs.includes(snippet), `Missing on-demand gate logic in src/main.js: ${snippet}`);
  }

  // Every reading entry point must route guests through openAuthGate, never straight into the ledger/table
  const ledgerFn = mainJs.match(/const openLedgerFromPortal = \(preferredMode = ''\) => \{[\s\S]*?\r?\n {2}\};/);
  assert.ok(ledgerFn && ledgerFn[0].includes('openAuthGate('), 'openLedgerFromPortal must open the sign-in gate for guests');
  const selectFn = mainJs.match(/async function handleSelectEmailAccount\([\s\S]*?return;\r?\n {2}\}/);
  assert.ok(selectFn && selectFn[0].includes('openAuthGate('), 'handleSelectEmailAccount must open the sign-in gate for guests');
  assert.ok(selectFn[0].includes('getActiveAccountKey()'), 'Resumed reading after sign-in must re-resolve the signed-in account key (never reuse the guest device id)');
  const profileFn = mainJs.match(/async function openProfileScreen\([\s\S]*?return;\r?\n {2}\}/);
  assert.ok(profileFn && profileFn[0].includes('openAuthGate('), 'openProfileScreen must open the sign-in gate for guests');
  assert.equal(html.includes('id="btn-instant-try-1"'), false, 'Instant 1-card Hero button must be removed');
  assert.equal(html.includes('id="btn-drawer-instant1"'), false, 'Instant 1-card drawer button must be removed');

  // Guest path of enforceAuthGate must keep the portal visible instead of hiding it behind the gate
  const enforceFn = mainJs.match(/function enforceAuthGate\(\) \{[\s\S]*?\r?\n\}/);
  assert.ok(enforceFn, 'Missing enforceAuthGate()');
  assert.equal(enforceFn[0].includes("loginEl?.classList.add('hidden')"), false, 'Guests must not have the public portal hidden on load');
  assert.equal(enforceFn[0].includes("state.screen = 'auth-gate'"), false, 'Gate must be an overlay, not a blocking screen');

  // Login / register success paths resume the pending reading action
  const successCalls = (mainJs.match(/completeAuthGateSuccess\(\);/g) || []).length;
  assert.ok(successCalls >= 2, `Expected login and register success to call completeAuthGateSuccess(), found ${successCalls}`);

  for (const lang of ['th', 'en', 'zh']) {
    for (const key of ['authGateReadingNotice', 'authGateCloseLabel']) {
      const val = translations.t(lang, key);
      assert.ok(typeof val === 'string' && val.length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `Banned term leaked in ${lang}.${key}`);
    }
  }

  const badOpacityRe = /(?:border|bg|text|divide|ring|from|via|to|decoration)-\[[^\]]+\]\/(\d+)\b/g;
  for (const [label, src] of [['index.html', html], ['src/main.js', mainJs]]) {
    const invalid = [...new Set([...src.matchAll(badOpacityRe)].filter((m) => Number(m[1]) % 5 !== 0).map((m) => m[0]))];
    assert.deepEqual(invalid, [], `Invalid non-5%-step Tailwind v3 opacity utilities in ${label}: ${invalid.join(', ')}`);
  }
  assert.equal(EMOJI_RE.test(html), false, 'Emoji leaked in index.html');
  assert.equal(EMOJI_RE.test(mainJs), false, 'Emoji leaked in src/main.js');
});

test('SC-17-12: One-time client storage epoch reset & Supabase REST persistence adapter', async () => {
  const {
    SATI_STORAGE_EPOCH,
    STORAGE_EPOCH_KEY,
    ensureStorageEpochReset
  } = await import('../../../src/engine/storage.js');

  const backing = new Map([
    ['sati_lang', 'en'],
    ['sati_auth_account_v1', JSON.stringify({ email: 'old@gmail.com', provider: 'google' })],
    ['sati_account_v1_old@gmail.com', JSON.stringify({ natalCompleted: true })],
    ['sati_device_sync_token_v1', 'oldtoken1234567890'],
    ['sati_visited_before_v1', '1'],
    ['unrelated_key', 'keep-me']
  ]);
  const mockStorage = {
    get length() { return backing.size; },
    key(i) { return [...backing.keys()][i] ?? null; },
    getItem(k) { return backing.has(k) ? backing.get(k) : null; },
    setItem(k, v) { backing.set(k, String(v)); },
    removeItem(k) { backing.delete(k); }
  };

  const didResetFirst = ensureStorageEpochReset(mockStorage);
  assert.equal(didResetFirst, true);
  assert.equal(mockStorage.getItem(STORAGE_EPOCH_KEY), SATI_STORAGE_EPOCH);
  assert.equal(mockStorage.getItem('sati_lang'), 'en');
  assert.equal(mockStorage.getItem('unrelated_key'), 'keep-me');
  assert.equal(mockStorage.getItem('sati_auth_account_v1'), null);
  assert.equal(mockStorage.getItem('sati_account_v1_old@gmail.com'), null);
  assert.equal(mockStorage.getItem('sati_device_sync_token_v1'), null);
  assert.equal(mockStorage.getItem('sati_visited_before_v1'), null);

  mockStorage.setItem('sati_auth_account_v1', JSON.stringify({ email: 'fresh@gmail.com', provider: 'password' }));
  const didResetSecond = ensureStorageEpochReset(mockStorage);
  assert.equal(didResetSecond, false);
  assert.ok(mockStorage.getItem('sati_auth_account_v1')?.includes('fresh@gmail.com'));

  resetAuthRateLimitForTest();
  const mockAccounts = new Map();
  const seenCalls = [];
  const supabaseFetch = async (url, init = {}) => {
    seenCalls.push({ url, method: init.method || 'GET' });
    assert.equal(init.headers?.apikey, 'mock-service-key');
    assert.equal(init.headers?.Authorization, 'Bearer mock-service-key');
    const u = new URL(url);
    if (u.pathname === '/rest/v1/sati_accounts' && (init.method || 'GET') === 'GET') {
      const emailEq = u.searchParams.get('email') || '';
      const email = decodeURIComponent(emailEq.replace(/^eq\./, ''));
      const row = mockAccounts.get(email);
      return new Response(JSON.stringify(row ? [{ payload: row.payload }] : []), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    if (u.pathname === '/rest/v1/sati_accounts' && init.method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      mockAccounts.set(body.email, body);
      return new Response(null, { status: 201 });
    }
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  const app = createSatiExpressApp({
    serveStatic: false,
    supabaseUrl: 'https://mock.supabase.co',
    supabaseServiceRoleKey: 'mock-service-key',
    supabaseFetch,
    authSecret: 'test-secret-sc17-12'
  });
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const { port } = srv.address();
    const base = `http://127.0.0.1:${port}`;

    const healthRes = await fetch(`${base}/api/sati/health`);
    const health = await healthRes.json();
    assert.equal(healthRes.status, 200);
    assert.equal(health.persistentDbConfigured, true);
    assert.equal(health.authSecretConfigured, true);

    const regRes = await fetch(`${base}/api/sati/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'supa.member@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        termsAccepted: true,
        ageConfirmed: true
      })
    });
    const reg = await regRes.json();
    assert.equal(regRes.status, 200);
    assert.ok(reg.authToken);
    assert.equal(mockAccounts.has('supa.member@example.com'), true);

    const loginRes = await fetch(`${base}/api/sati/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'supa.member@example.com',
        password: 'Password123!'
      })
    });
    const login = await loginRes.json();
    assert.equal(loginRes.status, 200);
    assert.ok(login.authToken);

    const saveRes = await fetch(`${base}/api/sati/state`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${login.authToken}`
      },
      body: JSON.stringify({
        email: 'supa.member@example.com',
        record: {
          user: { nickname: 'SupaTest', day: 25, month: 6, year: 1996 },
          natalCompleted: true,
          savedNatalCards: [{ name: 'The Star' }]
        }
      })
    });
    assert.equal(saveRes.status, 200);

    const getRes = await fetch(`${base}/api/sati/state?email=supa.member%40example.com`, {
      headers: { Authorization: `Bearer ${login.authToken}` }
    });
    const got = await getRes.json();
    assert.equal(getRes.status, 200);
    assert.equal(got.ephemeralStorage, false);
    assert.equal(got.record?.user?.nickname, 'SupaTest');
    assert.equal(got.record?._auth, undefined);
    assert.ok(seenCalls.some((c) => c.url.includes('/rest/v1/sati_accounts')));
  } finally {
    await new Promise((r) => srv.close(r));
    resetAuthRateLimitForTest();
  }

  // Verify modern Supabase opaque secret key (sb_secret_...) omits Authorization: Bearer
  let capturedSbHeaders = null;
  const sbApp = createSatiExpressApp({
    serveStatic: false,
    supabaseUrl: 'https://mock.supabase.co',
    supabaseServiceRoleKey: 'sb_secret_mock_opaque_key',
    supabaseFetch: async (_url, init = {}) => {
      capturedSbHeaders = init.headers || {};
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    },
    authSecret: 'test-secret-sc17-12-sb'
  });
  const sbSrv = await new Promise((resolve) => {
    const s = sbApp.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const sbRes = await fetch(`http://127.0.0.1:${sbSrv.address().port}/api/sati/state?email=opaque%40example.com`);
    assert.equal(sbRes.status, 200);
    assert.equal(capturedSbHeaders?.apikey, 'sb_secret_mock_opaque_key');
    assert.equal(capturedSbHeaders?.Authorization, undefined);
  } finally {
    await new Promise((r) => sbSrv.close(r));
    resetAuthRateLimitForTest();
  }
});

test('SC-17-13: Holistic name energy (zero individual letters), Lagna-Tarot resonance, 4-pillar convergence & 3-card deep routing', async () => {
  const { computeHolisticNameEnergy } = await import('../../../src/engine/divinationScience.js');
  const { buildNatal10Reading, computeAstroCardIntersection } = await import('../../../src/engine/satiBrain.js');
  const { resolveThinkingConfigForRequest } = await import('../../../backend/geminiProxyServer.js');

  const ne = computeHolisticNameEnergy('ธนภัทร พิมพ์กร', { lang: 'th' });
  assert.equal(ne.available, true);
  assert.ok(ne.totalValue > 0);
  assert.ok(ne.ayatana6 >= 1 && ne.ayatana6 <= 9);
  assert.equal(/อักษร\s*ก|มีอักษรกาลกิณี|กาลกิณีในชื่อ/.test(ne.compactPromptLine), false);
  assert.equal(EMOJI_RE.test(ne.compactPromptLine), false);
  assert.equal(USER_COPY_BAN_RE.test(ne.compactPromptLine), false);

  const bomProfile = computeNatalProfile({
    nickname: 'บอม',
    fullname: 'ธนภัทร พิมพ์กร',
    day: 25,
    month: 6,
    year: 1996,
    birthTime: '10:00'
  }, new Date('2026-12-20T05:00:00Z'));
  assert.equal(bomProfile.nameEnergy?.available, true);
  assert.equal(bomProfile.birthLagna?.available, true);

  const bundle = buildSatiPromptBundle({
    lang: 'th',
    now: '2026-12-20T05:00:00Z',
    userProfile: bomProfile,
    question: 'ช่วง 3 เดือนนี้เรื่องงานเป็นยังไงบ้าง',
    activeSpread: hydrateDeckCards([
      { name: 'The Chariot' },
      { name: 'Seven of Pentacles', reversed: true },
      { name: 'Ace of Wands' }
    ])
  });
  assert.equal(bundle.userContext.includes('มีอักษรกาลกิณีในชื่อจริง:'), false);
  assert.equal(bundle.userContext.includes('ทักษาอักษรเท่านั้น'), false);
  assert.equal(bundle.userContext.includes('จุดแข็งทักษาชื่อจริง:'), false);
  assert.ok(bundle.userContext.includes('ภาพรวมพลังชื่อจริง'), 'Prompt must include holistic name energy');
  assert.ok(bundle.userContext.includes('ลัคนากำเนิด'), 'Prompt must include birth-time Lagna');
  assert.ok(bundle.userContext.includes('แกนสังเคราะห์ 4 เสา'), 'Prompt must include 4-pillar master convergence line');
  assert.ok(bundle.systemInstruction.includes('ห้ามแยกวิเคราะห์หรือทักตัวอักษรเดี่ยวในชื่อ-นามสกุลเด็ดขาด'));

  const natalOffline = buildNatal10Reading({ lang: 'th', user: bomProfile }, makeSpread10Cards());
  assert.equal(natalOffline.includes('ในชื่อจริงมีอักษร'), false);
  assert.equal(/อักษร\s*ก/.test(natalOffline), false);
  assert.ok(natalOffline.includes('ภาพรวมพลังชื่อจริง'));
  assert.ok(natalOffline.includes('ลัคนา'));

  const lagnaHit = computeAstroCardIntersection(
    bomProfile,
    hydrateDeckCards([{ name: 'The Sun' }, { name: 'Strength' }]),
    'th'
  );
  assert.ok(lagnaHit.matches.some((m) => m.relation === 'lagna_lord'), 'The Sun must match Leo Lagna lord (Sun)');
  assert.ok(lagnaHit.matches.some((m) => m.relation === 'lagna_sign'), 'Strength must match Leo Lagna sign');

  const route3 = resolveThinkingConfigForRequest({
    lang: 'th',
    question: 'ช่วงนี้เป็นยังไงบ้าง',
    activeSpread: [{ name: 'The Chariot' }, { name: 'Seven of Pentacles' }, { name: 'Ace of Wands' }]
  }, 'gemini-3-flash-preview');
  assert.equal(route3.thinkingLevel, 'medium');
  assert.equal(route3.reason, 'multi_card_synthesis');
});

test('SC-17-14: Instant cache reads, serialized background save queue & sin1 Vercel region', async () => {
  const { readCachedAccountState, saveAccountState, loadAccountState } = await import('../../../src/engine/storage.js');

  const vercelCfg = JSON.parse(await fs.readFile(path.join(PROJECT_ROOT, 'vercel.json'), 'utf8'));
  assert.deepEqual(vercelCfg.regions, ['sin1'], 'vercel.json must pin a single Hobby-compatible sin1 region');

  const prevLocalStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    get length() { return store.size; },
    key: (i) => Array.from(store.keys())[i] ?? null
  };

  try {
    const emailA = 'fast-a@example.com';
    const emailB = 'fast-b@example.com';
    let releasePost;
    let postStarted;
    const postStartedPromise = new Promise((resolve) => { postStarted = resolve; });
    const postGate = new Promise((resolve) => { releasePost = resolve; });
    const callOrder = [];

    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      if (init.method === 'POST' && u.startsWith('/api/sati/state')) {
        callOrder.push('POST_START');
        postStarted();
        await postGate;
        callOrder.push('POST_END');
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if ((!init.method || init.method === 'GET') && u.startsWith('/api/sati/state')) {
        callOrder.push('GET_START');
        return new Response(JSON.stringify({
          record: { user: { email: emailA, nickname: 'RemoteAfterSave', day: 12, month: 4, year: 1998 }, sessionArchives: [] },
          ephemeralStorage: false
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const savePromise = saveAccountState({
      user: { email: emailA, nickname: 'LocalNew', day: 12, month: 4, year: 1998 },
      sessionActive: false,
      sessionMode: 'natal10',
      activeSessionId: '',
      remainingDeck: [],
      discardPile: [],
      natalCards: [],
      savedNatalCards: [],
      natalCompleted: false,
      activeSpread: [],
      chatHistory: [],
      sessionArchives: [{ id: 'arch_1', mode: 'quick3', endedAt: '2026-12-21T14:00:00Z', chatHistory: [] }]
    });

    // Synchronous cache must be populated immediately and strictly scoped by email
    const cachedA = readCachedAccountState(emailA);
    assert.equal(cachedA?.user?.nickname, 'LocalNew');
    assert.equal(readCachedAccountState(emailB), null);

    await postStartedPromise;
    const loadPromise = loadAccountState(emailA);
    await new Promise((r) => setTimeout(r, 15));
    // GET must wait for the in-flight POST for emailA so it never reads stale DB state
    assert.deepEqual(callOrder, ['POST_START']);
    releasePost();
    await Promise.all([savePromise, loadPromise]);
    assert.deepEqual(callOrder, ['POST_START', 'POST_END', 'GET_START']);

    // Stale GET response must NOT overwrite a newer local save started mid-flight
    let releaseGet;
    const getGate = new Promise((resolve) => { releaseGet = resolve; });
    globalThis.fetch = async (url, init = {}) => {
      const u = String(url);
      if (init.method === 'POST' && u.startsWith('/api/sati/state')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if ((!init.method || init.method === 'GET') && u.startsWith('/api/sati/state')) {
        await getGate;
        return new Response(JSON.stringify({
          record: { user: { email: emailA, nickname: 'StaleServer', day: 12, month: 4, year: 1998 }, sessionArchives: [] },
          ephemeralStorage: false
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const inFlightGet = loadAccountState(emailA);
    await new Promise((r) => setTimeout(r, 10));
    const newerSave = saveAccountState({
      user: { email: emailA, nickname: 'BrandNewLocal', day: 12, month: 4, year: 1998 },
      sessionActive: false,
      sessionMode: 'natal10',
      activeSessionId: '',
      remainingDeck: [],
      discardPile: [],
      natalCards: [],
      savedNatalCards: [],
      natalCompleted: false,
      activeSpread: [],
      chatHistory: [],
      sessionArchives: []
    });
    releaseGet();
    const resolved = await inFlightGet;
    await newerSave;
    assert.equal(resolved?.user?.nickname, 'BrandNewLocal');
    assert.equal(readCachedAccountState(emailA)?.user?.nickname, 'BrandNewLocal');
  } finally {
    globalThis.localStorage = prevLocalStorage;
    globalThis.fetch = prevFetch;
  }
});

test('SC-17-15: 3-ring Lahiri zodiac wheel, portal micro-interactions, transit strip & 3D table aura/burst', async () => {
  const {
    createRitualVeilController,
    drawZodiacGlyph,
    drawPlanetGlyph,
    drawFourPointStar,
    ZODIAC_RULERS,
    THAKSA_NUMERALS
  } = await import('../../../src/scene/ritualVeilCanvas.js');
  const { createMockCanvas2D } = await import('../harness/mockCanvas2D.mjs');
  const { t } = await import('../../../src/i18n/translations.js');

  const veilSrc = await fs.readFile(path.join(PROJECT_ROOT, 'src/scene/ritualVeilCanvas.js'), 'utf8');
  assert.equal(EMOJI_RE.test(veilSrc), false, 'ritualVeilCanvas.js must use pure vector glyphs with zero emojis');

  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="portal-celestial-strip"'), 'index.html must include live celestial transit strip');
  assert.ok(html.includes('id="portal-celestial-items"'), 'index.html must include celestial items mount');
  assert.ok(html.includes('id="portal-hero-figure"'), 'index.html must include hero tilt figure id');
  assert.ok(html.includes('portal-spotlight-card'), 'index.html must style spotlight cards');
  assert.ok(html.includes('overflow-x-clip bg-[#110913]'), 'Lower portal wrapper must use overflow-x-clip for sticky glyph canvas');
  const glyphCtx = createMockCanvas2D({ width: 200, height: 200 });
  for (let i = 0; i < 12; i++) drawZodiacGlyph(glyphCtx, i, 12);
  for (const pk of new Set(ZODIAC_RULERS)) drawPlanetGlyph(glyphCtx, pk, 12);
  drawFourPointStar(glyphCtx, 10, 10, 8, '#f7df9d');
  assert.equal(THAKSA_NUMERALS.length, 8);
  assert.equal(/\/(?:[1-9]|1[1-4]|1[6-9]|2[1-4]|2[6-9]|3[1-4]|3[6-9]|4[1-4]|4[6-9]|5[1-4]|5[6-9]|6[1-4]|6[6-9]|7[1-4]|7[6-9]|8[1-4]|8[6-9]|9[1-4]|9[6-9])(?=["'\s])/.test(html.match(/portal-celestial-strip[\s\S]{0,600}/)?.[0] || ''), false);

  const keys = ['portalCelestialLabel', 'portalCelestialJupiter', 'portalCelestialSaturn', 'portalCelestialRahu', 'portalCelestialAyanamsa'];
  for (const lang of ['th', 'en', 'zh']) {
    for (const k of keys) {
      const val = t(lang, k);
      assert.ok(typeof val === 'string' && val.trim().length > 0, `${lang}.${k} must exist`);
      assert.equal(EMOJI_RE.test(val), false, `${lang}.${k} must have zero emojis`);
      assert.equal(USER_COPY_BAN_RE.test(val), false, `${lang}.${k} must have zero AI/tech copy`);
    }
  }

  // Render the 3-ring zodiac wheel across th, en, zh in headless mock canvas
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCaf = globalThis.cancelAnimationFrame;
  const prevWin = globalThis.window;
  let capturedFrame = null;
  globalThis.requestAnimationFrame = (cb) => { capturedFrame = cb; return 1; };
  globalThis.cancelAnimationFrame = () => {};
  const listeners = new Map();
  globalThis.window = {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    removeEventListener: (ev) => listeners.delete(ev)
  };
  try {
    const drawnTexts = [];
    const mockCanvas = { width: 1280, height: 720, style: {}, classList: { toggle: () => {} } };
    const baseCtx = createMockCanvas2D(mockCanvas);
    baseCtx.fillText = (txt) => drawnTexts.push(String(txt));
    mockCanvas.getContext = () => baseCtx;
    for (const lang of ['th', 'en', 'zh']) {
      drawnTexts.length = 0;
      const ctrl = createRitualVeilController({
        canvas: mockCanvas,
        getLang: () => lang,
        getQualityMode: () => 'high'
      });
      ctrl.showAmbient('login');
      assert.equal(typeof capturedFrame, 'function');
      capturedFrame(16);
      assert.ok(drawnTexts.length >= 20, `${lang} wheel should draw 12 zodiac + 8 Thaksa labels`);
      assert.equal(drawnTexts.some((s) => EMOJI_RE.test(s)), false);
      ctrl.dispose();
    }
  } finally {
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCaf;
    globalThis.window = prevWin;
  }

  // Verify satiScene3D crystal thinking pulse, hover halo, burst pool, and disposal hooks
  const sceneSrc = await fs.readFile(path.join(PROJECT_ROOT, 'src/scene/satiScene3D.js'), 'utf8');
  assert.ok(sceneSrc.includes('const isCrystalThinking = Boolean(state.isThinking);'));
  assert.ok(sceneSrc.includes('const isCrystalHandCupping = Boolean(state.isHoveringCrystal) || t < crystalTapBoostUntil;'));
  assert.ok(sceneSrc.includes('} else if (!is2P && isCrystalHandCupping) {'));
  assert.ok(sceneSrc.includes('_rainbowCoreColor'));
  assert.ok(sceneSrc.includes('Math.min(1.38, Math.max(0.72,'));
  assert.ok(sceneSrc.includes('hoverHighlightMesh'));
  assert.ok(sceneSrc.includes('hoverBeaconMesh'));
  assert.ok(sceneSrc.includes('cardBurstPoints'));
  assert.ok(sceneSrc.includes('triggerCardFlipBurst'));
  assert.ok(sceneSrc.includes('hoverGlowTex?.dispose?.()'));
  assert.ok(sceneSrc.includes('hoverBeaconMesh.geometry?.dispose?.()'));
});
