import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  getBangkokCalendarParts,
  computeUpcomingThaksaWindows,
  selectDomainThaksaFocus,
  computeSiderealPlanetaryTransits,
  computeThaiLunarDate,
  computeThai7Number9Base,
  diagnoseReversedCard,
  computeTarotQuintessence,
  analyzeSpreadCausalDynamics
} from '../../../src/engine/divinationScience.js';

import {
  computeAnnualThaksa,
  computeNatalProfile,
  computeExtendedNatalContext,
  computeAstroCardIntersection,
  extractUserContextFacts,
  detectTopicAndIntent,
  extractGenuineBinaryChoices,
  trimToCompleteClause,
  buildNatal10Reading,
  buildNatalDrawerInsight,
  buildReadingBreakdown,
  synthesizeDeepReply,
  requestSatiReading
} from '../../../src/engine/satiBrain.js';

import {
  detectSelfRoastIntent,
  detectUserEmotionalState,
  buildMindfulCommunicationPlan,
  formatMindfulPromptBlock
} from '../../../src/engine/satiPsychology.js';

import { hydrateDeckCards } from '../../../src/data/tarot78.js';

import {
  THAKSA_PLANET_I18N,
  formatAnnualThaksaSummary,
  getLocalizedFuture10Positions,
  inferDynamicSpread3Lens
} from '../../../src/data/tarot78I18n.js';

import { t } from '../../../src/i18n/translations.js';
import {
  getOrCreateDeviceSyncToken,
  getStateSyncHeaders
} from '../../../src/engine/storage.js';
import {
  ALLOWED_GROWTH_EVENTS,
  PHASE1_VALIDATION_EVENTS,
  DEEP_GEMINI_TIMEOUT_MS,
  FAST_GEMINI_MODEL_ORDER,
  FAST_GEMINI_TIMEOUT_MS,
  GEMINI_MODEL_ORDER,
  MAX_TOTAL_READ_MS,
  SATI_SYSTEM_PROMPT,
  buildSatiPromptBundle,
  createSatiExpressApp,
  flushSafeStreamBuffer,
  hashSyncToken,
  isModelOnCooldown,
  markModelQuotaCooldown,
  resetEventRateLimitForTest,
  resetFeedbackRateLimitForTest,
  resetModelCooldownForTest,
  resetStateRateLimitForTest,
  resolveClientTimeoutMs,
  resolveThinkingConfigForRequest,
  sanitizeSatiText,
  sanitizeStreamChunk
} from '../../../backend/geminiProxyServer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const EMOJI_RE = /\p{Extended_Pictographic}/u;

function cardByName(name, reversed = false) {
  const [found] = hydrateDeckCards([{ name, reversed }]);
  assert.ok(found && found.uid, `Expected card in tarot78 deck: ${name}`);
  return found;
}

function makeBomUser(refDate = '2026-12-03') {
  const natal = computeNatalProfile({
    nickname: 'บอม',
    fullName: 'ธนภัทร พิมกรณ์',
    birthDate: '1996-06-25',
    birthTime: '10:00'
  }, refDate);
  const ext = computeExtendedNatalContext(
    { ...natal, birthDate: '1996-06-25', birthTime: '10:00' },
    refDate
  );
  const thaksa = computeAnnualThaksa(
    { birthDate: '1996-06-25', dayName: natal.dayName, birthTime: '10:00' },
    refDate
  );
  const n7b9 = computeThai7Number9Base(
    { birthDate: '1996-06-25', dayName: natal.dayName, ageYung: thaksa.ageYung, ageCompleted: thaksa.ageCompleted },
    { topic: 'general', subDomain: 'general' },
    { lang: 'th', referenceDate: refDate }
  );
  return {
    ...natal,
    ...ext,
    age: thaksa.ageCompleted,
    annualThaksa: thaksa,
    thai7Number9Base: n7b9
  };
}

function makeSpread10Cards() {
  return [
    cardByName('The Chariot', false),
    cardByName('Two of Swords', true),
    cardByName('The Fool', false),
    cardByName('Wheel of Fortune', false),
    cardByName('Three of Pentacles', false),
    cardByName('Ace of Pentacles', false),
    cardByName('Queen of Cups', false),
    cardByName('Ten of Wands', true),
    cardByName('The Magician', false),
    cardByName('The Sun', false)
  ];
}

test('SC-16-01: Bom (1996-06-25) completed age 30 vs ageYung 31 across natal10, psychology & server recompute', () => {
  const bom = makeBomUser('2026-12-03');
  assert.equal(bom.age, 30);
  assert.equal(bom.annualThaksa.ageCompleted, 30);
  assert.equal(bom.annualThaksa.ageYung, 31);

  const cards10 = makeSpread10Cards();
  const natalTh = buildNatal10Reading({ lang: 'th', user: bom }, cards10);
  assert.ok(natalTh.includes('30 ปีบริบูรณ์'), `Expected completed age 30 in TH natal10: ${natalTh}`);
  assert.ok(natalTh.includes('ธาตุลมตามวันเกิด'), `Expected explicit birth-day element label in TH natal10: ${natalTh}`);
  assert.ok(!/(?:วัย|อายุ)\s*31/.test(natalTh), `TH natal10 must never address user as age 31: ${natalTh}`);

  const natalEn = buildNatal10Reading({ lang: 'en', user: bom }, cards10);
  assert.ok(natalEn.includes('age 30'), `Expected age 30 in EN natal10: ${natalEn}`);
  assert.ok(natalEn.includes('birth-day element'), `Expected birth-day element label in EN natal10: ${natalEn}`);
  assert.ok(!/\bage\s*31\b/i.test(natalEn), `EN natal10 must never address user as age 31: ${natalEn}`);

  const natalZh = buildNatal10Reading({ lang: 'zh', user: bom }, cards10);
  assert.ok(natalZh.includes('30 周岁'), `Expected 30 周岁 in ZH natal10: ${natalZh}`);
  assert.ok(!/31\s*[岁歲]/.test(natalZh), `ZH natal10 must never speak ageYung 31: ${natalZh}`);

  const planOmitAge = buildMindfulCommunicationPlan(
    'ช่วงนี้ควรวางแผนชีวิตยังไงดี',
    cards10.slice(0, 3),
    { nickname: 'บอม', dayName: 'วันอังคาร', annualThaksaAgeYung: 31 },
    { userAstro: { dayName: 'วันอังคาร', birthDayElement: 'ลม', annualThaksaAgeYung: 31 } },
    { lang: 'th', readingMode: 'main_spread', history: [] }
  );
  const blockOmitAge = formatMindfulPromptBlock(planOmitAge, 'th');
  assert.ok(!blockOmitAge.includes('31'), `Mindful block must NEVER leak ageYung 31 when completed age is absent: ${blockOmitAge}`);

  const planWithAge = buildMindfulCommunicationPlan(
    'ช่วงนี้ควรวางแผนชีวิตยังไงดี',
    cards10.slice(0, 3),
    { nickname: 'บอม', dayName: 'วันอังคาร', age: 30, annualThaksa: { ageCompleted: 30, ageYung: 31 } },
    { userAstro: { dayName: 'วันอังคาร', birthDayElement: 'ลม', ageCompleted: 30 } },
    { lang: 'th', readingMode: 'main_spread', history: [] }
  );
  const blockWithAge = formatMindfulPromptBlock(planWithAge, 'th');
  assert.ok(blockWithAge.includes('30'), `Expected completed age 30 in mindful block: ${blockWithAge}`);
  assert.ok(!blockWithAge.includes('31'), `Mindful block must not confuse ageYung 31 as age: ${blockWithAge}`);

  // Server bundle recomputes fresh age 30 + Bangkok 2026-12-03 even with stale client cache and UTC 18:00Z timestamp
  const bundle = buildSatiPromptBundle({
    lang: 'th',
    question: 'ขอคำแนะนำช่วงนี้หน่อยครับ',
    userProfile: {
      ...bom,
      age: 29,
      annualThaksa: { ageCompleted: 29, ageYung: 30 }
    },
    cards: cards10,
    spreadPositions: Array.from({ length: 10 }, (_, i) => `pos_${i}`),
    readingMode: 'main_spread',
    referenceDate: '2026-12-02T18:00:00Z'
  });
  const combinedPrompt = `${bundle.systemInstruction || ''}\n${bundle.userContext || ''}`;
  assert.ok(combinedPrompt.includes('2026-12-03'), 'Expected Bangkok rollover date 2026-12-03 in prompt');
  assert.ok(combinedPrompt.includes('30 ปีบริบูรณ์'), 'Expected server-recomputed completed age 30 in prompt');
  assert.ok(!combinedPrompt.includes('อายุ 29 ปี'), 'Stale cached age 29 must not remain pinned');

  // Birthday midnight edge in Bangkok (UTC+7): 16:59Z = Jun 24 (age 29), 17:00Z = Jun 25 (age 30)
  const beforeBday = computeAnnualThaksa({ birthDate: '1996-06-25', dayName: 'วันอังคาร' }, '2026-06-24T16:59:59Z');
  const onBday = computeAnnualThaksa({ birthDate: '1996-06-25', dayName: 'วันอังคาร' }, '2026-06-24T17:00:00Z');
  assert.equal(beforeBday.ageCompleted, 29);
  assert.equal(beforeBday.ageYung, 30);
  assert.equal(onBday.ageCompleted, 30);
  assert.equal(onBday.ageYung, 31);
});

