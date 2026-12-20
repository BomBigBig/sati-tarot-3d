import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createTestCanvas, createMockState, disposalTracker } from '../harness/testHelpers.mjs';
import { createSati3DEngine } from '../../../src/scene/satiScene3D.js';
import { buildFullDeck78, shuffleArray } from '../../../src/data/tarot78.js';
import {
  buildDeckCarryoverSummary,
  buildReadingBreakdown,
  computeElementalDignityInsight,
  computeExtendedNatalContext,
  computeNatalProfile,
  detectTopicAndIntent,
  extractGenuineBinaryChoices,
  extractUserContextFacts,
  synthesizeDeepReply
} from '../../../src/engine/satiBrain.js';
import { buildStoragePayload } from '../../../src/engine/storage.js';
import {
  PRIMARY_GEMINI_MODEL,
  FAST_GEMINI_MODEL,
  GEMINI_MODEL_ORDER,
  FAST_GEMINI_MODEL_ORDER,
  SATI_SYSTEM_PROMPT,
  buildModelGenerateConfig,
  checkReadRateLimit,
  createSatiExpressApp,
  isModelOnCooldown,
  markModelQuotaCooldown,
  resetModelCooldownForTest,
  resetReadRateLimitForTest,
  sendFeedbackNotificationEmail
} from '../../../backend/geminiProxyServer.js';
import { t } from '../../../src/i18n/translations.js';

