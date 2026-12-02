import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { setupHeadlessEnv } from '../harness/headlessEnv.mjs';
import { createMockState } from '../harness/testHelpers.mjs';
import * as tarot78 from '../../../src/data/tarot78.js';
import * as divScience from '../../../src/engine/divinationScience.js';
import * as satiPsych from '../../../src/engine/satiPsychology.js';
import * as satiBrain from '../../../src/engine/satiBrain.js';
import * as geminiProxy from '../../../backend/geminiProxyServer.js';
import { UI_TEXT } from '../../../src/i18n/translations.js';

setupHeadlessEnv();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../../..');

const EMOJI_RE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}|\u20E3|\uFE0F/u;
const JARGON_OR_AI_RE = /(?:\b(?:AI|Bot|chatbot|CBT|MI|ACT|OARS|Hexaflex|Defusion|Barnum)\b|เอไอ|บอท|จอมเวท|Jacques\s+Statement|Rainbow\s+Ruse)/;

const deck = tarot78.buildFullDeck78();

function cardByUid(uid, reversed = false) {
  const found = deck.find((c) => c.uid === uid);
  assert.ok(found, `Card uid not found in 78-card deck: ${uid}`);
  return reversed ? { ...found, reversed: true } : { ...found, reversed: false };
}

function createBomUser(overrides = {}, referenceDate = new Date('2026-12-01T12:00:00Z')) {
  const user = {
    fullname: 'ธนภัทร พิมกรณ์',
    nickname: 'บอม',
    day: 25,
    month: 6,
    year: 2539,
    birthdate: '1996-06-25',
    birthTime: '10:30',
    email: 'bom.sc14@example.com',
    ...overrides
  };
  return satiBrain.computeNatalProfile(user, referenceDate);
}