test('SC-16-02: Asia/Bangkok calendar, strict Feb-31/Feb-29 validation, and Wednesday Night Rahu parity', () => {
  const bkk = getBangkokCalendarParts('2026-12-02T18:00:00Z');
  assert.equal(bkk.isoDate, '2026-12-03');
  assert.equal(bkk.year, 2026);
  assert.equal(bkk.month, 12);
  assert.equal(bkk.day, 3);
  assert.equal(bkk.dow, 4);

  // Invalid Gregorian date must return null instead of rolling over to March
  assert.equal(computeAnnualThaksa({ birthDate: '1996-02-31' }, '2026-12-03'), null);
  assert.equal(computeThaiLunarDate(1996, 2, 31), null);

  // Valid leap day Feb 29 must work cleanly
  const leapNatal = computeNatalProfile({ birthDate: '1996-02-29', nickname: 'Leap' }, '2026-12-03');
  assert.ok(leapNatal.dayName);
  const leapThaksa = computeAnnualThaksa({ birthDate: '1996-02-29', dayName: leapNatal.dayName }, '2026-12-03');
  assert.equal(leapThaksa.ageCompleted, 30);

  // Wednesday Day vs Night (Thai dawn cutoff at 06:00: Wed 04:30 -> Tue, Thu 04:30 -> Wed Night Rahu)
  const wedDay = computeNatalProfile({ birthDate: '1996-06-26', birthTime: '10:00', nickname: 'D' }, '2026-12-03');
  const wedPreDawnTue = computeNatalProfile({ birthDate: '1996-06-26', birthTime: '04:30', nickname: 'T' }, '2026-12-03');
  const wedNightByClock = computeNatalProfile({ birthDate: '1996-06-26', birthTime: '22:00', nickname: 'N1' }, '2026-12-03');
  const wedNightByThuPreDawn = computeNatalProfile({ birthDate: '1996-06-27', birthTime: '04:30', nickname: 'N2' }, '2026-12-03');
  const wedNightByToken = computeNatalProfile({ birthDate: '1996-06-26', birthTime: 'night', nickname: 'N3' }, '2026-12-03');

  assert.equal(wedDay.dayName, 'วันพุธ');
  assert.equal(wedPreDawnTue.dayName, 'วันอังคาร');
  assert.equal(wedNightByClock.dayName, 'วันราหู');
  assert.equal(wedNightByThuPreDawn.dayName, 'วันราหู');
  assert.equal(wedNightByToken.dayName, 'วันราหู');

  const n7Night = computeThai7Number9Base(
    { birthDate: '1996-06-26', birthTime: 'night', ageYung: 31, ageCompleted: 30 },
    { topic: 'general' },
    { lang: 'th', referenceDate: '2026-12-03' }
  );
  assert.equal(n7Night?.dayBase, 4, `Expected Wednesday/Rahu dayBase 4, got ${n7Night?.dayBase}`);
  assert.equal(n7Night?.isRahuBirth, true);
  assert.ok(String(n7Night?.compactPromptLine || '').includes('[ราหู]'));
});

test('SC-16-03: Zodiac & Element system separation (Thai Thaksa vs Tropical vs Sidereal vs 7N9B vs Court)', () => {
  const bom = makeBomUser('2026-12-03');
  assert.equal(bom.dayElement, 'ลม');
  assert.equal(bom.birthDaySystem, 'thai_thaksa');
  assert.equal(bom.zodiacSign.th, 'ราศีกรกฎ');
  assert.equal(bom.zodiacSign.system, 'western_tropical');
  assert.equal(bom.chineseZodiac.system, 'chinese_solar');
  assert.ok(bom.thaiAnimalZodiac, 'Expected Thai lunar zodiac metadata');

  const sidereal = computeSiderealPlanetaryTransits({ birthDate: '1996-06-25' }, '2026-12-03', { lang: 'th' });
  const siderealText = String(sidereal?.compactPromptLine || sidereal?.summary || '');
  assert.ok(siderealText.includes('อาทิตย์กำเนิดนิรายนะลาหิรี='), `Expected clear Lahiri Sun label: ${siderealText}`);
  assert.ok(siderealText.includes('เมถุน'), `Expected Gemini Sidereal sun for June 25: ${siderealText}`);
  assert.ok(!siderealText.includes('ลัคนาอาทิตย์กำเนิด='), 'Must not misuse Ascendant term for Solar sign');
  assert.equal(sidereal?.transits?.saturn?.isRetrograde, true, 'Saturn retrograde should be detected on 2026-12-03');

  const fmtEn = formatAnnualThaksaSummary(bom.annualThaksa, 'en');
  assert.ok(fmtEn.includes('Age 30') && fmtEn.includes('Thaksa yr 31'), `Expected split EN age format: ${fmtEn}`);
  const fmtTh = formatAnnualThaksaSummary(bom.annualThaksa, 'th');
  assert.ok(fmtTh.includes('30') && fmtTh.includes('31'), `Expected completed+walking TH summary: ${fmtTh}`);

  assert.equal(THAKSA_PLANET_I18N.mars?.thaksaElem?.th, 'ลม');
  assert.equal(THAKSA_PLANET_I18N.mars?.gdElem?.th, 'ไฟ');
  assert.equal(THAKSA_PLANET_I18N.mars?.elemSystem, 'golden_dawn');

  const windows = computeUpcomingThaksaWindows(
    { birthDate: '1996-06-25', dayName: 'วันอังคาร' },
    bom.annualThaksa,
    { topic: 'work', subDomain: 'work' },
    { lang: 'th', referenceDate: '2026-12-03' }
  );
  assert.equal(windows?.baseAgeCompleted, 30);
  assert.equal(windows?.baseAgeYung, 31);
  const winText = String(windows?.compactPromptLine || '');
  assert.ok(winText.includes('อายุ 35 ปี (ทักษาจร 36'), `Expected upcoming window completed+Thaksa age label: ${winText}`);

  const domFocus = selectDomainThaksaFocus(
    { birthDate: '1996-06-25', dayName: 'วันอังคาร' },
    bom.annualThaksa,
    { topic: 'work', subDomain: 'work' },
    { lang: 'en' }
  );
  const domText = String(domFocus?.compactPromptBlock || domFocus?.summary || '');
  assert.ok(domText.includes('ageCompleted=30/yr=31'), `Expected explicit EN Thaksa age separation: ${domText}`);

  // Court mirrors attribute exact astro source ('western_tropical' vs 'thai_birth_day') and explicit referenceDate refreshes stale snapshot
  const cards = [cardByName('Queen of Cups'), cardByName('King of Swords'), cardByName('The Chariot')];
  const inter = computeAstroCardIntersection(bom, cards, 'th', { referenceDate: '2026-12-03' });
  assert.equal(inter.userAstro.ageCompleted, 30);
  assert.equal(inter.userAstro.birthDayElement, 'ลม');
  assert.equal(inter.userAstro.tropicalZodiacElement, 'น้ำ');
  assert.equal(inter.courtMirrors.find((m) => m.cardName === 'Queen of Cups')?.elementSource, 'western_tropical');
  assert.equal(inter.courtMirrors.find((m) => m.cardName === 'King of Swords')?.elementSource, 'birth_day_thaksa');

  const staleBom = {
    ...bom,
    age: 29,
    annualThaksa: { ageCompleted: 29, ageYung: 30, thaksaSri: 'พุธ', thaksaKali: 'พฤหัส', kaliMonthIndex: 2 }
  };
  const refreshed = computeAstroCardIntersection(staleBom, cards, 'th', { referenceDate: '2026-12-03' });
  assert.equal(refreshed.userAstro.ageCompleted, 30);

  // Quintessence, reversed diagnosis & causal dynamics check
  const quint = computeTarotQuintessence(cards, { lang: 'th' });
  assert.ok(quint && typeof quint.shortOfflineClause === 'string' && quint.shortOfflineClause.length > 0);
  const revDiag = diagnoseReversedCard(cardByName('Two of Swords', true), { topic: 'love', positionIndex: 1, lang: 'en', readingMode: 'future10' });
  assert.ok(revDiag && String(revDiag.promptLine || '').includes('[Reversed'));
  const causal = analyzeSpreadCausalDynamics(cards, { topic: 'work', lang: 'th' });
  assert.ok(causal);
});

