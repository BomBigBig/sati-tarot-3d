import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { setupHeadlessEnv } from '../harness/headlessEnv.mjs';
import { createMockState } from '../harness/testHelpers.mjs';
import * as tarot78 from '../../../src/data/tarot78.js';
import * as tarot78I18n from '../../../src/data/tarot78I18n.js';
import * as divScience from '../../../src/engine/divinationScience.js';
import * as satiBrain from '../../../src/engine/satiBrain.js';
import * as storage from '../../../src/engine/storage.js';
import * as geminiProxy from '../../../backend/geminiProxyServer.js';
import { UI_TEXT } from '../../../src/i18n/translations.js';

setupHeadlessEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../../..');

const EMOJI_RE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}|\u20E3|\uFE0F/u;
const AI_OR_TECH_UI_RE = /(?:\bAI\b|Artificial\s+Intelligence|ปัญญาประดิษฐ์|เอไอ|บอท|\bAPI\b|เซิร์ฟเวอร์)/i;
const deck = tarot78.buildFullDeck78();

function cardByUid(uid, reversed = false) {
  const found = deck.find((c) => c.uid === uid);
  assert.ok(found, `Card uid not found: ${uid}`);
  return reversed ? { ...found, reversed: true } : { ...found, reversed: false };
}

describe('Tier 4 - Scenario 15: Accuracy Ceiling (No Birth Time), 10-Card Future Spread & History Deletion', () => {
  beforeEach(() => {
    geminiProxy.resetModelCooldownForTest();
    geminiProxy.resetReadRateLimitForTest();
    geminiProxy.resetStateRateLimitForTest();
  });

  afterEach(() => {
    geminiProxy.resetModelCooldownForTest();
    geminiProxy.resetReadRateLimitForTest();
    geminiProxy.resetStateRateLimitForTest();
  });

  it('SC-15-01: Excludes nickname strictly from all Thaksa/Kalakini math while keeping warm nickname chat addressing', () => {
    // Tuesday birth (1996-06-25): Sunday letters (อ,ะ,า...) are Kalakini; "อาท" has Kalakini letters in nickname ONLY
    const noFullnameUser = satiBrain.computeNatalProfile({
      fullname: '',
      nickname: 'อาท',
      day: 25,
      month: 6,
      year: 2539
    }, new Date('2026-12-02T05:00:00Z'));

    assert.equal(noFullnameUser.thaksaDetails.hasNameThaksa, false);
    assert.equal(noFullnameUser.thaksaDetails.hasKalakini, false);
    assert.deepEqual(noFullnameUser.thaksaDetails.kalakiniChars, []);
    assert.equal(noFullnameUser.thaksaStrength, '');

    // With fullname containing Kalakini letters -> evaluates fullname only
    const withFullnameKal = satiBrain.computeNatalProfile({
      fullname: 'ธนภัทร อินทร์แก้ว',
      nickname: 'บอม',
      day: 25,
      month: 6,
      year: 2539
    }, new Date('2026-12-02T05:00:00Z'));
    assert.equal(withFullnameKal.thaksaDetails.hasNameThaksa, true);
    assert.equal(withFullnameKal.thaksaDetails.hasKalakini, true);

    const bundleNoFull = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: noFullnameUser,
      now: '2026-12-02T11:00:00Z',
      question: 'งานเดือนหน้าเป็นยังไง',
      cards: [cardByUid('Pentacles_Three'), cardByUid('Wands_Three'), cardByUid('Pentacles_Ten')]
    });
    assert.ok(bundleNoFull.userContext.includes('ให้เรียกด้วยชื่อเล่น "อาท" เสมอ'));
    assert.ok(bundleNoFull.userContext.includes('ห้ามนำชื่อเล่นไปคิดอักษรทักษาหรือกาลกิณีเด็ดขาด'));
    assert.equal(bundleNoFull.userContext.includes('จุดแข็งทักษาชื่อจริง:'), false);
    assert.equal(bundleNoFull.userContext.includes('มีอักษรกาลกิณีในชื่อจริง:'), false);
  });

  it('SC-15-02: Authentic Thai Lunar Calendar verifies 1930-2035 royal dates & Month 5 Day 1 zodiac switch in 7N9B', () => {
    const d1996Jun = divScience.computeThaiLunarDate(1996, 6, 25);
    assert.equal(d1996Jun.exactTable, true);
    assert.equal(d1996Jun.thaiLunarMonth, 8);
    assert.equal(d1996Jun.thaiZodiacYearAD, 1996);

    const dBeforeM5 = divScience.computeThaiLunarDate(1996, 3, 19);
    assert.equal(dBeforeM5.thaiLunarMonth, 4);
    assert.equal(dBeforeM5.phase, 'waning');
    assert.equal(dBeforeM5.lunarDay, 15);
    assert.equal(dBeforeM5.thaiZodiacYearAD, 1995);

    const dOnM5 = divScience.computeThaiLunarDate(1996, 3, 20);
    assert.equal(dOnM5.thaiLunarMonth, 5);
    assert.equal(dOnM5.phase, 'waxing');
    assert.equal(dOnM5.lunarDay, 1);
    assert.equal(dOnM5.thaiZodiacYearAD, 1996);

    const royalFullMoons = [
      [2024, 5, 22, 6, 15],
      [2024, 11, 15, 12, 15],
      [2025, 2, 12, 3, 15],
      [2025, 11, 5, 12, 15],
      [2026, 5, 31, 7, 15]
    ];
    for (const [y, m, d, expMonth, expDay] of royalFullMoons) {
      const ld = divScience.computeThaiLunarDate(y, m, d);
      assert.equal(ld.exactTable, true, `${y}-${m}-${d} should hit exact table`);
      assert.equal(ld.thaiLunarMonth, expMonth, `${y}-${m}-${d} month mismatch`);
      assert.equal(ld.phase, 'waxing', `${y}-${m}-${d} should be waxing`);
      assert.equal(ld.lunarDay, expDay, `${y}-${m}-${d} lunar day mismatch`);
    }

    // 7N9B must use exact Thai lunar month 8 (not Gregorian (6%12)+1 = 7) for 1996-06-25
    const n9b = divScience.computeThai7Number9Base({ day: 25, month: 6, year: 2539 }, { topic: 'work' }, { lang: 'th' });
    assert.equal(n9b.available, true);
    assert.equal(n9b.lunarCalendarSource, 'thai_lunar_exact');
    assert.equal(n9b.thaiLunarMonth, 8);
    assert.equal(n9b.monthBase, 1); // 8 mod 7 -> 1
  });

  it('SC-15-03: Computes real-time Lahiri Sidereal planetary transits (Jupiter/Saturn/Rahu) without birth time & injects into prompts', () => {
    const user = satiBrain.computeNatalProfile({
      nickname: 'บอม',
      day: 25,
      month: 6,
      year: 2539
    }, new Date('2026-12-02T05:00:00Z'));

    const tr = user.siderealTransits;
    assert.ok(tr && tr.available);
    assert.equal(tr.birthSunSign.key, 'gemini');
    assert.equal(tr.transits.saturn.sign.key, 'pisces');
    assert.equal(tr.transits.saturn.relativeHouse, 10);
    assert.ok(tr.transits.jupiter.relativeHouse >= 1 && tr.transits.jupiter.relativeHouse <= 12);
    assert.ok(tr.transits.rahu.relativeHouse >= 1 && tr.transits.rahu.relativeHouse <= 12);
    assert.ok(tr.compactPromptLine.includes('ดาวจรใหญ่จริงวันนี้'));

    const bundle = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: user,
      now: '2026-12-02T05:00:00Z',
      question: 'งานช่วงนี้จะมีจุดขยับไหม',
      cards: [cardByUid('Pentacles_Eight'), cardByUid('Wands_Six'), cardByUid('M_10')]
    });
    assert.ok(bundle.userContext.includes('ดาวจรใหญ่จริงวันนี้'));
    assert.ok(bundle.userContext.includes('เมถุน'));
  });

  it('SC-15-04: Auto-Dynamic 3-Card lenses route questions cleanly while preserving SC-08-01 4 base presets', () => {
    assert.equal(tarot78I18n.listSpread3Presets('th').length, 4);
    assert.equal(tarot78I18n.normalizeSpread3Preset('decision_ab_verdict'), 'past_present_future');

    assert.equal(
      tarot78I18n.inferDynamicSpread3Lens('ควรย้ายงานใหม่ หรือ อยู่บริษัทเดิมต่อดี'),
      'decision_ab_verdict'
    );
    assert.equal(
      tarot78I18n.inferDynamicSpread3Lens('ช่วงนี้เขาคิดยังไงกับเรา จะกลับมาไหม'),
      'other_person_bond'
    );
    assert.equal(
      tarot78I18n.inferDynamicSpread3Lens('นิสัยใจคอและจุดบอดของฉันเป็นยังไง'),
      'self_mirror_growth'
    );
    assert.equal(
      tarot78I18n.inferDynamicSpread3Lens('ทำยังไงดีถึงจะแก้อุปสรรคเรื่องเงิน'),
      'situation_obstacle_advice'
    );

    const dynDecision = tarot78I18n.getSpread3PresetInfo('decision_ab_verdict', 'th');
    assert.deepEqual(dynDecision.positions, ['ทางเลือก A', 'ทางเลือก B', 'จุดชี้ขาด']);

    const patternWithCourts = satiBrain.analyzeSpreadPatterns(
      [cardByUid('Cups_Queen'), cardByUid('Swords_Knight'), cardByUid('Pentacles_King')],
      'th'
    );
    assert.ok(patternWithCourts.includes('ไพ่บุคคลซ้อน'));
  });

  it('SC-15-05: 10-Card Long-Range Future spread routes to medium thinking, uses future positions & keeps natalCards separate', () => {
    for (const lang of ['th', 'en', 'zh']) {
      const fPos = tarot78I18n.getLocalizedFuture10Positions(lang);
      assert.equal(fPos.length, 10);
      assert.notDeepEqual(fPos, tarot78I18n.getLocalizedCelticPositions(lang));
    }

    const futureCards = deck.slice(10, 20);
    const futureBody = {
      lang: 'th',
      userProfile: satiBrain.computeNatalProfile({ nickname: 'บอม', day: 25, month: 6, year: 2539 }),
      natalCards: [],
      activeSpread: futureCards,
      cards: futureCards,
      isNatal10: false,
      isFuture10: true,
      celticPositions: tarot78I18n.getLocalizedFuture10Positions('th'),
      spreadPositions: tarot78I18n.getLocalizedFuture10Positions('th'),
      question: UI_TEXT.th.defaultFuture10Q
    };

    const routeCfg = geminiProxy.resolveThinkingConfigForRequest(futureBody, geminiProxy.PRIMARY_GEMINI_MODEL);
    assert.equal(routeCfg.thinkingLevel, 'medium');
    assert.equal(routeCfg.reason, '10_card_spread');

    const bundle = geminiProxy.buildSatiPromptBundle(futureBody);
    assert.ok(bundle.userContext.includes('จุดยืนปัจจุบันของเรื่องนี้'));
    assert.ok(bundle.userContext.includes('ภาพรวมปลายทาง 1-2 ปีขึ้นไป'));
    assert.ok(bundle.userContext.includes('อนาคต 1-2 ปี'));

    // Offline breakdown renders all 10 future cards
    const mockState = createMockState({
      lang: 'th',
      user: futureBody.userProfile,
      natalCards: []
    });
    const offlineFutureText = satiBrain.synthesizeDeepReply(mockState, UI_TEXT.th.defaultFuture10Q, futureCards, {
      isFuture10: true
    });
    assert.ok(offlineFutureText.length > 80);
    const bd = satiBrain.buildReadingBreakdown(
      {
        text: offlineFutureText,
        meta: {
          isNatal10: false,
          isFuture10: true,
          question: UI_TEXT.th.defaultFuture10Q,
          cards: futureCards,
          spreadPositions: tarot78I18n.getLocalizedFuture10Positions('th')
        }
      },
      '',
      mockState,
      deck
    );
    assert.equal(bd.isReading, true);
    assert.equal(bd.isFuture10, true);
    assert.equal(bd.fullSpreadCards.length, 10);
    assert.ok(bd.fullSpreadCards[9].posLabel.includes('1-2 ปีขึ้นไป'));
  });

  it('SC-15-06: History deletion supports per-day deletion, single-session deletion, delete all & backend sync', async () => {
    const sampleArchives = [
      { id: 's_dec2_a', mode: 'quick3', endedAt: '2026-12-02T14:30:00+07:00', user: { nickname: 'บอม' }, chatHistory: [], usedCount: 3 },
      { id: 's_dec2_b', mode: 'quick3', endedAt: '2026-12-02T09:10:00+07:00', user: { nickname: 'บอม' }, chatHistory: [], usedCount: 1 },
      { id: 's_dec1_a', mode: 'natal10', endedAt: '2026-12-01T20:00:00+07:00', user: { nickname: 'บอม' }, chatHistory: [], usedCount: 10 }
    ];

    const grouped = storage.groupArchivesByDate(sampleArchives);
    assert.equal(grouped.length, 2);
    assert.equal(grouped[0].sessions.length, 2);
    assert.equal(grouped[1].sessions.length, 1);

    const afterDeleteOne = storage.deleteArchiveById(sampleArchives, 's_dec2_a');
    assert.equal(afterDeleteOne.length, 2);
    assert.equal(afterDeleteOne.some((s) => s.id === 's_dec2_a'), false);

    const dec2Key = storage.getArchiveDateKey('2026-12-02T14:30:00+07:00');
    const afterDeleteDay = storage.deleteArchivesByDateKey(sampleArchives, dec2Key);
    assert.equal(afterDeleteDay.length, 1);
    assert.equal(afterDeleteDay[0].id, 's_dec1_a');

    const afterDeleteAll = storage.deleteAllArchives();
    assert.deepEqual(afterDeleteAll, []);

    // Payload preserves activeSpreadMode
    const payload = storage.buildStoragePayload({ user: { email: 'bom@example.com' }, activeSpreadMode: 'future10' });
    assert.equal(payload.activeSpreadMode, 'future10');
  });

  it('SC-15-07: Enforces strict zero-emoji ban and zero AI/tech copy in all new TH/EN/ZH additions', () => {
    const checkKeys = [
      'btnDraw10Opt', 'defaultFuture10Q', 'pickFuture10Prompt', 'archiveModeFuture10Badge',
      'btnDeleteAllArchives', 'btnConfirmDeleteAllArchives', 'btnDeleteDayArchives',
      'btnConfirmDeleteDayArchives', 'btnDeleteSingleArchive', 'btnConfirmDeleteSingleArchive',
      'btnCancelDelete', 'toastDeletedAllArchives', 'toastDeletedSingleArchive',
      'btnClearCurrentHistory', 'btnConfirmClearCurrentHistory', 'toastClearedCurrentHistory',
      'drawGateLockedHint', 'drawGateReadyHint'
    ];
    for (const lang of ['th', 'en', 'zh']) {
      for (const key of checkKeys) {
        const val = UI_TEXT[lang][key];
        const str = typeof val === 'function' ? val('บอม', 3) : String(val || '');
        assert.ok(str.length > 0, `Missing ${lang}.${key}`);
        assert.equal(EMOJI_RE.test(str), false, `Emoji found in ${lang}.${key}: ${str}`);
        assert.equal(AI_OR_TECH_UI_RE.test(str), false, `AI/tech term found in ${lang}.${key}: ${str}`);
      }
      for (const pos of tarot78I18n.getLocalizedFuture10Positions(lang)) {
        assert.equal(EMOJI_RE.test(pos), false, `Emoji found in future10 position (${lang}): ${pos}`);
      }
    }
    const indexHtml = fs.readFileSync(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
    assert.equal(EMOJI_RE.test(indexHtml), false, 'Emoji found in index.html');
    assert.ok(indexHtml.includes('id="btn-draw-10-opt"'));
    assert.equal(/id="btn-draw-10-opt"[^>]*class="[^"]*\bhidden\b/.test(indexHtml), false, '#btn-draw-10-opt must be visible in table dock');
  });
});