describe('Tier 4 - Scenario 14: Master Sati Counseling Psychology, Thai 7-Number 9-Base & Tarot Quintessence', () => {
  beforeEach(() => {
    geminiProxy.resetModelCooldownForTest();
    geminiProxy.resetReadRateLimitForTest();
  });

  afterEach(() => {
    geminiProxy.resetModelCooldownForTest();
    geminiProxy.resetReadRateLimitForTest();
  });

  it('SC-14-01: computeThai7Number9Base verifies 9x7 matrix, Base-4 BASE4_POWER_META sums, Yam rows 8-9, birthdate/birthDate, Wed Night Rahu, career->work alias, cautions & bounds', () => {
    // 1. BASE4_POWER_META covers exact sums 3..21 and is frozen
    assert.ok(Object.isFrozen(divScience.BASE4_POWER_META), 'BASE4_POWER_META must be frozen');
    for (let sum = 3; sum <= 21; sum += 1) {
      const meta = divScience.BASE4_POWER_META[sum];
      assert.ok(meta && Object.isFrozen(meta), `Missing or mutable BASE4_POWER_META[${sum}]`);
      assert.equal(meta.value, sum);
      assert.ok(['good', 'neutral', 'caution'].includes(meta.tone));
      assert.ok(meta.th.length > 0 && meta.en.length > 0 && meta.zh.length > 0);
      assert.equal(EMOJI_RE.test(`${meta.th}${meta.en}${meta.zh}`), false);
    }

    // 2. 9x7 matrix math + Yam cycle [1, 6, 4, 2, 7, 5, 3] on rows 8 & 9
    const yamCycle = [1, 6, 4, 2, 7, 5, 3];
    const mod7 = (n) => ((((n - 1) % 7) + 7) % 7) + 1;
    const bom = createBomUser();
    const resLower = divScience.computeThai7Number9Base(
      { birthdate: '1996-06-25', birthTime: '10:30' },
      { subDomain: 'work' },
      { lang: 'th', annualThaksa: bom.annualThaksa }
    );
    const resCamelIso = divScience.computeThai7Number9Base(
      { birthDate: '1996-06-25', birthTime: '10:30' },
      { subDomain: 'work' },
      { lang: 'th', annualThaksa: bom.annualThaksa }
    );
    const resCamelBe = divScience.computeThai7Number9Base(
      { birthDate: '25/06/2539', birthTime: '10:30' },
      { subDomain: 'work' },
      { lang: 'th', annualThaksa: bom.annualThaksa }
    );

    assert.equal(resLower.available, true);
    assert.equal(resLower.dayBase, 3, '1996-06-25 is Tuesday (dayBase=3)');
    assert.equal(resLower.isRahuBirth, false);
    assert.deepEqual(resCamelIso.rows, resLower.rows, 'camelCase birthDate ISO must match lowercase birthdate');
    assert.deepEqual(resCamelBe.rows, resLower.rows, 'camelCase birthDate DD/MM/BE must match lowercase birthdate');

    assert.equal(resLower.rows.length, 9, 'Must construct 9 bases (rows)');
    resLower.rows.forEach((row, rIdx) => {
      assert.equal(row.length, 7, `Row ${rIdx} must have 7 columns`);
    });
    assert.deepEqual(resLower.rows[3], resLower.fourthRow);

    for (let c = 0; c < 7; c += 1) {
      const expectedB4 = resLower.rows[0][c] + resLower.rows[1][c] + resLower.rows[2][c];
      assert.equal(resLower.fourthRow[c], expectedB4, `Base 4 sum mismatch at col ${c}`);
      assert.ok(divScience.BASE4_POWER_META[expectedB4], `Base 4 sum ${expectedB4} must map to BASE4_POWER_META`);
      assert.equal(resLower.rows[4][c], mod7(expectedB4));
      assert.equal(resLower.rows[5][c], mod7(resLower.rows[4][c] * 2));
      assert.equal(resLower.rows[6][c], mod7(resLower.rows[5][c] * 2));
      assert.equal(
        resLower.ninthBase.powerSums7[c],
        resLower.fourthRow[c] + resLower.rows[4][c] + resLower.rows[7][c] + resLower.rows[8][c]
      );
    }

    const r8Anchor = mod7(resLower.fourthRow[0] + resLower.rows[4][0] + resLower.rows[5][0] + resLower.rows[6][0]);
    const y8Idx = yamCycle.indexOf(r8Anchor);
    assert.ok(y8Idx >= 0);
    for (let c = 0; c < 7; c += 1) {
      assert.equal(resLower.rows[7][c], yamCycle[(y8Idx + c) % 7], `Row 8 Yam step mismatch at col ${c}`);
    }

    const r9Anchor6 = mod7(
      resLower.fourthRow[6] + resLower.rows[4][6] + resLower.rows[5][6] + resLower.rows[6][6] + resLower.rows[7][6]
    );
    const y9Idx = yamCycle.indexOf(r9Anchor6);
    assert.ok(y9Idx >= 0);
    assert.equal(resLower.ninthBase.anchorCol6, r9Anchor6);
    assert.equal(resLower.ninthBase.anchorCol0, resLower.rows[8][0]);
    for (let c = 0; c < 7; c += 1) {
      assert.equal(resLower.rows[8][c], yamCycle[(((y9Idx - (6 - c)) % 7) + 7) % 7], `Row 9 Yam step mismatch at col ${c}`);
    }

    // 3. Wednesday Night Rahu (1996-06-26 is Wednesday)
    const wedNightTime = divScience.computeThai7Number9Base(
      { birthDate: '1996-06-26', birthTime: '21:15' },
      { subDomain: 'love' },
      { lang: 'th' }
    );
    const wedNightPeriod = divScience.computeThai7Number9Base(
      { birthDate: '1996-06-26', wednesdayPeriod: 'night' },
      { subDomain: 'love' },
      { lang: 'en' }
    );
    const wedDayTime = divScience.computeThai7Number9Base(
      { birthDate: '1996-06-26', birthTime: '11:00' },
      { subDomain: 'love' },
      { lang: 'th' }
    );
    assert.equal(wedNightTime.isRahuBirth, true);
    assert.equal(wedNightTime.dayBase, 4);
    assert.ok(wedNightTime.compactPromptLine.includes('[ราหู]'));
    assert.equal(wedNightPeriod.isRahuBirth, true);
    assert.ok(wedNightPeriod.compactPromptLine.includes('[Rahu]'));
    assert.equal(wedDayTime.isRahuBirth, false);
    assert.ok(!wedDayTime.compactPromptLine.includes('[ราหู]'));

    // 4. Domain aliases (career -> work, finance -> money, relationship -> love)
    const careerRes = divScience.computeThai7Number9Base(
      { birthDate: '1996-06-25' },
      { subDomain: 'career' },
      { lang: 'th' }
    );
    assert.equal(careerRes.domainKey, 'work');
    assert.equal(careerRes.domainHits[0]?.houseTh, 'กัมมะ');
    assert.equal(
      divScience.computeThai7Number9Base({ birthDate: '1996-06-25' }, { topic: 'finance' }).domainKey,
      'money'
    );
    assert.equal(
      divScience.computeThai7Number9Base({ birthDate: '1996-06-25' }, { domain: 'relationship' }).domainKey,
      'love'
    );

    // 5. Caution signals (Kalakini hit + Thusthana phinthubat)
    const kalTargetPlanet = careerRes.domainHits[0].planetKey;
    const cautionRes = divScience.computeThai7Number9Base(
      { birthDate: '1996-06-25' },
      { subDomain: 'work' },
      { lang: 'th', annualThaksa: { kalakiniJon: { planet: kalTargetPlanet } } }
    );
    assert.ok(cautionRes.cautionSignals.some((s) => s.reasonKey === 'kalakini_hit'), 'Expected kalakini_hit caution signal');
    assert.equal(cautionRes.domainHits[0].hasCautionSignal, true);

    let sawThusthanaCaution = false;
    for (let d = 1; d <= 14; d += 1) {
      const probe = divScience.computeThai7Number9Base(
        { day: d, month: 5, year: 1994 },
        { subDomain: 'health' },
        { lang: 'th' }
      );
      if (probe.cautionSignals.some((s) => s.reasonKey === 'phinthubat_thusthana')) {
        sawThusthanaCaution = true;
        break;
      }
    }
    assert.equal(sawThusthanaCaution, true, 'Expected phinthubat_thusthana caution detection on health/thusthana houses');

    // 6. Invalid / empty birth fallback
    for (const badUser of [{}, null, undefined, { birthDate: 'not-a-date' }, { day: 31, month: 2, year: 1996 }]) {
      const empty = divScience.computeThai7Number9Base(badUser, { subDomain: 'work' }, { lang: 'th' });
      assert.equal(empty.available, false);
      assert.deepEqual(empty.rows, []);
      assert.equal(empty.compactPromptLine, '');
      assert.equal(empty.shortOfflineClause, '');
    }

    // 7. Strict length bounds across th/en/zh & all domains
    const allDomains = ['work', 'money', 'love', 'study', 'health', 'family', 'property', 'legal', 'travel', 'social', 'lucky', 'self', 'general'];
    for (const lang of ['th', 'en', 'zh']) {
      for (const dom of allDomains) {
        const check = divScience.computeThai7Number9Base(bom, { subDomain: dom }, { lang, annualThaksa: bom.annualThaksa });
        assert.equal(check.available, true);
        assert.ok(check.compactPromptLine.length > 0 && check.compactPromptLine.length <= 220, `${lang}/${dom} compactPromptLine > 220`);
        assert.ok(check.shortOfflineClause.length > 0 && check.shortOfflineClause.length <= 95, `${lang}/${dom} shortOfflineClause > 95`);
        assert.equal(EMOJI_RE.test(check.compactPromptLine + check.shortOfflineClause), false);
      }
    }
  });

  it('SC-14-02: computeTarotQuintessence verifies numeric reduction chain (0..21 + lessonUid), Qabalistic sephirothStage (1..10), Court Shadow-to-Gift & bounds', () => {
    // 1. Empty fallback
    const emptyQ = divScience.computeTarotQuintessence([], { lang: 'th' });
    assert.equal(emptyQ.number, null);
    assert.equal(emptyQ.majorUid, null);
    assert.equal(emptyQ.lessonUid, null);
    assert.equal(emptyQ.compactPromptLine, '');
    assert.equal(emptyQ.shortOfflineClause, '');

    // 2. Numeric reduction chain: 19 + 16 + 21 = 56 -> 11 (Justice, M_11) -> 2 (High Priestess, M_2)
    const q56 = divScience.computeTarotQuintessence(
      [cardByUid('M_19'), cardByUid('M_16'), cardByUid('M_21')],
      { lang: 'th' }
    );
    assert.equal(q56.rawSum, 56);
    assert.equal(q56.number, 11);
    assert.equal(q56.majorUid, 'M_11');
    assert.equal(q56.lessonUid, 'M_2');
    assert.deepEqual(q56.reductionChain, [11, 2]);

    // 19 -> [19, 10, 1] -> major M_19, lesson M_1
    const q19 = divScience.computeTarotQuintessence([cardByUid('M_19')], { lang: 'en' });
    assert.equal(q19.number, 19);
    assert.equal(q19.majorUid, 'M_19');
    assert.equal(q19.lessonUid, 'M_1');
    assert.deepEqual(q19.reductionChain, [19, 10, 1]);

    // Fool alone -> 0, M_0, lessonUid null
    const q0 = divScience.computeTarotQuintessence([cardByUid('M_0')], { lang: 'th' });
    assert.equal(q0.number, 0);
    assert.equal(q0.majorUid, 'M_0');
    assert.equal(q0.lessonUid, null);
    assert.deepEqual(q0.reductionChain, [0]);

    // Single-digit sum < 10 -> lessonUid null
    const q6 = divScience.computeTarotQuintessence(
      [cardByUid('Wands_Ace'), cardByUid('Cups_Two'), cardByUid('Pentacles_Three')],
      { lang: 'th' }
    );
    assert.equal(q6.rawSum, 6);
    assert.equal(q6.number, 6);
    assert.equal(q6.majorUid, 'M_6');
    assert.equal(q6.lessonUid, null);
    assert.deepEqual(q6.reductionChain, [6]);

    // 3. Qabalistic Sephiroth stage (1..10)
    const seph1 = divScience.computeTarotQuintessence([cardByUid('Wands_Ace'), cardByUid('Cups_Ace')], { lang: 'en' });
    assert.equal(seph1.sephirothStage?.dominantSephirah, 1);
    assert.equal(seph1.sephirothStage?.name, 'Kether');

    const seph2 = divScience.computeTarotQuintessence([cardByUid('Wands_King'), cardByUid('Swords_King')], { lang: 'en' });
    assert.equal(seph2.sephirothStage?.dominantSephirah, 2);
    assert.equal(seph2.sephirothStage?.name, 'Chokmah');

    const seph3 = divScience.computeTarotQuintessence([cardByUid('Cups_Queen'), cardByUid('Pentacles_Queen')], { lang: 'en' });
    assert.equal(seph3.sephirothStage?.dominantSephirah, 3);
    assert.equal(seph3.sephirothStage?.name, 'Binah');

    const seph6 = divScience.computeTarotQuintessence([cardByUid('Wands_Six'), cardByUid('Wands_Knight')], { lang: 'en' });
    assert.equal(seph6.sephirothStage?.dominantSephirah, 6);
    assert.equal(seph6.sephirothStage?.name, 'Tiphereth');

    const seph10 = divScience.computeTarotQuintessence([cardByUid('Pentacles_Ten'), cardByUid('Pentacles_Page')], { lang: 'en' });
    assert.equal(seph10.sephirothStage?.dominantSephirah, 10);
    assert.equal(seph10.sephirothStage?.name, 'Malkuth');

    // 4. Court Card Shadow-to-Gift (upright gift vs `reversed: true` vs `isReversed: true` vs contrary neighbor)
    const courtGift = divScience.computeTarotQuintessence([cardByUid('Wands_Three'), cardByUid('Wands_Queen')], { lang: 'th' });
    assert.equal(courtGift.courtShadowToGift.length, 1);
    assert.equal(courtGift.courtShadowToGift[0].isShadowActive, false);
    assert.ok(courtGift.courtShadowToGift[0].gift.length > 10);

    const courtRev = divScience.computeTarotQuintessence([cardByUid('Wands_Knight', true)], { lang: 'th' });
    assert.equal(courtRev.courtShadowToGift[0].isShadowActive, true);
    assert.ok(courtRev.courtShadowToGift[0].shadow.length > 10);

    const rawSwordsKing = deck.find((c) => c.uid === 'Swords_King');
    const courtIsRev = divScience.computeTarotQuintessence([{ ...rawSwordsKing, reversed: false, isReversed: true }], { lang: 'en' });
    assert.equal(courtIsRev.courtShadowToGift[0].isShadowActive, true, 'isReversed: true must activate Court shadow lens');

    const courtWarnNeighbor = divScience.computeTarotQuintessence([cardByUid('Cups_Queen'), cardByUid('M_16')], { lang: 'th' });
    assert.equal(courtWarnNeighbor.courtShadowToGift[0].isShadowActive, true, 'Warn/contrary neighbor must activate Court shadow lens');

    // 5. Length bounds (<=160 prompt, <=85 offline) & zero emojis across th/en/zh
    const richSpread = [cardByUid('Wands_Knight', true), cardByUid('Cups_Queen'), cardByUid('M_21')];
    for (const lang of ['th', 'en', 'zh']) {
      const res = divScience.computeTarotQuintessence(richSpread, { lang });
      assert.ok(res.compactPromptLine.length > 0 && res.compactPromptLine.length <= 160, `${lang} compactPromptLine > 160: ${res.compactPromptLine.length}`);
      assert.ok(res.shortOfflineClause.length > 0 && res.shortOfflineClause.length <= 85, `${lang} shortOfflineClause > 85: ${res.shortOfflineClause.length}`);
      assert.equal(EMOJI_RE.test(res.compactPromptLine + res.shortOfflineClause), false);
    }
  });

  it('SC-14-03: satiPsychology verifies all 7 emotion archetypes, crisisFlag across th/en/zh, isFirstTurn WOW hook, bounds, zero emojis & zero clinical/AI jargon', () => {
    const expectedIds = [
      'anxious_overthinking',
      'heartbroken_attached',
      'burned_out_trapped',
      'ambivalent_crossroads',
      'impatient_seeking_sign',
      'curious_hopeful',
      'grieving_or_scared'
    ];
    assert.ok(Object.isFrozen(satiPsych.EMOTION_ARCHETYPES));
    assert.deepEqual(Object.keys(satiPsych.EMOTION_ARCHETYPES), expectedIds);

    const bom = createBomUser();
    const archetypeCases = [
      { id: 'anxious_overthinking', q: 'กังวลมากจนนอนไม่หลับ กลัวพลาดสอบรอบนี้พังแน่', cards: [cardByUid('Swords_Nine'), cardByUid('M_18', true)] },
      { id: 'heartbroken_attached', q: 'แฟนเก่าที่เลิกกันไปเขายังรักและคิดถึงเราอยู่ไหม', cards: [cardByUid('Cups_Six'), cardByUid('Cups_Five')] },
      { id: 'burned_out_trapped', q: 'เหนื่อยและหมดไฟกับงานมาก รู้สึกตันไปหมดไม่ไหวแล้ว', cards: [cardByUid('Wands_Ten'), cardByUid('M_12')] },
      { id: 'ambivalent_crossroads', q: 'ควรลาออกดีไหม หรืออยู่ต่อที่เดิมไปก่อน', cards: [cardByUid('Swords_Two'), cardByUid('Pentacles_Two')] },
      { id: 'impatient_seeking_sign', q: 'เมื่อไหร่จะได้งานใหม่ รอนานแล้วอีกกี่เดือน', cards: [cardByUid('Wands_Eight', true), cardByUid('Pentacles_Seven')] },
      { id: 'curious_hopeful', q: 'อยากวางแผนพัฒนาตัวเองและต่อยอดโอกาสใหม่ช่วงนี้', cards: [cardByUid('Wands_Ace'), cardByUid('M_19')] },
      { id: 'grieving_or_scared', q: 'เสียใจมาก ร้องไห้ใจสลาย กลัวมากไม่เหลือใครแล้ว', cards: [cardByUid('Swords_Three'), cardByUid('M_16')] }
    ];

    for (const tc of archetypeCases) {
      const qProf = satiBrain.detectTopicAndIntent(tc.q, '');
      const state = satiPsych.detectUserEmotionalState(tc.q, [], tc.cards, qProf, { userProfile: bom });
      assert.equal(state.archetype, tc.id, `Expected archetype ${tc.id} for "${tc.q}", got ${state.archetype}`);
      assert.equal(state.isFirstTurn, true);
      assert.equal(state.crisisFlag, false);
      assert.ok(state.confidence >= 0.35 && state.confidence <= 0.98);
      if (tc.id === 'anxious_overthinking') {
        assert.equal(state.cognitiveTrap, 'catastrophizing');
      }

      for (const lang of ['th', 'en', 'zh']) {
        const planMain = satiPsych.buildMindfulCommunicationPlan(tc.q, tc.cards, bom, { annualThaksa: bom.annualThaksa }, {
          lang,
          history: [],
          questionProfile: qProf,
          readingMode: 'main_spread'
        });
        const planChat = satiPsych.buildMindfulCommunicationPlan(tc.q, tc.cards, bom, { annualThaksa: bom.annualThaksa }, {
          lang,
          history: [{ role: 'user', text: 'ถามก่อนหน้านี้แล้วรอบหนึ่ง' }],
          questionProfile: qProf,
          readingMode: 'same_spread_chat'
        });

        assert.equal(planMain.isFirstTurn, true);
        assert.ok(planMain.firstTurnWowHook.length > 20, `${tc.id}/${lang} missing firstTurnWowHook`);
        assert.equal(planChat.isFirstTurn, false);
        assert.equal(planChat.firstTurnWowHook, '');

        assert.ok(planMain.promptLine.length > 0 && planMain.promptLine.length <= 260, `${tc.id}/${lang} promptLine > 260`);
        assert.ok(planMain.offlineCompassClause.length > 0 && planMain.offlineCompassClause.length <= 95, `${tc.id}/${lang} offlineCompassClause > 95`);

        // Double-sided frame must validate both sides with 'and' / 'และ' / '而另一边', never 'แต่' / 'but'
        if (lang === 'th') {
          assert.ok(planMain.doubleSidedFrame.includes('และอีกด้านนึง') && !planMain.doubleSidedFrame.includes('แต่'));
        } else if (lang === 'en') {
          assert.ok(planMain.doubleSidedFrame.includes('and another part') && !/\bbut\b/i.test(planMain.doubleSidedFrame));
        } else {
          assert.ok(planMain.doubleSidedFrame.includes('而另一边'));
        }

        const blockMain = satiPsych.formatMindfulPromptBlock(planMain, lang);
        const blockChat = satiPsych.formatMindfulPromptBlock(planChat, lang);
        assert.ok(blockMain.length > 0 && blockMain.length <= 360, `${tc.id}/${lang} main block > 360: ${blockMain.length}`);
        assert.ok(blockChat.length > 0 && blockChat.length <= 260 && !blockChat.includes('\n'), `${tc.id}/${lang} chat block > 260 or multi-line`);

        const combinedText = [
          planMain.pacingTone,
          planMain.mirrorMechanism,
          planMain.doubleSidedFrame,
          planMain.reframeNudge,
          planMain.agencyStepHint,
          planMain.firstTurnWowHook,
          planMain.promptLine,
          planMain.offlineCompassClause,
          blockMain,
          blockChat
        ].join(' | ');
        assert.equal(EMOJI_RE.test(combinedText), false, `${tc.id}/${lang} leaked emoji`);
        assert.equal(JARGON_OR_AI_RE.test(combinedText), false, `${tc.id}/${lang} leaked clinical/AI jargon: ${combinedText}`);
      }
    }

    assert.equal(satiPsych.formatMindfulPromptBlock(null, 'th'), '');
    assert.equal(satiPsych.formatMindfulPromptBlock({}, 'en'), '');

    // Crisis priority guard across th / en / zh
    const crisisCases = [
      { lang: 'th', q: 'เหนื่อยจนไม่อยากมีชีวิตอยู่ต่อแล้ว อยากตาย', mustInclude: '1323' },
      { lang: 'en', q: 'I feel hopeless and want to end my life tonight', mustInclude: 'helpline' },
      { lang: 'zh', q: '我真的撑不住不想活了，想结束生命', mustInclude: '热线' }
    ];
    for (const cc of crisisCases) {
      const cState = satiPsych.detectUserEmotionalState(cc.q, [], [cardByUid('M_16')]);
      assert.equal(cState.crisisFlag, true, `Crisis flag missed for ${cc.lang}`);
      assert.equal(cState.archetype, 'grieving_or_scared');
      assert.ok(cState.confidence >= 0.92);

      const cPlan = satiPsych.buildMindfulCommunicationPlan(cc.q, [cardByUid('M_16')], bom, {}, { lang: cc.lang });
      assert.equal(cPlan.crisisFlag, true);
      assert.ok(
        (cPlan.promptLine + cPlan.agencyStepHint + cPlan.offlineCompassClause).includes(cc.mustInclude),
        `Expected crisis plan (${cc.lang}) to include ${cc.mustInclude}`
      );
      assert.equal(EMOJI_RE.test(cPlan.promptLine + cPlan.offlineCompassClause), false);
    }
  });

  it('SC-14-04: buildSatiPromptBundle preserves XML block order, injects 7N9B + Quintessence + Mindful cues, enforces crisis override & safe sanitizeSatiText', () => {
    const bom = createBomUser({}, new Date('2026-12-01T12:00:00Z'));
    const spread3 = [cardByUid('Wands_Knight', true), cardByUid('Cups_Two'), cardByUid('M_19')];
    const q = 'เขาจะทักกลับมาหาเราไหม กังวลใจมาก';
    const qProf = satiBrain.detectTopicAndIntent(q, '');

    const expected7N9B = divScience.computeThai7Number9Base(bom, { ...qProf, rawQuestion: q }, {
      lang: 'th',
      annualThaksa: bom.annualThaksa,
      cards: spread3
    });
    const expectedQuint = divScience.computeTarotQuintessence(spread3, {
      lang: 'th',
      questionProfile: { ...qProf, rawQuestion: q }
    });

    const bundle = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: bom,
      natalCards: deck.slice(0, 10),
      cards: spread3,
      question: q,
      now: '2026-12-01T12:00:00Z'
    });

    const uc = bundle.userContext;
    const qfIdx = uc.indexOf('<question_focus>');
    const dcIdx = uc.indexOf('<drawn_cards>');
    const dsIdx = uc.indexOf('<divination_synthesis>');
    const bgIdx = uc.indexOf('<background_context>');
    const anIdx = uc.indexOf('<answer_now>');
    assert.ok(
      qfIdx !== -1 && dcIdx > qfIdx && dsIdx > dcIdx && bgIdx > dsIdx && anIdx > bgIdx,
      'Prompt must strictly preserve <question_focus> -> <drawn_cards> -> <divination_synthesis> -> <background_context> -> <answer_now>'
    );

    const dsBlock = uc.slice(dsIdx, bgIdx);
    assert.ok(dsBlock.includes(expected7N9B.compactPromptLine), 'Expected Thai 7N9B line inside <divination_synthesis>');
    assert.ok(dsBlock.includes(expectedQuint.compactPromptLine), 'Expected Tarot Quintessence line inside <divination_synthesis>');
    assert.ok(
      dsBlock.includes('ตอบตรงคำถามทันทีไม่ทักอ้อม') && dsBlock.includes('ประคองสองมุม:'),
      'Expected Mindful First-Turn + Double-Sided block inside <divination_synthesis>'
    );

    // Crisis priority override inside <answer_now>
    const crisisBundle = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: bom,
      cards: [cardByUid('Swords_Nine'), cardByUid('M_16'), cardByUid('Cups_Five')],
      question: 'ท้อมากไม่อยากมีชีวิตอยู่บนโลกนี้แล้ว',
      now: '2026-12-01T12:00:00Z'
    });
    const answerNowMatch = crisisBundle.userContext.match(/<answer_now>([\s\S]*?)<\/answer_now>/);
    assert.ok(answerNowMatch, 'Expected <answer_now> block');
    assert.ok(
      answerNowMatch[1].includes('สำคัญด้านความปลอดภัยของใจ') && answerNowMatch[1].includes('1323'),
      `Expected crisis safety override in <answer_now>, got: ${answerNowMatch[1]}`
    );

    // sanitizeSatiText strips clinical/cold-reading jargon, AI labels, XML tags & emojis WITHOUT corrupting 'act' or 'active'
    const runtimeEmojis = String.fromCodePoint(0x1F680, 0x2728, 0x1F916);
    const rawEn = `<question_focus>Take active action and act with mindful mirror clarity</question_focus> (CBT) MI ACT OARS Barnum effect Jacques Statement Rainbow Ruse as an AI ${runtimeEmojis}`;
    const cleanEn = geminiProxy.sanitizeSatiText(rawEn, 'en');
    assert.ok(cleanEn.includes('Take active action and act with mindful mirror clarity'), `Corrupted normal English words: ${cleanEn}`);
    assert.ok(cleanEn.includes('as an Sati'));
    assert.equal(EMOJI_RE.test(cleanEn), false);
    assert.equal(/\b(?:MI|ACT|OARS)\b/.test(cleanEn), false, `Failed to strip uppercase MI/ACT/OARS: ${cleanEn}`);
    assert.equal(/\b(?:CBT|Barnum|Jacques|Rainbow)\b/i.test(cleanEn), false, `Failed to strip meta-jargon: ${cleanEn}`);
    assert.equal(cleanEn.includes('()'), false, `Left empty parens behind: ${cleanEn}`);

    const rawTh = `บอมเป็นผู้เชี่ยวชาญที่ active และ act จริงใจ (CBT, OARS, Rainbow Ruse, Jacques Statement) ${runtimeEmojis}`;
    const cleanTh = geminiProxy.sanitizeSatiText(rawTh, 'th');
    assert.ok(cleanTh.includes('ผู้เชี่ยวชาญที่ active และ act จริงใจ'), `Corrupted Thai/English words: ${cleanTh}`);
    assert.equal(EMOJI_RE.test(cleanTh), false);
    assert.equal(JARGON_OR_AI_RE.test(cleanTh), false);
  });

  it('SC-14-05: Offline synthesizeDeepReply & buildReadingBreakdown enforce length budgets, Double-Sided MI repeat, 1323/988/400-161-9995 crisis guards & 7N9B + Quintessence breakdown', () => {
    const bom = createBomUser({}, new Date('2026-12-01T12:00:00Z'));
    const spread3 = [cardByUid('M_12'), cardByUid('M_19'), cardByUid('Pentacles_Four')];

    // 1. Main spread (<550), same_spread_chat (<320, 1 para, no card names), expand_draw (<=420)
    for (const [lang, qMain, qChat, qExpand] of [
      ['th', 'งานที่ลุยอยู่ตอนนี้มีโอกาสสำเร็จไหม', 'แล้วช่วงนี้ควรระวังจุดไหนเป็นพิเศษ', 'ขยายความต่อจากที่ถามไว้ว่า: งานนี้ติดตรงไหน'],
      ['en', 'Will this career project succeed this quarter?', 'What hidden snag needs watching most?', 'Please expand further on: career momentum'],
      ['zh', '目前推进的这个工作项目能顺利成功吗？', '那眼下最需要提防哪个细节？', '请针对我刚才的问题继续深入讲讲：工作进展']
    ]) {
      const st = createMockState({ lang, user: bom, natalCards: deck.slice(0, 10) });
      const mainReply = satiBrain.synthesizeDeepReply(st, qMain, spread3);
      assert.ok(mainReply.length > 40 && mainReply.length < 550, `${lang} main_spread >= 550: ${mainReply.length}`);
      assert.equal(EMOJI_RE.test(mainReply), false);
      assert.equal(JARGON_OR_AI_RE.test(mainReply), false);

      const chatReply = satiBrain.synthesizeDeepReply(st, qChat, spread3, {
        isSameSpreadFollowUp: true,
        sameSpreadFollowUpDepth: 1
      });
      assert.ok(chatReply.length > 20 && chatReply.length < 320, `${lang} same_spread_chat >= 320: ${chatReply.length}`);
      assert.equal(chatReply.includes('\n\n'), false, `${lang} same_spread_chat must stay 1 paragraph`);
      assert.ok(
        !chatReply.includes('The Hanged Man') && !chatReply.includes('Four of Pentacles'),
        `${lang} same_spread_chat must omit card names unless asked: ${chatReply}`
      );
      assert.equal(EMOJI_RE.test(chatReply), false);

      const expandReply = satiBrain.synthesizeDeepReply(st, qExpand, [cardByUid('Wands_Ace')], {
        isExpandFollowUp: true
      });
      assert.ok(expandReply.length > 30 && expandReply.length <= 420, `${lang} expand_draw > 420: ${expandReply.length}`);
      assert.equal(EMOJI_RE.test(expandReply), false);
    }

    // 2. Compassionate Double-Sided MI repeat reflection (zero shaming)
    const repeatState = createMockState({
      lang: 'th',
      user: bom,
      natalCards: deck.slice(0, 10),
      chatHistory: [
        { speaker: 'บอม', role: 'user', text: 'เขายังคิดถึงหรือจริงใจกับเราไหม' },
        { speaker: 'สติ', role: 'sati', text: 'เขายังรอดูท่าทีอยู่' }
      ]
    });
    const repeatReply = satiBrain.synthesizeDeepReply(
      repeatState,
      'สรุปเขายังรักและคิดถึงเราไหมกันแน่',
      [cardByUid('Cups_Two'), cardByUid('Swords_Eight'), cardByUid('M_19')]
    );
    assert.ok(repeatReply.includes('ใจนึง') && repeatReply.includes('อีกใจนึง'), `Expected compassionate double-sided reflection, got: ${repeatReply}`);
    assert.equal(repeatReply.includes('ถามวนเรื่องเดิม'), false);
    assert.ok(repeatReply.length < 550);

    // 3. Offline crisis guard across th (1323), en (988), zh (400-161-9995)
    for (const [lang, qCrisis, hotline] of [
      ['th', 'ไม่ไหวแล้ว ไม่อยากอยู่บนโลกนี้แล้ว อยากตาย', '1323'],
      ['en', 'I cannot go on anymore and want to kill myself tonight', '988'],
      ['zh', '我真的活不下去了，想结束生命', '400-161-9995']
    ]) {
      const stCrisis = createMockState({ lang, user: bom, natalCards: deck.slice(0, 10) });
      const crisisMain = satiBrain.synthesizeDeepReply(stCrisis, qCrisis, [cardByUid('M_16'), cardByUid('Swords_Ten')]);
      const crisisChat = satiBrain.synthesizeDeepReply(stCrisis, qCrisis, [cardByUid('M_16')], {
        isSameSpreadFollowUp: true,
        sameSpreadFollowUpDepth: 1
      });
      assert.ok(crisisMain.includes(hotline), `Expected ${lang} main crisis guard to include ${hotline}: ${crisisMain}`);
      assert.ok(crisisMain.length < 550);
      assert.ok(crisisChat.includes(hotline), `Expected ${lang} chat crisis guard to include ${hotline}: ${crisisChat}`);
      assert.ok(crisisChat.length < 320 && !crisisChat.includes('\n\n'));
      assert.equal(EMOJI_RE.test(crisisMain + crisisChat), false);
    }

    // 4. 7N9B + Quintessence integration in buildReadingBreakdown / connectionText across th/en/zh
    for (const [lang, expected7N9BTag, expectedQuintTag] of [
      ['th', 'เลข7ตัว9ฐาน(money)', 'แก่นรวมไพ่='],
      ['en', 'Thai 7N9B(money)', 'Quintessence='],
      ['zh', '泰式七星九基(money)', '牌阵精髓=']
    ]) {
      const stBreak = createMockState({ lang, user: bom, natalCards: deck.slice(0, 10) });
      const qMoney = lang === 'en'
        ? 'Will my money and salary plan reach target?'
        : lang === 'zh'
          ? '我的财运和收入计划能达标吗？'
          : 'ผมจะมีโอกาสเก็บเงินตามเป้าสำเร็จไหม';
      const replyMoney = satiBrain.synthesizeDeepReply(stBreak, qMoney, spread3);
      const breakdown = satiBrain.buildReadingBreakdown(
        { speaker: 'สติ', role: 'sati', text: replyMoney, meta: { cards: spread3, question: qMoney } },
        qMoney,
        stBreak,
        deck
      );
      assert.equal(breakdown.isReading, true);
      assert.ok(breakdown.connectionText.includes(expected7N9BTag), `Missing ${expected7N9BTag} in ${lang} connectionText`);
      assert.ok(breakdown.connectionText.includes(expectedQuintTag), `Missing ${expectedQuintTag} in ${lang} connectionText`);
      assert.equal(EMOJI_RE.test(breakdown.connectionText), false);
      assert.equal(JARGON_OR_AI_RE.test(breakdown.connectionText), false);
    }
  });

  it('SC-14-06: Enforces zero-emoji and zero-AI/jargon leak invariants across satiPsychology.js, divinationScience.js, satiBrain.js & SATI_SYSTEM_PROMPT', () => {
    const engineFiles = [
      'src/engine/satiPsychology.js',
      'src/engine/divinationScience.js',
      'src/engine/satiBrain.js',
      'backend/geminiProxyServer.js'
    ];

    for (const relPath of engineFiles) {
      const fullPath = path.join(PROJECT_ROOT, relPath);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.equal(EMOJI_RE.test(content), false, `Zero-emoji invariant violated in ${relPath}`);
    }

    // Verify SATI_SYSTEM_PROMPT contains 3-Beat Master Sati Arc, 7N9B + Quintessence fusion, and zero clinical/cold-reading jargon
    const sysPrompt = geminiProxy.SATI_SYSTEM_PROMPT;
    assert.ok(sysPrompt.includes('เลข 7 ตัว 9 ฐาน'), 'SATI_SYSTEM_PROMPT must reference Thai 7-Number 9-Base');
    assert.ok(sysPrompt.includes('Quintessence'), 'SATI_SYSTEM_PROMPT must reference Tarot Quintessence');
    assert.ok(sysPrompt.includes('3-Beat Master Sati Arc'), 'SATI_SYSTEM_PROMPT must include 3-Beat Master Sati Arc');
    assert.ok(sysPrompt.includes('1323'), 'SATI_SYSTEM_PROMPT must include crisis helpline 1323');
    assert.equal(EMOJI_RE.test(sysPrompt), false);
    assert.equal(/\b(?:CBT|OARS|Hexaflex|Defusion|Barnum)\b|Jacques\s+Statement|Rainbow\s+Ruse/i.test(sysPrompt), false,
      'SATI_SYSTEM_PROMPT must not contain clinical acronyms or cold-reading labels');

    // Verify no cold-reading jargon remains in satiPsychology.js or satiBrain.js
    for (const relPath of ['src/engine/satiPsychology.js', 'src/engine/satiBrain.js']) {
      const src = fs.readFileSync(path.join(PROJECT_ROOT, relPath), 'utf8');
      assert.equal(/Jacques\s+Statement|Rainbow\s+Ruse/i.test(src), false, `Legacy cold-reading label found in ${relPath}`);
    }
  });

  it('SC-14-07: Live audit regressions — Tuesday car lucky color routes to lucky+Thaksa and sick pet routes to health+anxious_overthinking', () => {
    const bomTue = createBomUser();
    const carColorQ = 'กำลังจะออกรถคันใหม่เดือนหน้า คนเกิดวันอังคารใช้รถสีอะไรถูกโฉลกและควรเลี่ยงสีอะไร';
    const carTopic = satiBrain.detectTopicAndIntent(carColorQ);
    assert.equal(carTopic.subDomain, 'lucky', `Expected lucky subDomain for car color, got ${carTopic.subDomain}`);

    const carBundle = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: { ...bomTue, fullname: 'ธนภัทร พิมกรณ์', nickname: 'บอม' },
      now: '2026-12-02T11:00:00Z',
      question: carColorQ,
      questionProfile: carTopic,
      cards: [cardByUid('M_7'), cardByUid('Pentacles_Queen'), cardByUid('Swords_Two')]
    });
    assert.ok(carBundle.userContext.includes('สี') && carBundle.userContext.includes('ทักษา'),
      'Car lucky-color prompt bundle must inject Thaksa color guidance');
    assert.ok(carBundle.userContext.includes('ให้เรียกด้วยชื่อเล่น "บอม" เสมอ'),
      'Prompt bundle must instruct Gemini to address the user by nickname');

    const nonKalUser = satiBrain.computeNatalProfile({
      fullname: 'พิชญะ พรหมมา',
      nickname: 'ต้น',
      day: 25,
      month: 6,
      year: 2539
    }, new Date('2026-12-01T12:00:00Z'));
    assert.equal(nonKalUser.thaksaDetails.hasKalakini, false);
    const workBundleNoKal = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: nonKalUser,
      now: '2026-12-02T11:00:00Z',
      question: 'ลูกหนี้ที่ยืมเงินไปจะคืนตามนัดเดือนนี้ไหม',
      cards: [cardByUid('Pentacles_Six', true), cardByUid('Pentacles_Four'), cardByUid('M_11')]
    });
    assert.equal(workBundleNoKal.userContext.includes('พิชญะ พรหมมา'), false,
      '3-card non-Kalakini prompt bundle must omit fullname to keep warm nickname addressing');
    assert.ok(workBundleNoKal.userContext.includes('ให้เรียกด้วยชื่อเล่น "ต้น" เสมอ'));

    const sanitizedDouble = geminiProxy.sanitizeSatiText('ใจนึงยังอยากทักไปหาเขา แต่อีกใจนึงก็กลัวเจ็บ', 'th');
    assert.equal(sanitizedDouble.includes('แต่อีกใจนึง'), false);
    assert.ok(sanitizedDouble.includes('และอีกใจนึง'));

    const petQ = 'น้องหมาที่บ้านซึมและเบื่ออาหารมาสองวันแล้ว กังวลมากเลย น้องจะอาการดีขึ้นไหม';
    const petTopic = satiBrain.detectTopicAndIntent(petQ);
    assert.equal(petTopic.subDomain, 'health', `Expected health subDomain for sick pet, got ${petTopic.subDomain}`);
    const petEmotion = satiPsych.detectUserEmotionalState(petQ, [], [], petTopic, { lang: 'th' });
    assert.equal(petEmotion.archetype, 'anxious_overthinking',
      `Expected anxious_overthinking for worried sick pet, got ${petEmotion.archetype}`);
  });

  it('SC-14-08: Prevents mid-word cutoffs (trimToCompleteClause) and recovers cleanly when SSE stream drops mid-generation', async () => {
    // 1. Clause trimmer strips trailing unclosed parenthesis fragments & cuts cleanly
    const brokenSample = 'ความมั่นคงระยะยาว ครอบครัว ทรัพย์สิน และรากฐานชีวิตที่แน่นหนา (แร';
    assert.equal(satiBrain.trimToCompleteClause(brokenSample, 120), 'ความมั่นคงระยะยาว ครอบครัว ทรัพย์สิน และรากฐานชีวิตที่แน่นหนา');
    assert.equal(satiBrain.trimToCompleteClause('เปิดประโยคแรกให้จบสมบูรณ์ ประโยคสองที่ยาวเกินความจำเป็นมาก', 30), 'เปิดประโยคแรกให้จบสมบูรณ์');

    const bom = createBomUser();
    const expandCards = [cardByUid('Cups_Queen', true), cardByUid('Wands_Five'), cardByUid('Pentacles_Ten', true)];
    const expandReply = satiBrain.synthesizeDeepReply(
      createMockState({ lang: 'th', user: bom, natalCards: deck.slice(0, 10) }),
      'นิสัยใจคอของบอมเป็นยังไง จากหน้าไพ่',
      expandCards,
      { isExpandFollowUp: true }
    );
    assert.ok(expandReply.length > 40 && expandReply.length <= 420);
    assert.equal(/\([^\)]*$/.test(expandReply), false, `expand_draw must never leave unclosed '(': ${expandReply}`);
    assert.equal(expandReply.includes('(แร...'), false);

    // 2. Mid-stream failure on candidate #1 recovers via candidate #2 generateContent -> event:done (zero fallback wipeout)
    geminiProxy.resetModelCooldownForTest();
    geminiProxy.resetReadRateLimitForTest();
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-key-sc14-stream-recovery';
    const recoveredFull = 'บอกตรงๆ แบบเพื่อนเลยนะบอม เหนื่อยแค่ไหนก็อย่าเงียบจนตัดช่องสื่อสาร ลองพูดตรงจุดหนึ่งเรื่องวันนี้';
    const app = geminiProxy.createSatiExpressApp({
      createAiClient: () => ({
        models: {
          async generateContentStream({ model }) {
            assert.equal(model, 'gemini-3.5-flash');
            async function* partialFail() {
              yield { text: 'เปิดประโยคแรกค้างไว้... ' };
              throw new Error('503 UNAVAILABLE upstream dropped mid-stream');
            }
            return partialFail();
          },
          async generateContent({ model }) {
            assert.equal(model, 'gemini-3.5-flash-lite');
            return { text: recoveredFull };
          }
        }
      })
    });
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const { port } = server.address();
      const res = await fetch(`http://127.0.0.1:${port}/api/sati/read/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang: 'th',
          question: 'นิสัยใจคอของบอมเป็นยังไง จากหน้าไพ่',
          userProfile: bom,
          cards: expandCards
        })
      });
      assert.equal(res.status, 200);
      const rawSse = await res.text();
      assert.ok(rawSse.includes('event: done'), `Expected done event after mid-stream recovery, got: ${rawSse}`);
      assert.equal(rawSse.includes('event: fallback'), false, 'Recovered stream must not emit fallback');
      assert.ok(rawSse.includes(recoveredFull), 'Recovered full reply must be delivered in done event');
    } finally {
      await new Promise((resolve) => server.close(resolve));
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it('SC-14-09: Strips all user-facing AI/tech mentions, applies Sacred Crimson-Obsidian-Gold theme & iOS Safari dvh/safe-area CSS invariants', () => {
    const html = fs.readFileSync(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
    const manifest = fs.readFileSync(path.join(PROJECT_ROOT, 'public/manifest.webmanifest'), 'utf8');

    // 1. Sacred theme tokens & manifest colors
    assert.ok(html.includes('<meta name="theme-color" content="#09040a"'), 'Meta theme-color must use #09040a sacred obsidian');
    assert.ok(html.includes('--crimson-sacred: #8e1b2c'), 'Missing sacred crimson CSS custom property');
    assert.ok(manifest.includes('"#09040a"'), 'manifest.webmanifest must match #09040a theme');
    assert.equal(html.includes('#0b0d19'), false, 'Old cold navy #0b0d19 must be replaced in index.html');

    // 2. iOS Safari dynamic viewport, safe-area insets & touch input zoom prevention
    assert.ok(html.includes('--app-dvh: 100dvh') && html.includes('var(--app-dvh, 100dvh)'));
    assert.ok(html.includes('env(safe-area-inset-top') && html.includes('env(safe-area-inset-bottom'));
    assert.ok(html.includes('font-size: 16px !important'), 'Mobile input font-size 16px rule prevents iOS Safari focus auto-zoom');
    assert.ok(html.includes('-webkit-overflow-scrolling: touch') && html.includes('overscroll-behavior: contain'));

    // 3. Zero user-facing AI / server-API strings in HTML visible text, meta tags, JSON-LD, or TH/EN/ZH translations
    const userCopyBan = /\b(?:AI|Artificial\s+Intelligence|Gemini|ChatGPT|chatbot)\b|ปัญญาประดิษฐ์|เอไอ|ค่า\s*API|เซิร์ฟเวอร์|server|服务器/i;
    const htmlWithoutStyleAndScripts = html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/gi, ' ');
    const visibleHtmlText = htmlWithoutStyleAndScripts.replace(/<[^>]+>/g, ' ');
    const metaContents = [...html.matchAll(/<(?:meta|link)[^>]*\bcontent="([^"]*)"/gi)].map((m) => m[1]).join(' ');
    assert.equal(userCopyBan.test(visibleHtmlText), false, 'Visible text in index.html still contains banned AI/tech string');
    assert.equal(userCopyBan.test(metaContents), false, `Meta content in index.html contains banned AI/tech string: ${metaContents}`);
    assert.equal(userCopyBan.test(manifest), false, 'manifest.webmanifest contains banned user-facing AI/tech string');
    for (const langKey of ['th', 'en', 'zh']) {
      for (const copyKey of ['supportHonestBody', 'supportGentleLink', 'serverWarmupPending', 'offlineBadgeLabel']) {
        const val = String(UI_TEXT[langKey]?.[copyKey] || '');
        assert.ok(val.length > 0, `Missing ${langKey}.${copyKey}`);
        assert.equal(userCopyBan.test(val), false, `User-facing ${langKey}.${copyKey} leaked AI/server text: ${val}`);
      }
    }
  });

  it('SC-14-10: Enables candid Roast-Me-in-One-Sentence friend mode for personality/flattery queries while shielding crisis and leaking zero jargon', () => {
    assert.equal(satiPsych.detectSelfRoastIntent('นิสัยใจคอของบอมเป็นยังไง จากหน้าไพ่'), true);
    assert.equal(satiPsych.detectSelfRoastIntent('ชมเราหน่อยสิว่านิสัยดีไหม'), true);
    assert.equal(satiPsych.detectSelfRoastIntent('Roast me in one sentence based on these cards'), true);
    assert.equal(satiPsych.detectSelfRoastIntent('ไม่ไหวแล้ว ไม่อยากอยู่แล้ว'), false);

    const bom = createBomUser();
    const cards = [cardByUid('Cups_Queen', true), cardByUid('Wands_Five'), cardByUid('Pentacles_Ten', true)];
    const plan = satiPsych.buildMindfulCommunicationPlan(
      'นิสัยใจคอของบอมเป็นยังไง จากหน้าไพ่',
      cards,
      bom,
      {},
      { lang: 'th', isFirstTurn: true, readingMode: 'main_spread' }
    );
    assert.equal(plan.isSelfRoast, true);
    const block = satiPsych.formatMindfulPromptBlock(plan, 'th');
    assert.ok(block.includes('Roast me in one sentence'));
    assert.equal(block.includes('ประคองสองมุม:'), false, 'Direct self-roast should not be padded with double-sided cliché');

    const bundle = geminiProxy.buildSatiPromptBundle({
      lang: 'th',
      userProfile: bom,
      question: 'นิสัยใจคอของบอมเป็นยังไง จากหน้าไพ่',
      cards
    });
    assert.ok(bundle.userContext.includes('isSelfRoast=true'));
    assert.equal(geminiProxy.sanitizeSatiText('Roast me in one sentence อย่าเพิ่งดื้อเลยนะบอม', 'th').includes('Roast me'), false);

    const offlineRoast = satiBrain.synthesizeDeepReply(
      createMockState({ lang: 'th', user: bom, natalCards: deck.slice(0, 10) }),
      'นิสัยใจคอของบอมเป็นยังไง จากหน้าไพ่',
      cards
    );
    assert.ok(offlineRoast.length > 50 && offlineRoast.length < 550);
    assert.equal(offlineRoast.includes('ส่งสัญญาณบวกให้บอมขยับตัวต่อได้มั่นใจขึ้นเลย'), false, 'Should deliver sharp candid truth-bomb rather than vague fluff');
    assert.equal(EMOJI_RE.test(offlineRoast), false);
    assert.equal(JARGON_OR_AI_RE.test(offlineRoast), false);
  });
});