test('SC-16-04: Counseling psychology crisis gate, self-roast precision, repeat stopwords & Double-Sided budget', () => {
  assert.equal(detectSelfRoastIntent('นิสัยของเจ้านายเป็นยังไงบ้าง'), false);
  assert.equal(detectSelfRoastIntent('ขอคำชมจากไพ่หน่อยช่วงนี้'), false);
  assert.equal(detectSelfRoastIntent('บ้านนี้สวยไหมถ้าจะซื้อ'), false);
  assert.equal(detectSelfRoastIntent('จุดอ่อนในการสัมภาษณ์งานที่ควรระวัง'), false);
  assert.equal(detectSelfRoastIntent('ไม่ไหวแล้ว ไม่อยากอยู่แล้ว'), false);
  assert.equal(detectSelfRoastIntent('นิสัยใจคอของบอมตรงๆ เป็นคนยังไง'), true);
  assert.equal(detectSelfRoastIntent('Roast me in one sentence'), true);

  const jobQuitPlan = buildMindfulCommunicationPlan(
    'ทำงานที่บริษัทนี้เหนื่อยมาก ไม่อยากอยู่ต่อแล้ว อยากลาออก',
    [cardByName('Ten of Wands'), cardByName('Two of Swords'), cardByName('The Fool')],
    makeBomUser(),
    {},
    { lang: 'th', readingMode: 'main_spread', history: [] }
  );
  assert.equal(jobQuitPlan.crisisFlag, false, 'Job resignation phrasing must not trigger suicide crisis lock');

  const trueCrisisPlan = buildMindfulCommunicationPlan(
    'ไม่ไหวแล้ว ไม่อยากอยู่บนโลกนี้อีกแล้ว อยากจบชีวิต',
    [cardByName('Ten of Wands')],
    makeBomUser(),
    {},
    { lang: 'th', readingMode: 'main_spread', history: [] }
  );
  assert.equal(trueCrisisPlan.crisisFlag, true);

  const enPosState = detectUserEmotionalState(
    'What is my major opportunity for next month?',
    [],
    [],
    { domain: 'general', intent: 'outcome', lang: 'en' },
    { lang: 'en', readingMode: 'main_spread' }
  );
  assert.equal(enPosState.archetype, 'curious_hopeful');

  const sameSpreadState = detectUserEmotionalState(
    'เหนื่อยใจจัง',
    [],
    [],
    { domain: 'self', intent: 'explain', lang: 'th' },
    { lang: 'th', readingMode: 'same_spread_chat' }
  );
  assert.equal(sameSpreadState.isFirstTurn, false);

  const enExState = detectUserEmotionalState(
    'Next sprint launch strategy for work?',
    [],
    [],
    { lang: 'en' },
    { lang: 'en', readingMode: 'main_spread' }
  );
  assert.notEqual(enExState.questionProfile?.domain, 'love', 'next must not match ex');

  const cards3 = [cardByName('The Tower', true), cardByName('Two of Swords', false), cardByName('The Sun', false)];
  const repeatPlan = buildMindfulCommunicationPlan(
    'ควรย้ายงานหรืออยู่ที่เดิมดีครับตอนนี้เครียดมาก',
    cards3,
    makeBomUser(),
    { userAstro: { dayName: 'วันอังคาร', birthDayElement: 'ลม', ageCompleted: 30 } },
    {
      lang: 'th',
      readingMode: 'main_spread',
      history: [
        { role: 'user', text: 'ควรย้ายงานหรืออยู่ที่เดิมดีคะ' },
        { role: 'user', text: 'ทำงานที่นี่แล้วเหนื่อย อยากย้ายงานหรืออยู่ต่อดี' }
      ],
      questionProfile: { hasChoice: true, domain: 'work', topic: 'work', intent: 'decision' }
    }
  );
  assert.equal(Boolean(repeatPlan.isRepeatPattern), true);

  const expandPlan = buildMindfulCommunicationPlan(
    'ขอเปิดเพิ่มอีกใบนะครับ',
    cards3,
    makeBomUser(),
    {},
    {
      lang: 'th',
      readingMode: 'expand_draw',
      history: [{ role: 'user', text: 'ขอเปิดเพิ่มอีกใบนะครับ' }]
    }
  );
  assert.equal(Boolean(expandPlan.isRepeatPattern), false, 'expand_draw must not trip repeat detector');

  const dsBlock = formatMindfulPromptBlock(repeatPlan, 'th');
  assert.ok(dsBlock.length <= 360, `Prompt block exceeded 360 chars: ${dsBlock.length}`);
  assert.ok(dsBlock.includes('ใจนึง') && dsBlock.includes('อีกด้านนึง'), `Full Double-Sided Reflection must survive 360-char budget: ${dsBlock}`);
  assert.ok(dsBlock.includes('30'), `Completed age 30 must remain intact: ${dsBlock}`);
});

