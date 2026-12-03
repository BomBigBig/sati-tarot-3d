/**
 * SATI Mindful Counseling Psychology Engine (Pure Zero-DOM ES Module)
 * Evidence-based motivational, person-centered, values-committed, and realistic reframing
 * engine shared by `backend/geminiProxyServer.js` and `src/engine/satiBrain.js`.
 * Zero DOM dependencies, zero Unicode emojis, zero clinical acronyms in user-facing output.
 */
import { normalizeLang, getLocalizedCardShortName } from '../data/tarot78I18n.js';

const ARCHETYPE_IDS = Object.freeze([
  'anxious_overthinking',
  'heartbroken_attached',
  'burned_out_trapped',
  'ambivalent_crossroads',
  'impatient_seeking_sign',
  'curious_hopeful',
  'grieving_or_scared'
]);

const SELF_ROAST_RE = /นิสัยใจคอ|นิสัยของ(?!เขา|เธอ|เค้า|แฟน|คนคุย|คนรัก|คู่|อีกฝ่าย|เจ้านาย|หัวหน้า|ลูกน้อง|เพื่อน|พ่อ|แม่|พี่|น้อง|ลูก|ลูกค้า|คนอื่น|he\b|she\b|him\b|her\b|partner\b|boss\b|ex\b)(?:ฉัน|เรา|ผม|หนู|ตัวเอง|[\u0E00-\u0E7Fa-zA-Z]{2,20})|นิสัย(?:ฉัน|เรา|ผม|หนู|ตัวเอง)|ตัวตน(?:ฉัน|เรา|ผม|หนู|จริง)|(?:จุดอ่อน|ข้อเสีย)(?:ของ)?(?:ฉัน|เรา|ผม|หนู|ตัวเอง)|(?:ฉัน|เรา|ผม|หนู)เป็นคน(?:ยังไง|อย่างไร|แบบไหน|ดีไหม)|ดูนิสัย|(?<!รอ|เดิน|เข้า|เยี่ยม|รับ|ดู|ชื่น)ชม(?:ฉัน|เรา|ผม|หนู)?หน่อย|ฉันเก่งไหม|เราเก่งไหม|ผมเก่งไหม|(?:ฉัน|เรา|ผม|หนู|ตัวเอง|หน้าตา)\s*(?:ดู)?(?:สวย|หล่อ)ไหม|^(?:สวย|หล่อ)ไหม|ด่า(?:เรา|ฉัน|ผม)?มาเลย|แทงใจดำ|\broast me\b|what kind of person am i|judge my personality|tell me honestly about my flaws|be brutally honest about me|我是什么性格|我这人怎么样|吐槽我|我的缺点|夸夸我/i;
const THIRD_PARTY_PERSONALITY_RE = /(?:นิสัยใจคอ|นิสัย|ตัวตน|จุดอ่อน|ข้อเสีย).{0,20}(?:ของ)?(?:เขา|เธอ|เค้า|แฟน|คนคุย|เจ้านาย|หัวหน้า|เพื่อน|ลูกน้อง|อีกฝ่าย)/i;
const CAREER_FLAW_CONTEXT_RE = /(?:งานนี้|โปรเจกต์|บริษัท|สัมภาษณ์|แผนนี้|ข้อตกลง|สัญญา)/i;

const EXPLICIT_CRISIS_RE = /(?:ไม่อยากอยู่(?:บนโลก|ในโลก)|อยากตาย|ฆ่าตัวตาย|ทำร้ายตัวเอง|จบชีวิต|ลาโลก|ไม่อยากมีชีวิต|กรีดข้อมือ|กินยาเกินขนาด|ผูกคอ|โดดตึก|อยู่ไปก็ไม่มีความหมาย|แพนิกจนหายใจไม่ออก|หายใจไม่ออก.*จะเป็นลม|\b(?:kill myself|suicide|suicidal|end my life|take my own life|want to die|don'?t want to live|hurt myself|self[- ]harm|overdose|no reason to live|can'?t go on|medical emergency)\b|想死|自杀|不想活(?:了)?|结束生命|伤害自己|轻生|活不下去了|割腕|喘不上气.*救命)/i;
const AMBIGUOUS_STAY_RE = /ไม่อยากอยู่(?:แล้ว|ต่อ)/i;
const NON_SUICIDAL_DEPARTURE_RE = /(?:บริษัท|ออฟฟิศ|ที่ทำงาน|งานนี้|ลาออก|ย้ายงาน|ย้ายหอ|ย้ายบ้าน|ห้องนี้|บ้านนี้|คบต่อ|คนนี้)/i;

function hasCrisisSignal(text) {
  const raw = cleanInlineText(text);
  if (!raw) return false;
  if (EXPLICIT_CRISIS_RE.test(raw)) return true;
  if (AMBIGUOUS_STAY_RE.test(raw) && !NON_SUICIDAL_DEPARTURE_RE.test(raw)) return true;
  return false;
}

/**
 * Detects whether a querent is asking for personality reflection, honest flaws,
 * or flattery ("Roast me in one sentence" candid friend mode).
 */
export function detectSelfRoastIntent(qText = '') {
  const raw = cleanInlineText(qText);
  if (!raw || hasCrisisSignal(raw)) return false;
  if (THIRD_PARTY_PERSONALITY_RE.test(raw) && !/(?:ฉัน|เรา|ผม|หนู|ตัวเอง|\broast me\b)/i.test(raw)) {
    return false;
  }
  if (CAREER_FLAW_CONTEXT_RE.test(raw) && !/นิสัย|ตัวตน|\broast me\b/i.test(raw)) {
    return false;
  }
  return SELF_ROAST_RE.test(raw);
}

/**
 * Frozen catalog of all 7 emotional archetypes and their localized pacing cues.
 */
export const EMOTION_ARCHETYPES = Object.freeze({
  anxious_overthinking: Object.freeze({
    id: 'anxious_overthinking',
    defaultTrap: 'fortune_telling',
    pacingTone: Object.freeze({
      th: 'น้ำเสียงนิ่ง อุ่นใจ ไม่เร่งรัด แยกภาพกังวลออกจากข้อเท็จจริงทีละขั้น',
      en: 'Calm, steady, unhurried friend-mentor; separate worry loops from observable facts.',
      zh: '语气沉稳温和，不催促，把想象的担忧和眼前事实一层层分开。'
    })
  }),
  heartbroken_attached: Object.freeze({
    id: 'heartbroken_attached',
    defaultTrap: 'external_locus',
    pacingTone: Object.freeze({
      th: 'อ่อนโยน ไม่ตัดสิน ยอมรับความผูกพันก่อนแล้วค่อยดึงพลังกลับมาที่ใจตัวเอง',
      en: 'Warm, non-judgmental acceptance; honor the attachment before returning agency inward.',
      zh: '温柔不评判，先接住这份牵挂，再把注意力稳稳带回自己的心里。'
    })
  }),
  burned_out_trapped: Object.freeze({
    id: 'burned_out_trapped',
    defaultTrap: 'experiential_avoidance',
    pacingTone: Object.freeze({
      th: 'นุ่มนวล เห็นความเหนื่อยล้าจริงโดยไม่กดดันด้วยคำปลอบให้สู้ต่อแบบฝืน',
      en: 'Gentle and validating; acknowledge real depletion without toxic cheerleading.',
      zh: '柔和体贴，看见真实的疲惫与消耗，不用空洞鸡汤硬逼着撑下去。'
    })
  }),
  ambivalent_crossroads: Object.freeze({
    id: 'ambivalent_crossroads',
    defaultTrap: 'all_or_nothing',
    pacingTone: Object.freeze({
      th: 'ตรงไปตรงมา เป็นกลาง เคารพสิทธิการตัดสินใจและกางข้อแลกเปลี่ยนให้ชัด',
      en: 'Balanced, candid, autonomy-respecting; lay out trade-offs without steering.',
      zh: '坦诚中立，尊重个人选择权，把两条路的取舍代价清晰摆出来。'
    })
  }),
  impatient_seeking_sign: Object.freeze({
    id: 'impatient_seeking_sign',
    defaultTrap: 'external_locus',
    pacingTone: Object.freeze({
      th: 'กระชับ ชัดเจน ตอบจังหวะเวลาให้ก่อนทันทีแล้วค่อยชวนจัดการส่วนที่คุมได้',
      en: 'Crisp, direct, answer-first pacing; give the timing window before redirecting energy.',
      zh: '干脆利落，首句直接给出时间窗口，再把等待的焦急转成可控准备。'
    })
  }),
  curious_hopeful: Object.freeze({
    id: 'curious_hopeful',
    defaultTrap: 'none',
    pacingTone: Object.freeze({
      th: 'เป็นกันเอง กระตือรือร้นอย่างมีสติ ชวนต่อยอดจุดแข็งเป็นก้าวแรกที่วัดผลได้',
      en: 'Warm, grounded momentum; turn optimistic curiosity into one concrete test.',
      zh: '亲切明快又踏实，顺着这股好势头把想法落成今天就能试的第一步。'
    })
  }),
  grieving_or_scared: Object.freeze({
    id: 'grieving_or_scared',
    defaultTrap: 'experiential_avoidance',
    pacingTone: Object.freeze({
      th: 'ช้า นุ่ม ปลอดภัย ประคองใจให้อยู่กับปัจจุบันโดยไม่เร่งให้แก้ทุกอย่างทันที',
      en: 'Slow, protective, grounding presence; prioritize emotional safety over big decisions.',
      zh: '放慢节奏、温和托住情绪，先保护当下的心理安全，不急着做重大决定。'
    })
  })
});