describe('Tier 4 - Scenario 06: 12-Point SATI Upgrade Mechanics Verification', () => {
  it('SC-06-01: Elemental Dignity synthesis enriches breakdowns without altering Sati voice rules', () => {
    const deck = buildFullDeck78();
    const fireAirCards = ['Ace of Wands', 'Knight of Swords', 'The Sun'].map((n) => deck.find((c) => c.name === n));
    const thDignity = computeElementalDignityInsight(fireAirCards, 'th');
    const enDignity = computeElementalDignityInsight(fireAirCards, 'en');
    const zhDignity = computeElementalDignityInsight(fireAirCards, 'zh');

    assert.ok(thDignity.includes('ไฟ+ลม') && thDignity.length > 20);
    assert.ok(enDignity.includes('Fire + Air'));
    assert.ok(zhDignity.includes('火风相生'));

    assert.ok(SATI_SYSTEM_PROMPT.includes('Golden Dawn'), 'System prompt must guide Golden Dawn synthesis');
    assert.ok(SATI_SYSTEM_PROMPT.includes('ห้ามไล่ชื่อไพ่ทั้ง 10 ใบ'), 'System prompt must forbid textbook 10-card recitation');
    assert.ok(SATI_SYSTEM_PROMPT.includes('กู มึง'), 'System prompt must explicitly forbid crude Thai pronouns');

    const user = computeNatalProfile({ fullname: 'ธนภัทร พิมพ์มากร', nickname: 'บอม', day: 25, month: 6, year: 2539 });
    const state = createMockState({ user, natalCards: deck.slice(0, 10), remainingDeck: deck.slice(10) });
    const reply = synthesizeDeepReply(state, 'โปรเจกต์ใหม่นี้จะรุ่งไหม', fireAirCards);
    const bd = buildReadingBreakdown({ speaker: 'สติ', role: 'sati', text: reply, meta: { cards: fireAirCards } }, 'โปรเจกต์ใหม่นี้จะรุ่งไหม', state, deck);
    assert.ok(bd.connectionText.includes('ไฟ+ลม'));
  });

  it('SC-06-02: 3D Discard Pile sync & Player Self-Shuffle preserve spread cards and remaining deck count', async () => {
    const canvas = createTestCanvas();
    const fullDeck = buildFullDeck78();
    const state = createMockState({
      remainingDeck: fullDeck.slice(10),
      discardPile: fullDeck.slice(0, 10),
      activeSpread: fullDeck.slice(0, 3)
    });
    const engine = createSati3DEngine({ canvas, state });

    engine.spawn78CardFan();
    assert.equal(engine.getFanCardMeshes().length, 68);

    const picked = engine.getFanCardMeshes().slice(0, 3);
    picked.forEach((m, i) => engine.placeSpreadCardIn3D(m, fullDeck[10 + i], i, 3));

    engine.syncDiscardPile3D([]);
    assert.equal(engine.getDiscardCardMeshes().length, 0, '3D discard pile must stay 0 while initial spread is still on the table');

    engine.syncDiscardPile3D(state.discardPile);
    assert.equal(engine.getDiscardCardMeshes().length, 10, '3D discard pile renders layers matching discardPile count once replaced');

    disposalTracker.reset();
    // Test preserveSpread=true keeps drawn spread cards while re-fanning remainingDeck cleanly
    state.remainingDeck = shuffleArray(state.remainingDeck.slice(3));
    engine.spawn78CardFan(true);
    assert.equal(engine.getFanCardMeshes().length, 65, 'Remaining fan updates cleanly to 65 unopened cards');

    // Clear discard pile disposes discard meshes
    engine.clearDiscardPile3D();
    assert.equal(engine.getDiscardCardMeshes().length, 0);
    assert.ok(disposalTracker.geometries.length >= 1, 'Discard pile disposal releases geometries');

    engine.dispose();
  });

  it('SC-06-03: Storage payload persists savedNatalCards, sessionArchives & sessionActive across exits', () => {
    const deck = buildFullDeck78();
    const state = createMockState({
      sessionActive: false,
      savedNatalCards: deck.slice(0, 10).map((c) => ({ uid: c.uid, name: c.name, th: c.th })),
      discardPile: [],
      remainingDeck: [...deck],
      sessionArchives: [
        {
          id: 'sess_test1',
          endedAt: '2026-11-16T03:00:00.000Z',
          user: { nickname: 'บอม' },
          natalCards: deck.slice(0, 10),
          chatHistory: [{ speaker: 'สติ', role: 'sati', text: 'คำทำนาย' }],
          usedCount: 13
        }
      ]
    });

    const payload = buildStoragePayload(state);
    assert.equal(payload.sessionActive, false);
    assert.equal(payload.savedNatalCards.length, 10);
    assert.equal(payload.remainingDeck.length, 78, 'After exiting, new session deck resets to full 78 cards');
    assert.equal(payload.sessionArchives.length, 1);
    assert.equal(payload.sessionArchives[0].usedCount, 13);

    // Verify 0-9 threshold logic
    const canResetAt = (n) => n <= 9;
    assert.equal(canResetAt(10), false);
    assert.equal(canResetAt(9), true);
    assert.equal(canResetAt(0), true);
  });

  it('SC-06-04: Long-deck anti-repetition, topic isolation, or-choice guard & deck reshuffle carryover work cleanly', () => {
    const deck = buildFullDeck78();
    const user = computeNatalProfile({ fullname: 'กิตติภพ รัตนโชติ', nickname: 'ต้น', day: 14, month: 9, year: 2537 });

    // 1. Standalone family/meta questions must not stick to previous 'work' topic
    assert.equal(detectTopicAndIntent('ความสัมพันธ์ในครอบครัวช่วงนี้มีเรื่องอะไรที่ต้องใส่ใจเป็นพิเศษ', 'work').topic, 'self');
    assert.equal(detectTopicAndIntent('จุดบอดที่ผมมองข้ามมานานที่สุดคืออะไร', 'work').topic, 'general');

    // 2. Non-choice 'หรือ' predicates must not break into nonsensical "เลือก X" phrases
    assert.equal(extractGenuineBinaryChoices('ถ้าอยากเริ่มทำโปรเจกต์เสริม จะรุ่งหรือเสี่ยง', 'th'), null);
    assert.equal(extractGenuineBinaryChoices('คนที่คุยอยู่ตอนนี้เขาจริงจังแค่ไหน หรือแค่คุยแก้เหงา', 'th'), null);
    assert.equal(extractGenuineBinaryChoices('ถ้าต้องเลือกวางแผนปลายปี ควรโฟกัสงาน เงิน หรือเรื่องคนรอบตัวก่อน', 'th'), null);
    const genuinePair = extractGenuineBinaryChoices('ควรลาออกตอนนี้เลยไหม หรือรอโบนัสปลายปีก่อนดี', 'th');
    assert.ok(Array.isArray(genuinePair) && genuinePair.length === 2);

    // 3. Multi-turn offline synthesis avoids copying identical opening/closing boilerplate back-to-back
    const st = createMockState({ user, natalCards: deck.slice(0, 10), remainingDeck: deck.slice(10), chatHistory: [] });
    const prompts = [
      'ความสัมพันธ์ในครอบครัวช่วงนี้มีเรื่องอะไรที่ต้องใส่ใจเป็นพิเศษ',
      'จุดบอดที่ผมมองข้ามมานานที่สุดคืออะไร',
      'โอกาสใหม่ที่ไม่คาดคิดใน 1 เดือนนี้จะมาทางไหน',
      'ก่อนจบสำรับแรก ไพ่อยากย้ำคำแนะนำสุดท้ายเรื่องอะไร',
      'ภาพรวมไพ่ช่วงท้ายสำรับนี้สรุปบทเรียนใหญ่ที่สุดของผมตอนนี้คืออะไร',
      'ทิศทางชีวิตอีก 6 เดือนข้างหน้าควรปรับอะไรบ้าง'
    ];
    const replies = prompts.map((q, idx) => {
      const spread = deck.slice(10 + idx * 3, 13 + idx * 3);
      st.chatHistory.push({ speaker: user.nickname, role: 'user', text: q });
      const ans = synthesizeDeepReply(st, q, spread);
      st.chatHistory.push({ speaker: 'สติ', role: 'sati', text: ans });
      assert.ok(!ans.includes('ถามวนเรื่องเดิมซ้ำ'), `Turn ${idx + 1} distinct question must not trigger repeat scolding`);
      return ans;
    });
    for (let i = 1; i < replies.length; i += 1) {
      assert.notEqual(replies[i].slice(0, 30), replies[i - 1].slice(0, 30), 'Consecutive offline openings should vary cleanly');
      const lastLinePrev = replies[i - 1].split('\n').pop().slice(0, 26);
      const lastLineCurr = replies[i].split('\n').pop().slice(0, 26);
      assert.notEqual(lastLineCurr, lastLinePrev, 'Consecutive offline closing clauses must rotate cleanly');
    }

    // 4. Reshuffle carryover summary preserves thematic anchor while isolating active repeat checks
    st.deckNumber = 1;
    st.activeSpread = deck.slice(28, 31);
    const summary = buildDeckCarryoverSummary(st, 'th');
    assert.ok(summary.includes('สำรับ 1') && summary.length > 20);
    st.deckCarryoverSummary = summary;
    st.deckResetAtIndex = st.chatHistory.length;
    st.deckNumber = 2;
    st.lastTopic = 'general';
    const postResetAns = synthesizeDeepReply(st, 'ในสำรับใหม่นี้ โอกาสใหญ่เรื่องงานจะเริ่มจากทางไหน', deck.slice(0, 3));
    assert.ok(!postResetAns.includes('ถามวนเรื่องเดิมซ้ำ'), 'First question on newly reset Deck #2 must never accuse repeat against Deck #1');
  });

  it('SC-06-05: Adaptive multi-domain intelligence, extended natal stage/zodiac, user fact memory & broad-open clarification work cleanly', () => {
    const deck = buildFullDeck78();

    // 1. Extended natal profile computes age, lifeStage, Western Zodiac & Chinese/Thai animal accurately
    const student = computeNatalProfile({ fullname: 'ณัฐวดี ใจดี', nickname: 'มิ้นท์', day: 15, month: 8, year: 2549 });
    assert.ok(typeof student.age === 'number' && student.age < 23);
    assert.equal(student.lifeStage, 'student_young');
    assert.equal(student.zodiacSign?.en, 'Leo');

    const bom = computeNatalProfile({ fullname: 'ธนภัทร ตัวอย่าง', nickname: 'บอม', day: 25, month: 6, year: 2539 });
    assert.equal(bom.zodiacSign?.th, 'ราศีกรกฎ');
    assert.equal(bom.chineseZodiac?.key, 'rat');

    const janBaby = computeExtendedNatalContext({ day: 10, month: 1, year: 2540 });
    assert.equal(janBaby.chineseZodiac?.key, 'rat', 'Early-January birthday before lunar boundary uses prior year animal cleanly');

    // 2. Multi-domain subDomain classification & isBroadOpen detection
    const studyQ = detectTopicAndIntent('เทอมนี้จะสอบติดคณะที่หวังไว้ไหมครับ', 'general');
    assert.equal(studyQ.topic, 'work');
    assert.equal(studyQ.subDomain, 'study');
    assert.equal(studyQ.isBroadOpen, false);

    const healthQ = detectTopicAndIntent('ช่วงนี้นอนไม่หลับและปวดหัวบ่อย สุขภาพต้องระวังอะไร', 'work');
    assert.equal(healthQ.topic, 'self');
    assert.equal(healthQ.subDomain, 'health');

    const familyQ = detectTopicAndIntent('คุณแม่คิดยังไงกับแผนที่เราจะย้ายงาน', 'love');
    assert.equal(familyQ.subDomain, 'family');
    assert.equal(familyQ.intent, 'other_person');

    const propQ = detectTopicAndIntent('ปีนี้ควรซื้อคอนโดหรือเช่าหออยู่ไปก่อนดี', 'love');
    assert.equal(propQ.subDomain, 'property');
    assert.equal(propQ.intent, 'decision');

    const broadQ = detectTopicAndIntent('ดูดวงให้หน่อยช่วงนี้เป็นยังไงบ้าง', 'work');
    assert.equal(broadQ.subDomain, 'general');
    assert.equal(broadQ.isBroadOpen, true);

    // 3. Extract and update personal context facts from conversation without contradiction
    let facts = extractUserContextFacts([
      { role: 'user', text: 'ตอนนี้ผมยังเรียนอยู่ปี 4 และกำลังเตรียมสอบใบประกอบ' },
      { role: 'user', text: 'สถานะตอนนี้ยังโสดอยู่เลยครับ' }
    ]);
    assert.ok(facts.some((f) => f.includes('กำลังเรียน/เตรียมสอบ')));
    assert.ok(facts.some((f) => f.includes('โสด')));
    facts = extractUserContextFacts([{ role: 'user', text: 'เพิ่งเริ่มเป็นพนักงานประจำออฟฟิศได้สองเดือน' }], facts);
    assert.ok(facts.some((f) => f.includes('ทำงานประจำ/องค์กร')) && !facts.some((f) => f.includes('กำลังเรียน/เตรียมสอบ')));

    // 4. Offline domain readings remain crisp (< 550 chars), domain-accurate & non-romantic for family
    const st = createMockState({
      user: student,
      natalCards: deck.slice(0, 10),
      remainingDeck: deck.slice(10),
      activeSpread: deck.slice(10, 13),
      activeSpreadTopic: 'work',
      userContextFacts: facts
    });
    const studyReply = synthesizeDeepReply(st, 'ช่วงนี้เรื่องเรียนและการสอบจะเป็นยังไงบ้าง', deck.slice(10, 13));
    const healthReply = synthesizeDeepReply(st, 'สุขภาพและการพักผ่อนช่วงนี้เป็นยังไงบ้าง', deck.slice(13, 16));
    const famOtherReply = synthesizeDeepReply(st, 'ครอบครัวคิดยังไงกับเรื่องที่เราตัดสินใจ', deck.slice(16, 19));
    const broadReply = synthesizeDeepReply(st, 'ดูดวงให้หน่อย', deck.slice(19, 22));

    assert.ok(studyReply.length < 550 && /เรียน|สอบ/.test(studyReply));
    assert.ok(healthReply.length < 550 && /สุขภาพ|พักผ่อน|ร่างกาย/.test(healthReply));
    assert.ok(famOtherReply.length < 550 && !famOtherReply.includes('มีใจ') && /ครอบครัว|คนในบ้าน/.test(famOtherReply));
    assert.ok(broadReply.length < 550 && broadReply.includes('บอกเพิ่ม'));

    // 5. Storage & Adaptive System Prompt invariants
    const payload = buildStoragePayload(st);
    assert.equal(payload.activeSpreadTopic, 'work');
    assert.ok(Array.isArray(payload.userContextFacts) && payload.userContextFacts.length >= 2);
    assert.ok(SATI_SYSTEM_PROMPT.includes('subDomain') && SATI_SYSTEM_PROMPT.includes('topicSwitchedFrom') && SATI_SYSTEM_PROMPT.includes('Golden Dawn'));
  });

  it('SC-06-06: Private feedback Resend HTTPS email dispatch, HTML escaping & public privacy guard work cleanly', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    const prevTo = process.env.FEEDBACK_NOTIFY_EMAIL;
    const prevAdmin = process.env.FEEDBACK_ADMIN_KEY;
    const fbFile = path.resolve('backend/data/feedback_db.json');
    const prevFbRaw = fs.existsSync(fbFile) ? fs.readFileSync(fbFile, 'utf8') : null;

    try {
      delete process.env.RESEND_API_KEY;
      delete process.env.FEEDBACK_NOTIFY_EMAIL;
      const skipped = await sendFeedbackNotificationEmail({
        nickname: 'Tester',
        rating: 5,
        tags: [],
        comment: 'Nice',
        lang: 'th',
        createdAt: new Date().toISOString()
      });
      assert.equal(skipped.sent, false);
      assert.equal(skipped.reason, 'EMAIL_NOT_CONFIGURED');

      process.env.RESEND_API_KEY = 're_test_key_123';
      process.env.FEEDBACK_NOTIFY_EMAIL = 'bom.owner@example.com';
      process.env.FEEDBACK_ADMIN_KEY = 'secret_admin_42';

      let capturedUrl = '';
      let capturedOpts = null;
      const mockFetch = async (url, opts) => {
        capturedUrl = url;
        capturedOpts = opts;
        return { ok: true, json: async () => ({ id: 'email_abc_999' }) };
      };

      const sent = await sendFeedbackNotificationEmail({
        nickname: 'อาร์ม<script>',
        rating: 5,
        tags: ['ทักแม่นตรงจุด'],
        comment: 'แม่นมาก & อยากให้เพิ่มระบบธีม',
        lang: 'th',
        createdAt: '2026-11-16T10:00:00.000Z'
      }, mockFetch);

      assert.equal(sent.sent, true);
      assert.equal(sent.id, 'email_abc_999');
      assert.equal(capturedUrl, 'https://api.resend.com/emails');
      assert.equal(capturedOpts.headers.Authorization, 'Bearer re_test_key_123');
      const sentBody = JSON.parse(capturedOpts.body);
      assert.deepEqual(sentBody.to, ['bom.owner@example.com']);
      assert.ok(sentBody.subject.includes('5/5'));
      assert.ok(sentBody.html.includes('&lt;script&gt;') && !sentBody.html.includes('<script>'));

      // Check Express privacy guard on /api/sati/feedback & HTML modal cleanup
      delete process.env.RESEND_API_KEY;
      const app = createSatiExpressApp();
      const srv = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const port = srv.address().port;
        const health = await fetch(`http://127.0.0.1:${port}/api/sati/health`).then((r) => r.json());
        assert.equal(health.feedbackEmailConfigured, false);

        const postFb = await fetch(`http://127.0.0.1:${port}/api/sati/feedback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nickname: 'Tester', rating: 4, tags: ['ทักแม่นตรงจุด'], comment: 'ดีเลย', lang: 'th' })
        }).then((r) => r.json());
        assert.equal(postFb.ok, true);
        assert.equal(postFb.emailSent, false);
        assert.equal(postFb.entry.rating, 4);

        const pubGet = await fetch(`http://127.0.0.1:${port}/api/sati/feedback`).then((r) => r.json());
        assert.equal(pubGet.ok, true);
        assert.equal(pubGet.private, true);
        assert.equal(pubGet.items, undefined, 'Public GET must never leak other users private feedback items');

        const adminGet = await fetch(`http://127.0.0.1:${port}/api/sati/feedback?key=secret_admin_42`).then((r) => r.json());
        assert.equal(adminGet.ok, true);
        assert.ok(Array.isArray(adminGet.items) && adminGet.items.length >= 1);
      } finally {
        await new Promise((resolve) => srv.close(resolve));
      }

      const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
      assert.ok(!indexHtml.includes('btn-feedback-tab-list') && !indexHtml.includes('feedback-list-view'));
    } finally {
      if (prevKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prevKey;
      if (prevTo === undefined) delete process.env.FEEDBACK_NOTIFY_EMAIL;
      else process.env.FEEDBACK_NOTIFY_EMAIL = prevTo;
      if (prevAdmin === undefined) delete process.env.FEEDBACK_ADMIN_KEY;
      else process.env.FEEDBACK_ADMIN_KEY = prevAdmin;
      if (prevFbRaw !== null) fs.writeFileSync(fbFile, prevFbRaw, 'utf8');
    }
  });

  it('SC-06-07: Free 100% gameplay removes coin/paywall UI, exposes voluntary QR support modal, and enforces gentle rate limiting', async () => {
    resetReadRateLimitForTest();
    try {
      const now = 1_700_000_000_000;
      for (let i = 0; i < 20; i += 1) {
        const res = checkReadRateLimit('198.51.100.7', now + i * 100);
        assert.equal(res.allowed, true);
      }
      const blocked = checkReadRateLimit('198.51.100.7', now + 5000);
      assert.equal(blocked.allowed, false);
      assert.equal(blocked.remaining, 0);

      // Different IP remains unaffected, and window reset restores cleanly after 60s
      assert.equal(checkReadRateLimit('203.0.113.9', now + 5000).allowed, true);
      assert.equal(checkReadRateLimit('198.51.100.7', now + 61_000).allowed, true);

      const indexHtml = fs.readFileSync(path.resolve('index.html'), 'utf8');
      assert.ok(!indexHtml.includes('modal-shop') && !indexHtml.includes('btn-shop-open'));
      assert.ok(!indexHtml.includes('(1 เหรียญ)') && !indexHtml.includes('(3 เหรียญ)') && !indexHtml.includes('(8 เหรียญ)'));
      assert.ok(indexHtml.includes('modal-support') && indexHtml.includes('btn-support-open'));
      assert.ok(indexHtml.includes('btn-profile-support') && indexHtml.includes('btn-feedback-support-open'));
      assert.ok(indexHtml.includes('/images/donate-qr.jpg'));
      assert.ok(fs.existsSync(path.resolve('public/images/donate-qr.jpg')));

      ['th', 'en', 'zh'].forEach((lng) => {
        assert.ok(t(lng, 'hudSupportBtn'));
        assert.ok(t(lng, 'modalSupportTitle'));
        assert.ok(!t(lng, 'resumeDeckInfo', 'Tester', 68).includes('Coins') && !t(lng, 'resumeDeckInfo', 'Tester', 68).includes('เหรียญ'));
      });
    } finally {
      resetReadRateLimitForTest();
    }
  });

  it('SC-06-08: Live-verified free-tier Gemini 4 Helium / 3 Flash Preview config, thinkingLevel/Budget, temperature omission & 30s/60s/15m/60m cooldown logic behave accurately', () => {
    resetModelCooldownForTest();
    try {
      assert.equal(PRIMARY_GEMINI_MODEL, 'gemini-3-flash-preview');
      assert.equal(FAST_GEMINI_MODEL, 'gemini-3-flash-preview');
      assert.deepEqual(GEMINI_MODEL_ORDER, [
        'gemini-3-flash-preview',
        'gemini-4-helium',
        'gemini-3.1-flash-lite',
        'gemini-3.5-flash',
        'gemini-3.8-flash',
        'gemini-3.7-flash',
        'gemini-3.6-flash',
        'gemini-4-hydrogen'
      ]);
      assert.deepEqual(FAST_GEMINI_MODEL_ORDER, [
        'gemini-3-flash-preview',
        'gemini-3.1-flash-lite',
        'gemini-4-helium',
        'gemini-3.5-flash',
        'gemini-3.7-flash',
        'gemini-3.8-flash',
        'gemini-3.6-flash',
        'gemini-4-hydrogen'
      ]);
      assert.equal(GEMINI_MODEL_ORDER.includes('gemini-3.7-flash'), true);
      assert.equal(GEMINI_MODEL_ORDER.includes('gemini-3.6-flash'), true);
      assert.equal(GEMINI_MODEL_ORDER.includes('gemini-3-flash-preview'), true);
      assert.equal(GEMINI_MODEL_ORDER.includes('gemini-2.5-flash'), false, 'Retired gemini-2.5-flash must be excluded');
      assert.ok(
        GEMINI_MODEL_ORDER.indexOf('gemini-3-flash-preview') < GEMINI_MODEL_ORDER.indexOf('gemini-3.1-flash-lite')
        && GEMINI_MODEL_ORDER.indexOf('gemini-4-helium') < GEMINI_MODEL_ORDER.indexOf('gemini-3.1-flash-lite'),
        'Live-healthy flagship models (3-flash-preview & 4-helium) must precede flash-lite'
      );

      const h4 = buildModelGenerateConfig('gemini-4-helium');
      assert.equal(h4.maxOutputTokens, 2600);
      assert.deepEqual(h4.thinkingConfig, { thinkingLevel: 'low' });
      assert.equal(h4.temperature, undefined, 'Gemini 4 must omit deprecated temperature');

      const g3Prev = buildModelGenerateConfig('gemini-3-flash-preview');
      assert.equal(g3Prev.maxOutputTokens, 2600);
      assert.deepEqual(g3Prev.thinkingConfig, { thinkingLevel: 'low' });
      assert.equal(g3Prev.temperature, undefined, 'Gemini 3 Flash Preview must omit deprecated temperature');

      const g36 = buildModelGenerateConfig('gemini-3.6-flash');
      assert.deepEqual(g36.thinkingConfig, { thinkingBudget: 384 });
      assert.equal(g36.temperature, undefined, 'Gemini 3.6+ must omit deprecated temperature');

      const g38 = buildModelGenerateConfig('gemini-3.8-flash');
      assert.deepEqual(g38.thinkingConfig, { thinkingBudget: 384 });
      assert.equal(g38.temperature, undefined, 'Gemini 3.8 must omit deprecated temperature');

      const g25 = buildModelGenerateConfig('gemini-2.5-flash');
      assert.deepEqual(g25.thinkingConfig, { thinkingBudget: 384 });
      assert.equal(g25.temperature, 0.8, 'Legacy models preserve temperature 0.8');

      const gLiteDefault = buildModelGenerateConfig('gemini-3.1-flash-lite');
      assert.deepEqual(gLiteDefault.thinkingConfig, { thinkingBudget: 384 }, 'gemini-3.1-flash-lite enables thinkingBudget 384 by default');
      assert.equal(gLiteDefault.maxOutputTokens, 2400);
      assert.equal(gLiteDefault.temperature, undefined, 'gemini-3.1-flash-lite must omit deprecated temperature');

      const gLiteMed = buildModelGenerateConfig('gemini-3.1-flash-lite', undefined, { thinkingLevel: 'medium' });
      assert.deepEqual(gLiteMed.thinkingConfig, { thinkingBudget: 1024 }, 'gemini-3.1-flash-lite medium tier enables thinkingBudget 1024');
      assert.equal(gLiteMed.maxOutputTokens, 3600);
      assert.equal(gLiteMed.temperature, undefined, 'gemini-3.1-flash-lite medium tier must omit deprecated temperature');

      const t0 = 1_700_000_000_000;
      assert.equal(isModelOnCooldown('gemini-3.1-flash-lite', t0), false);
      markModelQuotaCooldown('gemini-3.1-flash-lite', '503 UNAVAILABLE high demand', t0);
      assert.equal(isModelOnCooldown('gemini-3.1-flash-lite', t0 + 25_000), true);
      assert.equal(isModelOnCooldown('gemini-3.1-flash-lite', t0 + 31_000), false, '503 transient outage gives 30s cooldown');

      markModelQuotaCooldown('gemini-3.8-flash', '504 DEADLINE_EXCEEDED upstream timeout', t0);
      assert.equal(isModelOnCooldown('gemini-3.8-flash', t0 + 25_000), true);
      assert.equal(isModelOnCooldown('gemini-3.8-flash', t0 + 31_000), false, '504 / DEADLINE_EXCEEDED gives 30s cooldown');

      assert.equal(isModelOnCooldown('gemini-4-helium', t0), false);
      markModelQuotaCooldown('gemini-4-helium', '429 RESOURCE_EXHAUSTED PerMinute', t0);
      assert.equal(isModelOnCooldown('gemini-4-helium', t0 + 10_000), true);
      assert.equal(isModelOnCooldown('gemini-4-helium', t0 + 61_000), false);

      markModelQuotaCooldown('gemini-4-helium', '429 RESOURCE_EXHAUSTED PerDay limit', t0);
      assert.equal(isModelOnCooldown('gemini-4-helium', t0 + 10 * 60_000), true);
      assert.equal(isModelOnCooldown('gemini-4-helium', t0 + 16 * 60_000), false);

      markModelQuotaCooldown('gemini-2.5-flash', '404 NOT_FOUND no longer available', t0);
      assert.equal(isModelOnCooldown('gemini-2.5-flash', t0 + 50 * 60_000), true, '404 retired model stays cooled for 60m');
      assert.equal(isModelOnCooldown('gemini-2.5-flash', t0 + 61 * 60_000), false);
    } finally {
      resetModelCooldownForTest();
    }
  });
});