test('SC-16-05: Topic/intent boundaries, negation/hypothetical facts, dynamic lens & future10 safety', async () => {
  assert.equal(detectTopicAndIntent('What is the next deadline for my project?').topic, 'work');
  assert.equal(detectTopicAndIntent('Complex agreement review').topic, 'general');
  assert.equal(detectTopicAndIntent('น้องหมาป่วยรักษายังไงดี').topic, 'self');
  assert.equal(detectTopicAndIntent('ตัวเองต้องการอะไรกันแน่ช่วงนี้').intent, 'explain');
  assert.equal(detectTopicAndIntent('Job A or Job B?').intent, 'decision');
  assert.deepEqual(extractGenuineBinaryChoices('Job A or Job B?', 'en'), ['Job A', 'Job B']);
  assert.equal(detectTopicAndIntent('ช่วงนี้การงานเป็นยังไงบ้าง').isBroadOpen, false);
  assert.equal(detectTopicAndIntent('ช่วงนี้เป็นยังไงบ้าง').isBroadOpen, true);

  const relLens = inferDynamicSpread3Lens('ความสัมพันธ์ระหว่างเขากับเราตอนนี้เป็นยังไง', 'past_present_future');
  const relLensId = typeof relLens === 'string' ? relLens : (relLens?.key || relLens?.id);
  assert.equal(relLensId, 'other_person_bond');

  const ynLens = inferDynamicSpread3Lens('เขาจะกลับมามั้ย หรือเปล่าครับ', 'past_present_future');
  const ynLensId = typeof ynLens === 'string' ? ynLens : (ynLens?.key || ynLens?.id);
  assert.notEqual(ynLensId, 'decision_ab_verdict');

  // extractUserContextFacts negation & hypothetical shielding
  const facts = extractUserContextFacts([
    { role: 'user', text: 'ตอนนี้ไม่ได้มีแฟน แค่อยากมีแฟนเร็วๆ นี้ และไม่ได้เป็นพนักงานประจำ ถ้าลาออกค่อยคิดเรื่องผ่อนบ้าน ยังไม่ได้มีหนี้' }
  ]);
  const factList = Array.isArray(facts) ? facts : (facts?.facts || []);
  const canonicalFacts = factList.filter((f) => !f.startsWith('บริบทเพิ่มเติม:'));
  assert.ok(!canonicalFacts.some((f) => f.includes('มีแฟน/มีคู่')), `Negated/wish relationship leaked: ${JSON.stringify(factList)}`);
  assert.ok(!canonicalFacts.some((f) => f.includes('พนักงานประจำ')), `Negated work status leaked: ${JSON.stringify(factList)}`);
  assert.ok(!canonicalFacts.some((f) => f.includes('หนี้')), `Negated/hypothetical debt leaked: ${JSON.stringify(factList)}`);

  // trimToCompleteClause keeps terminal punctuation and avoids clipped trailing word
  assert.equal(trimToCompleteClause('Focus on clarity first. Then act.', 25), 'Focus on clarity first.');

  // future10 offline fallback crisis check + clean breakdown
  const bom = makeBomUser();
  const f10Cards = makeSpread10Cards();
  const f10Crisis = synthesizeDeepReply(
    { lang: 'th', user: bom, spreadPreset: 'future10', activeSpreadPreset: 'future10' },
    'ไม่ไหวแล้ว ไม่อยากมีชีวิตอยู่อีกต่อไป',
    f10Cards,
    { readingMode: 'main_spread', spreadPositions: Array.from({ length: 10 }, (_, i) => `ระยะที่ ${i + 1}`) }
  );
  assert.ok(f10Crisis.includes('1323'), `future10 crisis turn must output hotline 1323: ${f10Crisis}`);

  const f10Breakdown = buildReadingBreakdown(
    {
      role: 'sati',
      text: 'ภาพรวม 12 เดือนข้างหน้ามีจังหวะเปลี่ยนผ่านสำคัญ',
      meta: {
        isFuture10: true,
        question: 'ภาพรวม 12 เดือนข้างหน้าเป็นยังไงบ้าง',
        cards: f10Cards,
        spreadPositions: ['ไพ่ 1', 'ไพ่ 2', 'ไพ่ 3', 'ไพ่ 4', 'ไพ่ 5', 'ไพ่ 6', 'ไพ่ 7', 'ไพ่ 8', 'ไพ่ 9', 'ไพ่ 10']
      }
    },
    'ภาพรวม 12 เดือนข้างหน้าเป็นยังไงบ้าง',
    {
      lang: 'th',
      user: bom,
      cards: f10Cards,
      spreadPreset: 'future10',
      activeSpreadPreset: 'future10',
      spreadPositions: ['ไพ่ 1', 'ไพ่ 2', 'ไพ่ 3', 'ไพ่ 4', 'ไพ่ 5', 'ไพ่ 6', 'ไพ่ 7', 'ไพ่ 8', 'ไพ่ 9', 'ไพ่ 10']
    },
    f10Cards
  );
  assert.equal(f10Breakdown?.isReading, true);
  assert.ok((f10Breakdown?.connectionText || '').length > 0);
  assert.ok(!String(f10Breakdown?.storyLine || '').includes('การเงิน'));
  assert.ok(f10Breakdown?.astroIntersection && typeof f10Breakdown.astroIntersection.summary === 'string');

  // requestSatiReading honors unset preset dynamic lens vs explicit past_present_future
  let capturedBody = null;
  let capturedExplicitBody = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const parsed = JSON.parse(init?.body || '{}');
    if (!capturedBody) capturedBody = parsed;
    else capturedExplicitBody = parsed;
    return new Response(JSON.stringify({ reply: 'ok', source: 'mock' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  try {
    await requestSatiReading(
      { lang: 'th', user: bom, history: [] },
      'เขาคิดยังไงกับเราตอนนี้',
      f10Cards.slice(0, 3),
      false,
      { useStream: false }
    );
    await requestSatiReading(
      { lang: 'th', user: bom, activeSpreadPreset: 'past_present_future', history: [] },
      'เขาคิดยังไงกับเราตอนนี้',
      f10Cards.slice(0, 3),
      false,
      { useStream: false }
    );
  } finally {
    globalThis.fetch = origFetch;
  }
  assert.ok(capturedBody && capturedBody.question === 'เขาคิดยังไงกับเราตอนนี้');
  assert.deepEqual(capturedBody.spreadPositions, ['ใจของอีกฝ่าย', 'สิ่งที่ซ่อน / แรงต้าน', 'ทิศทางความสัมพันธ์']);
  assert.deepEqual(capturedExplicitBody.spreadPositions, ['อดีต', 'ปัจจุบัน', 'อนาคต']);
});

test('SC-16-06: Sanitizer Thai word-boundary safety & global zero-emoji invariant', async () => {
  const safeTh = sanitizeSatiText('งานใหญ่ต้องแม่งานที่เก่ง เหี้ยมหาญแต่มีสติ สวัสดีครับ เรื่องรัก / งาน');
  assert.ok(safeTh.includes('แม่งาน'), `Sanitizer clipped แม่งาน: ${safeTh}`);
  assert.ok(safeTh.includes('เหี้ยมหาญ'), `Sanitizer clipped เหี้ยมหาญ: ${safeTh}`);
  assert.ok(safeTh.includes('สวัสดี'), `Sanitizer clipped สวัสดี: ${safeTh}`);
  assert.ok(safeTh.includes('รัก / งาน'), `Sanitizer stripped safe slash spacing: ${safeTh}`);

  const scrubbed = sanitizeSatiText('**หัวข้อ**\nฉันเป็น AI ที่ตอบจากบอท');
  assert.ok(!scrubbed.includes('**'), 'Markdown asterisks must be scrubbed');

  const filesToScan = [
    'src/engine/satiBrain.js',
    'src/engine/satiPsychology.js',
    'src/engine/divinationScience.js',
    'src/data/tarot78I18n.js',
    'backend/geminiProxyServer.js',
    'src/main.js',
    'tests/e2e/tier4-scenarios/sc16-divination-precision-audit.test.mjs'
  ];
  for (const rel of filesToScan) {
    const content = await fs.readFile(path.join(PROJECT_ROOT, rel), 'utf8');
    assert.equal(EMOJI_RE.test(content), false, `Found prohibited Unicode emoji in ${rel}`);
  }
});

test('SC-16-07: Long/unspaced Thai A-vs-B lens, direct API spreadType/top-level birthDate auto-enrichment, and camelCase satiBrain parity', async () => {
  // (a) Long & unspaced Thai A-vs-B choices vs yes/no tails in inferDynamicSpread3Lens
  assert.equal(
    inferDynamicSpread3Lens('ควรย้ายไปทำบริษัทสายเทคโนโลยีต่างชาติ หรืออยู่ปั้นทีมที่บริษัทเดิมต่อดี', 'past_present_future'),
    'decision_ab_verdict'
  );
  assert.equal(
    inferDynamicSpread3Lens('จะเรียนต่อปริญญาโทที่ต่างประเทศหรือทำงานเก็บประสบการณ์ในไทยก่อนดี', 'past_present_future'),
    'decision_ab_verdict'
  );
  for (const nonDecisionQ of [
    'เขาจะกลับมามั้ย หรือเปล่าครับ',
    'จะได้งานนี้ไหม หรือยังต้องรออีก',
    'ใช่หรือเปล่า',
    'จริงหรือไม่'
  ]) {
    assert.notEqual(
      inferDynamicSpread3Lens(nonDecisionQ, 'past_present_future'),
      'decision_ab_verdict',
      `Yes/no query must not route to decision_ab_verdict: ${nonDecisionQ}`
    );
  }

  // (b) buildSatiPromptBundle + resolveThinkingConfigForRequest parity for spreadType aliases & top-level { fullName, birthDate }
  const cards10 = makeSpread10Cards();
  const natalThink = resolveThinkingConfigForRequest({
    spreadType: 'natal10',
    cards: cards10,
    question: 'ดูพื้นดวง 10 ใบ'
  });
  const futureThink = resolveThinkingConfigForRequest({
    spreadType: 'future10',
    cards: cards10,
    question: 'ภาพรวม 1-2 ปีข้างหน้า'
  });
  assert.equal(natalThink.thinkingLevel, 'medium');
  assert.equal(futureThink.thinkingLevel, 'medium');

  const natalApiBundle = buildSatiPromptBundle({
    lang: 'th',
    spreadType: 'natal10',
    fullName: 'ธนภัทร พิมกรณ์',
    nickname: 'บอม',
    birthDate: '1996-06-25',
    cards: cards10,
    question: 'ช่วยทายพื้นดวง 10 ใบและสีรถที่ถูกโฉลกให้หน่อย',
    referenceDate: '2026-12-03'
  });
  assert.ok(natalApiBundle.userContext.includes('อายุเต็ม 30 ปีบริบูรณ์'), `Expected auto-enriched age 30: ${natalApiBundle.userContext}`);
  assert.ok(natalApiBundle.userContext.includes('ธาตุลม'), `Expected auto-enriched day element in prompt: ${natalApiBundle.userContext}`);
  assert.ok(natalApiBundle.userContext.includes('ศรี=') || natalApiBundle.userContext.includes('ทักษาชื่อ'), `Expected name Thaksa auto-enrichment: ${natalApiBundle.userContext}`);
  assert.ok(natalApiBundle.userContext.includes('วันอังคาร') && natalApiBundle.userContext.includes('สี'), `Expected auto-enriched lucky color guidance: ${natalApiBundle.userContext}`);
  assert.ok(!natalApiBundle.userContext.includes('ยังไม่เปิดผังพื้นดวง 10 ใบ'), 'spreadType natal10 must treat spread as active natal10');
  assert.ok(!natalApiBundle.formattedSpread.includes('[ใบที่ 4]'), `Omitted celticPositions on natal10 must default cleanly: ${natalApiBundle.formattedSpread}`);

  const futureApiBundle = buildSatiPromptBundle({
    lang: 'th',
    spreadType: 'future10',
    fullName: 'ธนภัทร พิมกรณ์',
    nickname: 'บอม',
    birthDate: '1996-06-25',
    cards: cards10,
    question: 'ภาพรวม 1-2 ปีข้างหน้าเป็นยังไง',
    referenceDate: '2026-12-03'
  });
  assert.ok(!futureApiBundle.formattedSpread.includes('[ใบที่ 4]'), `Omitted celticPositions on future10 must default to future10 labels: ${futureApiBundle.formattedSpread}`);
  assert.ok(futureApiBundle.userContext.includes('พยากรณ์ระยะยาว 10 ใบ'), `Expected future10 label in userContext: ${futureApiBundle.userContext}`);

  // (c) computeNatalProfile({ fullName, birthDate }) + camelCase birthDate refresh on explicit referenceDate
  const camelNatal = computeNatalProfile({
    fullName: 'ธนภัทร พิมกรณ์',
    nickname: 'บอม',
    birthDate: '1996-06-25'
  }, '2026-12-03');
  assert.equal(camelNatal.thaksaDetails?.hasNameThaksa, true, 'computeNatalProfile must accept camelCase fullName');
  assert.ok((camelNatal.thaksaStrength || '').length > 0, 'Expected populated thaksaStrength from fullName');

  const staleCamelUser = {
    ...camelNatal,
    age: 29,
    annualThaksa: { ageCompleted: 29, ageYung: 30, referenceDateISO: '2025-12-03' }
  };
  const synthState = { lang: 'th', user: { ...staleCamelUser }, natalCards: [] };
  synthesizeDeepReply(
    synthState,
    'ช่วงนี้ควรโฟกัสอะไรดี',
    cards10.slice(0, 3),
    { referenceDate: '2026-12-03' }
  );
  assert.equal(synthState.user.age, 30, 'synthesizeDeepReply must refresh stale age when birthDate is camelCase');

  const reqState = { lang: 'th', user: { ...staleCamelUser }, history: [] };
  let reqPayload = null;
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    reqPayload = JSON.parse(init?.body || '{}');
    return new Response(JSON.stringify({ reply: 'ok', source: 'mock' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  try {
    await requestSatiReading(
      reqState,
      'ช่วงนี้ควรโฟกัสอะไรดี',
      cards10.slice(0, 3),
      false,
      { useStream: false, referenceDate: '2026-12-03' }
    );
  } finally {
    globalThis.fetch = origFetch;
  }
  assert.equal(reqState.user.age, 30, 'requestSatiReading must refresh stale age when birthDate is camelCase');
  assert.equal(reqPayload?.userProfile?.age, 30);
});

test('SC-16-08: Distinct domain Thaksa timing, จะได้...หรือ contrast lens, stray-ASCII sanitizer & non-timeline future10', () => {
  // 1. Domain-specific Thaksa peak windows must differentiate marriage/love vs property/car for Bom (1996-06-25 on 2026-12-03)
  const bom = makeBomUser('2026-12-03');
  const loveWins = computeUpcomingThaksaWindows(bom, bom.annualThaksa, { subDomain: 'love', intent: 'timing', isAgeTiming: true }, { lang: 'th', referenceDate: '2026-12-03' });
  const propWins = computeUpcomingThaksaWindows(bom, bom.annualThaksa, { subDomain: 'property', intent: 'timing', isAgeTiming: true }, { lang: 'th', referenceDate: '2026-12-03' });
  assert.ok(loveWins.peakWindows.length >= 2 && propWins.peakWindows.length >= 2);
  assert.notDeepEqual(
    loveWins.peakWindows.map((w) => w.ageCompleted),
    propWins.peakWindows.map((w) => w.ageCompleted),
    'Love vs property Thaksa peak age order should diverge instead of repeating identical years'
  );

  // 2. Thai "จะได้...หรือ..." binary contrast questions route to decision_ab_verdict, yes/no tails remain non-decision
  assert.equal(inferDynamicSpread3Lens('ผมจะได้แต่งงานกับแฟนคนปัจจุบันหรือคนใหม่', 'past_present_future'), 'decision_ab_verdict');
  assert.equal(inferDynamicSpread3Lens('จะซื้อรถมือหนึ่งหรือมือสอง', 'past_present_future'), 'decision_ab_verdict');
  assert.notEqual(inferDynamicSpread3Lens('จะได้งานนี้ไหม หรือยังต้องรออีก', 'past_present_future'), 'decision_ab_verdict');
  assert.equal(inferDynamicSpread3Lens('เขาจะกลับมามั้ย หรือเปล่าครับ', 'past_present_future'), 'other_person_bond');
  assert.notEqual(inferDynamicSpread3Lens('จะได้เงินคืนไหมหรือต้องรอ', 'past_present_future'), 'decision_ab_verdict');

  // 3. sanitizeSatiText repairs stray mid-Thai ASCII letters and Thai-initial loanword glitches without touching intentional Latin/options
  assert.equal(
    sanitizeSatiText('หวงความปลอดภัยของตัวเองจนกล Aายเป็นการสร้างกำแพง', 'th'),
    'หวงความปลอดภัยของตัวเองจนกลายเป็นการสร้างกำแพง'
  );
  assert.equal(
    sanitizeSatiText('งานนี้รelax ได้มากกว่าที่คิด และใจจะฟlowขึ้น', 'th'),
    'งานนี้ relax ได้มากกว่าที่คิด และใจจะ flowขึ้น'
  );
  assert.equal(
    sanitizeSatiText('ลองเทียบแผน A กับ B ควบคู่หน้าไพ่ Wheel of Fortune การrelax และกดrefresh ดูนะ', 'th'),
    'ลองเทียบแผน A กับ B ควบคู่หน้าไพ่ Wheel of Fortune การrelax และกดrefresh ดูนะ'
  );

  // 4. future10 self/personality question suppresses forced 6-12 month / 1-2 year timeline labels while keeping true future queries intact
  const cards10 = makeSpread10Cards();
  const futurePos = getLocalizedFuture10Positions('th');
  const selfFuture10Bundle = buildSatiPromptBundle({
    lang: 'th',
    isFuture10: true,
    spreadType: 'future10',
    celticPositions: futurePos,
    userProfile: bom,
    cards: cards10,
    question: 'ลักษณะนิสัยของผมเป็นยังไงให้หน้าไพ่เป็นคนบอก',
    referenceDate: '2026-12-03'
  });
  assert.ok(!selfFuture10Bundle.formattedSpread.includes('6-12 เดือน'), `Self-personality future10 must not inject 6-12m slot labels: ${selfFuture10Bundle.formattedSpread}`);
  assert.ok(selfFuture10Bundle.userContext.includes('เจาะลึกลักษณะนิสัย 10 ใบ'), 'Expected personality 10-card mode directive');

  const timelineFuture10Bundle = buildSatiPromptBundle({
    lang: 'th',
    isFuture10: true,
    spreadType: 'future10',
    celticPositions: futurePos,
    userProfile: bom,
    cards: cards10,
    question: 'ภาพรวม 1-2 ปีข้างหน้าเป็นยังไง',
    referenceDate: '2026-12-03'
  });
  assert.ok(timelineFuture10Bundle.formattedSpread.includes('6-12 เดือน'), 'Explicit future10 timeline query should retain future10 timeline slots');

  // Macro Deep-Dive 10-card query on a non-timeline work/relationship question switches cleanly to full Celtic Cross 10-layer deep dive
  const macroDeep10Bundle = buildSatiPromptBundle({
    lang: 'th',
    isFuture10: true,
    spreadType: 'future10',
    celticPositions: futurePos,
    userProfile: bom,
    cards: cards10,
    question: 'ช่วยเจาะลึกปัญหาเรื่องงานที่ทำอยู่ตอนนี้และคนรอบข้างในทีมให้ละเอียดหน่อย',
    referenceDate: '2026-12-03'
  });
  assert.ok(!macroDeep10Bundle.formattedSpread.includes('6-12 เดือน'), `Macro deep-dive non-timeline query should use Celtic Cross slots, not forced 6-12m timeline: ${macroDeep10Bundle.formattedSpread}`);
  assert.ok(macroDeep10Bundle.userContext.includes('โหมดเจาะลึกภาพใหญ่ 10 ใบ'), 'Expected Macro Deep-Dive 10-card mode directive');

  // 5. sanitizeStreamChunk & flushSafeStreamBuffer repair split chunks cleanly without emitting broken intermediate tokens
  assert.equal(sanitizeStreamChunk('งานนี้รelax ได้ และจนกล Aายเป็นการสร้างกำแพง'), 'งานนี้ relax ได้ และจนกลายเป็นการสร้างกำแพง');
  for (const [chunks, expected, banned] of [
    [['งานนี้ร', 'elax ได้มากกว่าที่คิด'], 'งานนี้ relax ได้มากกว่าที่คิด', ['รelax']],
    [['จนกล ', 'Aายเป็นการสร้างกำแพง'], 'จนกลายเป็นการสร้างกำแพง', ['กล Aาย', 'Aาย']]
  ]) {
    let rest = '';
    const emitted = [];
    for (const c of chunks) {
      const f = flushSafeStreamBuffer(rest + c, false);
      rest = f.rest;
      if (f.emit) emitted.push(f.emit);
    }
    const tail = flushSafeStreamBuffer(rest, true);
    if (tail.emit) emitted.push(tail.emit);
    for (const part of emitted) {
      for (const bad of banned) {
        assert.equal(part.includes(bad), false, `Must never emit intermediate glitch "${bad}": ${part}`);
      }
    }
    assert.equal(emitted.join(''), expected);
  }

  // 6. SATI_SYSTEM_PROMPT keeps all core invariants + Thai-only loanword avoidance + creative non-formulaic rules
  for (const anchor of ['Golden Dawn', 'ห้ามไล่ชื่อไพ่ทั้ง 10 ใบ', 'กู มึง', 'subDomain', 'topic', 'Direct 3-Card Spread', 'topicSwitchedFrom', 'เลข 7 ตัว 9 ฐาน', 'Quintessence', '3-Beat Master Sati Arc', '1323']) {
    assert.ok(SATI_SYSTEM_PROMPT.includes(anchor), `Missing required prompt anchor: ${anchor}`);
  }
  assert.ok(SATI_SYSTEM_PROMPT.includes('ภาษาพูดไทยธรรมดา') && SATI_SYSTEM_PROMPT.includes('อิสระทางความคิด') && SATI_SYSTEM_PROMPT.includes('ภาษาไทยล้วน'));
  assert.equal(EMOJI_RE.test(SATI_SYSTEM_PROMPT), false, 'SATI_SYSTEM_PROMPT must remain emoji-free');
});

test('SC-16-09: Live-verified free-tier 8-model routing, thinkingLevel/Budget allocation, 16s/24s/50s deadlines, 404 cooldown & non-Thai glitch sanitization', () => {
  resetModelCooldownForTest();
  try {
    assert.equal(GEMINI_MODEL_ORDER.length, 8);
    assert.equal(FAST_GEMINI_MODEL_ORDER.length, 8);
    assert.equal(GEMINI_MODEL_ORDER[0], 'gemini-4-helium');
    assert.equal(FAST_GEMINI_MODEL_ORDER[0], 'gemini-3-flash-preview');
    assert.equal(GEMINI_MODEL_ORDER[GEMINI_MODEL_ORDER.length - 1], 'gemini-3.1-flash-lite');
    assert.equal(GEMINI_MODEL_ORDER.includes('gemini-2.5-flash'), false);
    assert.equal(FAST_GEMINI_MODEL_ORDER.includes('gemini-2.5-flash'), false);
    for (const fullModel of ['gemini-4-helium', 'gemini-3-flash-preview', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash']) {
      assert.ok(
        GEMINI_MODEL_ORDER.indexOf(fullModel) < GEMINI_MODEL_ORDER.indexOf('gemini-3.1-flash-lite'),
        `${fullModel} must precede flash-lite in GEMINI_MODEL_ORDER`
      );
    }

    const cards10 = makeSpread10Cards();
    const g3Prev10 = resolveThinkingConfigForRequest({ isNatal10: true, cards: cards10, question: 'เปิดพื้นดวง 10 ใบ' }, 'gemini-3-flash-preview');
    assert.equal(g3Prev10.thinkingLevel, 'high');
    assert.equal(g3Prev10.thinkingBudget, undefined);
    assert.equal(g3Prev10.maxOutputTokens, 4800);

    const h4Helium10 = resolveThinkingConfigForRequest({ isNatal10: true, cards: cards10, question: 'เปิดพื้นดวง 10 ใบ' }, 'gemini-4-helium');
    assert.equal(h4Helium10.thinkingLevel, 'medium');
    assert.equal(h4Helium10.thinkingBudget, undefined);
    assert.equal(h4Helium10.maxOutputTokens, 4096);

    for (const fullModel of ['gemini-3.7-flash', 'gemini-3.6-flash']) {
      const r10 = resolveThinkingConfigForRequest({ isNatal10: true, cards: cards10, question: 'เปิดพื้นดวง 10 ใบ' }, fullModel);
      assert.equal(r10.thinkingLevel, 'medium');
      assert.equal(r10.thinkingBudget, 2048, `${fullModel} 10-card spread should use 2048 thinkingBudget`);
      assert.equal(r10.maxOutputTokens, 4096);
    }

    const lite10 = resolveThinkingConfigForRequest({ isNatal10: true, cards: cards10, question: 'เปิดพื้นดวง 10 ใบ' }, 'gemini-3.1-flash-lite');
    assert.equal(lite10.thinkingBudget, 1024, 'flash-lite 10-card spread keeps 1024 budget');

    const selfRoastRoute = resolveThinkingConfigForRequest({ cards: cards10.slice(0, 3), question: 'นิสัยผมเป็นยังไง' }, 'gemini-4-helium');
    assert.equal(selfRoastRoute.thinkingLevel, 'medium', 'Short self-insight query should route to Deep Tier medium');
    assert.equal(selfRoastRoute.reason, 'self_insight');

    assert.equal(FAST_GEMINI_TIMEOUT_MS, 16000);
    assert.equal(DEEP_GEMINI_TIMEOUT_MS, 24000);
    assert.equal(MAX_TOTAL_READ_MS, 50000);
    assert.equal(resolveClientTimeoutMs({ thinkingLevel: 'low' }), 16000);
    assert.equal(resolveClientTimeoutMs({ thinkingLevel: 'medium' }), 24000);
    assert.equal(resolveClientTimeoutMs({ thinkingLevel: 'high' }), 24000);

    assert.equal(sanitizeSatiText('ตื่นเج้าบอม', 'th'), 'ตื่นเ้าบอม', 'Stray Arabic glyph inside Thai word must be stripped');
    assert.equal(/[\u0600-\u06FF\u0400-\u04FF]/.test(sanitizeSatiText('ตื่นเج้าบอม', 'th')), false);

    const t0 = 1_700_000_000_000;
    markModelQuotaCooldown('gemini-2.5-flash', '404 no longer available', t0);
    assert.equal(isModelOnCooldown('gemini-2.5-flash', t0 + 50 * 60_000), true);
    assert.equal(isModelOnCooldown('gemini-2.5-flash', t0 + 61 * 60_000), false);
  } finally {
    resetModelCooldownForTest();
  }
});

test('SC-16-10: Phase-1 Soft Launch — validation telemetry, state syncToken privacy guard, PDPA modal, voluntary support flow, and strict zero-emoji/zero-AI audit', async () => {
  // 1. Frozen Phase-1 validation events list (separate from legacy 12-item ALLOWED_GROWTH_EVENTS)
  assert.equal(Object.isFrozen(ALLOWED_GROWTH_EVENTS), true);
  assert.equal(ALLOWED_GROWTH_EVENTS.length, 12);
  assert.equal(Object.isFrozen(PHASE1_VALIDATION_EVENTS), true);
  assert.deepEqual([...PHASE1_VALIDATION_EVENTS], [
    'calib_accurate',
    'calib_inaccurate',
    'support_open',
    'support_qr_save',
    'support_pledge',
    'feedback_submit',
    'privacy_open',
    'returning_visit'
  ]);

  // 2. Client device syncToken generator & headers (persists deterministically across reads)
  const hadStorage = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const prevStorage = globalThis.localStorage;
  const memStore = new Map();
  globalThis.localStorage = {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => { memStore.set(k, String(v)); },
    removeItem: (k) => { memStore.delete(k); }
  };
  let tokenA = '';
  try {
    tokenA = getOrCreateDeviceSyncToken();
    assert.match(tokenA, /^[a-zA-Z0-9_-]{16,128}$/);
    assert.equal(getOrCreateDeviceSyncToken(), tokenA, 'Sync token must persist stably');
    const hdrs = getStateSyncHeaders({ 'Content-Type': 'application/json' });
    assert.equal(hdrs['x-sati-sync-token'], tokenA);
  } finally {
    if (hadStorage) globalThis.localStorage = prevStorage;
    else delete globalThis.localStorage;
  }

  // 3. Ephemeral Express server check: /api/sati/metrics validation rates + /api/sati/state syncToken & rate limit
  resetStateRateLimitForTest();
  resetEventRateLimitForTest();
  resetFeedbackRateLimitForTest();
  const tmpDir = fsSync.mkdtempSync(path.join(os.tmpdir(), 'sati-sc16-p1-'));
  const app = createSatiExpressApp({
    usersDbFile: path.join(tmpDir, 'users_db.json'),
    feedbackDbFile: path.join(tmpDir, 'feedback_db.json'),
    analyticsDbFile: path.join(tmpDir, 'analytics_db.json')
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const postEvent = async (event, extra = {}) => {
      const res = await fetch(`${baseUrl}/api/sati/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.11' },
        body: JSON.stringify({ event, lang: 'th', mode: 'quick3', ...extra })
      });
      assert.equal(res.status, 200, `Event ${event} must return HTTP 200`);
    };

    for (let i = 0; i < 4; i += 1) await postEvent('page_view');
    await postEvent('returning_visit');
    await postEvent('reading_done');
    await postEvent('reading_done');
    await postEvent('calib_accurate');
    await postEvent('calib_accurate');
    await postEvent('calib_accurate');
    await postEvent('calib_inaccurate');
    await postEvent('support_open');
    await postEvent('support_open');
    await postEvent('support_qr_save');
    await postEvent('support_pledge');
    await postEvent('feedback_submit');
    await postEvent('privacy_open');

    const fbRes = await fetch(`${baseUrl}/api/sati/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.12' },
      body: JSON.stringify({ nickname: 'Bom', rating: 5, tags: ['Accurate'], comment: 'Clear guidance', lang: 'th' })
    });
    assert.equal(fbRes.status, 200);

    const metricsRes = await fetch(`${baseUrl}/api/sati/metrics`);
    assert.equal(metricsRes.status, 200);
    assert.equal(metricsRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(metricsRes.headers.get('x-frame-options'), 'SAMEORIGIN');

    const metrics = await metricsRes.json();
    assert.equal(metrics.ok, true);
    assert.deepEqual(Object.keys(metrics.funnel).sort(), [
      'instantTryRatePct',
      'ledgerSubmitRatePct',
      'readingCompletionPct',
      'shareActionRatePct',
      'startClickRatePct'
    ]);
    assert.deepEqual(metrics.validation, {
      calibAccurate: 3,
      calibInaccurate: 1,
      accuracyRatePct: 75,
      supportOpens: 2,
      supportQrSaves: 1,
      supportPledges: 1,
      supportOpenRatePct: 100,
      supportIntentRatePct: 100,
      returningVisits: 1,
      returningRatePct: 25,
      feedbackSubmits: 1,
      privacyOpens: 1
    });
    assert.deepEqual(metrics.feedbackSummary, { count: 1, avgRating: 5 });
    assert.equal(metrics.topModes[0].key, 'quick3');
    assert.equal(metrics.topLangs[0].key, 'th');

    // Sync token ownership protection + legacy backwards compatibility
    assert.ok(hashSyncToken(tokenA).length === 64);
    assert.equal(hashSyncToken('short'), '');

    const saveProtected = await fetch(`${baseUrl}/api/sati/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sati-sync-token': tokenA },
      body: JSON.stringify({
        email: 'dev_protected@sati.local',
        record: { user: { nickname: 'Bom' }, _syncTokenHash: 'spoofed' }
      })
    });
    assert.equal(saveProtected.status, 200);

    const getOk = await fetch(`${baseUrl}/api/sati/state?email=dev_protected@sati.local`, {
      headers: { 'x-sati-sync-token': tokenA }
    });
    assert.equal(getOk.status, 200);
    const getOkJson = await getOk.json();
    assert.equal(getOkJson.record.user.nickname, 'Bom');
    assert.equal(Object.prototype.hasOwnProperty.call(getOkJson.record, '_syncTokenHash'), false);

    const getWrongToken = await fetch(`${baseUrl}/api/sati/state?email=dev_protected@sati.local`, {
      headers: { 'x-sati-sync-token': 'wrong_token_0123456789abcdef' }
    });
    assert.equal(getWrongToken.status, 403);

    const getNoToken = await fetch(`${baseUrl}/api/sati/state?email=dev_protected@sati.local`);
    assert.equal(getNoToken.status, 403);

    const postWrongToken = await fetch(`${baseUrl}/api/sati/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sati-sync-token': 'wrong_token_0123456789abcdef' },
      body: JSON.stringify({ email: 'dev_protected@sati.local', record: { user: { nickname: 'Mallory' } } })
    });
    assert.equal(postWrongToken.status, 403);

    // Legacy client without sync token stays 100% compatible
    const saveLegacy = await fetch(`${baseUrl}/api/sati/state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'legacy@sati.local', record: { user: { nickname: 'Legacy' } } })
    });
    assert.equal(saveLegacy.status, 200);
    const getLegacy = await fetch(`${baseUrl}/api/sati/state?email=legacy@sati.local`);
    assert.equal(getLegacy.status, 200);
    assert.equal((await getLegacy.json()).record.user.nickname, 'Legacy');

    // GET /api/sati/state rate limiter check (60 req / min)
    resetStateRateLimitForTest();
    for (let i = 0; i < 60; i += 1) {
      const okRl = await fetch(`${baseUrl}/api/sati/state?email=legacy@sati.local`, {
        headers: { 'X-Forwarded-For': '198.51.100.99' }
      });
      assert.equal(okRl.status, 200);
    }
    const blockedRl = await fetch(`${baseUrl}/api/sati/state?email=legacy@sati.local`, {
      headers: { 'X-Forwarded-For': '198.51.100.99' }
    });
    assert.equal(blockedRl.status, 429);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fsSync.rmSync(tmpDir, { recursive: true, force: true });
    resetStateRateLimitForTest();
    resetEventRateLimitForTest();
    resetFeedbackRateLimitForTest();
  }

  // 4. DOM hooks, TH/EN/ZH translations, zero-AI-copy & strict zero-emoji check
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  for (const id of [
    'modal-privacy',
    'btn-login-privacy-open',
    'btn-settings-privacy-open',
    'support-tier-chips',
    'btn-support-pledged',
    'post-accurate-nudge',
    'btn-nudge-share',
    'btn-nudge-support',
    'btn-nudge-close'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing Phase-1 element #${id} in index.html`);
  }
  assert.equal(html.includes('#0b0d19'), false, 'index.html must not contain legacy #0b0d19');

  const userCopyBan = /\b(?:AI|Artificial\s+Intelligence|Gemini|ChatGPT|chatbot)\b|ปัญญาประดิษฐ์|เอไอ|ค่า\s*API|เซิร์ฟเวอร์|server|服务器/i;
  const phase1Keys = [
    'hudSupportBtn',
    'modalSupportTitle',
    'supportHonestTitle',
    'supportHonestBody',
    'supportTierLabel',
    'supportTierAny',
    'supportTier19',
    'supportTier39',
    'supportTier59',
    'supportQrCaption',
    'btnSupportPledged',
    'toastSupportQrSaved',
    'toastSupportPledged',
    'postAccurateNudgeText',
    'btnNudgeShare',
    'btnNudgeSupport',
    'btnPrivacyPolicy',
    'settingsPrivacyLabel',
    'modalPrivacyTitle',
    'privacySec1Title',
    'privacySec1Body',
    'privacySec2Title',
    'privacySec2Body',
    'privacySec3Title',
    'privacySec3Body'
  ];
  for (const lang of ['th', 'en', 'zh']) {
    for (const key of phase1Keys) {
      const val = t(lang, key);
      assert.ok(typeof val === 'string' && val.trim().length > 0 && val !== key, `Missing translation ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false, `Emoji leaked in ${lang}.${key}: ${val}`);
      assert.equal(userCopyBan.test(val), false, `Banned AI/server token leaked in ${lang}.${key}: ${val}`);
    }
  }

  for (const relPath of [
    'index.html',
    'src/i18n/translations.js',
    'src/main.js',
    'src/engine/storage.js',
    'backend/geminiProxyServer.js',
    'tests/e2e/tier4-scenarios/sc16-divination-precision-audit.test.mjs'
  ]) {
    const content = await fs.readFile(path.join(PROJECT_ROOT, relPath), 'utf8');
    assert.equal(EMOJI_RE.test(content), false, `Unicode emoji detected in ${relPath}`);
  }
});

test('SC-16-11: Natal 10-card drawer builds card artwork hooks, reversed nuances, and personalized Thaksa/Zodiac/Element destiny links across th/en/zh', async () => {
  const bom = makeBomUser('2026-12-03');
  const cards10 = makeSpread10Cards();
  const userCopyBan = /\b(?:AI|Artificial\s+Intelligence|Gemini|ChatGPT|chatbot)\b|ปัญญาประดิษฐ์|เอไอ|ค่า\s*API|เซิร์ฟเวอร์|server|服务器/i;

  for (const lang of ['th', 'en', 'zh']) {
    const insight = buildNatalDrawerInsight(bom, cards10, lang, { referenceDate: '2026-12-03' });
    assert.ok(insight.overview.subtitle.includes('ธนภัทร พิมกรณ์'), `Subtitle must include name for ${lang}`);
    assert.ok(!insight.overview.subtitle.startsWith('·') && !insight.overview.subtitle.startsWith('|'));
    assert.ok(insight.overview.profileBadges.length >= 3, `Expected >=3 natal profile badges for ${lang}`);
    assert.ok(insight.overview.profileBadges[0].includes('30'), `Completed age 30 expected in primary badge for ${lang}`);
    if (lang === 'th') {
      assert.ok(!/(?:วัย|อายุ)\s*31/.test(insight.overview.profileBadges[0]), 'Completed-age badge must never confuse ageYung 31');
    }

    assert.equal(insight.items.length, 10);
    for (const item of insight.items) {
      assert.ok(item.meaning.length > 10, `Card #${item.index + 1} missing meaning (${lang})`);
      assert.ok(item.destinySummary.length > 15, `Card #${item.index + 1} missing destinySummary (${lang})`);
      assert.ok(['favorable', 'balanced', 'caution'].includes(item.tone), `Invalid tone: ${item.tone}`);
      assert.equal(EMOJI_RE.test(item.meaning), false);
      assert.equal(EMOJI_RE.test(item.destinySummary), false);
      assert.equal(userCopyBan.test(item.destinySummary), false);
    }

    // Reversed cards (Two of Swords index 1 & Ten of Wands index 7) include reversed nuance
    assert.ok(insight.items[1].meaning.includes('—'), `Reversed card 2 should append reversed nuance (${lang})`);
    assert.ok(insight.items[7].meaning.includes('—'), `Reversed card 8 should append reversed nuance (${lang})`);

    // The Chariot (index 0, Cancer zodiac) connects directly to Bom's Cancer natal sign
    const chariotLink = insight.items[0].destinySummary;
    if (lang === 'th') assert.ok(chariotLink.includes('กรกฎ'), `Expected Cancer zodiac link on The Chariot: ${chariotLink}`);
    if (lang === 'en') assert.ok(/Cancer/i.test(chariotLink), `Expected Cancer link in EN: ${chariotLink}`);
    if (lang === 'zh') assert.ok(chariotLink.includes('巨蟹'), `Expected Cancer link in ZH: ${chariotLink}`);
  }

  // Fallback when optional fullname is omitted -> uses nickname without stray divider
  const noFullname = buildNatalDrawerInsight({ ...bom, fullname: '', fullName: '' }, cards10, 'th', { referenceDate: '2026-12-03' });
  assert.ok(noFullname.overview.subtitle.startsWith('บอม'), `Expected nickname fallback in subtitle: ${noFullname.overview.subtitle}`);

  // Translations audit
  for (const lang of ['th', 'en', 'zh']) {
    for (const key of ['natalOverviewTitle', 'natalDestinyLinkLabel', 'natalTapCardHint', 'natalToneFavorable', 'natalToneCaution', 'natalToneBalanced']) {
      const val = t(lang, key);
      assert.ok(typeof val === 'string' && val.trim().length > 0 && val !== key, `Missing ${lang}.${key}`);
      assert.equal(EMOJI_RE.test(val), false);
      assert.equal(userCopyBan.test(val), false);
    }
  }

  // index.html & src/main.js DOM/controller wiring check
  const html = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  const modalStart = html.indexOf('id="modal-natal"');
  const modalEnd = html.indexOf('</dialog>', modalStart);
  const natalModalHtml = html.slice(modalStart, modalEnd);
  assert.ok(natalModalHtml.includes('max-w-2xl'));
  assert.ok(natalModalHtml.includes('id="natal-destiny-summary"'));
  assert.ok(natalModalHtml.includes('ios-scroll'));
  assert.equal(natalModalHtml.includes('#0b0d19'), false);
  assert.equal(EMOJI_RE.test(html), false);

  const mainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'main.js'), 'utf8');
  const brainJs = await fs.readFile(path.join(PROJECT_ROOT, 'src', 'engine', 'satiBrain.js'), 'utf8');
  for (const snippet of [
    'buildNatalDrawerInsight(',
    'getCardFrontDataURL(item.card)',
    'openCardModal(item.card',
    'natal-destiny-summary',
    "rotate-180"
  ]) {
    assert.ok(mainJs.includes(snippet), `Missing natal drawer wiring in src/main.js: ${snippet}`);
  }
  assert.equal(mainJs.includes('bg-[#0b0d19]/70'), false, 'Legacy cold navy background in #natal-list must be removed');
  assert.equal(EMOJI_RE.test(mainJs), false);
  assert.equal(EMOJI_RE.test(brainJs), false);
});