const ARCHETYPE_SIGNAL_RULES = Object.freeze({
  grieving_or_scared: [
    { re: /เสียใจมาก|เศร้ามาก|ซึมเศร้า|ร้องไห้(?:ไม่หยุด)?|พังหมด|กลัวมาก|สิ้นหวัง|หมดหวัง|สูญเสีย|ไม่เหลือใคร|ใจสลาย|ใจพัง|ช็อก|แทบขาดใจ|ดิ่งมาก|หดหู่(?:มาก)?|ทรมานใจ|แพนิก/i, w: 2.5, tag: 'q:acute_grief' },
    { re: /\b(?:grief|grieving|devastated|depressed|heartbroken|scared|terrified|panic|hopeless|lost everything|mourning|bereaved|crying|sobbing|broken down)\b/i, w: 2.5, tag: 'q:acute_grief' },
    { re: /绝望|崩溃|害怕|大哭|痛哭|失去|痛苦|恐慌|撑不住|心碎/i, w: 2.5, tag: 'q:acute_grief' }
  ],
  heartbroken_attached: [
    { re: /ทักมาไหม|(?:เขา|เธอ|แฟน|คนคุย|คนเก่า|รัก).*?กลับมาไหม|กลับมาคบ|กลับมาคุย|เขามีคนอื่นไหม|ตัดใจ|ยังรัก|คิดถึงเขา|เขารู้สึกยังไง|แฟนเก่า|คนเก่า|(?:รัก|ความรู้สึก|ใจ)ค้างคา|ค้างคา(?:กับเขา|เรื่องเขา|ในใจ)|รอเขา(?!โอน|จ่าย|อนุมัติ|เซ็น|ส่งของ)|ง้อ|คืนดี|เลิกกัน|นอกใจ|สถานะไม่ชัด|รักข้างเดียว/i, w: 2.3, tag: 'q:attachment' },
    { re: /\b(?:still love|come back|text me|reach out|miss him|miss her|my ex|move on|let go|someone else|cheating|unrequited|how does he feel|how does she feel|feel about me|reconcile|breakup)\b/i, w: 2.3, tag: 'q:attachment' },
    { re: /复合|回头|还爱我|联系我|有别人|前任|放不下|怎么看我|他怎么想|她怎么想|喜欢我吗|挽回/i, w: 2.3, tag: 'q:attachment' }
  ],
  burned_out_trapped: [
    { re: /เหนื่อย|ท้อ|หมดไฟ|ไม่ไหว|ทางตัน|ติดลูป|วนลูป|กดดัน|ล้า|อึดอัด|อยากพัก|เครียดสะสม|เหนื่อยใจ|ไม่มีทางออก|(?<![ก-ฮ])ตัน(?![ก-ฮ])/i, w: 2.35, tag: 'q:fatigue_stuck' },
    { re: /\b(?:burnout|burned out|burnt out|exhausted|trapped|stuck|overwhelmed|drained|depleted|can'?t cope|suffocating|dead end|no way out|running on empty)\b/i, w: 2.35, tag: 'q:fatigue_stuck' },
    { re: /好累|心累|累|迷茫|喘不过气|内耗|疲惫|枯竭|困住|没动力|压力好大/i, w: 2.35, tag: 'q:fatigue_stuck' }
  ],
  ambivalent_crossroads: [
    { re: /ควร(?!ระวัง|รู้|เตรียม|ทำยังไง).{0,24}(?:ดีไหม|ไหม)|เลือกทางไหน|ลาออกดีไหม|อยู่ต่อหรือ|ไปต่อหรือพอ|ลังเล|ตัดสินใจไม่ได้|สองจิตสองใจ|ระหว่าง.{1,20}กับ|เปลี่ยนงานดีไหม|เลือกใคร|หรือ(?:จะ)?(?!เปล่า|ป่าว|ปล่าว|ไม่|ยัง)(?=.{1,20}(?:ดี|กว่า|ไป|อยู่|ทำ|รอ|ซื้อ|ขาย|คบ|เลิก))/i, w: 2.2, tag: 'q:binary_choice' },
    { re: /\b(?:should i|stay or go|stay or leave|quit or stay|which path|which option|torn between|crossroads|undecided|choice between|decide between)\b/i, w: 2.2, tag: 'q:binary_choice' },
    { re: /还是|怎么选|该不该|值不值得|要继续吗|离职还是|留还是走|纠结|两难|选哪一个|做决定/i, w: 2.2, tag: 'q:binary_choice' }
  ],
  anxious_overthinking: [
    { re: /กังวล|เครียด(?!สะสม)|กลัวพลาด|คิดมาก|คิดวน|ฟุ้งซ่าน|นอนไม่หลับ|หลับยาก|ระแวง|กลัวจะพัง|กลัวไม่ผ่าน|หวั่นใจ|ไม่สบายใจ|กลัวผิดหวัง|จะมีปัญหาไหม|จะรอดไหม|จะพังไหม|เป็นห่วง|ซึมและเบื่ออาหาร|อาการหนัก/i, w: 2.2, tag: 'q:anxiety_loop' },
    { re: /\b(?:overthink|overthinking|anxious|anxiety|worried|worry|afraid of failing|insomnia|can'?t sleep|spiral|what if|nervous|fear of failure)\b/i, w: 2.2, tag: 'q:anxiety_loop' },
    { re: /焦虑|失眠|胡思乱想|担心|害怕失败|睡不着|紧张|不安|万一/i, w: 2.2, tag: 'q:anxiety_loop' }
  ],
  impatient_seeking_sign: [
    { re: /เมื่อไหร่|เมื่อไร|อีกนานไหม|นานแค่ไหน|กี่วัน|กี่เดือน|กี่สัปดาห์|เร็วๆ นี้|ตอนไหน|ช่วงไหน|เดือนไหน|รอไม่ไหว|ใจร้อน|รอนานแล้ว|อายุเท่าไหร่|ปีไหน/i, w: 2.2, tag: 'q:timing_urgency' },
    { re: /\b(?:when|how soon|how long|which month|what age|how many days|how many weeks|tired of waiting|impatient|any sign soon)\b/i, w: 2.2, tag: 'q:timing_urgency' },
    { re: /什么时候|多久|还要等多久|几天|几个月|几周|哪个月|几岁|等不及|快了吗/i, w: 2.2, tag: 'q:timing_urgency' }
  ],
  curious_hopeful: [
    { re: /แนวทาง|ต่อยอด|โอกาส|สีมงคล|ปังไหม|รุ่งไหม|เสริมดวง|พัฒนาตัวเอง|เริ่มต้น|วางแผน|ทิศทาง|ดูดวงช่วงนี้|พลังวันนี้|โชคลาภ|เป้าหมาย/i, w: 1.9, tag: 'q:growth_open' },
    { re: /\b(?:how to grow|opportunity|opportunities|potential|lucky color|auspicious|plan ahead|next level|bright|outlook|grow|improve|explore|curious)\b/i, w: 1.9, tag: 'q:growth_open' },
    { re: /提升|机会|幸运|发展|规划|运势|顺不顺|方向|怎么更好|潜力/i, w: 1.9, tag: 'q:growth_open' }
  ]
});

const CATASTROPHIZING_RE = /พังแน่|จบเลย|ล้มเหลว|ไม่รอด|กลัวพลาด|กลัวจะพัง|แพ้แน่|\b(?:catastroph|ruin|disaster|fail completely|end of everything|won'?t survive)\b|毁了|完蛋|彻底失败|过不去/i;

const ELEM_LABELS = Object.freeze({
  fire: { th: 'ไฟ', en: 'Fire', zh: '火' },
  earth: { th: 'ดิน', en: 'Earth', zh: '土' },
  air: { th: 'ลม', en: 'Air', zh: '风' },
  water: { th: 'น้ำ', en: 'Water', zh: '水' },
  major: { th: 'จุดเปลี่ยนใหญ่', en: 'Major arc', zh: '大阿卡纳转折' }
});

const COMPASS_VARIANTS = Object.freeze({
  anxious_overthinking: Object.freeze({
    th: [
      'แยกภาพกังวลออกจากข้อเท็จจริงตรงหน้า แล้วเช็กแค่เรื่องเดียวที่คุมได้วันนี้',
      'หยุดเช็กสมมติฐานที่ยังไม่เกิด แล้วลงมือเช็กข้อมูลจริงหนึ่งจุดภายในวันนี้นะ',
      'ใจกำลังเร่งภาพร้ายล่วงหน้า ดึงกลับมาทดสอบความจริงเล็กๆ ทีละขั้นได้เลย'
    ],
    en: [
      'Separate fear noise from real facts, then check one thing you control today',
      'Pause worst-case replays and verify one concrete fact within reach today',
      'Treat worry as mental noise, not prophecy, and test one small step today'
    ],
    zh: [
      '把想象的担忧和眼前事实分开，今天只核实一件可控的小事',
      '先暂停脑海里的最坏推演，今天只确认手边一个真实线索',
      '把焦虑当成提醒而不是结局，今天踏实落地一小步就好'
    ]
  }),
  heartbroken_attached: Object.freeze({
    th: [
      'ใจนึงยังผูกพัน และอีกใจนึงก็รู้ว่าความสบายใจของตัวเองสำคัญพอกันนะ',
      'ความเงียบของอีกฝ่ายไม่ลดคุณค่าเรา วันนี้หันกลับมาดูแลจังหวะใจตัวเองก่อนนะ',
      'เก็บความหวังไว้ได้พร้อมกับวางขอบเขตให้ใจตัวเองได้พักหายใจในวันนี้นะ'
    ],
    en: [
      'Part of you still holds on, and part knows your own peace matters just as much',
      'Another person’s pace does not define your worth; protect your calm today',
      'Honor what you cared for while giving your own heart room to breathe today'
    ],
    zh: [
      '一边还舍不得放下，另一边心里也明白自己的安心同样重要',
      '对方的回应速度不决定你的价值，今天先把情绪重心收回到自己身上',
      '允许自己留一份念想，同时也给自己的心留出安静喘息的边界'
    ]
  }),
  burned_out_trapped: Object.freeze({
    th: [
      'ยอมรับความล้าของตัวเองก่อน แล้วตัดภาระที่ไม่ใช่หน้าที่ออกสักหนึ่งอย่างนะ',
      'วันนี้ไม่ต้องฝืนวิ่งเต็มแรง ลดงานที่เกินจำเป็นลงหนึ่งชิ้นเพื่อให้ใจฟื้นตัวนะ',
      'ความตันกำลังเตือนให้พักและตั้งขอบเขต เลือกวางเรื่องเกินตัวลงสักจุดในวันนี้'
    ],
    en: [
      'Honor your exhaustion first, then drop one weight that is not yours to carry',
      'You do not have to push at full speed today; clear one non-essential task',
      'Feeling trapped is a signal for boundaries; reclaim one quiet hour for recovery'
    ],
    zh: [
      '先允许自己承认疲惫，今天先卸下一件本不该硬扛的负担',
      '今天不用逼自己满负荷运转，先删掉一件非必要的消耗任务',
      '卡住感正在提醒你设边界，今天先给自己留出一段恢复精力的小空档'
    ]
  }),
  ambivalent_crossroads: Object.freeze({
    th: [
      'ทั้งสองทางมีราคาต้องจ่าย เลือกทางที่ยังเคารพคุณค่าของตัวเองที่สุดนะ',
      'ไม่จำเป็นต้องรอคำตอบสมบูรณ์ร้อยเปอร์เซ็นต์ ชั่งต้นทุนจริงแล้วเลือกทางที่รับไหว',
      'ระหว่างสองฝั่งยังมีพื้นที่ตั้งเงื่อนไขที่แฟร์กับตัวเอง ลองขีดเส้นนั้นให้ชัดวันนี้'
    ],
    en: [
      'Both paths carry a cost; choose the one that protects what you value most',
      'No option is risk-free; pick the trade-off you can stand behind with integrity',
      'Between all-in and walking away, define one fair condition you want tested today'
    ],
    zh: [
      '两条路都有代价，选那个最对得起你内心原则的方向',
      '没有零代价的选择，挑一个你愿意承担后果、心里最踏实的方向',
      '在非黑即白之间，今天先写下一条最保护自己底线的条件'
    ]
  }),
  impatient_seeking_sign: Object.freeze({
    th: [
      'ช่วงรอผลอาจชวนใจร้อน ลองเปลี่ยนพลังลุ้นมาจัดเตรียมจุดที่เร่งได้เองวันนี้นะ',
      'ระหว่างรอจังหวะภายนอกขยับ ลองลงมือเตรียมฝั่งตัวเองให้พร้อมอีกหนึ่งขั้นวันนี้',
      'ความค้างคาจะเบาลงเมื่อเปลี่ยนการเฝ้ารอเป็นการเตรียมของจริงที่คุมได้เองวันนี้'
    ],
    en: [
      'Waiting feels tight; shift that restless energy into one move you control now',
      'Let external timing unfold while you sharpen one piece you own today',
      'Turn the urge to check for signs into one tangible preparation step today'
    ],
    zh: [
      '等待最容易心急，不如把这份焦急转成今天就能推进的准备',
      '外部时机还在发酵，今天先把你自己能握在手里的那一环打磨好',
      '与其反复盯结果，不如把注意力转到今天就能落地的准备工作上'
    ]
  }),
  curious_hopeful: Object.freeze({
    th: [
      'จังหวะเปิดรับแล้ว ลงมือทดสอบก้าวแรกเล็กๆ วันนี้เพื่อให้เห็นผลจับต้องได้',
      'แรงส่งกำลังดี ใช้ความตั้งใจวันนี้ทดสอบไอเดียที่โฟกัสสุดสักหนึ่งอย่างนะ',
      'โอกาสมาคู่กับการขยับจริง ลองปักหมุดก้าวแรกที่ทำจบได้ภายในวันนี้เลย'
    ],
    en: [
      'The window is open; lock this momentum in with one small concrete test today',
      'Good energy turns real through action; test your clearest priority today',
      'Momentum favors specificity: pick one small deliverable you can finish today'
    ],
    zh: [
      '势头正顺，今天就用一个具体小行动把这股好运落到实处',
      '思路已经清朗，今天就挑最想推进的那件事迈出可验证的第一步',
      '机会更偏爱落地的人，今天先完成一个能看到反馈的小目标'
    ]
  }),
  grieving_or_scared: Object.freeze({
    th: [
      'ยังไม่ต้องรีบแก้ทุกอย่างวันนี้ แค่ประคองใจให้นิ่งและดูแลตัวเองให้ปลอดภัยก่อน',
      'อนุญาตให้ตัวเองไปทีละชั่วโมงนะ วันนี้เน้นพัก ดูแลใจ และไม่ต้องแบกคนเดียว',
      'ท่ามกลางเรื่องหนักใจ ขอแค่เลือกทำสิ่งเล็กๆ ที่ปลอดภัยและอ่อนโยนกับตัวเองก่อน'
    ],
    en: [
      'No need to solve everything today; steady your breath and care for yourself first',
      'Take this one hour at a time; rest, stay safe, and lean on trusted support',
      'Hold off on heavy choices today and focus on gentle grounding and safety first'
    ],
    zh: [
      '今天不用急着解决全部难题，先稳住心神、把自己照顾好',
      '允许自己一小时一小时慢慢过，今天先休息、先让自己安稳下来',
      '重大决定可以缓一缓，先把此刻的呼吸稳住、照顾好自己的身心安全'
    ]
  }),
  crisis_safety: Object.freeze({
    th: [
      'ความปลอดภัยของคุณสำคัญที่สุด ติดต่อคนที่ไว้ใจหรือสายด่วน 1323 ตอนนี้เลยนะ',
      'อย่าเพิ่งอยู่กับความหนักนี้คนเดียว ทักหาคนใกล้ตัวหรือผู้เชี่ยวชาญช่วยดูแลนะ'
    ],
    en: [
      'Your safety comes first; please reach out to a trusted person or local helpline now',
      'Do not carry this alone tonight; contact loved ones or professional care right now'
    ],
    zh: [
      '你的身心安全最重要，请立刻联系信任的亲友或当地心理援助热线陪你度过',
      '请不要一个人硬扛这一刻，马上去找身边信赖的人或专业人员帮忙'
    ]
  })
});

const DOUBLE_SIDED_TEMPLATES = Object.freeze({
  anxious_overthinking: Object.freeze({
    th: 'ใจนึงคุณยังอยากคิดเผื่อทุกมุมเพื่อกันพลาด และอีกด้านนึงก็เริ่มเห็นแล้วว่าการวนคิดซ้ำไม่ได้ช่วยให้คุมสิ่งที่ยังไม่เกิดได้จริง',
    en: 'Part of you wants to anticipate every angle to stay safe, and another part sees that replaying worst-case outcomes drains your focus today',
    zh: '你一边想把各种可能都算周全以免出错，而另一边也已经察觉反复推演并不能真正替你控制未发生的事'
  }),
  heartbroken_attached: Object.freeze({
    th: 'ใจนึงคุณยังเสียดายความผูกพันและความหวังที่ทุ่มไป และอีกด้านนึงก็รู้ว่าความสบายใจของตัวเองสำคัญไม่แพ้กัน',
    en: 'Part of you still values the bond and hopes for closure, and another part knows your own peace of mind matters just as much',
    zh: '你心里一边还珍视这段牵挂与投入过的期待，而另一边也明白自己的安稳与体面同样重要'
  }),
  burned_out_trapped: Object.freeze({
    th: 'ใจนึงคุณยังอยากรับผิดชอบทุกอย่างให้ไหวเหมือนเดิม และอีกด้านนึงร่างกายกับใจก็กำลังฟ้องชัดว่าถึงเวลาวางภาระเกินตัวลงบ้าง',
    en: 'Part of you still tries to shoulder every expectation, and another part knows your energy needs real boundaries before you can recover',
    zh: '你一边还想咬牙把所有责任扛到底，而另一边身心也正在明确提醒你该为自己卸下超额负担了'
  }),
  ambivalent_crossroads: Object.freeze({
    th: 'ใจนึงคุณยังเห็นคุณค่าของสิ่งที่มีอยู่ในมือตอนนี้ และอีกด้านนึงก็สัมผัสได้ว่าถ้าไม่เลือกให้ชัด พลังใจจะยิ่งถูกดึงไปคนละทาง',
    en: 'Part of you values what feels familiar right now, and another part senses that staying split between both options costs your clarity',
    zh: '你一边舍不得眼前熟悉的稳妥与积累，而另一边也清楚继续左右摇摆只会把心力越拉越散'
  }),
  impatient_seeking_sign: Object.freeze({
    th: 'ใจนึงคุณอยากเห็นคำตอบชัดเจนให้จบความค้างคาเร็วๆ และอีกด้านนึงก็เห็นอยู่ว่าช่วงระหว่างรอก็ยังมีพื้นที่ให้ตัวเองขยับเตรียมความพร้อมได้',
    en: 'Part of you wants an immediate clear sign to end the suspense, and another part recognizes you can strengthen your footing while timing matures',
    zh: '你一边迫切想立刻看到明确结果好安心，而另一边也知道在时机发酵前自己其实还有可以准备的空间'
  }),
  curious_hopeful: Object.freeze({
    th: 'ใจนึงคุณอยากดูจังหวะให้รอบคอบก่อนออกตัวเต็มที่ และอีกด้านนึงพลังตอนนี้ก็พร้อมให้ลองก้าวแรกเล็กๆ เพื่อดูผลจริงแล้ว',
    en: 'Part of you wants to check the terrain carefully before going all in, and another part is ready to test one concrete step today',
    zh: '你一边想先看清节奏再稳步发力，而另一边当下的能量已经足以支撑你今天先试出一个真实成果'
  }),
  grieving_or_scared: Object.freeze({
    th: 'ใจนึงความหนักใจตรงหน้ายังทำให้รู้สึกสั่นไหวและไม่อยากขยับอะไรแรงๆ และอีกด้านนึงการประคองตัวเองทีละชั่วโมงก็ช่วยให้ปลอดภัยและตั้งหลักได้มากขึ้น',
    en: 'Part of you feels shaken and wants to pause everything right now, and another part knows gentle grounding one hour at a time helps you stay steady',
    zh: '你一边被眼前的沉重冲击弄得不想再动弹，而另一边一小时一小时稳住自己也能慢慢找回安全感'
  })
});

const REFRAME_TEMPLATES = Object.freeze({
  anxious_overthinking: Object.freeze({
    catastrophizing: Object.freeze({
      th: 'ตอนนี้ใจกำลังฉายภาพร้ายล่วงหน้าไปไกลกว่าข้อมูลจริง ลองลดสเกลความกลัวกลับมาเช็กเฉพาะจุดที่แก้ได้จริงก่อนนะ',
      en: 'Notice how fear is magnifying the worst outcome ahead of the facts; scale it back to one lever you can actually check.',
      zh: '心神正把最坏结局放大到超过现实依据，先把担忧缩回到眼前唯一能核实的小抓手上。'
    }),
    fortune_telling: Object.freeze({
      th: 'ข้อมูลจริงตรงหน้ายังไม่ปิดประตู แค่เงื่อนไขยังไม่ครบพอจะสรุปผลล่วงหน้าแบบตายตัว',
      en: 'Current facts have not closed the door; treating an anxious guess as certainty creates extra strain.',
      zh: '眼前的事实并没有把路堵死，只是条件尚未齐备，不必把猜测提前当成定局。'
    })
  }),
  heartbroken_attached: Object.freeze({
    th: 'ความเงียบหรือจังหวะของอีกฝ่ายบอกได้แค่ขอบเขตฝั่งเขา ไม่ใช่คำตัดสินคุณค่าในตัวเรา',
    en: 'Another person’s hesitation reflects their own capacity, not a verdict on your worth.',
    zh: '对方的沉默或迟疑只说明他自己的状态与边界，并不代表你不够好。'
  }),
  burned_out_trapped: Object.freeze({
    th: 'การยอมรับว่าล้าไม่ใช่ความล้มเหลว ความฝืดตอนนี้กำลังบอกให้ตัดสิ่งที่ไม่ใช่หน้าที่เราออกก่อน',
    en: 'Admitting depletion is honest calibration, not failure; friction is signaling where to set a boundary.',
    zh: '承认累并不是脆弱，眼前的阻滞感正提醒你先把不属于你的重担放下来。'
  }),
  ambivalent_crossroads: Object.freeze({
    th: 'เรื่องนี้ไม่ได้มีแค่ยอมทั้งหมดหรือตัดทิ้งทันที ยังมีพื้นที่ตรงกลางให้ตั้งเงื่อนไขที่แฟร์กับตัวเองอยู่',
    en: 'This is not a rigid all-or-nothing trap; there is room to name one fair middle condition.',
    zh: '这件事并不是非此即彼的死胡同，中间依然有空间让你定下对自己公平的条件。'
  }),
  impatient_seeking_sign: Object.freeze({
    th: 'ความไม่แน่นอนช่วงรอผลอยู่ร่วมด้วยได้ โดยไม่ต้องรอให้สัญญาณครบทั้งหมดแล้วค่อยเริ่มเตรียมฝั่งเรา',
    en: 'Uncertainty can stay unresolved for a bit without stopping you from preparing your own side.',
    zh: '结果未明的不确定感可以暂时留在旁边，不必等所有信号凑齐才开始稳住自己这一侧。'
  }),
  curious_hopeful: Object.freeze({
    th: 'ความหวังจะเปลี่ยนเป็นแรงส่งจริงได้ไวที่สุด เมื่อผูกเข้ากับก้าวทดลองเล็กๆ ที่วัดผลได้ภายในวันเดียว',
    en: 'Optimism turns into real traction fastest when anchored to one measurable experiment today.',
    zh: '好势头最快变现的方式，就是把它挂钩到一个当天就能验证反馈的小实验上。'
  }),
  grieving_or_scared: Object.freeze({
    th: 'ยังไม่ต้องฝืนหาคำตอบใหญ่ท่ามกลางความสั่นไหววันนี้ แค่ดึงสายตากลับมาดูแลตัวเองในชั่วโมงนี้ก็พอแล้ว',
    en: 'You do not have to force big life answers while shaken; staying safe in this hour is enough.',
    zh: '心里还在震荡的时候不必强求宏观答案，先照顾好此刻这一小时的安稳就已经足够。'
  }),
  crisis_safety: Object.freeze({
    th: 'ความปลอดภัยของใจและกายสำคัญกว่าคำทำนายใดๆ ขอให้ดึงคนใกล้ตัวที่ไว้ใจหรือผู้เชี่ยวชาญเข้ามาอยู่ข้างๆ ตอนนี้นะ',
    en: 'Your immediate safety matters far more than any reading; please let a trusted person or professional support you now.',
    zh: '你此刻的身心安全比任何占卜都重要，请马上让信任的亲友或专业助人者陪在你身边。'
  })
});

const AGENCY_TEMPLATES = Object.freeze({
  anxious_overthinking: Object.freeze({
    th: 'วันนี้คุณเลือกเองได้เลยว่าจะเช็กข้อเท็จจริงเรื่องไหนแค่ 1 จุด แล้วพักหน้าจอกับการคิดวนต่อ',
    en: 'You get to choose one real fact to verify in 10 minutes today, then step back from the mental loop.',
    zh: '今天由你决定只花十分钟核实一个真实信息，然后放自己离开反复猜测的循环。'
  }),
  heartbroken_attached: Object.freeze({
    th: 'วันนี้ลองเลือกทำ 1 กิจกรรมที่คืนความสงบให้ตัวเองโดยไม่ต้องรอข้อความหรือสัญญาณจากอีกฝ่าย',
    en: 'Choose one grounding action today that restores your own steadiness without waiting on their reply.',
    zh: '今天主动做一件能让自己心里安稳的小事，不把今天的平静绑在对方的回复上。'
  }),
  burned_out_trapped: Object.freeze({
    th: 'วันนี้ลองเลือกตัดหรือเลื่อนงานที่ไม่เร่งด่วนออก 1 อย่าง เพื่อกันเวลาพักจริงให้ตัวเอง',
    en: 'Give yourself permission to drop or postpone one non-urgent demand today to protect real rest.',
    zh: '今天允许自己砍掉或延后一件非紧急消耗，给自己抢回一段真正的休息时间。'
  }),
  ambivalent_crossroads: Object.freeze({
    th: 'วันนี้ลองเขียนเงื่อนไขสำคัญที่สุด 1 ข้อที่คุณไม่ยอมแลก แล้วใช้ข้อนั้นเทียบทั้งสองทางดูเลย',
    en: 'Name the single personal value you refuse to compromise, and weigh both paths against it today.',
    zh: '今天写下你最不愿妥协的那一条原则，用它去对照眼前的两条路再做决定。'
  }),
  impatient_seeking_sign: Object.freeze({
    th: 'วันนี้เลือกเตรียม 1 จุดที่อยู่ในมือเราให้เสร็จเรียบร้อย เพื่อให้จังหวะมาแล้วคว้าได้ทันที',
    en: 'Pick one piece you directly control and finish preparing it today so you are ready when timing shifts.',
    zh: '今天把你自己完全能掌控的那一项准备先做到位，时机一松动就能直接接住。'
  }),
  curious_hopeful: Object.freeze({
    th: 'วันนี้เลือกทดลองส่งงาน คุยเปิดประเด็น หรือขยับก้าวแรกเล็กๆ ที่จบได้จริง 1 ชิ้นเลย',
    en: 'Pick one concrete outreach, draft, or small step you can complete today to test the opening.',
    zh: '今天就选一件能当天完成的小输出、小沟通或小尝试，把这股好势头真正点亮。'
  }),
  grieving_or_scared: Object.freeze({
    th: 'วันนี้ยังไม่ต้องตัดสินใจเรื่องใหญ่ ลองดูแลร่างกาย พักดื่มน้ำ และคุยกับคนที่ไว้ใจสักคนนะ',
    en: 'Hold off on major decisions today; hydrate, rest, and connect with someone gentle you trust.',
    zh: '今天暂缓所有重大决定，先喝口水、好好歇息，并和一位信任且温柔的人说说话。'
  }),
  crisis_safety: Object.freeze({
    th: 'โปรดติดต่อคนในครอบครัว เพื่อนสนิท แพทย์ หรือสายด่วนสุขภาพจิต 1323 ทันทีเพื่อให้มีคนช่วยประคองไปด้วยกัน',
    en: 'Please contact a family member, close friend, doctor, or your local crisis helpline right now so you are supported.',
    zh: '请立刻联系家人、密友、医生或当地24小时心理危机热线，让可靠的人陪伴并协助你。'
  })
});

const AGENCY_COMPACT = Object.freeze({
  anxious_overthinking: Object.freeze({
    th: 'เช็กข้อเท็จจริงจุดเดียวที่คุมได้วันนี้ แล้วพักจากความคิดวนนะ',
    en: 'Verify one concrete fact today, then step away from the worry loop.',
    zh: '今天只核实一件手边事实，然后让自己离开反复猜测。'
  }),
  heartbroken_attached: Object.freeze({
    th: 'ทำ 1 อย่างที่คืนความสบายใจให้ตัวเองวันนี้ โดยไม่ต้องรอฝั่งเขา',
    en: 'Do one grounding thing for your peace today without waiting on them.',
    zh: '今天做一件让自己安心的小事，不把平静绑在对方回应上。'
  }),
  burned_out_trapped: Object.freeze({
    th: 'ตัดหรือเลื่อนภาระที่ไม่เร่งด่วนออก 1 อย่าง เพื่อคืนเวลาพักให้ตัวเอง',
    en: 'Drop or postpone one non-urgent demand today to protect real rest.',
    zh: '今天先删掉或延后一件非紧急消耗，抢回休息空间。'
  }),
  ambivalent_crossroads: Object.freeze({
    th: 'เขียนเงื่อนไขสำคัญ 1 ข้อที่ไม่ยอมแลก แล้วเทียบทั้งสองทางดูเลย',
    en: 'Name one non-negotiable value and weigh both paths against it today.',
    zh: '今天写下最不愿妥协的一条底线，再去对照两条路。'
  }),
  impatient_seeking_sign: Object.freeze({
    th: 'เก็บรายละเอียด 1 จุดในมือเราให้พร้อม เพื่อจังหวะมาแล้วคว้าได้ทันที',
    en: 'Finish preparing one piece you control today while timing unfolds.',
    zh: '今天先把完全在自己掌控内的那一环打磨到位。'
  }),
  curious_hopeful: Object.freeze({
    th: 'เลือกขยับก้าวแรกเล็กๆ ที่จบได้จริง 1 ชิ้นภายในวันนี้เลย',
    en: 'Pick one concrete small step you can finish today to test momentum.',
    zh: '今天就挑一件当天能完成的小行动迈出第一步。'
  }),
  grieving_or_scared: Object.freeze({
    th: 'วันนี้พักตัดสินใจใหญ่ ดื่มน้ำ พักใจ และคุยกับคนที่ไว้ใจสักคนนะ',
    en: 'Pause big decisions today; rest, hydrate, and lean on someone trusted.',
    zh: '今天暂缓重大决定，先喝水歇息并找信任的人聊聊。'
  }),
  crisis_safety: Object.freeze({
    th: 'ติดต่อคนไว้ใจ แพทย์ หรือสายด่วน 1323 ทันทีเพื่อให้มีคนช่วยประคองนะ',
    en: 'Reach out to a trusted person, doctor, or helpline right now.',
    zh: '请立刻联系信任的亲友、医生或当地24小时心理危机热线。'
  })
});

function resolveTargetLang(qText, options = {}) {
  if (options && typeof options.lang === 'string' && options.lang.trim()) {
    return normalizeLang(options.lang.trim());
  }
  const raw = String(qText || '');
  if (/[\u0E00-\u0E7F]/.test(raw)) return 'th';
  if (/[\u4E00-\u9FFF]/.test(raw)) return 'zh';
  if (/[a-zA-Z]{2,}/.test(raw)) return 'en';
  if (options?.userProfile?.lang) return normalizeLang(options.userProfile.lang);
  return 'th';
}

function cleanInlineText(text) {
  return String(text || '')
    .replace(/[<>]/g, ' ')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateAtBoundary(text, maxLen) {
  const cleaned = cleanInlineText(text);
  if (!cleaned || cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen).replace(/[\uD800-\uDBFF]$/, '');
  const lastSpace = slice.lastIndexOf(' ');
  const lastCjkPunct = Math.max(slice.lastIndexOf('，'), slice.lastIndexOf('。'), slice.lastIndexOf('；'));
  const cutAt = lastCjkPunct >= Math.floor(maxLen * 0.65)
    ? lastCjkPunct + 1
    : (lastSpace >= Math.floor(maxLen * 0.6) ? lastSpace : slice.length);
  let out = slice.slice(0, cutAt).replace(/[,;:\s]+$/g, '').trim();
  const minKeep = Math.floor(maxLen * 0.5);
  const trimmedDangling = out
    .replace(/\s+(?:to|the|a|an|of|for|with|from|in|on|at|and|or)$/i, '')
    .replace(/\s+(?:\d{1,2}|[ก-๙]{1,2})$/, '')
    .trim();
  if (trimmedDangling.length >= minKeep) out = trimmedDangling;
  return out;
}

function normalizeHistoryEntries(history) {
  if (!Array.isArray(history)) return [];
  const entries = [];
  for (const item of history) {
    if (!item || typeof item !== 'object') continue;
    const role = String(item.role || item.sender || '').toLowerCase();
    if (item.isSystem || role === 'system') continue;
    const text = cleanInlineText(item.text ?? item.content ?? '');
    if (!text) continue;
    const isUser = role === 'user' || role === 'querent' || role === 'human';
    entries.push({ role, isUser, text });
  }
  return entries;
}

function inferQuestionProfile(rawQ, givenProfile = {}) {
  const qp = givenProfile && typeof givenProfile === 'object' ? { ...givenProfile } : {};
  if (!qp.subDomain && !qp.topic) {
    if (/แฟนเก่า|คนคุย|แฟน(?!ตาซี)|ความรัก|คิดถึงเขา|(?<!น่า|ดูแ)รัก(?!สุขภาพ|ครอบครัว|สัตว์|งาน|ตัวเอง)|\b(?:love|romance|relationship|boyfriend|girlfriend|ex|feelings|crush|partner)\b|感情|爱情|前任|喜欢|复合/i.test(rawQ)) {
      qp.topic = 'love';
      qp.subDomain = 'love';
    } else if (/งาน|ออฟฟิศ|เจ้านาย|ลาออก|สมัครงาน|อาชีพ|สอบ|เรียน|\b(?:work|job|career|boss|quit|study|exam)\b|工作|职场|离职|事业|学习|考试/i.test(rawQ)) {
      qp.topic = 'work';
      qp.subDomain = /(?<!ตรวจ)สอบ|เรียน|\b(?:study|exam)\b|学习|考试/i.test(rawQ) && !/สัมภาษณ์งาน|สมัครงาน/.test(rawQ) ? 'study' : 'work';
    } else if (/เงิน|หนี้|ลงทุน|รายได้|\b(?:money|finance|debt|income|invest)\b|钱|财务|收入/i.test(rawQ)) {
      qp.topic = 'money';
      qp.subDomain = 'money';
    } else if (/สีรถ|สีมงคล|สีกาลกิณี|เสริมดวง|lucky color|auspicious|幸运色/i.test(rawQ)) {
      qp.topic = 'general';
      qp.subDomain = 'lucky';
    } else if (/สุขภาพ|นอนไม่หลับ|ป่วย|เหนื่อย|\b(?:health|insomnia|sick)\b|健康|失眠/i.test(rawQ)) {
      qp.topic = 'self';
      qp.subDomain = 'health';
    } else {
      qp.topic = 'general';
      qp.subDomain = 'general';
    }
  }
  if (!qp.intent) {
    const hasTimingWord = /เมื่อไหร่|อีกนาน|ตอนไหน|กี่เดือน|อายุเท่าไร|อายุเท่าไหร่|\b(?:when|how long|how soon|what age)\b|什么时候|多久|几岁/i.test(rawQ);
    const asksOtherFeelings = /เขารู้สึก|คิดยังไง|ทักมาไหม|\b(?:feel about me|still love)\b|怎么看我|还爱我/i.test(rawQ);
    if (asksOtherFeelings || (!hasTimingWord && /กลับมาไหม|\bcome back\b|复合/i.test(rawQ))) {
      qp.intent = 'other_person';
    } else if (hasTimingWord) {
      qp.intent = 'timing';
    } else if (/ควร(?!ระวัง|รู้|เตรียม).{0,24}(?:ดีไหม|ไหม)|หรือ(?!เปล่า|ป่าว|ปล่าว|ไม่|ยัง)|เลือกทางไหน|ลาออกดีไหม|\b(?:should\s+i|stay or go|or)\b|还是|怎么选|该不该/i.test(rawQ)) {
      qp.intent = 'decision';
    } else if (/ทำยังไง|แนะนำ|ทางออก|\b(?:how should i|what should i do)\b|怎么办|怎么做/i.test(rawQ)) {
      qp.intent = 'action';
    } else if (/ไหม|มั้ย|จะดีไหม|\b(?:will\s+i|chances)\b|能成吗|顺利吗|有机会吗/i.test(rawQ)) {
      qp.intent = 'outcome';
    } else {
      qp.intent = 'explain';
    }
  }
  if (typeof qp.isAgeTiming !== 'boolean') {
    qp.isAgeTiming = /อายุเท่าไหร่|อายุเท่าไร|ตอนอายุ|\b(?:what age|how old)\b|几岁/i.test(rawQ);
  }
  if (typeof qp.isBroadOpen !== 'boolean') {
    qp.isBroadOpen = rawQ.length > 0 && rawQ.length <= 24 && /ดูดวง|ภาพรวม|ช่วงนี้|general reading|today|运势|最近怎么样/i.test(rawQ);
  }
  return qp;
}

const REPEAT_STOPWORDS = new Set([
  'ผม', 'ฉัน', 'เรา', 'คุณ', 'ไหม', 'มั้ย', 'หรือ', 'เปล่า', 'ป่าว', 'ปล่าว',
  'ครับ', 'ค่ะ', 'คับ', 'นะ', 'เลย', 'จะ', 'ได้', 'คือ', 'อะไร', 'ยังไง', 'อย่างไร',
  'บ้าง', 'มั่ง', 'ช่วงนี้', 'ตอนนี้', 'เรื่อง', 'ของ', 'ที่', 'ใน', 'กับ', 'และ', 'กันแน่',
  'will', 'my', 'is', 'are', 'am', 'do', 'does', 'did', 'can', 'could', 'should', 'would',
  'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'from', 'with', 'about',
  'it', 'this', 'that', 'me', 'you', 'how', 'what', 'when', 'why', 'out'
]);

const thWordSegmenter = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
  ? new Intl.Segmenter('th', { granularity: 'word' })
  : null;

function tokenizeSimple(text) {
  const raw = String(text || '').toLowerCase();
  if (thWordSegmenter && /[\u0E00-\u0E7F]/.test(raw)) {
    return [...thWordSegmenter.segment(raw)]
      .filter((s) => s.isWordLike && s.segment.length >= 2 && !REPEAT_STOPWORDS.has(s.segment))
      .map((s) => s.segment);
  }
  return raw
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !REPEAT_STOPWORDS.has(w));
}

function detectRepeatPattern(rawQ, userTexts, qProf, opts) {
  if (opts?.isRepeat === true || qProf?.isRepeat === true) return true;
  if (opts?.readingMode === 'expand_draw') return false;
  if (/^(ขยายความต่อจากที่ถามไว้ว่า|Please expand further on:|请针对我刚才的问题继续深入讲讲：)/.test(rawQ)) {
    return false;
  }
  if (!rawQ || userTexts.length === 0) return false;
  const qNorm = rawQ.toLowerCase().trim();
  const qTokens = new Set(tokenizeSimple(qNorm));
  const curDomain = qProf?.subDomain || qProf?.topic || 'general';
  for (const prev of userTexts) {
    const pNorm = prev.toLowerCase().trim();
    if (!pNorm) continue;
    if (pNorm === qNorm) return true;
    const prevProf = inferQuestionProfile(prev, {});
    const prevDomain = prevProf.subDomain || prevProf.topic || 'general';
    const sameDomain = curDomain === prevDomain || curDomain === 'general' || prevDomain === 'general';
    const pTokens = tokenizeSimple(pNorm);
    if (sameDomain && qTokens.size > 0 && pTokens.length > 0) {
      let overlap = 0;
      for (const tok of pTokens) {
        if (qTokens.has(tok)) overlap += 1;
      }
      const ratio = overlap / Math.max(Math.min(qTokens.size, pTokens.length), 1);
      if (overlap >= 2 && ratio >= 0.65) return true;
    }
    const loveQueryHit = (str) => /(?:เขา|เธอ|แฟน|คนคุย).{0,16}(?:ทัก|กลับมา|รัก|คิดถึง)|ทักมา|กลับมาคืนดี|เขารู้สึก|\b(?:come back|text me|still love|feel about me)\b|复合|联系我/i.test(str);
    const timingQueryHit = (str) => /เมื่อไหร่|นานไหม|อีกนาน|\b(?:when|how soon)\b|什么时候|多久/i.test(str);
    if (sameDomain && ((loveQueryHit(qNorm) && loveQueryHit(pNorm)) || (timingQueryHit(qNorm) && timingQueryHit(pNorm)))) {
      return true;
    }
  }
  return false;
}

function summarizeSpreadSignals(cards) {
  const list = Array.isArray(cards) ? cards.filter((c) => c && typeof c === 'object') : [];
  let reversedCount = 0;
  let cautionCount = 0;
  let favorableCount = 0;
  let swordsCount = 0;
  let cupsCount = 0;
  let wandsCount = 0;
  let pentaclesCount = 0;
  let majorCount = 0;
  let hasGriefCard = false;
  let hasBurnoutCard = false;
  let hasChoiceCard = false;
  let hasAnxiousCard = false;

  for (const c of list) {
    const name = String(c.name || '');
    const suit = String(c.suit || c.gd?.subElement || '').toLowerCase();
    if (c.reversed) reversedCount += 1;
    if (c.tone === 'warn') cautionCount += 1;
    else if (c.tone === 'good') favorableCount += 1;

    if (suit.includes('sword') || suit.includes('air')) swordsCount += 1;
    else if (suit.includes('cup') || suit.includes('water')) cupsCount += 1;
    else if (suit.includes('wand') || suit.includes('fire')) wandsCount += 1;
    else if (suit.includes('pentacle') || suit.includes('earth')) pentaclesCount += 1;
    else if (suit.includes('major')) majorCount += 1;

    if (/Tower|Three of Swords|Ten of Swords|Five of Cups|Death/i.test(name)) hasGriefCard = true;
    if (/Ten of Wands|Hanged Man|Eight of Swords|Four of Swords/i.test(name)) hasBurnoutCard = true;
    if (/Two of Swords|Two of Pentacles|Lovers|Seven of Cups/i.test(name)) hasChoiceCard = true;
    if (/Nine of Swords|Ten of Swords|Eight of Swords|Moon|Devil|Seven of Swords/i.test(name)) hasAnxiousCard = true;
  }

  return {
    total: list.length,
    reversedCount,
    cautionCount,
    favorableCount,
    swordsCount,
    cupsCount,
    wandsCount,
    pentaclesCount,
    majorCount,
    hasGriefCard,
    hasBurnoutCard,
    hasChoiceCard,
    hasAnxiousCard
  };
}

function normalizeElementKey(rawElem) {
  const s = String(rawElem || '').toLowerCase();
  if (/ไฟ|fire|wands|火/.test(s)) return 'fire';
  if (/ดิน|earth|pentacles|土/.test(s)) return 'earth';
  if (/ลม|air|swords|风/.test(s)) return 'air';
  if (/น้ำ|water|cups|水/.test(s)) return 'water';
  if (/major/.test(s)) return 'major';
  return '';
}

function buildIntentPhrase(qProf, lang) {
  const intent = qProf?.isAgeTiming ? 'timing' : (qProf?.intent || 'explain');
  const map = {
    timing: {
      th: 'การถามหาจังหวะเวลาที่ชัดเจน',
      en: 'asking for a concrete timing window',
      zh: '追问明确的时间节点'
    },
    decision: {
      th: 'การชั่งน้ำหนักทางเลือกสองฝั่ง',
      en: 'weighing a two-sided choice',
      zh: '在两个选择之间反复权衡'
    },
    other_person: {
      th: 'การรออ่านท่าทีและความรู้สึกของอีกฝ่าย',
      en: 'trying to read the other person’s true stance',
      zh: '想要确认对方的真实心意与态度'
    },
    outcome: {
      th: 'การอยากเห็นผลลัพธ์ให้มั่นใจก่อนเดินต่อ',
      en: 'wanting certainty on how things turn out',
      zh: '想先确认这件事的走向是否稳妥'
    },
    action: {
      th: 'การหาวิธีลงมือที่จับต้องได้',
      en: 'looking for a practical next move',
      zh: '寻找眼下最可落地的突破方式'
    },
    why: {
      th: 'การแกะต้นตอของจุดที่ติดขัด',
      en: 'tracing the root friction behind the stall',
      zh: '拆解卡点背后的真正原因'
    },
    explain: {
      th: 'การมองหาความชัดเจนของภาพรวมตอนนี้',
      en: 'seeking clear footing on where things stand',
      zh: '想看清眼下局势的真实脉络'
    }
  };
  return (map[intent] || map.explain)[lang];
}

function pickCardAnchor(cards, lang, isCompact = false) {
  const list = Array.isArray(cards) ? cards.filter((c) => c && typeof c === 'object') : [];
  if (list.length === 0) return '';
  let focus = null;
  if (list.length >= 10) {
    const focalPool = [9, 0, 1, 4, 5].map((i) => list[i]).filter(Boolean);
    focus = focalPool.find((c) => c.reversed)
      || focalPool.find((c) => c.tone === 'warn')
      || list[9]
      || list[0];
  } else {
    focus = list.find((c) => c.reversed)
      || list.find((c) => c.tone === 'warn')
      || list[list.length - 1]
      || list[0];
  }
  const cardName = cleanInlineText(getLocalizedCardShortName(focus, lang) || focus.th || focus.name || '');
  if (!cardName) return '';
  const revTag = focus.reversed
    ? (lang === 'en' ? ' (Rev.)' : lang === 'zh' ? '（逆位）' : ' (กลับหัว)')
    : '';
  if (isCompact) {
    return lang === 'en' ? `${cardName}${revTag}` : lang === 'zh' ? `${cardName}${revTag}` : `ไพ่${cardName}${revTag}`;
  }
  const elemKey = normalizeElementKey(focus.suit || focus.gd?.subElement);
  const elemLabel = elemKey ? ELEM_LABELS[elemKey]?.[lang] : '';

  if (lang === 'en') {
    const dyn = focus.reversed
      ? 'shows energy turning inward or waiting for alignment'
      : (elemLabel ? `highlights ${elemLabel} momentum` : 'marks the active pivot');
    return `${cardName}${revTag} (${dyn})`;
  }
  if (lang === 'zh') {
    const dyn = focus.reversed
      ? '提示能量暂缓或向内收束'
      : (elemLabel ? `带出${elemLabel}元素节奏` : '点出当下关键转折');
    return `${cardName}${revTag}（${dyn}）`;
  }
  const dyn = focus.reversed
    ? 'ที่กำลังชะลอจังหวะให้เช็กข้างในก่อน'
    : (elemLabel ? `ที่ชูแรงธาตุ${elemLabel}` : 'ที่ปักหมุดจุดหักเหอยู่');
  return `ไพ่${cardName}${revTag} ${dyn}`;
}

function pickNatalOrAstroAnchor(userProfile, astroContext, lang, isCompact = false) {
  const up = userProfile && typeof userProfile === 'object' ? userProfile : {};
  const ac = astroContext && typeof astroContext === 'object' ? astroContext : {};

  const elemKey = normalizeElementKey(
    up.elemShort
    || up.dayElement
    || up.element
    || ac.userAstro?.birthDayElement
    || ac.userAstro?.element
  );
  const elemWord = elemKey ? ELEM_LABELS[elemKey]?.[lang] : '';
  const dayStr = cleanInlineText(up.dayName || ac.userAstro?.birthDayName || ac.userAstro?.dayName || '');
  // Resolve chronological completed age strictly; NEVER fall back to Thaksa ageYung as biological age.
  const rawAge = up.age ?? up.annualThaksa?.ageCompleted ?? ac.annualThaksa?.ageCompleted ?? ac.userAstro?.ageCompleted;
  const ageVal = (rawAge !== null && rawAge !== undefined && rawAge !== '' && Number.isFinite(Number(rawAge)) && Number(rawAge) >= 0)
    ? Math.trunc(Number(rawAge))
    : null;
  const thaksaRole = cleanInlineText(
    ac.domainThaksa?.primaryRole
    || ac.annualThaksa?.fallingHouse?.natalRole
    || ac.annualThaksa?.fallingHouse?.role
    || ac.highlights?.[0]
    || ''
  );

  if (elemWord) {
    if (lang === 'en') {
      const base = dayStr ? `${dayStr} (${elemWord}) birth profile` : `${elemWord} birth-day tempo`;
      if (isCompact) return ageVal !== null ? `${elemWord} birth-day (age ${ageVal})` : base;
      return ageVal !== null ? `your ${base} at age ${ageVal}` : `your ${base}`;
    }
    if (lang === 'zh') {
      const base = dayStr ? `${dayStr}（${elemWord}象）本命` : `${elemWord}象出生日节奏`;
      if (isCompact) return ageVal !== null ? `${elemWord}象(${ageVal}岁)` : base;
      return ageVal !== null ? `你${ageVal}岁阶段的${base}节奏` : `你偏${base}的性情节奏`;
    }
    const base = dayStr ? `พื้นฐานคนเกิด${dayStr} (ธาตุ${elemWord})` : `พื้นฐานธาตุวันเกิด (${elemWord})`;
    if (isCompact) return ageVal !== null ? `พื้นฐาน${dayStr || `ธาตุ${elemWord}`} (วัย ${ageVal} ปี)` : base;
    return ageVal !== null ? `${base} ในวัย ${ageVal} ปี` : `${base} ที่มักขยับตามจังหวะใจ`;
  }
  if (thaksaRole) {
    const clipped = truncateAtBoundary(thaksaRole, 44);
    if (lang === 'en') return `current cycle lens (${clipped})`;
    if (lang === 'zh') return `流年行运焦点（${clipped}）`;
    return `จังหวะทักษาช่วงนี้ (${clipped})`;
  }
  if (dayStr) {
    if (lang === 'en') {
      if (isCompact) return ageVal !== null ? `${dayStr} (age ${ageVal})` : `${dayStr} birth profile`;
      return ageVal !== null ? `your ${dayStr} birth profile at age ${ageVal}` : `your ${dayStr} birth profile`;
    }
    if (lang === 'zh') {
      if (isCompact) return ageVal !== null ? `${dayStr}(${ageVal}岁)` : `${dayStr}本命`;
      return ageVal !== null ? `你${ageVal}岁阶段的${dayStr}本命节奏` : `你出生日（${dayStr}）的能量底色`;
    }
    if (isCompact) return ageVal !== null ? `พื้นฐาน${dayStr} (วัย ${ageVal} ปี)` : `พื้นดวงคนเกิด${dayStr}`;
    return ageVal !== null ? `พื้นดวงคนเกิด${dayStr} ในวัย ${ageVal} ปี` : `พื้นดวงคนเกิด${dayStr}`;
  }
  if (ageVal !== null) {
    if (lang === 'en') return `your current life stage at age ${ageVal}`;
    if (lang === 'zh') return `你当前${ageVal}岁的人生阶段`;
    return `จังหวะชีวิตในวัย ${ageVal} ปี`;
  }
  return '';
}

function buildMirrorMechanism(rawQ, qProf, cards, userProfile, astroContext, archetype, lang) {
  const intentAnchor = buildIntentPhrase(qProf, lang);
  const cardAnchor = pickCardAnchor(cards, lang);
  const astroAnchor = pickNatalOrAstroAnchor(userProfile, astroContext, lang);

  const reactionByArchetype = {
    anxious_overthinking: {
      th: 'เลยยิ่งเร่งให้ความคิดวิ่งเผื่อภาพร้ายเพื่อคุมความเสี่ยง',
      en: 'which pulls your mind into checking worst-case loops to feel safe',
      zh: '因此大脑忍不住提前反复推演最坏情况来寻找安全感'
    },
    heartbroken_attached: Object.freeze({
      th: 'เลยทำให้ความสงบของใจผูกอยู่กับท่าทีที่ไม่นิ่งของอีกฝั่ง',
      en: 'which ties your inner steadiness to another person’s uncertain pace',
      zh: '于是内心的安稳很容易被对方飘忽不定的节奏牵着走'
    }),
    burned_out_trapped: Object.freeze({
      th: 'จึงอธิบายว่าทำไมแรงกดทับตรงหน้าทำให้รู้สึกเหมือนเดินต่อไม่ขยับ',
      en: 'which explains why carrying this load feels like hitting a wall',
      zh: '这也说明为什么眼前累积的压力会让你觉得怎么用力都喘不过气'
    }),
    ambivalent_crossroads: Object.freeze({
      th: 'ทำให้ใจลังเลเพราะเห็นทั้งสิ่งที่ได้และราคาที่ต้องจ่ายของทั้งสองฝั่ง',
      en: 'which sharpens the tug-of-war between two real costs and benefits',
      zh: '所以才会在两边的收益和代价之间拉扯不下'
    }),
    impatient_seeking_sign: Object.freeze({
      th: 'เลยทำให้การรอคอยยิ่งรู้สึกอึดอัดและอยากเห็นสัญญาณชัดเจนเดี๋ยวนี้',
      en: 'which makes waiting feel like losing momentum when you want traction now',
      zh: '所以等待才显得格外煎熬，总想立刻看到一个确定的回应'
    }),
    curious_hopeful: Object.freeze({
      th: 'จึงเป็นจังหวะดีที่จะเปลี่ยนความสงสัยให้เป็นการลงมือทดสอบแบบมีกรอบ',
      en: 'giving you a clear opening to turn curiosity into focused action',
      zh: '正好适合把这份好奇转化成有方向感的具体小尝试'
    }),
    grieving_or_scared: Object.freeze({
      th: 'แรงกระแทกที่กำลังรับมืออยู่จึงต้องการพื้นที่พักใจก่อนการตัดสินใจใดๆ',
      en: 'which means your nervous system needs gentle steady ground before deciding anything big',
      zh: '当下承受的冲击正需要温和稳住心神，不必急着在震荡中做重大决定'
    })
  };
  const tail = (reactionByArchetype[archetype] || reactionByArchetype.curious_hopeful)[lang];

  if (cardAnchor && astroAnchor) {
    if (lang === 'en') return `${intentAnchor} meets ${astroAnchor} alongside ${cardAnchor}, ${tail}.`;
    if (lang === 'zh') return `${intentAnchor}碰上${astroAnchor}，再加上${cardAnchor}，${tail}。`;
    return `${intentAnchor}มาเจอกับ${astroAnchor}คู่กับ${cardAnchor} ${tail}`;
  }
  if (cardAnchor) {
    if (lang === 'en') return `${intentAnchor} directly meets ${cardAnchor}, ${tail}.`;
    if (lang === 'zh') return `${intentAnchor}正对应上${cardAnchor}，${tail}。`;
    return `${intentAnchor}สะท้อนตรงกับ${cardAnchor} ${tail}`;
  }
  if (astroAnchor) {
    if (lang === 'en') return `${intentAnchor} interacts with ${astroAnchor}, ${tail}.`;
    if (lang === 'zh') return `${intentAnchor}与${astroAnchor}互相牵动，${tail}。`;
    return `${intentAnchor}มาชนกับ${astroAnchor} ${tail}`;
  }
  // Fallback when both cards and userProfile/astroContext are empty: still tie to concrete qText wording/intent, zero generic clichés.
  const qSnippet = rawQ ? truncateAtBoundary(rawQ, 38) : '';
  if (lang === 'en') {
    return qSnippet
      ? `The framing "${qSnippet}" highlights ${intentAnchor}, ${tail}.`
      : `${intentAnchor} in this question ${tail}.`;
  }
  if (lang === 'zh') {
    return qSnippet
      ? `提问「${qSnippet}」点出${intentAnchor}，${tail}。`
      : `${intentAnchor}这个焦点本身，${tail}。`;
  }
  return qSnippet
    ? `ถ้อยคำที่ถามว่า "${qSnippet}" ชี้มาที่${intentAnchor} ${tail}`
    : `${intentAnchor}ในคำถามนี้ ${tail}`;
}

function buildFirstTurnWowHook(isFirstTurn, mirrorMechanism, lang) {
  if (!isFirstTurn) return '';
  const conciseMirror = truncateAtBoundary(mirrorMechanism, 115);
  if (lang === 'en') {
    return `Lead with the direct answer in sentence 1 (zero small-talk), then weave "${conciseMirror}" so they feel seen immediately.`;
  }
  if (lang === 'zh') {
    return `首句直接给出核心判断（不寒暄），紧接着点出「${conciseMirror}」，让对方第一时间感到被精准看懂。`;
  }
  return `เปิดประโยคแรกด้วยคำตอบตรงจุดทันที (ไม่ทักทายอ้อมค้อม) แล้วเชื่อมต่อด้วย "${conciseMirror}" เพื่อให้เจ้าตัวรู้สึกว่าเข้าใจปมจริงตั้งแต่รอบแรก`;
}

function selectOfflineCompassClause(archetype, crisisFlag, lang, options = {}) {
  const poolKey = crisisFlag ? 'crisis_safety' : (COMPASS_VARIANTS[archetype] ? archetype : 'curious_hopeful');
  const variants = COMPASS_VARIANTS[poolKey]?.[lang] || COMPASS_VARIANTS.curious_hopeful[lang];
  const recentTexts = Array.isArray(options?.recentTexts)
    ? options.recentTexts.map((t) => cleanInlineText(t).toLowerCase()).filter(Boolean)
    : [];
  const seed = Math.abs(Math.trunc(Number(options?.turnSeed) || 0));

  for (let offset = 0; offset < variants.length; offset += 1) {
    const candidate = variants[(seed + offset) % variants.length];
    const probe = candidate.toLowerCase().slice(0, 24);
    const seen = recentTexts.some((txt) => txt.includes(candidate.toLowerCase()) || (probe.length >= 12 && txt.includes(probe)));
    if (!seen) return truncateAtBoundary(candidate, 95);
  }
  return truncateAtBoundary(variants[seed % variants.length], 95);
}

/**
 * Pure heuristic detector for the querent's current emotional & cognitive state.
 * Never mutates inputs; zero DOM access; zero therapy buzzwords in output tags.
 *
 * @param {string} qText - Raw user question text
 * @param {Array<Object>} [history=[]] - Scoped chat history entries ({ role/sender, text/content })
 * @param {Array<Object>} [cards=[]] - Hydrated spread cards ({ name, suit, tone, reversed, gd })
 * @param {Object} [questionProfile={}] - Output from detectTopicAndIntent ({ topic, subDomain, intent, isBroadOpen, isAgeTiming })
 * @param {Object} [options={}] - Optional hints ({ isFirstTurn, isRepeat, userProfile })
 * @returns {{
 *   archetype: string,
 *   secondaryTone: string | null,
 *   confidence: number,
 *   isFirstTurn: boolean,
 *   isRepeatPattern: boolean,
 *   cognitiveTrap: string,
 *   crisisFlag: boolean,
 *   evidenceSignals: Array<string>
 * }}
 */
export function detectUserEmotionalState(qText, history = [], cards = [], questionProfile = {}, options = {}) {
  const rawQ = cleanInlineText(qText);
  const opts = options && typeof options === 'object' ? options : {};
  const qProf = inferQuestionProfile(rawQ, questionProfile);
  const histEntries = normalizeHistoryEntries(history);
  const userTexts = histEntries.filter((e) => e.isUser).map((e) => e.text);

  const isFirstTurn = typeof opts.isFirstTurn === 'boolean'
    ? (opts.readingMode === 'same_spread_chat' ? false : opts.isFirstTurn)
    : (opts.readingMode === 'same_spread_chat' ? false : userTexts.length === 0);
  const isRepeatPattern = detectRepeatPattern(rawQ, userTexts, qProf, opts);

  const shouldCheckPrevTurnSafety = userTexts.length > 0 && (rawQ.length <= 36 || /ไม่ไหว|ท้อ|เครียด|ดิ่ง|ซึม|กลัว|panic|can'?t|hurt|die|死|活/i.test(rawQ));
  const crisisFlag = hasCrisisSignal(rawQ) || (shouldCheckPrevTurnSafety && hasCrisisSignal(userTexts[userTexts.length - 1]));

  const scores = Object.fromEntries(ARCHETYPE_IDS.map((id) => [id, 0]));
  scores.curious_hopeful = 0.8; // Calibrated neutral/exploratory baseline

  const signals = new Set();
  signals.add(isFirstTurn ? 'hist:first_turn' : 'hist:follow_up');
  if (isRepeatPattern) signals.add('hist:repeat_pattern');
  if (qProf.intent) signals.add(`intent:${qProf.intent}`);
  if (qProf.subDomain) signals.add(`domain:${qProf.subDomain}`);

  for (const id of ARCHETYPE_IDS) {
    for (const rule of ARCHETYPE_SIGNAL_RULES[id]) {
      if (rule.re.test(rawQ)) {
        scores[id] += rule.w;
        signals.add(rule.tag);
      }
    }
  }

  // QuestionProfile structural boosts
  if (qProf.intent === 'decision') {
    scores.ambivalent_crossroads += 2.2;
    signals.add('q:binary_choice');
  }
  if (qProf.intent === 'timing' || qProf.isAgeTiming) {
    scores.impatient_seeking_sign += 2.2;
    signals.add('q:timing_urgency');
  }
  if (qProf.intent === 'other_person' && (qProf.subDomain === 'love' || qProf.topic === 'love')) {
    scores.heartbroken_attached += 1.6;
  } else if (qProf.subDomain === 'love' || qProf.topic === 'love') {
    if (!/ปัง|โชค|เสริม|แนวทาง|เนื้อคู่|เจอคนดี|เมื่อไหร่|lucky|grow|幸运|提升/i.test(rawQ)) {
      scores.heartbroken_attached += 0.7;
    }
  }
  if (qProf.subDomain === 'health') {
    scores.burned_out_trapped += 0.9;
  }
  if (qProf.subDomain === 'lucky' || (qProf.isBroadOpen && !crisisFlag)) {
    scores.curious_hopeful += 1.1;
  }

  // Repeat-checking patterns nudge attachment/timing/overthinking
  if (isRepeatPattern) {
    if (qProf.subDomain === 'love' || qProf.intent === 'other_person') scores.heartbroken_attached += 1.0;
    else if (qProf.intent === 'timing' || qProf.isAgeTiming) scores.impatient_seeking_sign += 1.1;
    else scores.anxious_overthinking += 0.9;
  }

  // Spread card mechanics boosts
  const spread = summarizeSpreadSignals(cards);
  if (spread.reversedCount > 0) {
    signals.add('card:reversed_delay');
    scores.impatient_seeking_sign += 0.45;
    scores.anxious_overthinking += 0.35;
  }
  if (spread.cautionCount >= 2 || spread.hasAnxiousCard) {
    signals.add('card:caution_heavy');
    scores.anxious_overthinking += 0.6;
  }
  if (spread.hasGriefCard && spread.cautionCount >= 1) {
    scores.grieving_or_scared += 0.8;
  }
  if (spread.hasBurnoutCard) {
    scores.burned_out_trapped += 0.7;
  }
  if (spread.hasChoiceCard) {
    scores.ambivalent_crossroads += 0.6;
  }
  if (spread.majorCount > 0) {
    signals.add('card:major_pivot');
  }
  if (spread.favorableCount > 0 && spread.cautionCount === 0 && spread.reversedCount === 0) {
    signals.add('card:favorable_flow');
    scores.curious_hopeful += 0.9;
  }

  // Natal fire/air temperament interacting with caution/reversed cards
  const natalElem = normalizeElementKey(opts?.userProfile?.elemShort || opts?.elemShort);
  if ((natalElem === 'fire' || natalElem === 'air') && (spread.cautionCount > 0 || spread.reversedCount > 0)) {
    scores.impatient_seeking_sign += 0.35;
    scores.anxious_overthinking += 0.35;
  }

  if (crisisFlag) {
    scores.grieving_or_scared += 6.5;
    signals.add('crisis:acute_distress');
  }

  const ranked = ARCHETYPE_IDS
    .map((id) => ({ id, score: scores[id] }))
    .sort((a, b) => b.score - a.score);

  const primary = ranked[0];
  const runnerUp = ranked[1];
  const secondaryTone = runnerUp && runnerUp.id !== primary.id && runnerUp.score >= 1.8
    ? runnerUp.id
    : null;

  const margin = primary.score - (runnerUp ? runnerUp.score : 0);
  const rawConfidence = crisisFlag
    ? Math.max(0.92, Math.min(0.98, 0.9 + margin * 0.015))
    : 0.42 + Math.min(0.36, primary.score * 0.08) + Math.min(0.18, margin * 0.06);
  const confidence = Math.round(Math.max(0.35, Math.min(0.98, rawConfidence)) * 100) / 100;

  let cognitiveTrap = EMOTION_ARCHETYPES[primary.id].defaultTrap;
  if (primary.id === 'anxious_overthinking') {
    cognitiveTrap = CATASTROPHIZING_RE.test(rawQ) ? 'catastrophizing' : 'fortune_telling';
  }

  return {
    archetype: primary.id,
    secondaryTone,
    confidence,
    isFirstTurn,
    isRepeatPattern,
    cognitiveTrap,
    crisisFlag,
    evidenceSignals: Array.from(signals)
  };
}

/**
 * Builds an anchor-specific, culturally fluent, values-aligned communication plan
 * for both backend prompt injection and bounded offline synthesis.
 *
 * @param {string} qText
 * @param {Array<Object>} [cards=[]]
 * @param {Object} [userProfile={}]
 * @param {Object} [astroContext={}]
 * @param {Object} [options={}]
 * @returns {{
 *   lang: 'th' | 'en' | 'zh',
 *   archetype: string,
 *   isFirstTurn: boolean,
 *   crisisFlag: boolean,
 *   readingMode: 'main_spread' | 'expand_draw' | 'same_spread_chat',
 *   pacingTone: string,
 *   mirrorMechanism: string,
 *   doubleSidedFrame: string,
 *   reframeNudge: string,
 *   agencyStepHint: string,
 *   firstTurnWowHook: string,
 *   promptLine: string,
 *   offlineCompassClause: string
 * }}
 */
export function buildMindfulCommunicationPlan(qText, cards = [], userProfile = {}, astroContext = {}, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const rawQ = cleanInlineText(qText);
  const lang = resolveTargetLang(rawQ, opts);
  const readingMode = ['main_spread', 'expand_draw', 'same_spread_chat'].includes(opts.readingMode)
    ? opts.readingMode
    : 'main_spread';

  const qProf = inferQuestionProfile(rawQ, opts.questionProfile);
  const state = detectUserEmotionalState(rawQ, opts.history, cards, qProf, {
    ...opts,
    userProfile
  });

  const { archetype, isFirstTurn, isRepeatPattern, crisisFlag, cognitiveTrap } = state;
  const isSelfRoast = !crisisFlag && archetype !== 'grieving_or_scared' && detectSelfRoastIntent(rawQ);
  const pacingTone = EMOTION_ARCHETYPES[archetype].pacingTone[lang];
  const mirrorMechanism = cleanInlineText(
    buildMirrorMechanism(rawQ, qProf, cards, userProfile, astroContext, archetype, lang)
  );
  const compactCard = pickCardAnchor(cards, lang, true);
  const compactAstro = pickNatalOrAstroAnchor(userProfile, astroContext, lang, true);
  const compactIntent = buildIntentPhrase(qProf, lang);
  const compactMirrorRaw = [compactIntent, compactAstro, compactCard].filter(Boolean).join(lang === 'zh' ? ' · ' : ' + ')
    || truncateAtBoundary(mirrorMechanism, lang === 'en' ? 92 : 84);
  const doubleSidedFrame = DOUBLE_SIDED_TEMPLATES[archetype][lang];

  const reframeNudge = crisisFlag
    ? REFRAME_TEMPLATES.crisis_safety[lang]
    : (archetype === 'anxious_overthinking'
        ? (REFRAME_TEMPLATES.anxious_overthinking[cognitiveTrap] || REFRAME_TEMPLATES.anxious_overthinking.fortune_telling)[lang]
        : REFRAME_TEMPLATES[archetype][lang]);

  const agencyStepHint = crisisFlag
    ? AGENCY_TEMPLATES.crisis_safety[lang]
    : AGENCY_TEMPLATES[archetype][lang];

  const firstTurnWowHook = buildFirstTurnWowHook(isFirstTurn, mirrorMechanism, lang);
  const offlineCompassClause = isSelfRoast
    ? (lang === 'en'
        ? 'Catch that exact habit today and break the pattern on purpose.'
        : lang === 'zh'
          ? '今天刻意逆着这个老习惯改掉一件小事，你会立刻看到突破。'
          : 'รู้ทันนิสัยเดิมจุดนี้แล้ว ลองฝืนความเคยชินตัวเองสักหนึ่งอย่างในวันนี้นะ')
    : selectOfflineCompassClause(archetype, crisisFlag, lang, opts);

  const mirrorShort = compactMirrorRaw.length <= (lang === 'en' ? 96 : 92)
    ? compactMirrorRaw
    : truncateAtBoundary(
        [compactAstro, compactCard].filter(Boolean).join(lang === 'zh' ? ' · ' : ' + ') || compactMirrorRaw,
        lang === 'en' ? 96 : 92
      );
  const compactPool = crisisFlag ? AGENCY_COMPACT.crisis_safety : (AGENCY_COMPACT[archetype] || AGENCY_COMPACT.curious_hopeful);
  const actionShort = compactPool[lang] || truncateAtBoundary(agencyStepHint, lang === 'en' ? 76 : 68);
  const rawPromptLine = crisisFlag
    ? (lang === 'en'
        ? `Crisis priority: hold gentle space, reflect ${mirrorShort}, never claim mystical certainty over safety, urge reaching loved ones or helpline now.`
        : lang === 'zh'
          ? `安全优先：先温和安抚，点明${mirrorShort}，不对健康安全做玄学保证，优先提醒立刻联系信任亲友或心理援助热线。`
          : `เน้นความปลอดภัยใจก่อน: ประคองอย่างอ่อนโยน เชื่อม${mirrorShort} ไม่ทำนายชี้ขาดเรื่องสุขภาพ และชวนติดต่อคนไว้ใจหรือสายด่วน 1323 ทันที`)
    : (isSelfRoast
        ? (lang === 'en'
            ? `${readingMode === 'same_spread_chat' ? 'Brief 1-3 lines. ' : ''}Candid friend mode (Roast me in one sentence): open with 1 sharp, affectionate truth-bomb about their real blind spot from these cards + birth profile (zero cruelty), back with crisp card proof, end with 1 wake-up action.`
            : lang === 'zh'
              ? `${readingMode === 'same_spread_chat' ? '精简1-3句。' : ''}挚友直球模式（一句话犀利点醒）：首句结合牌面和本命特质一针见血点破真实盲点（直爽不刻薄），摆出牌面依据，结尾给一句落地小行动。`
              : `${readingMode === 'same_spread_chat' ? 'กระชับ 1-3 ประโยค ' : ''}โหมดเพื่อนซี้พูดตรง (Roast me in one sentence): ประโยคแรกแทงใจดำจุดบอดจริง 1 ประโยคคมๆ อิงหน้าไพ่และธาตุวันเกิด (ไม่หยาบไม่ด่า) ตามด้วยหลักฐานไพ่สั้นๆ แล้วปิดด้วย 1 ก้าวเตือนสติวันนี้`)
        : (lang === 'en'
            ? `${isFirstTurn ? 'Answer first, zero small-talk. ' : ''}${readingMode === 'same_spread_chat' ? 'Brief 1-3 lines. ' : ''}Mirror: ${mirrorShort}. Choice: ${actionShort}`
            : lang === 'zh'
              ? `${isFirstTurn ? '首句直答不寒暄。' : ''}${readingMode === 'same_spread_chat' ? '精简1-3句。' : ''}共情落点：${mirrorShort}。收尾自主小步：${actionShort}`
              : `${isFirstTurn ? 'ตอบตรงคำถามทันทีไม่ทักอ้อม ' : ''}${readingMode === 'same_spread_chat' ? 'กระชับ 1-3 ประโยค ' : ''}สะท้อน: ${mirrorShort} ก้าวที่เลือกได้: ${actionShort}`));

  const promptLine = truncateAtBoundary(rawPromptLine, 260);

  return {
    lang,
    archetype,
    isFirstTurn,
    isRepeatPattern,
    isSelfRoast,
    crisisFlag,
    readingMode,
    pacingTone,
    mirrorMechanism,
    doubleSidedFrame,
    reframeNudge,
    agencyStepHint,
    firstTurnWowHook,
    promptLine,
    offlineCompassClause
  };
}

/**
 * Formats a compact, language-aligned instruction line or 2-line block for prompt assembly.
 * Safe when plan is null or incomplete (returns '').
 *
 * @param {Object} plan - Result from buildMindfulCommunicationPlan
 * @param {'th' | 'en' | 'zh'} [lang='th']
 * @returns {string} Compact bounded guidance (<= 260 or <= 360 chars)
 */
export function formatMindfulPromptBlock(plan, lang = 'th') {
  if (!plan || typeof plan !== 'object') return '';
  const targetLang = normalizeLang(lang || plan.lang);
  const line1Raw = cleanInlineText(
    plan.promptLine || plan.mirrorMechanism || plan.reframeNudge || plan.agencyStepHint || ''
  );
  if (!line1Raw) return '';

  const line1Full = truncateAtBoundary(line1Raw, 260);
  if (plan.readingMode === 'same_spread_chat' || plan.isSelfRoast || plan.crisisFlag) {
    return line1Full;
  }

  const needsDoubleSidedBalance = Boolean(
    plan.isRepeatPattern
    || ['ambivalent_crossroads', 'heartbroken_attached', 'anxious_overthinking', 'burned_out_trapped'].includes(plan.archetype)
  );
  if (!needsDoubleSidedBalance) {
    return line1Full;
  }

  const cue = cleanInlineText(plan.doubleSidedFrame || plan.reframeNudge || '');
  if (!cue || line1Full.includes(cue.slice(0, 18))) {
    return line1Full;
  }

  const prefix = targetLang === 'en'
    ? 'Balance: '
    : targetLang === 'zh'
      ? '双面共情：'
      : 'ประคองสองมุม: ';
  const fullLine2 = `${prefix}${cue}`;
  if (line1Full.length + 1 + fullLine2.length <= 360) {
    return `${line1Full}\n${fullLine2}`;
  }
  const line2 = fullLine2.length <= 152 ? fullLine2 : truncateAtBoundary(fullLine2, 152);
  const line1Budget = Math.max(120, 360 - line2.length - 1);
  const line1Fitted = line1Raw.length <= line1Budget ? line1Raw : truncateAtBoundary(line1Raw, line1Budget);
  return `${line1Fitted}\n${line2}`;
}
