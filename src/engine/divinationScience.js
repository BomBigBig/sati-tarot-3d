/**
 * SATI Divination Science Engine (Pure Zero-DOM ES Module)
 * Authentic Golden Dawn Book T Tarot Mechanics & Thai Planetary / Domain-Thaksa Synthesis.
 * Shared single source of truth imported by both `src/engine/satiBrain.js` and `backend/geminiProxyServer.js`.
 */
import {
  normalizeLang,
  resolveCardGoldenDawn,
  getLocalizedAstroLabel,
  getLocalizedCardShortName,
  getLocalizedThaksaRole,
  getLocalizedThaksaPlanetLabel,
  getReversedEnergyNuance
} from '../data/tarot78I18n.js';

export const THAI_PLANET_NUMBERS = Object.freeze({
  sun: 1,
  moon: 2,
  mars: 3,
  mercury: 4,
  jupiter: 5,
  venus: 6,
  saturn: 7,
  rahu: 8
});

export const THAI_PLANET_STRENGTHS = Object.freeze({
  sun: 6,
  moon: 15,
  mars: 8,
  mercury: 17,
  jupiter: 19,
  venus: 21,
  saturn: 10,
  rahu: 12
});

const NUMBER_TO_PLANET = Object.freeze({
  1: 'sun',
  2: 'moon',
  3: 'mars',
  4: 'mercury',
  5: 'jupiter',
  6: 'venus',
  7: 'saturn',
  8: 'rahu'
});

const THAI_TEXT_TO_PLANET = Object.freeze({
  อาทิตย์: 'sun',
  วันอาทิตย์: 'sun',
  จันทร์: 'moon',
  วันจันทร์: 'moon',
  อังคาร: 'mars',
  วันอังคาร: 'mars',
  พุธ: 'mercury',
  วันพุธ: 'mercury',
  พุธกลางวัน: 'mercury',
  พฤหัสบดี: 'jupiter',
  พฤหัส: 'jupiter',
  วันพฤหัสบดี: 'jupiter',
  วันพฤหัส: 'jupiter',
  ศุกร์: 'venus',
  วันศุกร์: 'venus',
  เสาร์: 'saturn',
  วันเสาร์: 'saturn',
  ราหู: 'rahu',
  วันราหู: 'rahu',
  พุธกลางคืน: 'rahu',
  วันพุธกลางคืน: 'rahu'
});

/**
 * Classical Thai Planetary Pair Matrices (เลขดาว 1-8).
 * Note: Moon(2)-Jupiter(5) deliberately appears in both `element` (earth) and `enemy` (emotional vs principle tension).
 */
export const THAI_PLANET_PAIRS = Object.freeze({
  friend: Object.freeze([
    {
      pair: ['sun', 'jupiter'],
      nums: [1, 5],
      label: { th: 'คู่มิตร (1-5)', en: 'Allied Pair (1-5)', zh: '益友星对 (1-5)' },
      desc: {
        th: 'ผู้ใหญ่หนุน ปัญญาและหลักการช่วยเปิดทาง',
        en: 'wise backing and steady principle clear hurdles',
        zh: '长辈贵人提携与理性判断助局势顺畅'
      }
    },
    {
      pair: ['moon', 'mercury'],
      nums: [2, 4],
      label: { th: 'คู่มิตร (2-4)', en: 'Allied Pair (2-4)', zh: '益友星对 (2-4)' },
      desc: {
        th: 'เจรจาคล่อง อ่อนโยนและเชื่อมใจคนเก่ง',
        en: 'agile persuasion and warm rapport carry talks smoothly',
        zh: '沟通温和得体且反应机敏，利于谈成合作'
      }
    },
    {
      pair: ['mars', 'venus'],
      nums: [3, 6],
      label: { th: 'คู่มิตร (3-6)', en: 'Allied Pair (3-6)', zh: '益友星对 (3-6)' },
      desc: {
        th: 'ความกล้าบวกเสน่ห์ ขยันทำจริงและดึงดูดโอกาส',
        en: 'bold initiative paired with warmth attracts backing',
        zh: '果断行动力与亲和魅力共振，聚力也聚人心'
      }
    },
    {
      pair: ['saturn', 'rahu'],
      nums: [7, 8],
      label: { th: 'คู่มิตร (7-8)', en: 'Allied Pair (7-8)', zh: '益友星对 (7-8)' },
      desc: {
        th: 'อึดลุยเกมยากและพลิกแพลงเก่งในทางไม่คุ้น',
        en: 'gritty endurance turns unfamiliar pressure into leverage',
        zh: '耐力扛压且善于变通，能在陌生局中突围'
      }
    }
  ]),
  enemy: Object.freeze([
    {
      pair: ['sun', 'mars'],
      nums: [1, 3],
      label: { th: 'คู่ศัตรู (1-3)', en: 'Friction Pair (1-3)', zh: '冲克星对 (1-3)' },
      desc: {
        th: 'ศักดิ์ศรีชนความใจร้อน ระวังปะทะคำพูดแรง',
        en: 'pride clashes with urgency; pause before sharp replies',
        zh: '尊严与急躁相撞，说话与出手切忌太冲'
      }
    },
    {
      pair: ['moon', 'jupiter'],
      nums: [2, 5],
      label: { th: 'คู่ศัตรู (2-5)', en: 'Friction Pair (2-5)', zh: '分歧星对 (2-5)' },
      desc: {
        th: 'ความรู้สึกอ่อนไหวสวนทางกรอบเหตุผลหรือผู้ใหญ่',
        en: 'sensitive feelings pull against strict rules or elders',
        zh: '内心情绪顾虑容易与制度或长辈要求产生拉扯'
      }
    },
    {
      pair: ['mercury', 'rahu'],
      nums: [4, 8],
      label: { th: 'คู่ศัตรู (4-8)', en: 'Friction Pair (4-8)', zh: '冲克星对 (4-8)' },
      desc: {
        th: 'ระวังคำพูดคลาดเคลื่อน สัญญา เอกสาร หรือข่าวลือ',
        en: 'guard against mixed signals, fine-print slips, or rumor',
        zh: '留意信息失真、合同条款漏洞与无谓口舌'
      }
    },
    {
      pair: ['venus', 'saturn'],
      nums: [6, 7],
      label: { th: 'คู่ศัตรู (6-7)', en: 'Friction Pair (6-7)', zh: '冲克星对 (6-7)' },
      desc: {
        th: 'ความสุขและเงินตึงมือชั่วคราว ต้องวางขอบเขตใจเย็น',
        en: 'affection or cash flow feels tight; patience unlocks relief',
        zh: '情感与财务略显紧绷压抑，宜设边界慢慢疏通'
      }
    }
  ]),
  element: Object.freeze([
    {
      pair: ['sun', 'saturn'],
      nums: [1, 7],
      elem: 'fire',
      label: { th: 'คู่ธาตุไฟ (1-7)', en: 'Fire Pair (1-7)', zh: '火象同气 (1-7)' },
      desc: {
        th: 'ไฟนิ่งอึดระยะยาว คุมอำนาจและความรับผิดชอบหนัก',
        en: 'enduring fire carries heavy leadership over distance',
        zh: '火气沉稳持久，扛得住长线重任'
      }
    },
    {
      pair: ['moon', 'jupiter'],
      nums: [2, 5],
      elem: 'earth',
      label: { th: 'คู่ธาตุดิน (2-5)', en: 'Earth Pair (2-5)', zh: '土象同气 (2-5)' },
      desc: {
        th: 'ความใส่ใจบวกความรู้ช่วยปั้นรากฐานมั่นคง',
        en: 'care paired with sound knowledge builds lasting base',
        zh: '细腻关照结合稳健学识，能筑牢实际根基'
      }
    },
    {
      pair: ['mars', 'rahu'],
      nums: [3, 8],
      elem: 'air',
      label: { th: 'คู่ธาตุลม (3-8)', en: 'Air Pair (3-8)', zh: '风象同气 (3-8)' },
      desc: {
        th: 'จังหวะขยับไว พลิกแพลงและเปลี่ยนเกมฉับพลัน',
        en: 'swift wind favors rapid pivots and sharp adaptation',
        zh: '风势迅疾敏锐，利快速调整策略与打破僵局'
      }
    },
    {
      pair: ['mercury', 'venus'],
      nums: [4, 6],
      elem: 'water',
      label: { th: 'คู่ธาตุน้ำ (4-6)', en: 'Water Pair (4-6)', zh: '水象同气 (4-6)' },
      desc: {
        th: 'วาจานุ่มนวลช่วยเชื่อมมิตรภาพและการเงินไหลลื่น',
        en: 'gentle diplomacy eases trust and steady cash flow',
        zh: '言语温润圆融，能顺水推舟促成合作与进账'
      }
    }
  ]),
  somphon: Object.freeze([
    {
      pair: ['sun', 'venus'],
      nums: [1, 6],
      label: { th: 'คู่สมพล (1-6)', en: 'Synergy Pair (1-6)', zh: '等力合旺 (1-6)' },
      desc: {
        th: 'กำลัง 27 เกียรติยศและความน่าเชื่อถือหนุนรายได้',
        en: 'power 27: credibility and charm reinforce material reward',
        zh: '星力合二十七，声望与亲和力直接转化为收益'
      }
    },
    {
      pair: ['moon', 'rahu'],
      nums: [2, 8],
      label: { th: 'คู่สมพล (2-8)', en: 'Synergy Pair (2-8)', zh: '等力合旺 (2-8)' },
      desc: {
        th: 'กำลัง 27 ไหวพริบจับจังหวะและผลประโยชน์นอกกรอบ',
        en: 'power 27: sharp intuition catches non-obvious openings',
        zh: '星力合二十七，敏锐直觉能捕捉意料之外的契机'
      }
    },
    {
      pair: ['mars', 'jupiter'],
      nums: [3, 5],
      label: { th: 'คู่สมพล (3-5)', en: 'Synergy Pair (3-5)', zh: '等力合旺 (3-5)' },
      desc: {
        th: 'กำลัง 27 กล้าลงมือโดยมีหลักการและแผนคุ้มเกม',
        en: 'power 27: courageous action guided by sound strategy',
        zh: '星力合二十七，有谋略托底的果敢行动最易成事'
      }
    },
    {
      pair: ['mercury', 'saturn'],
      nums: [4, 7],
      label: { th: 'คู่สมพล (4-7)', en: 'Synergy Pair (4-7)', zh: '等力合旺 (4-7)' },
      desc: {
        th: 'กำลัง 27 วางแผนละเอียด อดทนตรวจสอบจนจบดีล',
        en: 'power 27: disciplined analysis and grit finish complex work',
        zh: '星力合二十七，缜密核算配足耐力能稳稳收官'
      }
    }
  ])
});

export const ELEMENT_POLARITY = Object.freeze({
  fire: 'active',
  air: 'active',
  water: 'passive',
  earth: 'passive'
});

export const ZODIAC_MODALITY = Object.freeze({
  aries: 'cardinal',
  cancer: 'cardinal',
  libra: 'cardinal',
  capricorn: 'cardinal',
  taurus: 'fixed',
  leo: 'fixed',
  scorpio: 'fixed',
  aquarius: 'fixed',
  gemini: 'mutable',
  virgo: 'mutable',
  sagittarius: 'mutable',
  pisces: 'mutable'
});

const SUIT_FALLBACK_ELEMENT = Object.freeze({
  Wands: 'fire',
  Cups: 'water',
  Swords: 'air',
  Pentacles: 'earth'
});

/**
 * Exact 36 Golden Dawn Decans keyed by `${zodiac}_${decan}`, matching tropical zodiac cusps in satiBrain.js.
 */
const DECAN_RAW = [
  ['aries_1', 'Wands_Two', 'mars', [3, 21, 3, 30], '21-30 มี.ค.', 'Mar 21-30', '3月21-30日', 'แรงริเริ่มกล้าครองเกม แต่ต้องเลือกทิศให้ขาดก่อนก้าว', 'Bold initiative demands picking one clear direction first', '果断占先机，须先定单一主轴再推进'],
  ['aries_2', 'Wands_Three', 'sun', [3, 31, 4, 9], '31 มี.ค.-9 เม.ย.', 'Mar 31-Apr 9', '3月31-4月9日', 'พลังขยายตัวเปิดตลาดและคู่ค้าระยะไกลชัดเจน', 'Solar expansion widens reach and distant partnerships', '阳光势能拉开视野，利跨界协作与外拓'],
  ['aries_3', 'Wands_Four', 'venus', [4, 10, 4, 19], '10-19 เม.ย.', 'Apr 10-19', '4月10-19日', 'งานลงตัวเกิดความยินดีร่วมกันเป็นฐานก้าวต่อไป', 'Warm milestone harmony anchors your next stage', '阶段成果落地欢庆，顺势筑稳下一步'],

  ['taurus_1', 'Pentacles_Five', 'mercury', [4, 20, 4, 29], '20-29 เม.ย.', 'Apr 20-29', '4月20-29日', 'คิดกังวลเรื่องขาดแคลนจนมองข้ามความช่วยเหลือใกล้ตัว', 'Scarcity worry hides practical support waiting beside you', '切莫因紧绷焦虑而忽略身边可借之力'],
  ['taurus_2', 'Pentacles_Six', 'moon', [4, 30, 5, 10], '30 เม.ย.-10 พ.ค.', 'Apr 30-May 10', '4月30-5月10日', 'กระแสรับ-จ่ายหมุนสมดุลเมื่อแบ่งปันอย่างมีขอบเขต', 'Resource flow balances through fair, measured exchange', '收支在有分寸的互助与兑现中重回平衡'],
  ['taurus_3', 'Pentacles_Seven', 'saturn', [5, 11, 5, 20], '11-20 พ.ค.', 'May 11-20', '5月11-20日', 'ผลโตช้าตามจังหวะเสาร์ ต้องตรวจจุดคุ้มทุนแล้วปรับวิธี', 'Slow Saturnian growth calls for trimming low-yield effort', '土星慢工检验成效，须盘点投入并微调方法'],

  ['gemini_1', 'Swords_Eight', 'jupiter', [5, 21, 5, 31], '21-31 พ.ค.', 'May 21-31', '5月21-31日', 'เห็นตัวเลือกกว้างเกินไปจนเผลอสร้างกรอบจำกัดตัวเอง', 'Too many angles breed self-imposed paralysis over facts', '想法太多反而困住自己，拆掉预设即可破局'],
  ['gemini_2', 'Swords_Nine', 'mars', [6, 1, 6, 10], '1-10 มิ.ย.', 'Jun 1-10', '6月1-10日', 'ความกลัวปรุงแต่งเกินจริงจนกัดใจยามเงียบ ต้องแยกข้อเท็จจริง', 'Sharp mental overdrive magnifies fear; anchor in cold facts', '思绪焦灼放大担忧，回到客观事实即可降温'],
  ['gemini_3', 'Swords_Ten', 'sun', [6, 11, 6, 20], '11-20 มิ.ย.', 'Jun 11-20', '6月11-20日', 'จบบทความคิดเก่าแบบเห็นความจริงสว่างชัดเจนเพื่อเริ่มใหม่', 'Harsh illusion ends completely so fresh clarity dawns', '旧执念彻底清零，反而迎来破晓般的清醒'],

  ['cancer_1', 'Cups_Two', 'venus', [6, 21, 7, 1], '21 มิ.ย.-1 ก.ค.', 'Jun 21-Jul 1', '6月21-7月1日', 'ศุกร์ในกรกฎสร้างความเข้าใจจริงใจและดีลที่สมดุลใจ', 'Sincere mutual attraction heals distance into honest bond', '真诚共鸣拉近距离，彼此心意与条件对等'],
  ['cancer_2', 'Cups_Three', 'mercury', [7, 2, 7, 11], '2-11 ก.ค.', 'Jul 2-11', '7月2-11日', 'คำพูดและมิตรภาพหมุนพาข่าวดีและความร่วมมือสบายใจ', 'Warm conversation with allies opens joyful collaboration', '朋友与圈层互通喜讯，氛围轻松而助力多'],
  ['cancer_3', 'Cups_Four', 'moon', [7, 12, 7, 22], '12-22 ก.ค.', 'Jul 12-22', '7月12-22日', 'อารมณ์นิ่งเฉยหรือเบื่อซ้ำจนมองไม่เห็นโอกาสที่ยื่นมา', 'Moody saturation blinds you to a genuine new opening nearby', '情绪倦怠遮蔽视线，其实新机会已在手边'],

  ['leo_1', 'Wands_Five', 'saturn', [7, 23, 8, 1], '23 ก.ค.-1 ส.ค.', 'Jul 23-Aug 1', '7月23-8月1日', 'แรงเสียดทานทดสอบความนิ่ง ต้องแยกเกมแข่งจริงออกจากดราม่า', 'Friction tests composure; organize rules before spending heat', '摩擦与竞争考验定力，先立规则少耗口舌'],
  ['leo_2', 'Wands_Six', 'jupiter', [8, 2, 8, 12], '2-12 ส.ค.', 'Aug 2-12', '8月2-12日', 'ผลงานเข้าตาผู้ใหญ่และคนหมู่มาก ได้แรงส่งต่อทันที', 'Visible recognition rewards effort; ride momentum wisely', '实力获众人与长辈认可，顺势巩固胜果'],
  ['leo_3', 'Wands_Seven', 'mars', [8, 13, 8, 22], '13-22 ส.ค.', 'Aug 13-22', '8月13-22日', 'ยืนหยัดสู้รักษาจุดยืนเหนือแรงกดดันด้วยความกล้าหาญ', 'Hold higher ground calmly rather than yielding to loud noise', '守住自身高地与原则，不因外界施压退让'],

  ['virgo_1', 'Pentacles_Eight', 'sun', [8, 23, 9, 1], '23 ส.ค.-1 ก.ย.', 'Aug 23-Sep 1', '8月23-9月1日', 'เก็บงานละเอียดสม่ำเสมอเปลี่ยนทักษะเป็นผลงานคุณภาพชัด', 'Steady craftsmanship turns daily repetition into real value', '沉心打磨专业细节，功夫自然兑现成口碑'],
  ['virgo_2', 'Pentacles_Nine', 'venus', [9, 2, 9, 11], '2-11 ก.ย.', 'Sep 2-11', '9月2-11日', 'ผลพวงวินัยสร้างความมั่นคงพึ่งตัวเองได้และมีรสนิยม', 'Disciplined self-reliance yields comfortable, earned poise', '自律耕耘换来独立富足与从容底气'],
  ['virgo_3', 'Pentacles_Ten', 'mercury', [9, 12, 9, 22], '12-22 ก.ย.', 'Sep 12-22', '9月12-22日', 'วางระบบทรัพย์สินและเครือข่ายให้มั่งคั่งส่งต่อได้ระยะยาว', 'Structured planning locks in durable wealth and backing', '系统化统筹资源，建立长远稳固的资产盘'],

  ['libra_1', 'Swords_Two', 'moon', [9, 23, 10, 2], '23 ก.ย.-2 ต.ค.', 'Sep 23-Oct 2', '9月23-10月2日', 'อารมณ์ลังเลชั่งใจสองฝั่งทำให้พักรบชั่วคราวแต่ยังไม่จบปม', 'Guarded peace pauses conflict yet leaves the real choice unmade', '情绪与顾虑互相拉锯，暂时的平衡仍需拍板'],
  ['libra_2', 'Swords_Three', 'saturn', [10, 3, 10, 12], '3-12 ต.ค.', 'Oct 3-12', '10月3-12日', 'ความจริงเย็นชาจากเสาร์ตัดภาพลวงตาเพื่อให้ยอมรับและรักษาแผล', 'Stark Saturnian truth cuts illusion so clean healing begins', '冷峻现实戳破幻想，看清痛点反而才能止损'],
  ['libra_3', 'Swords_Four', 'jupiter', [10, 13, 10, 22], '13-22 ต.ค.', 'Oct 13-22', '10月13-22日', 'ถอยพักสมองอย่างมีสติช่วยให้มุมมองกว้างขึ้นก่อนตัดสินใจ', 'Deliberate truce restores perspective before the next move', '有意识地停下来休整，思路自然会重新拉开'],

  ['scorpio_1', 'Cups_Five', 'mars', [10, 23, 11, 1], '23 ต.ค.-1 พ.ย.', 'Oct 23-Nov 1', '10月23-11月1日', 'เสียดายสิ่งที่หกหล่นจนเกือบลืมทรัพยากรที่ยังตั้งอยู่ข้างหลัง', 'Grief over spilled hopes hides two standing cups still intact', '莫只顾懊恼失去的部分，转身仍有可守的底牌'],
  ['scorpio_2', 'Cups_Six', 'sun', [11, 2, 11, 11], '2-11 พ.ย.', 'Nov 2-11', '11月2-11日', 'ความทรงจำหรือคนคุ้นเคยวนกลับมาเตือนถึงความจริงใจดั้งเดิม', 'Warm nostalgia or past ties resurface to ground present intent', '旧情怀或熟人重现，照见初心却也须看清当下'],
  ['scorpio_3', 'Cups_Seven', 'venus', [11, 12, 11, 21], '12-21 พ.ย.', 'Nov 12-21', '11月12-21日', 'ภาพลวงตาเย้ายวนหลายทาง ต้องตัดตัวเลือกฟุ้งเพื่อจับของจริง', 'Seductive illusions scatter focus; pick one grounded option', '诱人幻象太多易分散心力，选定唯一可行项'],

  ['sagittarius_1', 'Wands_Eight', 'mercury', [11, 22, 12, 1], '22 พ.ย.-1 ธ.ค.', 'Nov 22-Dec 1', '11月22-12月1日', 'ข่าวสารและเหตุการณ์พุ่งไวมาก ต้องตอบสนองฉับไวแม่นยำ', 'Rapid messages and swift timing reward quick, clean replies', '讯息与进展加速落到面前，宜果断精准回应'],
  ['sagittarius_2', 'Wands_Nine', 'moon', [12, 2, 12, 11], '2-11 ธ.ค.', 'Dec 2-11', '12月2-11日', 'ล้าและระวังตัวจากแผลเก่า แต่กำลังสำรองยังพอพาข้ามเส้นชัย', 'Weary vigilance lingers near the finish; stamina still holds', '虽带戒备与疲惫，守住最后防线即可过关'],
  ['sagittarius_3', 'Wands_Ten', 'saturn', [12, 12, 12, 21], '12-21 ธ.ค.', 'Dec 12-21', '12月12-21日', 'แบกภาระเสาร์เกินกำลัง ต้องวางบางส่วนลงก่อนไฟมอด', 'Heavy duty exceeds one pair of shoulders; delegate to survive', '责任压身过重，及时卸下冗余才能保住余力'],

  ['capricorn_1', 'Pentacles_Two', 'jupiter', [12, 22, 12, 31], '22-31 ธ.ค.', 'Dec 22-31', '12月22-31日', 'หมุนจัดสมดุลงาน-เงินสองทางให้คล่องตัวท่ามกลางความเปลี่ยนแปลง', 'Juggle shifting priorities smoothly without dropping core rhythm', '在变化中灵活调度双线事务，稳住收支节奏'],
  ['capricorn_2', 'Pentacles_Three', 'mars', [1, 1, 1, 10], '1-10 ม.ค.', 'Jan 1-10', '1月1-10日', 'ลงมือร่วมกับทีมมืออาชีพปั้นงานจริงให้ได้มาตรฐานสูง', 'Active teamwork and skilled execution elevate tangible craft', '与专业团队协同落地，把标准稳稳做高'],
  ['capricorn_3', 'Pentacles_Four', 'sun', [1, 11, 1, 19], '11-19 ม.ค.', 'Jan 11-19', '1月11-19日', 'รักษาฐานมั่นคงได้ดี แต่อย่ากอดแน่นจนปิดโอกาสเติบโต', 'Protect core security without clinging too tightly to grow', '守成稳妥，只是别攥太紧而错失扩张契机'],

  ['aquarius_1', 'Swords_Five', 'venus', [1, 20, 1, 29], '20-29 ม.ค.', 'Jan 20-29', '1月20-29日', 'ชนะโต้เถียงแต่เสียความไว้ใจ ให้เลือกรักษาผลลัพธ์ระยะยาว', 'Empty verbal wins cost goodwill; guard long-term leverage', '赢了口舌却伤了人心，盯紧长远利益更重要'],
  ['aquarius_2', 'Swords_Six', 'mercury', [1, 30, 2, 8], '30 ม.ค.-8 ก.พ.', 'Jan 30-Feb 8', '1月30-2月8日', 'พาตัวเองออกจากคลื่นปั่นป่วนสู่ฝั่งที่สงบกว่าด้วยเหตุผล', 'Reasoned transition steers away from turbulence to calmer ground', '以理性把重心迁离内耗区，驶向平稳水域'],
  ['aquarius_3', 'Swords_Seven', 'moon', [2, 9, 2, 18], '9-18 ก.พ.', 'Feb 9-18', '2月9-18日', 'ระวังทางลัดหรือข้อมูลไม่ครบ ต้องเช็กความโปร่งใสเป็นหลักฐาน', 'Unchecked shortcuts risk backlash; verify terms transparently', '忌走灰色捷径，关键细节务必白纸黑字核清'],

  ['pisces_1', 'Cups_Eight', 'saturn', [2, 19, 2, 29], '19-29 ก.พ.', 'Feb 19-29', '2月19-29日', 'ยอมวางสิ่งที่อิ่มตัวแต่ไร้ความหมาย เพื่อเดินหาความจริงใจกว่า', 'Maturely walk away from empty comfort toward deeper purpose', '清醒告别耗神却无意义的现状，轻装寻真义'],
  ['pisces_2', 'Cups_Nine', 'jupiter', [3, 1, 3, 10], '1-10 มี.ค.', 'Mar 1-10', '3月1-10日', 'พฤหัสในมีนให้ความพึงพอใจและผลลัพธ์อิ่มใจเกินคาด', 'Generous fulfillment lands when gratitude stays grounded', '愿望得偿且心境舒展，珍惜成果并守稳本心'],
  ['pisces_3', 'Cups_Ten', 'mars', [3, 11, 3, 20], '11-20 มี.ค.', 'Mar 11-20', '3月11-20日', 'ความสุขลงตัวระดับครอบครัวและทีมงานระยะยาว', 'Full emotional peace aligns family, circle, and shared future', '情感与团体归属圆满落定，共赴长远安稳']
];

export const DECAN_36_METADATA = Object.freeze(
  Object.fromEntries(
    DECAN_RAW.map(([key, uid, planet, range, thWin, enWin, zhWin, thNuance, enNuance, zhNuance]) => {
      const [zodiac, decanStr] = key.split('_');
      return [
        key,
        Object.freeze({
          key,
          uid,
          planet,
          zodiac,
          decan: Number(decanStr),
          modality: ZODIAC_MODALITY[zodiac],
          range,
          dateWindow: { th: thWin, en: enWin, zh: zhWin },
          nuance: { th: thNuance, en: enNuance, zh: zhNuance }
        })
      ];
    })
  )
);

export const DOMAIN_THAKSA_TARGETS = Object.freeze({
  work: Object.freeze({
    annualRoles: ['เดช', 'อุตสาหะ', 'มนตรี'],
    natalRoles: ['เดช', 'อุตสาหะ'],
    specialPlanets: [],
    kalakiniTrigger: 'friction_or_reputation'
  }),
  money: Object.freeze({
    annualRoles: ['มูละ', 'ศรี', 'กาลกิณี'],
    natalRoles: ['มูละ', 'ศรี'],
    specialPlanets: [],
    kalakiniTrigger: 'always_guard'
  }),
  love: Object.freeze({
    annualRoles: ['บริวาร', 'ศรี', 'กาลกิณี'],
    natalRoles: ['บริวาร', 'ศรี'],
    specialPlanets: [],
    kalakiniTrigger: 'relationship_friction'
  }),
  study: Object.freeze({
    annualRoles: ['เดช', 'มนตรี', 'อุตสาหะ'],
    natalRoles: ['เดช', 'มนตรี'],
    specialPlanets: ['mercury', 'jupiter'],
    kalakiniTrigger: 'friction_only'
  }),
  health: Object.freeze({
    annualRoles: ['อายุ', 'กาลกิณี', 'มนตรี'],
    natalRoles: ['อายุ', 'กาลกิณี'],
    specialPlanets: [],
    kalakiniTrigger: 'always_guard'
  }),
  family: Object.freeze({
    annualRoles: ['บริวาร', 'มนตรี', 'มูละ'],
    natalRoles: ['บริวาร', 'มนตรี'],
    specialPlanets: [],
    kalakiniTrigger: 'friction_only'
  }),
  property: Object.freeze({
    annualRoles: ['มูละ', 'ศรี', 'เดช'],
    natalRoles: ['มูละ', 'มนตรี'],
    specialPlanets: [],
    kalakiniTrigger: 'friction_only'
  }),
  self: Object.freeze({
    annualRoles: ['อายุ', 'ศรี', 'กาลกิณี'],
    natalRoles: ['อายุ', 'เดช'],
    specialPlanets: [],
    kalakiniTrigger: 'friction_or_reputation'
  }),
  general: Object.freeze({
    annualRoles: ['ศรี', 'เดช', 'กาลกิณี'],
    natalRoles: ['ศรี', 'เดช'],
    specialPlanets: [],
    kalakiniTrigger: 'friction_only'
  })
});

const BKK_OFFSET_MS = 7 * 3600 * 1000;

/**
 * Resolve Asia/Bangkok (UTC+7) calendar components from a Date, timestamp, or ISO string.
 * Preserves literal `YYYY-MM-DD` date strings without TZ shifts while shifting instant timestamps to UTC+7.
 */
export function getBangkokCalendarParts(input = new Date()) {
  const buildFromYmd = (year, month, day, hour = 12, minute = 0) => {
    const utcMiddayDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return {
      year,
      month,
      day,
      dow: utcMiddayDate.getUTCDay(),
      hour,
      minute,
      isoDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      utcMiddayDate
    };
  };

  if (typeof input === 'string') {
    const trimmed = input.trim();
    const ymd = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) {
      const y = Number(ymd[1]);
      const m = Number(ymd[2]);
      const d = Number(ymd[3]);
      const check = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      if (check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d) {
        return buildFromYmd(y, m, d, 12, 0);
      }
    }
  }

  const parsed = input instanceof Date ? input : (input == null || input === '' ? new Date() : new Date(input));
  const instant = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const bkk = new Date(instant.getTime() + BKK_OFFSET_MS);
  return buildFromYmd(
    bkk.getUTCFullYear(),
    bkk.getUTCMonth() + 1,
    bkk.getUTCDate(),
    bkk.getUTCHours(),
    bkk.getUTCMinutes()
  );
}

function clipText(str, maxLen) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 3)).trimEnd()}...`;
}

function clipWordSafe(str, maxLen, lang = 'th') {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLen) return clean;
  const budget = Math.max(1, maxLen - 3);
  const head = clean.slice(0, budget);
  if (lang === 'th' && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      const segs = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(clean)];
      let end = 0;
      for (const seg of segs) {
        if (seg.index + seg.segment.length <= budget) end = seg.index + seg.segment.length;
        else break;
      }
      if (end >= Math.floor(budget * 0.55)) {
        return `${clean.slice(0, end).trimEnd()}...`;
      }
    } catch {
      // Fall back to space/slice clipping
    }
  }
  const lastSpace = head.lastIndexOf(' ');
  if (lastSpace >= Math.floor(budget * 0.55)) {
    return `${head.slice(0, lastSpace).trimEnd()}...`;
  }
  return `${head.trimEnd()}...`;
}

function getCardShort(card, target) {
  return getLocalizedCardShortName(card, target) || card?.name || card?.uid || '';
}

function resolveTarotUidEarly(card) {
  if (!card || typeof card !== 'object') return '';
  if (card.uid) return String(card.uid).trim();
  const name = String(card.name || card.en || '').trim();
  if (name) {
    const mIdx = [
      'The Fool', 'The Magician', 'The High Priestess', 'The Empress', 'The Emperor',
      'The Hierophant', 'The Lovers', 'The Chariot', 'Strength', 'The Hermit',
      'Wheel of Fortune', 'Justice', 'The Hanged Man', 'Death', 'Temperance',
      'The Devil', 'The Tower', 'The Star', 'The Moon', 'The Sun', 'Judgement', 'The World'
    ].findIndex((en) => en.toLowerCase() === name.toLowerCase());
    if (mIdx >= 0) return `M_${mIdx}`;
    const mm = name.match(/^([A-Za-z]+)\s+of\s+(Wands|Cups|Swords|Pentacles)$/i);
    if (mm) {
      const rankCap = mm[1][0].toUpperCase() + mm[1].slice(1).toLowerCase();
      const suitCap = mm[2][0].toUpperCase() + mm[2].slice(1).toLowerCase();
      return `${suitCap}_${rankCap}`;
    }
  }
  if (Number.isInteger(card.id) && card.id >= 0 && card.id <= 21) {
    return `M_${card.id}`;
  }
  return '';
}

function getCardGd(card) {
  if (!card) return null;
  if (card.gd && card.gd.gdElement) return card.gd;
  const uid = resolveTarotUidEarly(card);
  return resolveCardGoldenDawn(uid ? { ...card, uid } : card);
}

function resolveCardRank(card) {
  const uid = resolveTarotUidEarly(card);
  if (uid.includes('_') && !uid.startsWith('M_')) {
    return uid.slice(uid.indexOf('_') + 1);
  }
  const name = String(card?.name || '');
  const m = name.match(/^([A-Za-z]+)\s+of\s+/);
  return m ? m[1] : '';
}

const WARN_TAROT_UIDS = new Set([
  'M_12', 'M_13', 'M_15', 'M_16', 'M_18',
  'Swords_Two', 'Swords_Three', 'Swords_Five', 'Swords_Seven', 'Swords_Eight', 'Swords_Nine', 'Swords_Ten',
  'Wands_Five', 'Wands_Seven', 'Wands_Ten',
  'Cups_Five', 'Cups_Seven',
  'Pentacles_Five', 'Pentacles_Seven'
]);
const GOOD_TAROT_UIDS = new Set([
  'M_1', 'M_3', 'M_4', 'M_7', 'M_8', 'M_10', 'M_14', 'M_17', 'M_19', 'M_21',
  'Wands_Ace', 'Wands_Three', 'Wands_Four', 'Wands_Six', 'Wands_Queen', 'Wands_King',
  'Cups_Ace', 'Cups_Two', 'Cups_Three', 'Cups_Six', 'Cups_Nine', 'Cups_Ten', 'Cups_Queen', 'Cups_King',
  'Swords_Ace', 'Swords_Queen', 'Swords_King',
  'Pentacles_Ace', 'Pentacles_Three', 'Pentacles_Six', 'Pentacles_Eight', 'Pentacles_Nine', 'Pentacles_Ten', 'Pentacles_Queen', 'Pentacles_King'
]);

function resolveCardTone(card) {
  if (card?.tone === 'good' || card?.tone === 'warn' || card?.tone === 'neutral') return card.tone;
  const uid = resolveTarotUidEarly(card);
  if (uid) {
    if (WARN_TAROT_UIDS.has(uid)) return 'warn';
    if (GOOD_TAROT_UIDS.has(uid)) return 'good';
  }
  const n = String(card?.name || '');
  if (/(The Devil|The Tower|The Moon|The Hanged Man|Death|Two of Swords|Three of Swords|Five of|Seven of|Eight of Swords|Nine of Swords|Ten of Swords|Ten of Wands)/.test(n)) {
    return 'warn';
  }
  if (/(The Sun|The Star|The World|The Magician|The Chariot|Wheel of Fortune|Ace of|Three of Pentacles|Six of Wands|Nine of Pentacles|Ten of Cups|Ten of Pentacles|King of|Queen of)/.test(n)) {
    return 'good';
  }
  return 'neutral';
}

function getEffectivePolarity(card) {
  const tone = resolveCardTone(card);
  if (tone === 'warn') return 'caution';
  if (tone === 'good') return (card?.reversed || card?.isReversed) ? 'balanced' : 'favorable';
  return 'balanced';
}

/**
 * Normalize English planet key, Thai planet/day string, digit 1..8, or Thaksa house object to `'sun'..'rahu'`.
 */
export function normalizeThaiPlanetKey(input) {
  if (input == null) return null;
  if (typeof input === 'object') {
    return normalizeThaiPlanetKey(input.planet || input.dayKey || input.dayName || input.num || null);
  }
  if (typeof input === 'number' && NUMBER_TO_PLANET[input]) {
    return NUMBER_TO_PLANET[input];
  }
  const raw = String(input).trim();
  if (!raw) return null;
  const low = raw.toLowerCase();
  if (THAI_PLANET_NUMBERS[low]) return low;
  if (/^[1-8]$/.test(raw)) return NUMBER_TO_PLANET[Number(raw)];
  if (/พุธ\s*\(?\s*กลางคืน|wednesday\s*night|\brahu\b|ราหู/i.test(raw)) return 'rahu';
  if (THAI_TEXT_TO_PLANET[raw]) return THAI_TEXT_TO_PLANET[raw];
  const noPrefix = raw.replace(/^(?:ดาว|วัน|พระ)+/, '').replace(/[()]/g, '').replace(/\s+/g, '').trim();
  return THAI_TEXT_TO_PLANET[noPrefix] || null;
}

/**
 * Resolve canonical Golden Dawn element (`'fire' | 'water' | 'air' | 'earth'`) for any of the 78 cards including Majors.
 */
export function resolveCardElement(card) {
  if (!card) return null;
  const gd = getCardGd(card);
  if (gd?.gdElement && ELEMENT_POLARITY[gd.gdElement]) return gd.gdElement;
  if (card?.suit && SUIT_FALLBACK_ELEMENT[card.suit]) return SUIT_FALLBACK_ELEMENT[card.suit];
  return null;
}

/**
 * Classify positional Golden Dawn elemental interaction between two adjacent elements.
 */
export function classifyElementPair(elemA, elemB) {
  const a = String(elemA || '').toLowerCase();
  const b = String(elemB || '').toLowerCase();
  if (!ELEMENT_POLARITY[a] || !ELEMENT_POLARITY[b]) {
    return { relation: 'neutral', weight: 0, polarityMatch: false };
  }
  if (a === b) {
    return { relation: 'identical', weight: 2, polarityMatch: true };
  }
  if ((a === 'fire' && b === 'air') || (a === 'air' && b === 'fire') || (a === 'water' && b === 'earth') || (a === 'earth' && b === 'water')) {
    return { relation: 'friendly', weight: 1, polarityMatch: true };
  }
  if ((a === 'fire' && b === 'water') || (a === 'water' && b === 'fire') || (a === 'air' && b === 'earth') || (a === 'earth' && b === 'air')) {
    return { relation: 'contrary', weight: -1, polarityMatch: false };
  }
  return { relation: 'neutral', weight: 0, polarityMatch: false };
}

function buildCourtSubElementNote(card, gd, target) {
  if (!gd || gd.category !== 'court' || !gd.subElement) return null;
  const parts = String(gd.subElement).toLowerCase().split(/\s+of\s+/);
  if (parts.length !== 2) return null;
  const cls = classifyElementPair(parts[0], parts[1]);
  const short = getCardShort(card, target);
  return {
    cardUid: card.uid,
    cardName: card.name,
    shortName: short,
    subElement: gd.subElement,
    internalRelation: cls.relation
  };
}

function resolvePairTextTag(elems, pairs, target) {
  const hasFire = elems.includes('fire');
  const hasAir = elems.includes('air');
  const hasWater = elems.includes('water');
  const hasEarth = elems.includes('earth');
  const hasContrary = pairs.some((p) => p.relation === 'contrary');
  const hasFriendly = pairs.some((p) => p.relation === 'friendly');
  const hasIdentical = pairs.some((p) => p.relation === 'identical');

  if (hasFire && hasAir && !hasWater && !hasEarth) {
    return {
      key: 'fire_air',
      th: 'ไฟ+ลมเสริมแรงไว (คิดชัดบวกลุยเร็ว แต่เช็กดีเทลไม่ให้รีบเกิน)',
      en: 'Fire + Air active support (sharp clarity fuels swift drive; verify details)',
      zh: '火风相生（思维与行动力共振加速，防求快漏细节）'
    }[target];
  }
  if (hasWater && hasEarth && !hasFire && !hasAir) {
    return {
      key: 'water_earth',
      th: 'น้ำ+ดินหนุนมั่นคง (ความตั้งใจจริงค่อยๆ ปั้นเป็นผลจับต้องได้)',
      en: 'Water + Earth grounded support (sincere care builds real lasting stability)',
      zh: '水土相融（沉稳心意正一点点沉淀为真实成果）'
    }[target];
  }
  const hasFireWaterClash = pairs.some(
    (p) => (p.elemA === 'fire' && p.elemB === 'water') || (p.elemA === 'water' && p.elemB === 'fire')
  ) || (hasFire && hasWater && !hasAir && !hasEarth);
  if (hasFireWaterClash) {
    return {
      key: 'fire_water',
      th: 'ไฟปะทะน้ำติดกัน (แรงอยากลุยกับความรู้สึกค้างใจดึงกันอยู่)',
      en: 'Fire vs Water friction (urgency collides with unsettled feeling)',
      zh: '火水相冲（急于推进与内心顾虑相互拉扯）'
    }[target];
  }
  const hasAirEarthClash = pairs.some(
    (p) => (p.elemA === 'air' && p.elemB === 'earth') || (p.elemA === 'earth' && p.elemB === 'air')
  ) || (hasAir && hasEarth && !hasFire && !hasWater);
  if (hasAirEarthClash) {
    return {
      key: 'air_earth',
      th: 'ลมปะทะดินติดกัน (คิดวิเคราะห์ชนข้อจำกัดและตัวเลขจริง)',
      en: 'Air vs Earth friction (over-analysis meets hard resource limits)',
      zh: '风土相制（思虑方案撞上现实条件与数字约束）'
    }[target];
  }
  if (hasFire && hasAir && hasFriendly) {
    return {
      key: 'fire_air_mixed',
      th: 'ไฟ+ลมเสริมกำลังในจุดติดกัน แต่มีธาตุอื่นคั่นจังหวะให้คุมความเสถียร',
      en: 'Fire + Air boost nearby flow alongside grounding cross-currents',
      zh: '火风相生局势中带牵制元素，须兼顾收放节奏'
    }[target];
  }
  if (hasIdentical && !hasContrary) {
    const identicalPair = pairs.find((p) => p.relation === 'identical');
    const dom = identicalPair?.elemA || elems[0];
    const domLbl = getLocalizedAstroLabel('e', dom, target);
    return {
      key: 'identical',
      th: `ธาตุ${domLbl}ซ้อนกันแรง (พลังแนวเดียวกันขยายชัดทั้งจุดเด่นและจุดตึง)`,
      en: `Identical ${domLbl} amplification (concentrated momentum on one track)`,
      zh: `${domLbl}元素叠加共振（同向能量显著放大）`
    }[target];
  }
  return {
    key: 'balanced',
    th: hasContrary
      ? 'ธาตุสลับขั้วดึงสมดุล (มีทั้งแรงเสริมและแรงเบรก ผลลัพธ์อยู่ที่คุมจังหวะ)'
      : 'กำลังธาตุเชื่อมประสานกันได้ (ไม่มีขั้วทำลายตรงๆ เดินหมากตามแผนได้เลย)',
    en: hasContrary
      ? 'Mixed elemental polarity (support and friction offset; pacing decides)'
      : 'Balanced elemental bridge (elements pass cleanly with deliberate pacing)',
    zh: hasContrary
      ? '元素正反交错（有推力也有牵制，胜负在节奏把控）'
      : '元素流通均衡（无剧烈相冲，按既定计划推进即可）'
  }[target];
}

/**
 * Evaluate Golden Dawn Positional Elemental Dignity (adjacent pairs, triad modulation/cancellation, Major elements, Court sub-elements).
 */
export function analyzePositionalElementalDignity(cards = [], options = {}) {
  const target = normalizeLang(options?.lang);
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  if (!list.length) {
    return {
      pairs: [],
      triads: [],
      dominantRelation: 'neutral',
      activeCount: 0,
      passiveCount: 0,
      hasMajorElements: false,
      centerModulation: null,
      courtSubElements: [],
      legacyTag: '',
      shortSummary: '',
      promptSummary: ''
    };
  }

  const isNatal10 = Boolean(options?.isNatal10) || list.length >= 10;
  const elems = list.map((c) => resolveCardElement(c));
  let activeCount = 0;
  let passiveCount = 0;
  let hasMajorElements = false;
  const courtSubElements = [];

  list.forEach((c, idx) => {
    const el = elems[idx];
    if (ELEMENT_POLARITY[el] === 'active') activeCount += 1;
    else if (ELEMENT_POLARITY[el] === 'passive') passiveCount += 1;
    const gd = getCardGd(c);
    if (gd?.category === 'major' && el) hasMajorElements = true;
    const courtSub = buildCourtSubElementNote(c, gd, target);
    if (courtSub) courtSubElements.push(courtSub);
  });

  const pairIndices = isNatal10 && list.length >= 10
    ? [[0, 1], [2, 0], [0, 4], [3, 0], [0, 5], [5, 6], [6, 9]]
    : list.slice(0, -1).map((_, idx) => [idx, idx + 1]);

  const pairs = pairIndices.map(([aIdx, bIdx]) => {
    const cls = classifyElementPair(elems[aIdx], elems[bIdx]);
    return {
      fromIndex: aIdx,
      toIndex: bIdx,
      elemA: elems[aIdx],
      elemB: elems[bIdx],
      ...cls
    };
  });

  const triadIndices = isNatal10 && list.length >= 10
    ? [[2, 0, 4], [3, 0, 5], [5, 6, 9]]
    : (list.length >= 3 ? list.slice(0, -2).map((_, idx) => [idx, idx + 1, idx + 2]) : []);

  const triads = triadIndices.map(([lIdx, cIdx, rIdx]) => {
    const relL = classifyElementPair(elems[lIdx], elems[cIdx]);
    const relR = classifyElementPair(elems[cIdx], elems[rIdx]);
    const relFlank = classifyElementPair(elems[lIdx], elems[rIdx]);
    let modulation = 'neutral';
    if (relL.weight >= 1 && relR.weight >= 1) modulation = 'doubly_well_dignified';
    else if (relL.weight < 0 && relR.weight < 0) modulation = 'doubly_ill_dignified';
    else if (relFlank.relation === 'contrary' && (relL.weight < 0 || relR.weight < 0 || relL.weight !== relR.weight)) {
      modulation = 'flanking_cancelled';
    } else if ((relL.weight >= 1 && relR.weight < 0) || (relR.weight >= 1 && relL.weight < 0)) {
      modulation = 'mixed_dignity';
    }
    return {
      indices: [lIdx, cIdx, rIdx],
      centerCard: getCardShort(list[cIdx], target),
      centerElement: elems[cIdx],
      leftRelation: relL.relation,
      rightRelation: relR.relation,
      flankRelation: relFlank.relation,
      modulation
    };
  });

  const centerModulation = triads[0]?.modulation || null;
  const relScores = { identical: 0, friendly: 0, contrary: 0, neutral: 0 };
  pairs.forEach((p) => { relScores[p.relation] += 1; });
  let dominantRelation = 'neutral';
  if (relScores.contrary > 0 && relScores.contrary >= relScores.friendly + relScores.identical) dominantRelation = 'contrary';
  else if (relScores.identical > 0 && relScores.identical >= relScores.friendly) dominantRelation = 'identical';
  else if (relScores.friendly > 0) dominantRelation = 'friendly';

  const legacyTag = resolvePairTextTag(elems.filter(Boolean), pairs, target);
  const modSuffix = (() => {
    if (!centerModulation || list.length < 3) return '';
    const cName = triads[0].centerCard;
    if (centerModulation === 'doubly_well_dignified') {
      return target === 'en'
        ? ` Center ${cName} is well-dignified on both sides.`
        : target === 'zh'
          ? ` 居中${cName}受两侧夹持增旺。`
          : ` ไพ่กลาง ${cName} ถูกหนุนสองฝั่งเต็มกำลัง`;
    }
    if (centerModulation === 'doubly_ill_dignified') {
      return target === 'en'
        ? ` Center ${cName} faces cross-element strain on both flanks.`
        : target === 'zh'
          ? ` 居中${cName}受两侧克制损耗，须先减压。`
          : ` ไพ่กลาง ${cName} โดนธาตุขัดขนาบสองด้าน ต้องคลายแรงตึงก่อน`;
    }
    if (centerModulation === 'flanking_cancelled') {
      return target === 'en'
        ? ` Opposing flanks offset each other, leaving ${cName} as pivot.`
        : target === 'zh'
          ? ` 左右对冲抵消，关键全看中位${cName}。`
          : ` ข้างซ้ายขวาหักล้างกันเอง เหลือ ${cName} เป็นจุดชี้ขาด`;
    }
    return '';
  })();

  const courtTag = courtSubElements.find((cs) => cs.internalRelation === 'contrary');
  const courtNote = courtTag
    ? (target === 'en'
        ? ` (${courtTag.shortName}: ${courtTag.subElement} inner tension)`
        : target === 'zh'
          ? `（${courtTag.shortName}带${courtTag.subElement}内在张力）`
          : ` (${courtTag.shortName}: ${courtTag.subElement} ดึงกันภายใน)`)
    : '';

  const shortSummary = clipText(legacyTag, 135);
  const promptSummary = clipText(`${legacyTag}${modSuffix}${courtNote}`, 300);

  return {
    pairs,
    triads,
    dominantRelation,
    activeCount,
    passiveCount,
    hasMajorElements,
    centerModulation,
    courtSubElements,
    legacyTag,
    shortSummary,
    promptSummary
  };
}

function isValidRefDateInput(refDate) {
  if (refDate == null || refDate === '') return false;
  if (refDate instanceof Date) return !Number.isNaN(refDate.getTime());
  if (typeof refDate === 'string') {
    const t = refDate.trim();
    if (!t) return false;
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
      const [y, m, d] = t.split('-').map(Number);
      const chk = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      return chk.getUTCFullYear() === y && chk.getUTCMonth() === m - 1 && chk.getUTCDate() === d;
    }
    return !Number.isNaN(new Date(t).getTime());
  }
  return !Number.isNaN(new Date(refDate).getTime());
}

function isDateWithinDecanRange(refDate, range) {
  if (!isValidRefDateInput(refDate) || !Array.isArray(range) || range.length !== 4) return false;
  const { month: m, day } = getBangkokCalendarParts(refDate);
  const [sm, sd, em, ed] = range;
  if (sm === em) return m === sm && day >= sd && day <= ed;
  if (sm < em) return (m === sm && day >= sd) || (m === em && day <= ed) || (m > sm && m < em);
  return (m === sm && day >= sd) || (m === em && day <= ed) || m > sm || m < em;
}

/**
 * Compute Golden Dawn 36-Decan timing window, Zodiac Modality pace, and reversal delay nuance.
 */
export function getDecanTimingProfile(card, options = {}) {
  const target = normalizeLang(options?.lang);
  const gd = getCardGd(card);
  const elem = resolveCardElement(card);
  const rank = resolveCardRank(card);
  const zodiac = gd?.zodiac || null;
  const modality = zodiac ? (ZODIAC_MODALITY[zodiac] || null) : null;
  const decanKey = zodiac && gd?.decan ? `${zodiac}_${gd.decan}` : '';
  const decanMeta = decanKey ? DECAN_36_METADATA[decanKey] : null;
  const isDelayedByReversal = Boolean(card?.reversed || card?.isReversed);
  const isCurrentDecanWindow = decanMeta ? isDateWithinDecanRange(options?.referenceDate, decanMeta.range) : false;

  let paceTier = 'medium';
  if (['Ace', 'Two', 'Three'].includes(rank) && (elem === 'fire' || elem === 'air')) {
    paceTier = 'immediate';
  } else if (['Wands_Eight', 'Wands_Knight', 'Swords_Knight'].includes(card?.uid) || /^(Eight of Wands|Knight of Wands|Knight of Swords)/.test(card?.name || '')) {
    paceTier = 'immediate';
  } else if (gd?.category === 'major') {
    paceTier = modality === 'cardinal' ? 'short' : 'conditional';
  } else if (elem === 'earth' || card?.suit === 'Pentacles' || (modality === 'fixed' && elem !== 'fire')) {
    paceTier = 'slow';
  } else if (modality === 'cardinal' || elem === 'fire') {
    paceTier = 'short';
  }

  if (isDelayedByReversal) {
    if (paceTier === 'immediate') paceTier = 'short';
    else if (paceTier === 'short') paceTier = 'medium';
    else if (paceTier === 'medium') paceTier = 'slow';
  }

  const paceTexts = {
    th: {
      immediate: isDelayedByReversal
        ? 'เดิมไวราว 1-3 สัปดาห์ แต่หน้าไพ่กลับหัวหน่วงเป็น 3-5 สัปดาห์จนกว่าจะคลายจุดติดขัด'
        : 'จังหวะไว ช่วง 1-3 สัปดาห์นี้เริ่มเห็นสัญญาณหรือคำตอบชัดแล้ว',
      short: isDelayedByReversal
        ? 'ปกติขยับใน 2-5 สัปดาห์ แต่ติดกลับหัวจึงต้องบวกเวลาจัดการอุปสรรคอีกราว 2-3 สัปดาห์'
        : 'เห็นความคืบหน้าชัดใน 2-6 สัปดาห์ หรือขยับทันทีเมื่อเปิดรอบใหม่',
      medium: isDelayedByReversal
        ? 'จังหวะถูกหน่วงเป็น 2-3 เดือน รอให้ความรู้สึกและเงื่อนไขสุกงอมพร้อมกัน'
        : 'ค่อยๆ ชัดเจนในกรอบ 1-2 เดือนนี้ตามความสม่ำเสมอที่ลงมือ',
      slow: isDelayedByReversal
        ? 'ฐานดิน/เสาร์ใช้เวลาราว 3-5 เดือน และไพ่กลับหัวเตือนให้รีบอุดรอยรั่วก่อนตัวเลขนิ่ง'
        : 'วางฐานและรอผลจริงจับต้องได้ราว 2-4 เดือน',
      conditional: isDelayedByReversal
        ? 'ไพ่ใหญ่กลับหัวชี้ว่าเวลาขยับขึ้นกับจังหวะที่คุณกล้าปลดล็อกจุดค้างภายในราว 1-2 เดือน'
        : 'ไม่ได้ขึ้นกับปฏิทินอย่างเดียว แต่ปลดล็อกภายใน ~1 เดือนนับจากวันที่กล้าขยับจริง'
    },
    en: {
      immediate: isDelayedByReversal
        ? 'normally swift (1-3 weeks), yet reversed friction stretches it to 3-5 weeks until cleared'
        : 'swift movement — early signs or answers tend to arrive within 1 to 3 weeks',
      short: isDelayedByReversal
        ? 'typically 2-6 weeks, delayed by 2-3 extra weeks while a hidden snag clears'
        : 'visible movement inside 2 to 6 weeks as active energy opens',
      medium: isDelayedByReversal
        ? 'paced slowly over 2 to 3 months until internal alignment catches up'
        : 'grows steadily clearer across 1 to 2 months of follow-through',
      slow: isDelayedByReversal
        ? 'slow-release Earth cycle (3-5 months) requiring structural cleanup first'
        : 'takes 2 to 4 months of steady grounding before hard numbers land',
      conditional: isDelayedByReversal
        ? 'delayed 1 to 2 months until an internal block shifts first'
        : 'unlocks within roughly 1 month once you commit to the needed shift'
    },
    zh: {
      immediate: isDelayedByReversal
        ? '原本只需1至3周，因逆位阻滞会拉长到3至5周才见明朗'
        : '节奏较快，约1到3周内就能看见明确信号或回应',
      short: isDelayedByReversal
        ? '常规2至6周可见转折，逆位提醒需再预留2至3周疏通卡点'
        : '约2到6周内推进提速，顺势推进很快看到阶段结果',
      medium: isDelayedByReversal
        ? '节奏放缓到2至3个月，须等条件与心态同步到位'
        : '大约1到2个月内随着持续推进而逐步明朗',
      slow: isDelayedByReversal
        ? '土象沉淀加逆位延后，约需3至5个月把基础与细节补稳'
        : '属慢工积累周期，约需2到4个月才看到扎实的数字或实体成果',
      conditional: isDelayedByReversal
        ? '大牌逆位表示需先解开内在卡点，大约1至2个月才会松动'
        : '不只看日历，通常在你真正做出关键调整后的1个月内就会松动'
    }
  };

  const windowText = paceTexts[target][paceTier];
  const decanDateWindow = decanMeta ? decanMeta.dateWindow[target] : '';
  const decanNuance = decanMeta ? decanMeta.nuance[target] : '';
  const winTag = decanDateWindow
    ? (target === 'en'
        ? ` (Decan window: ${decanDateWindow})`
        : target === 'zh'
          ? `（星象区间：${decanDateWindow}）`
          : ` (ช่วงองศาดาว: ${decanDateWindow})`)
    : '';
  const summary = clipText(`${windowText}${winTag}`, 210);

  return {
    paceTier,
    modality,
    decan: decanMeta?.decan || null,
    decanDateWindow,
    isCurrentDecanWindow,
    isDelayedByReversal,
    decanNuance,
    windowText,
    summary
  };
}

const LENS_COPY = {
  blocked: {
    label: { th: 'พลังถูกกั้น/ติดคอขวด', en: 'Blocked / Bottleneck', zh: '能量受阻 / 卡点' },
    reframe: {
      th: 'แนวโน้มยังมีอยู่แต่ติดด่านเฉพาะจุดให้ต้องเคลียร์ก่อน',
      en: 'the core drive is real, paused at one specific bottleneck',
      zh: '核心趋势仍在，只是被一处具体卡点暂时挡住'
    },
    action: {
      th: 'ระบุคอขวดตรงหน้าแล้วปลดออกทีละข้อแทนการเร่งฝืน',
      en: 'name and clear that single bottleneck instead of forcing speed',
      zh: '先把眼前这一处卡点拆解疏通，再推进速度'
    }
  },
  internalized: {
    label: { th: 'พลังย้อนเข้าด้านใน/เก็บงำ', en: 'Internalized / Inward', zh: '转向内在 / 蓄积' },
    reframe: {
      th: 'เรื่องนี้กำลังทำงานอยู่ข้างในใจหรือยังไม่แสดงออกภายนอกเต็มที่',
      en: 'this energy is working privately inside before showing outside',
      zh: '这股能量正在内心深处发酵消化，暂未完全外显'
    },
    action: {
      th: 'สังเกตความรู้สึกและเหตุผลที่ยังไม่กล้าพูดออกมาก่อนตัดสินใจ',
      en: 'surface what stays unspoken within before acting outward',
      zh: '先诚实整理未说出口的心意与顾虑，再做表态'
    }
  },
  delayed: {
    label: { th: 'จังหวะถูกหน่วง/ยังไม่สุกงอม', en: 'Delayed / Slow-Release', zh: '节奏延后 / 待成熟' },
    reframe: {
      th: 'ทิศทางไม่ผิดแต่เวลาและเงื่อนไขยังต้องการระยะบ่มเพาะเพิ่ม',
      en: 'direction holds, yet readiness and timing require extra margin',
      zh: '大方向并未走偏，只是火候与现实条件还差一点时间'
    },
    action: {
      th: 'เผื่อเวลาตรวจสอบเงื่อนไขให้ครบก่อนปิดดีลหรือเร่งคำตอบ',
      en: 'build a realistic buffer and finish groundwork before locking in',
      zh: '留出缓冲时间把基础条件核实稳，再求最终落定'
    }
  },
  excessive: {
    label: { th: 'พลังล้นเกิน/ตึงตัวรอคลาย', en: 'Excessive / Calibration Needed', zh: '过载失衡 / 须校准' },
    reframe: {
      th: 'แรงกดดันหรือการเร่งเกินพอดีกำลังเปิดโอกาสให้ปรับสมดุลและคลายปม',
      en: 'over-intensity or strain signals an overdue recalibration rather than doom',
      zh: '过度用力或积压的张力正在提醒你校准节奏、释放内耗'
    },
    action: {
      th: 'ลดแรงฝืนส่วนเกินลงครึ่งหนึ่งเพื่อเปลี่ยนวิกฤตเป็นจุดปรับตัว',
      en: 'dial down excess strain immediately to convert tension into control',
      zh: '减掉一半多余硬撑，把紧绷拉回可控平衡点'
    }
  }
};

function buildReadableCardRef(card, uid) {
  if (!card) return card;
  if (card.name && card.uid) return card;
  let name = card.name;
  if (!name && uid && uid.includes('_') && !uid.startsWith('M_')) {
    const sep = uid.indexOf('_');
    name = `${uid.slice(sep + 1)} of ${uid.slice(0, sep)}`;
  }
  return { ...card, uid: uid || card.uid, ...(name ? { name } : {}) };
}

/**
 * Diagnose a single reversed card through ONE constructive lens (blocked | internalized | delayed | excessive).
 */
export function diagnoseReversedCard(card, options = {}) {
  if (!card || (!card.reversed && !card.isReversed)) {
    return {
      isReversed: false,
      lens: null,
      lensLabel: '',
      constructiveReframe: '',
      actionTrigger: '',
      shortClause: '',
      promptLine: ''
    };
  }
  const target = normalizeLang(options?.lang);
  const uid = resolveTarotUidEarly(card);
  const resolvedSuit = card.suit || (uid.startsWith('M_') ? 'Major' : (uid.includes('_') ? uid.slice(0, uid.indexOf('_')) : 'Major'));
  const normCard = buildReadableCardRef({ ...card, suit: resolvedSuit, reversed: true }, uid);
  const rank = resolveCardRank(normCard);
  const tone = resolveCardTone(normCard);
  const elem = resolveCardElement(normCard);
  const posIndex = Number(options?.posIndex || 0);
  const totalCards = Number(options?.totalCards || 1);
  const posLabel = String(options?.posLabel || '').toLowerCase();
  const neighbors = Array.isArray(options?.neighborCards) ? options.neighborCards.filter(Boolean) : [];
  const hasContraryNeighbor = neighbors.some((nb) => classifyElementPair(elem, resolveCardElement(nb)).relation === 'contrary');

  let lens = 'blocked';
  if (/internal|hidden|root|ภายใน|จิตใต้สำนึก|ซ่อน|内在|隐/.test(posLabel)) {
    lens = 'internalized';
  } else if (/obstacle|challenge|cross|test|อุปสรรค|ติดขัด|ปะทะ|阻碍|考验|压力/.test(posLabel) || hasContraryNeighbor) {
    lens = 'blocked';
  } else if (['Knight', 'Five', 'Seven', 'Nine', 'Ten'].includes(rank) || ['M_15', 'M_16', 'M_7'].includes(uid) || tone === 'warn') {
    lens = (elem === 'water' || ['M_18', 'M_12', 'M_9'].includes(uid)) ? 'internalized' : 'excessive';
  } else if (elem === 'water' || ['M_2', 'M_9', 'M_18'].includes(uid) || ['Queen', 'Page'].includes(rank)) {
    lens = 'internalized';
  } else if (elem === 'earth' || rank === 'Ace' || ['M_10', 'M_12'].includes(uid) || (totalCards > 1 && posIndex === totalCards - 1)) {
    lens = 'delayed';
  }

  const copy = LENS_COPY[lens];
  const shortName = getCardShort(normCard, target);
  const baseNuance = getReversedEnergyNuance({ ...normCard, tone }, target);
  const lensLabel = copy.label[target];
  const constructiveReframe = copy.reframe[target];
  const actionTrigger = copy.action[target];

  const shortClause = clipText(
    target === 'zh'
      ? `${shortName}（${lensLabel}）：${constructiveReframe}`
      : `${shortName} (${lensLabel}): ${constructiveReframe}`,
    95
  );
  const revTag = target === 'en' ? 'Reversed' : target === 'zh' ? '逆位' : 'กลับหัว';
  const promptLine = clipText(
    `${shortName} [${revTag} | ${lensLabel}]: ${constructiveReframe}${baseNuance ? ` · ${baseNuance}` : ''} -> ${actionTrigger}`,
    160
  );

  return {
    isReversed: true,
    lens,
    lensLabel,
    constructiveReframe,
    actionTrigger,
    shortClause,
    promptLine
  };
}

function classifyCourtRole(card, idx, total, questionProfile, target) {
  const gd = getCardGd(card);
  if (gd?.category !== 'court') return null;
  const intent = questionProfile?.intent || 'explain';
  const topic = questionProfile?.topic || 'general';
  const subDomain = questionProfile?.subDomain || topic;
  const shortName = getCardShort(card, target);
  const isRev = Boolean(card.reversed || card.isReversed);

  let roleType = 'querent_trait';
  if (total >= 10 && idx === 6) {
    roleType = (intent === 'action' || intent === 'decision') ? 'needed_stance' : 'querent_trait';
  } else if (intent === 'other_person' || (total >= 10 && idx === 7)) {
    roleType = 'other_person';
  } else if (intent === 'action' || intent === 'decision' || (total > 1 && idx === total - 1 && subDomain !== 'love')) {
    roleType = 'needed_stance';
  } else if (topic === 'love' && total < 10 && idx === 0) {
    roleType = 'other_person';
  }

  const roleDesc = {
    other_person: {
      th: `${shortName} แทนท่าที/ตัวตนอีกฝ่าย (${gd.subElement})${isRev ? ' ที่ยังกั๊กหรือไม่สม่ำเสมอ' : ' ที่แสดงออกชัด'}`,
      en: `${shortName} reflects the other person's stance (${gd.subElement})${isRev ? ' currently guarded or uneven' : ''}`,
      zh: `${shortName}反映对方当下的态度与处事风格（${gd.subElement}）${isRev ? '，目前略显保留' : ''}`
    },
    needed_stance: {
      th: `${shortName} คือบทบาทที่เจ้าชะตาควรสวมใส่ (${gd.subElement}) เพื่อคุมเกมรอบนี้`,
      en: `${shortName} marks the posture you should step into (${gd.subElement})`,
      zh: `${shortName}提示你当下最该拿出的行事姿态（${gd.subElement}）`
    },
    querent_trait: {
      th: `${shortName} สะท้อนจังหวะนิสัยหรือวิธีคิดของเจ้าชะตาเอง (${gd.subElement})`,
      en: `${shortName} mirrors your own operating mode (${gd.subElement})`,
      zh: `${shortName}映照你自身此刻的心态与发力方式（${gd.subElement}）`
    }
  };

  return {
    index: idx,
    cardUid: card.uid,
    shortName,
    subElement: gd.subElement,
    roleType,
    summary: roleDesc[roleType][target]
  };
}

/**
 * Analyze Card-Pair / Triad causal narrative arc: Major anchors vs Pip tactical friction, Court roles, and Reversal lenses.
 */
export function analyzeSpreadCausalDynamics(cards = [], options = {}) {
  const target = normalizeLang(options?.lang);
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  if (!list.length) {
    return {
      trajectory: 'single_focus',
      majorAnchors: [],
      pipFrictions: [],
      courtRoles: [],
      reversalDiagnoses: [],
      causalArcText: '',
      shortClause: '',
      promptSummary: ''
    };
  }

  const questionProfile = options?.questionProfile || {};
  const spreadPositions = Array.isArray(options?.spreadPositions) ? options.spreadPositions : null;
  const dignity = analyzePositionalElementalDignity(list, { lang: target, isNatal10: list.length >= 10 });

  const majorAnchors = [];
  const pipFrictions = [];
  const courtRoles = [];
  const reversalDiagnoses = [];

  list.forEach((c, idx) => {
    const gd = getCardGd(c);
    const shortName = getCardShort(c, target);
    const pol = getEffectivePolarity(c);
    const isRev = Boolean(c.reversed || c.isReversed);
    if (gd?.category === 'major') {
      majorAnchors.push({ index: idx, uid: c.uid, name: c.name, shortName, polarity: pol, reversed: isRev });
    } else if (pol === 'caution' || isRev) {
      pipFrictions.push({ index: idx, uid: c.uid, name: c.name, shortName, polarity: pol, reversed: isRev });
    }
    const court = classifyCourtRole(c, idx, list.length, questionProfile, target);
    if (court) courtRoles.push(court);
    if (isRev) {
      const neighbors = [list[idx - 1], list[idx + 1]].filter(Boolean);
      reversalDiagnoses.push(
        diagnoseReversedCard(c, {
          lang: target,
          posIndex: idx,
          totalCards: list.length,
          posLabel: spreadPositions?.[idx] || '',
          neighborCards: neighbors,
          questionProfile
        })
      );
    }
  });

  const pols = list.map((c) => getEffectivePolarity(c));
  const firstPol = pols[0];
  const lastPol = pols[pols.length - 1];
  const cautionCount = pols.filter((p) => p === 'caution').length;
  let trajectory = 'pivot_crossroads';
  if (list.length === 1) trajectory = 'single_focus';
  else if (list.length >= 10 && cautionCount >= Math.ceil(list.length / 2)) trajectory = 'compounding_strain';
  else if (firstPol === 'caution' && lastPol === 'favorable') trajectory = 'rising_recovery';
  else if (firstPol !== 'caution' && lastPol === 'caution') trajectory = 'late_check';
  else if (pols.every((p) => p === 'favorable')) trajectory = 'sustained_drive';
  else if (cautionCount >= Math.ceil(list.length / 2)) trajectory = 'compounding_strain';

  let anchorClause = '';
  if (majorAnchors.length > 0 && pipFrictions.length > 0) {
    const mj = majorAnchors[0].shortName;
    const pf = pipFrictions[0].shortName;
    anchorClause = target === 'en'
      ? `${mj} anchors the macro turn while ${pf} pinpoints the daily friction to fix`
      : target === 'zh'
        ? `${mj}定下宏观主轴，而${pf}点出日常最先该解开的阻力`
        : `${mj} คุมจุดเปลี่ยนใหญ่ ส่วน ${pf} ชี้จุดเสียดทานหน้างานที่ต้องแก้`;
  } else if (majorAnchors.length >= 2) {
    anchorClause = target === 'en'
      ? `${majorAnchors.length} Major Arcana anchor a structural turning point`
      : target === 'zh'
        ? `多张大阿卡纳压阵，代表关键转折而非短期插曲`
        : `ไพ่ใหญ่ ${majorAnchors.length} ใบคุมจังหวะเปลี่ยนโครงสร้างระยะยาว`;
  }

  const trajCopy = {
    single_focus: { th: 'โฟกัสตรงจุดเดียว', en: 'single focal point', zh: '单一焦点直指核心' },
    rising_recovery: { th: 'ต้นตึงแต่ปลายคลี่คลายเปิดทาง', en: 'early friction clearing into an open resolution', zh: '先紧后松、后势打开' },
    late_check: { th: 'ต้นมีแรงส่งแต่ปลายเตือนให้เบรกเช็กเงื่อนไข', en: 'early drive meets a closing check before locking in', zh: '前段有冲劲但尾段须停步复核风险' },
    sustained_drive: { th: 'แรงหนุนต่อเนื่องตลอดสาย', en: 'sustained supportive arc across positions', zh: '前后顺势连贯推进' },
    compounding_strain: { th: 'แรงตึงสะสมหลายตำแหน่ง ต้องตัดตัวแปรส่วนเกิน', en: 'compounding pressure calls for trimming excess load', zh: '多重承压叠加，先做减法卸下负荷' },
    pivot_crossroads: { th: 'จุดชั่งใจและปรับหมากระหว่างทาง', en: 'active crossroads pivoting on your next adjustment', zh: '处于平衡调整期，走向取决于下一步取舍' }
  };

  const causalArcText = clipText(
    [trajCopy[trajectory][target], anchorClause].filter(Boolean).join(' · '),
    180
  );
  const firstCourt = courtRoles[0]?.summary || '';
  const firstRev = reversalDiagnoses[0]?.shortClause || '';
  const shortClause = clipText(anchorClause || firstRev || firstCourt || trajCopy[trajectory][target], 135);
  const promptSummary = clipText(
    [causalArcText, firstCourt, firstRev, dignity.shortSummary].filter(Boolean).join(' | '),
    310
  );

  return {
    trajectory,
    majorAnchors,
    pipFrictions,
    courtRoles,
    reversalDiagnoses,
    causalArcText,
    shortClause,
    promptSummary
  };
}

function matchesPair(pairArr, a, b) {
  return (pairArr[0] === a && pairArr[1] === b) || (pairArr[0] === b && pairArr[1] === a);
}

/**
 * Evaluate classical Thai planetary relationship (`คู่มิตร`, `คู่ศัตรู`, `คู่ธาตุ`, `คู่สมพล`, or `same`).
 */
export function evaluateThaiPlanetaryPair(planetA, planetB, options = {}) {
  const target = normalizeLang(options?.lang);
  const a = normalizeThaiPlanetKey(planetA);
  const b = normalizeThaiPlanetKey(planetB);
  if (!a || !b) {
    return {
      a,
      b,
      relations: [],
      primaryRelation: 'none',
      elementTag: null,
      isSupportive: false,
      isFriction: false,
      meaning: '',
      summary: ''
    };
  }

  const lblA = getLocalizedAstroLabel('p', a, target);
  const lblB = getLocalizedAstroLabel('p', b, target);
  if (a === b) {
    const sameMeaning = target === 'en'
      ? `Self-reinforcing ${lblA} return (intensifies natal temperament)`
      : target === 'zh'
        ? `${lblA}星同位共振（本命特质被明显放大）`
        : `ดาว${lblA}ทับเรือนเดิม (พลังนิสัยประจำตัวเด่นชัดขึ้นเท่าตัว)`;
    return {
      a,
      b,
      relations: ['same'],
      primaryRelation: 'same',
      elementTag: null,
      isSupportive: true,
      isFriction: false,
      meaning: sameMeaning,
      summary: sameMeaning
    };
  }

  const relations = [];
  const labels = [];
  const descs = [];
  let elementTag = null;

  for (const relType of ['friend', 'somphon', 'element', 'enemy']) {
    const hit = THAI_PLANET_PAIRS[relType].find((entry) => matchesPair(entry.pair, a, b));
    if (hit) {
      relations.push(relType);
      labels.push(hit.label[target]);
      descs.push(hit.desc[target]);
      if (hit.elem) elementTag = hit.elem;
    }
  }

  const isSupportive = relations.includes('friend') || relations.includes('somphon') || relations.includes('element');
  const isFriction = relations.includes('enemy');
  const primaryRelation = relations.length > 1 ? 'dual' : (relations[0] || 'neutral');

  if (relations.length === 0) {
    const neutralDesc = target === 'en'
      ? `${lblA} & ${lblB}: neutral planetary exchange`
      : target === 'zh'
        ? `${lblA}与${lblB}呈中性呼应`
        : `ดาว${lblA}-${lblB} ส่งแรงกลางๆ ไม่มีขั้วปะทะตรง`;
    return {
      a,
      b,
      relations,
      primaryRelation: 'neutral',
      elementTag: null,
      isSupportive: false,
      isFriction: false,
      meaning: neutralDesc,
      summary: neutralDesc
    };
  }

  const meaning = descs.join(' / ');
  const summary = clipText(`${lblA}-${lblB} [${labels.join(' + ')}]: ${meaning}`, 160);
  return {
    a,
    b,
    relations,
    primaryRelation,
    elementTag,
    isSupportive,
    isFriction,
    meaning,
    summary
  };
}

const THAI_PAIR_TAG_LABELS = Object.freeze({
  friend: { th: 'คู่มิตร', en: 'ally', zh: '益友' },
  somphon: { th: 'คู่สมพล', en: 'synergy', zh: '合旺' },
  element: { th: 'คู่ธาตุ', en: 'element', zh: '同气' },
  enemy: { th: 'คู่ศัตรู', en: 'friction', zh: '冲克' },
  same: { th: 'ทับเรือนเดิม', en: 'return', zh: '同位' }
});

/**
 * Target ONLY the 2-3 domain-relevant annual Thaksa houses + planetary pairs instead of dumping all 8 roles.
 * Guarantees `|`-delimited `ศรีจร=<...>` and `กาลกิณีจร=<...>` in separate segments for SC-09-01 compatibility.
 */
export function selectDomainThaksaFocus(userProfile = {}, annualThaksa = null, questionProfile = {}, options = {}) {
  const target = normalizeLang(options?.lang);
  const rawDomain = String(questionProfile?.subDomain || questionProfile?.topic || 'general').toLowerCase();
  const domainKey = DOMAIN_THAKSA_TARGETS[rawDomain] ? rawDomain : 'general';
  const spec = DOMAIN_THAKSA_TARGETS[domainKey];
  const annual = annualThaksa && Array.isArray(annualThaksa.roles)
    ? annualThaksa
    : (userProfile?.annualThaksa && Array.isArray(userProfile.annualThaksa.roles) ? userProfile.annualThaksa : null);

  const birthPlanet = resolveBirthThaiPlanet(userProfile, annual);
  const fallingPlanet = normalizeThaiPlanetKey(annual?.fallingHouse?.planet);
  const birthVsFallingPair = (birthPlanet && fallingPlanet)
    ? evaluateThaiPlanetaryPair(birthPlanet, fallingPlanet, { lang: target })
    : null;

  const targetedAnnualHouses = annual
    ? spec.annualRoles
        .map((roleKey) => annual.roles.find((r) => r.role === roleKey))
        .filter(Boolean)
        .map((r) => ({
          role: r.role,
          annualRole: r.annualRole || `${r.role}จร`,
          dayName: r.dayName,
          planet: r.planet,
          elem: r.elem,
          pairWithBirth: birthPlanet ? evaluateThaiPlanetaryPair(birthPlanet, r.planet, { lang: target }) : null
        }))
    : [];

  const cards = Array.isArray(options?.cards) ? options.cards.filter(Boolean) : [];
  const cardPlanetPairs = [];
  const seenKeys = new Set();

  cards.forEach((c) => {
    const gd = getCardGd(c);
    const cPlanet = normalizeThaiPlanetKey(gd?.planet);
    if (!cPlanet) return;
    const cName = getCardShort(c, target);

    const targets = [
      ...(birthPlanet ? [{ targetType: 'birth', planet: birthPlanet, label: target === 'en' ? 'Birth Ruler' : target === 'zh' ? '出生主星' : 'ดาววันเกิด' }] : []),
      ...(annual?.siJon?.planet ? [{ targetType: 'siJon', planet: annual.siJon.planet, label: getLocalizedThaksaRole('ศรี', target, true) }] : []),
      ...(annual?.kalakiniJon?.planet ? [{ targetType: 'kalakiniJon', planet: annual.kalakiniJon.planet, label: getLocalizedThaksaRole('กาลกิณี', target, true) }] : [])
    ];
    if (domainKey === 'study') {
      spec.specialPlanets.forEach((sp) => {
        targets.push({ targetType: 'study_planet', planet: sp, label: getLocalizedAstroLabel('p', sp, target) });
      });
    }

    targets.forEach((t) => {
      const ev = evaluateThaiPlanetaryPair(cPlanet, t.planet, { lang: target });
      if (ev.relations.length > 0 && ev.primaryRelation !== 'neutral') {
        const dedupe = `${c.uid}_${t.targetType}`;
        if (!seenKeys.has(dedupe)) {
          seenKeys.add(dedupe);
          cardPlanetPairs.push({
            cardUid: c.uid,
            cardName: cName,
            targetType: t.targetType,
            targetLabel: t.label,
            ...ev
          });
        }
      }
    });
  });

  const rawQ = String(questionProfile?.rawQuestion || '');
  const hasCardCaution = cards.some((c) => getEffectivePolarity(c) === 'caution' || c?.reversed || c?.isReversed);
  const kalPlanet = normalizeThaiPlanetKey(annual?.kalakiniJon?.planet);
  const hitsKalakiniCard = Boolean(kalPlanet && cards.some((c) => normalizeThaiPlanetKey(getCardGd(c)?.planet) === kalPlanet));
  const includeKalakiniNote = Boolean(
    options?.isNatal10
    || spec.kalakiniTrigger === 'always_guard'
    || (spec.kalakiniTrigger === 'relationship_friction' && (hasCardCaution || hitsKalakiniCard))
    || (spec.kalakiniTrigger === 'friction_or_reputation' && (hasCardCaution || hitsKalakiniCard || /ชื่อ|สื่อสาร|ชื่อเสียง|เจ้านาย|ผู้ใหญ่/.test(rawQ)))
    || (spec.kalakiniTrigger === 'friction_only' && (hasCardCaution || hitsKalakiniCard || questionProfile?.intent === 'why'))
  );

  let compactPromptBlock = '';
  if (annual?.fallingHouse) {
    const fh = annual.fallingHouse;
    const fhPlanetLbl = getLocalizedThaksaPlanetLabel(fh, target);
    const siPlanetLbl = getLocalizedThaksaPlanetLabel(annual.siJon, target);
    const kalPlanetLbl = getLocalizedThaksaPlanetLabel(annual.kalakiniJon, target);
    const pairTag = birthVsFallingPair && birthVsFallingPair.primaryRelation !== 'neutral'
      ? `(${birthVsFallingPair.relations.map((r) => THAI_PAIR_TAG_LABELS[r]?.[target] || r).join('+')})`
      : '';

    const houseSegs = targetedAnnualHouses
      .filter((h) => h.role !== 'ศรี' && h.role !== 'กาลกิณี')
      .slice(0, 2)
      .map((h) => {
        const pLbl = getLocalizedThaksaPlanetLabel(h, target);
        return target === 'th'
          ? `${h.annualRole}=${h.dayName}(${pLbl})`
          : `${getLocalizedThaksaRole(h.role, target, true)}=${pLbl}`;
      });

    const studyExtra = (() => {
      if (domainKey !== 'study') return [];
      if (kalPlanet === 'mercury') {
        return [target === 'en' ? 'Guard Mercury slips; use Jupiter discipline' : target === 'zh' ? '水星忌位防笔误，借木星条理稳住' : 'ระวังสื่อสาร/เอกสารพุธ(กาลกิณี) ใช้หลักพฤหัสหนุนเรียน'];
      }
      if (kalPlanet === 'jupiter') {
        return [target === 'en' ? 'Check Jupiter scope; use Mercury precision' : target === 'zh' ? '木星忌位核计划，借水星专注提分' : 'เช็กแผนกว้างพฤหัส(กาลกิณี) ใช้ความละเอียดพุธหนุนเรียน'];
      }
      return [target === 'en' ? 'Mercury/Jupiter support study' : target === 'zh' ? '水星与木星助益学业' : 'พุธ/พฤหัสหนุนเรียน'];
    })();

    const pairExtra = birthVsFallingPair?.summary && birthVsFallingPair.primaryRelation !== 'neutral'
      ? [clipText(birthVsFallingPair.summary, 88)]
      : [];

    const rawAgeYung = Number(annual.ageYung);
    const ageYung = Number.isFinite(rawAgeYung) && rawAgeYung >= 1 ? Math.round(rawAgeYung) : null;
    const rawAgeComp = Number(annual.ageCompleted);
    const ageCompleted = Number.isFinite(rawAgeComp) && rawAgeComp >= 0
      ? Math.round(rawAgeComp)
      : (ageYung !== null ? Math.max(0, ageYung - 1) : null);

    const header = target === 'en'
      ? (ageYung !== null
          ? `Thaksa(${domainKey}, ageCompleted=${ageCompleted}/yr=${ageYung}): House=${fhPlanetLbl}${pairTag}`
          : `Thaksa(${domainKey}): House=${fhPlanetLbl}${pairTag}`)
      : target === 'zh'
        ? (ageYung !== null
            ? `八宫虚岁${ageYung}(周岁${ageCompleted})(${domainKey}): 落宫=${fhPlanetLbl}${pairTag}`
            : `八宫(${domainKey}): 落宫=${fhPlanetLbl}${pairTag}`)
        : (ageYung !== null
            ? `ทักษาอายุย่าง${ageYung}ปี(อายุเต็ม${ageCompleted})(${domainKey}): ภูมิ=${fh.dayName}(${fhPlanetLbl})${pairTag}`
            : `ทักษา(${domainKey}): ภูมิ=${fh.dayName}(${fhPlanetLbl})${pairTag}`);

    // Always keep ศรีจร and กาลกิณีจร in isolated `|` segments so SC-09-01 never fails on any domain
    const siSeg = target === 'th'
      ? `ศรีจร=${annual.siJon?.dayName || ''}(${siPlanetLbl})`
      : `${getLocalizedThaksaRole('ศรี', target, true)}=${siPlanetLbl}`;
    const kalSeg = target === 'th'
      ? `กาลกิณีจร=${annual.kalakiniJon?.dayName || ''}(${kalPlanetLbl})`
      : `${getLocalizedThaksaRole('กาลกิณี', target, true)}=${kalPlanetLbl}`;
    const coreSegs = [header, siSeg, kalSeg];
    const optionalSegs = [...houseSegs, ...studyExtra, ...pairExtra];

    const selected = [...coreSegs];
    for (const seg of optionalSegs) {
      const candidate = [...selected.slice(0, 1), seg, ...selected.slice(1)].join(' | ');
      if (candidate.length <= 300) {
        selected.splice(selected.length - 2, 0, seg);
      }
    }
    compactPromptBlock = selected.join(' | ');
    if (compactPromptBlock.length > 300) {
      compactPromptBlock = coreSegs.join(' | ').slice(0, 300);
    }
  }

  let shortOfflineClause = '';
  if (birthVsFallingPair && birthVsFallingPair.relations.length > 0 && birthVsFallingPair.primaryRelation !== 'neutral') {
    shortOfflineClause = clipText(birthVsFallingPair.summary, 110);
  } else if (cardPlanetPairs.length > 0) {
    shortOfflineClause = clipText(cardPlanetPairs[0].summary, 110);
  } else if (targetedAnnualHouses.length > 0) {
    const h0 = targetedAnnualHouses[0];
    const pLbl = getLocalizedThaksaPlanetLabel(h0, target);
    shortOfflineClause = clipText(
      target === 'en'
        ? `${getLocalizedThaksaRole(h0.role, 'en', true)} sits in ${pLbl}`
        : target === 'zh'
          ? `${getLocalizedThaksaRole(h0.role, 'zh', true)}落在${pLbl}`
          : `เกณฑ์${h0.annualRole}ตกดาว${pLbl}รับกับเรื่องนี้โดยตรง`,
      110
    );
  }

  return {
    domainKey,
    targetedAnnualHouses,
    specialPlanets: spec.specialPlanets,
    birthPlanet,
    birthVsFallingPair,
    cardPlanetPairs,
    includeKalakiniNote,
    compactPromptBlock,
    shortOfflineClause
  };
}

const THAKSA_RING_PLANETS = Object.freeze([
  'sun',
  'moon',
  'mars',
  'mercury',
  'saturn',
  'jupiter',
  'rahu',
  'venus'
]);

const THAKSA_ROLES_CLOCKWISE = Object.freeze([
  'บริวาร',
  'อายุ',
  'เดช',
  'ศรี',
  'มูละ',
  'อุตสาหะ',
  'มนตรี',
  'กาลกิณี'
]);

const DOMAIN_WINDOW_SIGNALS = Object.freeze({
  love: Object.freeze({
    anchor: 'venus',
    primaryRoles: ['บริวาร', 'ศรี'],
    goodPlanets: ['venus', 'moon'],
    goodRoles: ['บริวาร', 'ศรี', 'มนตรี'],
    cautionPlanets: ['saturn', 'rahu']
  }),
  work: Object.freeze({
    anchor: 'sun',
    primaryRoles: ['เดช', 'อุตสาหะ'],
    goodPlanets: ['sun', 'mars', 'jupiter'],
    goodRoles: ['เดช', 'อุตสาหะ', 'มนตรี'],
    cautionPlanets: ['rahu']
  }),
  money: Object.freeze({
    anchor: 'mercury',
    primaryRoles: ['มูละ', 'ศรี'],
    goodPlanets: ['mercury', 'jupiter', 'venus'],
    goodRoles: ['มูละ', 'ศรี', 'มนตรี'],
    cautionPlanets: ['rahu', 'saturn']
  }),
  property: Object.freeze({
    anchor: 'saturn',
    primaryRoles: ['มูละ', 'เดช'],
    goodPlanets: ['saturn', 'mercury', 'jupiter'],
    goodRoles: ['มูละ', 'เดช', 'ศรี'],
    cautionPlanets: ['rahu', 'mars']
  }),
  study: Object.freeze({
    anchor: 'mercury',
    primaryRoles: ['เดช', 'อุตสาหะ'],
    goodPlanets: ['mercury', 'jupiter'],
    goodRoles: ['เดช', 'อุตสาหะ', 'มนตรี'],
    cautionPlanets: ['rahu']
  }),
  health: Object.freeze({
    anchor: 'moon',
    primaryRoles: ['อายุ', 'ศรี'],
    goodPlanets: ['moon', 'jupiter', 'sun'],
    goodRoles: ['อายุ', 'ศรี', 'มนตรี'],
    cautionPlanets: ['mars', 'saturn', 'rahu']
  }),
  family: Object.freeze({
    anchor: 'moon',
    primaryRoles: ['บริวาร', 'มนตรี'],
    goodPlanets: ['moon', 'venus', 'jupiter'],
    goodRoles: ['บริวาร', 'มนตรี', 'ศรี'],
    cautionPlanets: ['mars', 'saturn']
  }),
  self: Object.freeze({
    anchor: 'sun',
    primaryRoles: ['อายุ', 'เดช'],
    goodPlanets: ['sun', 'jupiter', 'venus'],
    goodRoles: ['อายุ', 'เดช', 'ศรี'],
    cautionPlanets: ['saturn', 'rahu']
  }),
  general: Object.freeze({
    anchor: 'jupiter',
    primaryRoles: ['ศรี', 'มนตรี'],
    goodPlanets: ['jupiter', 'venus', 'sun'],
    goodRoles: ['ศรี', 'เดช', 'มนตรี'],
    cautionPlanets: ['saturn', 'rahu']
  })
});

function isLeapYearCE(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function resolveReferenceAgeYung(userProfile = {}, annual = null, refCal = getBangkokCalendarParts()) {
  const birth = resolveBirthDateComponents(userProfile);
  if (birth) {
    const isFeb29 = birth.month === 2 && birth.day === 29;
    const effMonth = isFeb29 && !isLeapYearCE(refCal.year) ? 3 : birth.month;
    const effDay = isFeb29 && !isLeapYearCE(refCal.year) ? 1 : birth.day;
    let ageCompleted = refCal.year - birth.gYear;
    if (refCal.month < effMonth || (refCal.month === effMonth && refCal.day < effDay)) {
      ageCompleted -= 1;
    }
    return Math.max(1, ageCompleted + 1);
  }
  const rawYear = Number(userProfile?.year ?? userProfile?.birthYear);
  if (Number.isFinite(rawYear) && rawYear > 0) {
    const adBirthYear = rawYear > 2400 ? rawYear - 543 : rawYear;
    let ageCompleted = refCal.year - adBirthYear;
    const bm = Number(userProfile?.month ?? userProfile?.birthMonth);
    const bd = Number(userProfile?.day ?? userProfile?.birthDay);
    if (Number.isFinite(bm) && Number.isFinite(bd) && bm >= 1 && bd >= 1) {
      if (refCal.month < bm || (refCal.month === bm && refCal.day < bd)) {
        ageCompleted -= 1;
      }
    }
    return Math.max(1, ageCompleted + 1);
  }
  const directAge = Number(annual?.ageYung ?? userProfile?.annualThaksa?.ageYung);
  return Number.isFinite(directAge) && directAge >= 1 ? Math.round(directAge) : null;
}

function parseBirthTimeInfo(birthTime) {
  if (birthTime == null || birthTime === '') return { hour: null, isNightKeyword: false };
  const raw = String(birthTime).trim().toLowerCase();
  const isNightKeyword = raw === 'night' || /กลางคืน|rahu|ราหู/.test(raw);
  const m = raw.match(/^(\d{1,2})(?:[:.](\d{1,2}))?(?:\s*(am|pm))?$/i);
  if (!m) return { hour: null, isNightKeyword };
  let hour = parseInt(m[1], 10);
  const ampm = m[3] ? m[3].toLowerCase() : '';
  if (ampm === 'pm' && hour < 12) hour += 12;
  else if (ampm === 'am' && hour === 12) hour = 0;
  return { hour: (hour >= 0 && hour <= 23) ? hour : null, isNightKeyword };
}

function isWednesdayNightBirthTime(birthTime) {
  const { hour, isNightKeyword } = parseBirthTimeInfo(birthTime);
  if (isNightKeyword) return true;
  return hour !== null && (hour >= 18 || hour < 6);
}

function upgradeWedNightPlanet(planet, userProfile = {}) {
  if (planet !== 'mercury') return planet;
  const wedPeriod = String(userProfile?.wednesdayPeriod || '').trim().toLowerCase();
  const rawDayName = String(
    userProfile?.dayName
    || (typeof userProfile?.birthDay === 'string' ? userProfile.birthDay : '')
    || ''
  ).trim();
  if (
    isWednesdayNightBirthTime(userProfile?.birthTime)
    || wedPeriod === 'night'
    || /กลางคืน|night|rahu|ราหู/i.test(rawDayName)
  ) {
    return 'rahu';
  }
  return planet;
}

function resolveBirthThaiPlanet(userProfile = {}, annual = null) {
  const explicitPlanet = normalizeThaiPlanetKey(userProfile?.planet);
  if (explicitPlanet) {
    return upgradeWedNightPlanet(explicitPlanet, userProfile);
  }
  const birth = resolveBirthDateComponents(userProfile);
  if (birth) {
    return resolveThaiDayAndRahu(userProfile, birth).birthPlanet;
  }
  const annualBriwan = normalizeThaiPlanetKey(
    annual?.roles?.find((r) => r.role === 'บริวาร' || r.natalRole === 'บริวาร')?.planet
  );
  const dayPlanet = normalizeThaiPlanetKey(userProfile?.dayName);
  const fallback = (dayPlanet === 'mercury' && annualBriwan === 'rahu') ? 'rahu' : (dayPlanet || annualBriwan);
  return fallback ? upgradeWedNightPlanet(fallback, userProfile) : null;
}

/**
 * Walk 1..horizonYears clockwise along the traditional Thai Thaksa ring to identify peak and caution age windows.
 */
export function computeUpcomingThaksaWindows(userProfile = {}, currentAnnualThaksa = null, questionProfile = {}, options = {}) {
  const target = normalizeLang(options?.lang);
  const rawDomain = String(questionProfile?.subDomain || questionProfile?.topic || 'general').toLowerCase();
  const domainKey = DOMAIN_THAKSA_TARGETS[rawDomain] ? rawDomain : 'general';
  const sig = DOMAIN_WINDOW_SIGNALS[domainKey] || DOMAIN_WINDOW_SIGNALS.general;
  const horizonYears = Math.min(12, Math.max(1, Math.round(Number(options?.horizonYears) || 8)));

  const annual = currentAnnualThaksa && Array.isArray(currentAnnualThaksa.roles)
    ? currentAnnualThaksa
    : (userProfile?.annualThaksa && Array.isArray(userProfile.annualThaksa.roles) ? userProfile.annualThaksa : null);

  const birthPlanet = resolveBirthThaiPlanet(userProfile, annual);
  const refCal = getBangkokCalendarParts(options?.referenceDate ?? new Date());
  const baseAgeYung = resolveReferenceAgeYung(userProfile, annual, refCal);
  const baseAgeCompleted = baseAgeYung ? Math.max(0, baseAgeYung - 1) : null;
  const natalRingIdx = birthPlanet ? THAKSA_RING_PLANETS.indexOf(birthPlanet) : -1;

  if (natalRingIdx < 0 || !baseAgeYung) {
    return {
      domainKey,
      horizonYears,
      birthPlanet: birthPlanet || null,
      baseAgeYung: baseAgeYung || null,
      baseAgeCompleted,
      windows: [],
      peakWindows: [],
      cautionWindows: [],
      compactPromptLine: '',
      shortOfflineClause: ''
    };
  }

  const refYear = refCal.year;
  const windows = [];

  for (let offset = 1; offset <= horizonYears; offset += 1) {
    const ageYung = baseAgeYung + offset;
    const ageCompleted = Math.max(0, ageYung - 1);
    const walkOffset = (ageYung - 1) % 8;
    const fallingRingIdx = (natalRingIdx + walkOffset) % 8;
    const fallingPlanet = THAKSA_RING_PLANETS[fallingRingIdx];
    const natalRoleOfYear = THAKSA_ROLES_CLOCKWISE[walkOffset];
    const siJonPlanet = THAKSA_RING_PLANETS[(fallingRingIdx + 3) % 8];
    const kalakiniJonPlanet = THAKSA_RING_PLANETS[(fallingRingIdx + 7) % 8];

    const pairWithBirth = evaluateThaiPlanetaryPair(birthPlanet, fallingPlanet, { lang: target });
    const pairWithAnchor = evaluateThaiPlanetaryPair(fallingPlanet, sig.anchor, { lang: target });
    const siPairWithBirth = evaluateThaiPlanetaryPair(birthPlanet, siJonPlanet, { lang: target });

    const primaryRoles = Array.isArray(sig.primaryRoles) ? sig.primaryRoles : [];
    let score = 0;
    if (pairWithBirth.isSupportive) score += 1.3;
    else if (pairWithBirth.relations.includes('same')) score += 0.6;
    if (pairWithBirth.isFriction) score -= 1.6;

    if (primaryRoles.includes(natalRoleOfYear)) score += 2.4;
    else if (sig.goodRoles.includes(natalRoleOfYear)) score += 1.1;
    else if (natalRoleOfYear === 'กาลกิณี') score -= 2.2;

    if (fallingPlanet === sig.anchor) score += 2.5;
    else if (sig.goodPlanets.includes(fallingPlanet)) score += 1.4;

    if (siJonPlanet === sig.anchor) score += 1.3;
    else if (sig.goodPlanets.includes(siJonPlanet)) score += 0.7;

    if (pairWithAnchor.isSupportive) score += 1.0;
    if (siPairWithBirth.isSupportive) score += 0.5;
    if (kalakiniJonPlanet === sig.anchor) score -= 1.2;
    if (sig.cautionPlanets.includes(fallingPlanet) && !pairWithBirth.isSupportive) score -= 0.9;

    windows.push({
      yearsAhead: offset,
      ageYung,
      ageCompleted,
      calendarYearAD: refYear + offset,
      calendarYearBE: refYear + offset + 543,
      fallingPlanet,
      fallingLabel: getLocalizedAstroLabel('p', fallingPlanet, target),
      natalRoleOfYear,
      natalRoleLabel: getLocalizedThaksaRole(natalRoleOfYear, target, false),
      siJonPlanet,
      kalakiniJonPlanet,
      score: Number(score.toFixed(2)),
      pairWithBirth
    });
  }

  const byBest = [...windows].sort((a, b) => b.score - a.score || a.ageYung - b.ageYung);
  const positiveBest = byBest.filter((w) => w.score > 0);
  const nonNegBest = byBest.filter((w) => w.score >= 0);
  const peakWindows = (positiveBest.length >= 2 ? positiveBest : nonNegBest).slice(0, 2);

  const byWorst = [...windows].sort((a, b) => a.score - b.score || a.ageYung - b.ageYung);
  const cautionWindows = byWorst.filter((w) => w.score < 0).slice(0, 1);

  const w1 = peakWindows[0];
  const w2 = peakWindows[1];
  const c1 = cautionWindows[0];

  let compactPromptLine = '';
  let shortOfflineClause = '';

  if (w1) {
    if (target === 'en') {
      const p2 = w2 ? ` and age ${w2.ageCompleted} (Thaksa-yr ${w2.ageYung}, ${w2.calendarYearAD}, ${w2.fallingLabel})` : '';
      const cSeg = c1 ? ` | Caution: age ${c1.ageCompleted} (yr ${c1.ageYung}, ${c1.fallingLabel}/${c1.natalRoleLabel})` : '';
      compactPromptLine = clipText(
        `Upcoming ${horizonYears}y Thaksa (${domainKey}): Peak age ${w1.ageCompleted} (Thaksa-yr ${w1.ageYung}, ${w1.calendarYearAD}, ${w1.fallingLabel}/${w1.natalRoleLabel})${p2}${cSeg}`,
        220
      );
      shortOfflineClause = clipText(
        w2
          ? `Thaksa opens strongest at age ${w1.ageCompleted} (yr ${w1.ageYung}) and age ${w2.ageCompleted}`
          : `Thaksa opens strongest at age ${w1.ageCompleted} (Thaksa-yr ${w1.ageYung})`,
        95
      );
    } else if (target === 'zh') {
      const p2 = w2 ? `与周岁${w2.ageCompleted}岁(虚岁${w2.ageYung}, ${w2.fallingLabel})` : '';
      const cSeg = c1 ? ` | 宜守: 周岁${c1.ageCompleted}岁(虚岁${c1.ageYung}, ${c1.fallingLabel})` : '';
      compactPromptLine = clipText(
        `未来${horizonYears}年行年(${domainKey}): 契机旺点在周岁${w1.ageCompleted}岁(虚岁${w1.ageYung}, ${w1.calendarYearAD}年, ${w1.fallingLabel}/${w1.natalRoleLabel})${p2}${cSeg}`,
        220
      );
      shortOfflineClause = clipText(
        w2
          ? `行年契机最明在周岁${w1.ageCompleted}岁(虚岁${w1.ageYung})与${w2.ageCompleted}岁前后`
          : `行年契机最明在周岁${w1.ageCompleted}岁(虚岁${w1.ageYung})前后`,
        95
      );
    } else {
      const p2 = w2 ? ` และอายุ ${w2.ageCompleted} ปี (ทักษาจร ${w2.ageYung}, พ.ศ. ${w2.calendarYearBE}, ${w2.fallingLabel}/${w2.natalRoleOfYear})` : '';
      const cSeg = c1 ? ` | ช่วงชะลอ: อายุ ${c1.ageCompleted} ปี (ทักษาจร ${c1.ageYung}, ${c1.fallingLabel}/${c1.natalRoleOfYear})` : '';
      compactPromptLine = clipText(
        `เกณฑ์ทักษา ${horizonYears} ปีข้างหน้า (${domainKey}): เด่นช่วงอายุ ${w1.ageCompleted} ปี (ทักษาจร ${w1.ageYung}, พ.ศ. ${w1.calendarYearBE}, ${w1.fallingLabel}/${w1.natalRoleOfYear})${p2}${cSeg}`,
        220
      );
      shortOfflineClause = clipText(
        w2
          ? `เกณฑ์ทักษาเปิดชัดช่วงอายุ ${w1.ageCompleted} ปี (ทักษาจร ${w1.ageYung}) และอายุ ${w2.ageCompleted} ปี`
          : `เกณฑ์ทักษาเปิดชัดช่วงอายุ ${w1.ageCompleted} ปี (ทักษาจร ${w1.ageYung})`,
        95
      );
    }
  }

  return {
    domainKey,
    horizonYears,
    birthPlanet,
    baseAgeYung,
    baseAgeCompleted,
    windows,
    peakWindows,
    cautionWindows,
    compactPromptLine,
    shortOfflineClause
  };
}

// =============================================================================
// Section 6: Authentic Thai 7-Number 9-Base Astrology (เลข 7 ตัว 9 ฐาน / มหาสัตตเลข)
// =============================================================================

const YAM_DAY_CYCLE = Object.freeze([1, 6, 4, 2, 7, 5, 3]);

const THAI_DOW_TO_PLANET = Object.freeze([
  'sun',
  'moon',
  'mars',
  'mercury',
  'jupiter',
  'venus',
  'saturn'
]);

const SATTALEKH_HOUSES = Object.freeze([
  Object.freeze([
    Object.freeze({ th: 'อัตตะ', en: 'Self & Core', zh: '本我命位' }),
    Object.freeze({ th: 'หินะ', en: 'Strain & Deficit', zh: '耗损弱位' }),
    Object.freeze({ th: 'ธานัง', en: 'Liquid Wealth', zh: '资财流通' }),
    Object.freeze({ th: 'ปิตา', en: 'Father & Mentors', zh: '父辈贵人' }),
    Object.freeze({ th: 'มาตา', en: 'Mother & Nurture', zh: '母系护持' }),
    Object.freeze({ th: 'โภคา', en: 'Assets & Property', zh: '田宅蓄产' }),
    Object.freeze({ th: 'มัชฌิมา', en: 'Balance & Crossroads', zh: '中庸调和' })
  ]),
  Object.freeze([
    Object.freeze({ th: 'ตนุ', en: 'Body & Vitality', zh: '身形元气' }),
    Object.freeze({ th: 'กดุมภะ', en: 'Wealth & Cash Flow', zh: '财帛宫' }),
    Object.freeze({ th: 'สหัชชะ', en: 'Peers & Social Circle', zh: '社交人脉' }),
    Object.freeze({ th: 'พันธุ', en: 'Family & Roots', zh: '家族根基' }),
    Object.freeze({ th: 'ปุตตะ', en: 'Youth & New Ventures', zh: '创新与子嗣' }),
    Object.freeze({ th: 'อริ', en: 'Friction & Rivals', zh: '阻力竞对' }),
    Object.freeze({ th: 'ปัตนิ', en: 'Partner & Commitment', zh: '伴侣合作' })
  ]),
  Object.freeze([
    Object.freeze({ th: 'มรณะ', en: 'Closure & Transition', zh: '蜕变转换' }),
    Object.freeze({ th: 'สุภะ', en: 'Fortune, Study & Grace', zh: '福德学业' }),
    Object.freeze({ th: 'กัมมะ', en: 'Career & Duty', zh: '事业职责' }),
    Object.freeze({ th: 'ลาภะ', en: 'Gains & Windfall', zh: '收获进益' }),
    Object.freeze({ th: 'พยายะ', en: 'Hidden Drain & Recovery', zh: '隐耗休养' }),
    Object.freeze({ th: 'ทาสา', en: 'Support & Execution', zh: '协助执行' }),
    Object.freeze({ th: 'ทาสี', en: 'Service & Detail Work', zh: '事务明细' })
  ])
]);

export const BASE4_POWER_META = Object.freeze({
  3: Object.freeze({ value: 3, key: 'minor_mars', tone: 'caution', th: 'พระอังคารเล็ก', en: 'Minor Mars', zh: '小火星力' }),
  4: Object.freeze({ value: 4, key: 'minor_mercury', tone: 'neutral', th: 'พระพุธเล็ก', en: 'Minor Mercury', zh: '小水星力' }),
  5: Object.freeze({ value: 5, key: 'minor_jupiter', tone: 'neutral', th: 'พระพฤหัสบดีเล็ก', en: 'Minor Jupiter', zh: '小木星力' }),
  6: Object.freeze({ value: 6, key: 'sun_power', tone: 'good', th: 'กำลังพระอาทิตย์', en: 'Solar Power', zh: '太阳主星力' }),
  7: Object.freeze({ value: 7, key: 'minor_saturn', tone: 'caution', th: 'พระเสาร์เล็ก', en: 'Minor Saturn', zh: '小土星力' }),
  8: Object.freeze({ value: 8, key: 'mars_power', tone: 'neutral', th: 'กำลังพระอังคาร', en: 'Mars Power', zh: '火星主星力' }),
  9: Object.freeze({ value: 9, key: 'ketu_grace', tone: 'good', th: 'พระเกตุมงคล', en: 'Ketu Grace', zh: '计都吉力' }),
  10: Object.freeze({ value: 10, key: 'saturn_power', tone: 'caution', th: 'กำลังพระเสาร์', en: 'Saturn Power', zh: '土星主星力' }),
  11: Object.freeze({ value: 11, key: 'rajachok', tone: 'good', th: 'ราชาโชค', en: 'Rajachok Fortune', zh: '王者吉运' }),
  12: Object.freeze({ value: 12, key: 'rahu_power', tone: 'caution', th: 'กำลังพระราหู', en: 'Rahu Power', zh: '罗睺星力' }),
  13: Object.freeze({ value: 13, key: 'maha_ucha', tone: 'good', th: 'มหาอุจจ์', en: 'Maha Ucha Peak', zh: '大旺高格' }),
  14: Object.freeze({ value: 14, key: 'chakkraphat', tone: 'good', th: 'จักรพรรดิ', en: 'Chakkraphat Sovereign', zh: '帝星厚格' }),
  15: Object.freeze({ value: 15, key: 'moon_power', tone: 'good', th: 'กำลังพระจันทร์', en: 'Lunar Power', zh: '月亮主星力' }),
  16: Object.freeze({ value: 16, key: 'solot', tone: 'good', th: 'โสฬส', en: 'Solot Auspicious', zh: '十六吉格' }),
  17: Object.freeze({ value: 17, key: 'mercury_power', tone: 'good', th: 'กำลังพระพุธ', en: 'Mercury Power', zh: '水星主星力' }),
  18: Object.freeze({ value: 18, key: 'maha_chakkraphat', tone: 'good', th: 'มหาจักรพรรดิ', en: 'Maha Chakkraphat', zh: '大帝极格' }),
  19: Object.freeze({ value: 19, key: 'jupiter_power', tone: 'good', th: 'กำลังพระพฤหัสบดี', en: 'Jupiter Power', zh: '木星主星力' }),
  20: Object.freeze({ value: 20, key: 'double_saturn', tone: 'caution', th: 'กำลังพระเสาร์คู่', en: 'Double Saturn', zh: '双土重压' }),
  21: Object.freeze({ value: 21, key: 'venus_power', tone: 'good', th: 'กำลังพระศุกร์', en: 'Venus Power', zh: '金星主星力' })
});

const DOMAIN_7N9B_COLUMNS = Object.freeze({
  work: Object.freeze([[2, 2], [0, 0], [2, 3], [2, 1]]),
  money: Object.freeze([[0, 2], [1, 1], [0, 5], [2, 3]]),
  love: Object.freeze([[1, 6], [0, 0], [1, 2], [1, 4]]),
  study: Object.freeze([[2, 1], [0, 3], [2, 2], [0, 0]]),
  health: Object.freeze([[1, 0], [2, 0], [2, 4], [0, 1]]),
  family: Object.freeze([[1, 3], [0, 3], [0, 4], [1, 4]]),
  property: Object.freeze([[0, 5], [1, 3], [0, 2], [1, 1]]),
  legal: Object.freeze([[1, 5], [2, 2], [0, 1], [2, 1]]),
  travel: Object.freeze([[2, 1], [1, 2], [0, 6]]),
  social: Object.freeze([[1, 2], [2, 5], [2, 6], [1, 5]]),
  lucky: Object.freeze([[0, 0], [1, 0], [2, 1], [2, 3]]),
  self: Object.freeze([[0, 0], [1, 0], [2, 1], [2, 3]]),
  general: Object.freeze([[0, 0], [1, 0], [2, 1], [2, 3]])
});

const DOMAIN_7N9B_ALIASES = Object.freeze({
  career: 'work',
  finance: 'money',
  relationship: 'love'
});

const THUSTHANA_CELLS = Object.freeze([[0, 1], [1, 5], [2, 0], [2, 4]]);
const BASE4_CAUTION_NUMS = new Set([3, 7, 10, 12, 20]);
const BASE4_HIGHLIGHT_ORDER = [18, 14, 13, 16, 11, 21, 19, 17, 15, 9, 6, 8, 5, 4, 12, 10, 7, 3, 20];

function mod7OneBased(n) {
  return ((((n - 1) % 7) + 7) % 7) + 1;
}

function parseStrictInt(val) {
  if (typeof val === 'number') return Number.isInteger(val) ? val : NaN;
  if (typeof val === 'string' && /^\s*\d+\s*$/.test(val)) return parseInt(val, 10);
  return NaN;
}

function isValidGregorianYmd(y, m, d) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 1 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return !Number.isNaN(dt.getTime()) && dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function resolveBirthDateComponents(user = {}) {
  if (!user || typeof user !== 'object') return null;
  let day = parseStrictInt(user.day);
  if (!Number.isFinite(day)) day = parseStrictInt(user.birthDay);
  let month = parseStrictInt(user.month);
  if (!Number.isFinite(month)) month = parseStrictInt(user.birthMonth);
  let rawYear = parseStrictInt(user.year);
  if (!Number.isFinite(rawYear)) rawYear = parseStrictInt(user.birthYear);
  const rawBirthDate = user.birthdate ?? user.birthDate;
  if ((!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(rawYear)) && rawBirthDate) {
    const bd = String(rawBirthDate).trim();
    const ymd = bd.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
    const dmy = !ymd ? bd.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[T\s].*)?$/) : null;
    if (ymd) {
      rawYear = parseInt(ymd[1], 10);
      month = parseInt(ymd[2], 10);
      day = parseInt(ymd[3], 10);
    } else if (dmy) {
      day = parseInt(dmy[1], 10);
      month = parseInt(dmy[2], 10);
      rawYear = parseInt(dmy[3], 10);
    }
  }
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(rawYear)) return null;
  const gYear = rawYear > 2400 ? rawYear - 543 : rawYear;
  if (gYear < 1800 || gYear > 2200 || !isValidGregorianYmd(gYear, month, day)) return null;
  const dt = new Date(Date.UTC(gYear, month - 1, day, 12, 0, 0));
  return { day, month, rawYear, gYear, dt };
}

function resolveThaiDayAndRahu(userProfile = {}, birth) {
  const gregDow = birth.dt.getUTCDay();
  const { hour, isNightKeyword } = parseBirthTimeInfo(userProfile?.birthTime);
  const birthDayLabel = typeof userProfile?.birthDay === 'string' && !Number.isFinite(parseStrictInt(userProfile.birthDay))
    ? userProfile.birthDay
    : '';
  const rawDayName = String(userProfile?.dayName || birthDayLabel || '').trim();
  const wedPeriod = String(userProfile?.wednesdayPeriod || '').trim().toLowerCase();
  const explicitRahuName = /ราหู|พุธกลางคืน|rahu|night/i.test(rawDayName);
  const explicitPlanet = rawDayName ? normalizeThaiPlanetKey(rawDayName) : null;
  const profilePlanet = normalizeThaiPlanetKey(userProfile?.planet);

  let thaiDow = gregDow;
  let isRahuBirth = false;

  if (explicitRahuName) {
    thaiDow = 3;
    isRahuBirth = true;
  } else if (explicitPlanet && THAI_DOW_TO_PLANET.includes(explicitPlanet)) {
    thaiDow = THAI_DOW_TO_PLANET.indexOf(explicitPlanet);
    if (
      thaiDow === 3
      && ((hour !== null && (hour >= 18 || hour < 6)) || isNightKeyword || wedPeriod === 'night' || profilePlanet === 'rahu')
    ) {
      isRahuBirth = true;
    }
  } else {
    if (hour !== null && hour < 6) {
      thaiDow = (gregDow + 6) % 7;
    }
    if (
      thaiDow === 3
      && ((hour !== null && (hour >= 18 || hour < 6)) || isNightKeyword || wedPeriod === 'night' || profilePlanet === 'rahu')
    ) {
      isRahuBirth = true;
    }
  }

  const dayBase = isRahuBirth ? 4 : thaiDow + 1;
  const birthPlanet = isRahuBirth ? 'rahu' : NUMBER_TO_PLANET[dayBase];
  return { dayBase, isRahuBirth, rahuPlanetNum: isRahuBirth ? 8 : null, birthPlanet };
}

function isEnemyPlanet(planetA, planetB) {
  if (!planetA || !planetB) return false;
  return THAI_PLANET_PAIRS.enemy.some(
    (entry) => (entry.pair[0] === planetA && entry.pair[1] === planetB)
      || (entry.pair[0] === planetB && entry.pair[1] === planetA)
  );
}

const THAI_SYNODIC_MONTH = 29.530588861;
const THAI_LUNAR_ANCHOR_JDN = gregorianToJdn(2023, 12, 13); // BE 2567 Month 1 Day 1
const THAI_LUNAR_NAMES = Object.freeze([
  '', 'เดือนอ้าย', 'เดือนยี่', 'เดือน 3', 'เดือน 4', 'เดือน 5', 'เดือน 6',
  'เดือน 7', 'เดือน 8', 'เดือน 9', 'เดือน 10', 'เดือน 11', 'เดือน 12'
]);

function gregorianToJdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
}

function normDeg360(deg) {
  return ((deg % 360) + 360) % 360;
}

function approxTrueNewMoonJD(k) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const jde = 2451550.09766 + THAI_SYNODIC_MONTH * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const rad = Math.PI / 180;
  const M = (2.5534 + 29.10535670 * k) * rad;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2) * rad;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T2) * rad;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T2) * rad;
  const E = 1 - 0.002516 * T;
  const corr = -0.40720 * Math.sin(Mp) + 0.17241 * E * Math.sin(M) + 0.01608 * Math.sin(2 * Mp)
    + 0.01039 * Math.sin(2 * F) + 0.00739 * E * Math.sin(Mp - M) - 0.00514 * E * Math.sin(Mp + M)
    - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) + 0.00056 * E * Math.sin(2 * Mp + M)
    - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F)
    - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(O);
  return jde + corr;
}

function approxSunLongitudeJD(jd) {
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T;
  const M = (357.52911 + 35999.05029 * T) * (Math.PI / 180);
  const C = 1.914602 * Math.sin(M) + 0.019993 * Math.sin(2 * M);
  return normDeg360(L0 + C);
}

let cachedThaiLunarYears = null;

function buildThaiLunarYearTable() {
  if (cachedThaiLunarYears) return cachedThaiLunarYears;
  const minBe = 2472;
  const maxBe = 2580;
  let k = Math.round((THAI_LUNAR_ANCHOR_JDN - 2451550.09766) / THAI_SYNODIC_MONTH);
  for (let be = 2567; be > minBe; be--) {
    const prevWasAthikamat = approxSunLongitudeJD(approxTrueNewMoonJD(k - 1)) >= 232.6;
    k -= (prevWasAthikamat ? 13 : 12);
  }
  let curStart = Math.floor(2451550.09766 + THAI_SYNODIC_MONTH * k + 0.5 + 7 / 24 + 0.4);
  const years = [];
  for (let be = minBe; be <= maxBe; be++) {
    const isAthikamat = approxSunLongitudeJD(approxTrueNewMoonJD(k + 12)) < 232.6;
    const monthsInYr = isAthikamat ? 13 : 12;
    const targetNextStart = Math.floor(2451550.09766 + THAI_SYNODIC_MONTH * (k + monthsInYr) + 0.5 + 7 / 24 + 0.4);
    const yearType = isAthikamat ? 2 : ((targetNextStart - curStart) >= 355 ? 1 : 0);
    const yearLen = yearType === 2 ? 384 : (yearType === 1 ? 355 : 354);
    const specs = [
      [1, 29], [2, 30], [3, 29], [4, 30], [5, 29], [6, 30],
      [7, yearType === 1 ? 30 : 29],
      [8, 30],
      ...(yearType === 2 ? [[8, 30, true]] : []),
      [9, 29], [10, 30], [11, 29], [12, 30]
    ];
    const months = [];
    let cursor = curStart;
    for (const [m, len, is2nd] of specs) {
      months.push({ m, start: cursor, end: cursor + len - 1, isSecondEighthMonth: Boolean(is2nd) });
      cursor += len;
    }
    years.push({ be, start: curStart, end: curStart + yearLen - 1, yearType, months });
    curStart += yearLen;
    k += monthsInYr;
  }
  cachedThaiLunarYears = years;
  return years;
}

/**
 * Compute authentic Thai Lunar Date (เดือนไทย 1-12, ข้างขึ้น/ข้างแรม, ปีนักษัตรตัดขึ้น 1 ค่ำ เดือน 5) for CE 1930-2035.
 */
export function computeThaiLunarDate(gYear, month, day) {
  const y = Number(gYear);
  const m = Number(month);
  const d = Number(day);
  if (!isValidGregorianYmd(y, m, d)) return null;
  const targetJdn = gregorianToJdn(y, m, d);
  const years = buildThaiLunarYearTable();
  let lo = 0;
  let hi = years.length - 1;
  let matchedYr = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const yr = years[mid];
    if (targetJdn < yr.start) hi = mid - 1;
    else if (targetJdn > yr.end) lo = mid + 1;
    else { matchedYr = yr; break; }
  }
  if (!matchedYr) {
    const fallbackMonth = (m % 12) + 1;
    const fallbackZodiacAD = (m < 4 || (m === 4 && d < 13)) ? y - 1 : y;
    return {
      thaiLunarMonth: fallbackMonth,
      thaiMonthName: THAI_LUNAR_NAMES[fallbackMonth],
      isSecondEighthMonth: false,
      phase: 'waxing',
      lunarDay: 1,
      thaiLunarBE: y + 543,
      thaiZodiacYearAD: fallbackZodiacAD,
      yearType: 0,
      exactTable: false
    };
  }
  const mo = matchedYr.months.find((item) => targetJdn >= item.start && targetJdn <= item.end) || matchedYr.months[0];
  const dom = targetJdn - mo.start + 1;
  const isWaxing = dom <= 15;
  const lunarDay = isWaxing ? dom : dom - 15;
  const thaiZodiacYearBE = mo.m >= 5 ? matchedYr.be : matchedYr.be - 1;
  return {
    thaiLunarMonth: mo.m,
    thaiMonthName: mo.isSecondEighthMonth ? 'เดือน 8 หลัง' : THAI_LUNAR_NAMES[mo.m],
    isSecondEighthMonth: Boolean(mo.isSecondEighthMonth),
    phase: isWaxing ? 'waxing' : 'waning',
    lunarDay,
    thaiLunarBE: matchedYr.be,
    thaiZodiacYearAD: thaiZodiacYearBE - 543,
    yearType: matchedYr.yearType,
    exactTable: true
  };
}

/**
 * Compute authentic Thai 7-Number 9-Base Astrology (เลข 7 ตัว 9 ฐาน / มหาสัตตเลข).
 */
export function computeThai7Number9Base(userProfile = {}, questionProfile = {}, options = {}) {
  const target = normalizeLang(options?.lang);
  const rawDomainInput = String(
    questionProfile?.subDomain
    || questionProfile?.topic
    || questionProfile?.primaryDomain
    || questionProfile?.domain
    || 'general'
  ).toLowerCase().trim();
  const rawDomain = DOMAIN_7N9B_ALIASES[rawDomainInput] || rawDomainInput;
  const domainKey = DOMAIN_7N9B_COLUMNS[rawDomain] ? rawDomain : 'general';
  const birth = resolveBirthDateComponents(userProfile);

  if (!birth) {
    return {
      available: false,
      domainKey,
      isRahuBirth: false,
      dayBase: null,
      monthBase: null,
      yearBase: null,
      thaiLunarMonth: null,
      thaiZodiacIndex: null,
      thaiLunarDate: null,
      lunarCalendarSource: 'none',
      rows: [],
      fourthRow: [],
      ninthBase: null,
      powerHighlights: [],
      cautionSignals: [],
      domainHits: [],
      compactPromptLine: '',
      shortOfflineClause: ''
    };
  }

  const { dayBase, isRahuBirth, birthPlanet } = resolveThaiDayAndRahu(userProfile, birth);
  const thaiLunarDate = computeThaiLunarDate(birth.gYear, birth.month, birth.day);
  const explicitLunar = Number(options?.thaiLunarMonth ?? userProfile?.thaiLunarMonth);
  const hasExplicitLunar = Number.isInteger(explicitLunar) && explicitLunar >= 1 && explicitLunar <= 12;
  const thaiLunarMonth = hasExplicitLunar
    ? explicitLunar
    : (thaiLunarDate?.thaiLunarMonth || ((birth.month % 12) + 1));
  const monthBase = mod7OneBased(thaiLunarMonth);

  const thaiZodiacYearAD = thaiLunarDate
    ? (hasExplicitLunar && explicitLunar >= 5 && thaiLunarDate.thaiLunarMonth < 5
        ? thaiLunarDate.thaiLunarBE - 543
        : (hasExplicitLunar && explicitLunar < 5 && thaiLunarDate.thaiLunarMonth >= 5
            ? thaiLunarDate.thaiLunarBE - 544
            : thaiLunarDate.thaiZodiacYearAD))
    : ((birth.month < 4 || (birth.month === 4 && birth.day < 13)) ? birth.gYear - 1 : birth.gYear);
  const lunarCalendarSource = hasExplicitLunar
    ? 'explicit_override'
    : (thaiLunarDate?.exactTable ? 'thai_lunar_exact' : 'fallback_approx');
  const thaiZodiacIndex = ((((thaiZodiacYearAD - 4) % 12) + 12) % 12) + 1;
  const yearBase = mod7OneBased(thaiZodiacIndex);

  const cols = [0, 1, 2, 3, 4, 5, 6];
  const row1 = cols.map((c) => mod7OneBased(dayBase + c));
  const row2 = cols.map((c) => mod7OneBased(monthBase + c));
  const row3 = cols.map((c) => mod7OneBased(yearBase + c));
  const fourthRow = cols.map((c) => row1[c] + row2[c] + row3[c]);
  const row5 = cols.map((c) => mod7OneBased(fourthRow[c]));
  const row6 = cols.map((c) => mod7OneBased(row5[c] * 2));
  const row7 = cols.map((c) => mod7OneBased(row6[c] * 2));

  const row8Anchor = mod7OneBased(fourthRow[0] + row5[0] + row6[0] + row7[0]);
  const yIdx = YAM_DAY_CYCLE.indexOf(row8Anchor);
  const row8 = cols.map((c) => YAM_DAY_CYCLE[(yIdx + c) % 7]);

  const row9Anchor6 = mod7OneBased(fourthRow[6] + row5[6] + row6[6] + row7[6] + row8[6]);
  const rIdx = YAM_DAY_CYCLE.indexOf(row9Anchor6);
  const row9 = cols.map((c) => YAM_DAY_CYCLE[(((rIdx - (6 - c)) % 7) + 7) % 7]);

  const rows = [row1, row2, row3, fourthRow, row5, row6, row7, row8, row9];
  const powerSums7 = cols.map((c) => fourthRow[c] + row5[c] + row8[c] + row9[c]);
  const dominantNum = row9[0];
  const dominantPlanet = NUMBER_TO_PLANET[dominantNum];
  const dominantPlanetLbl = getLocalizedAstroLabel('p', dominantPlanet, target);
  const ninthBase = {
    values: row9,
    anchorCol0: row9[0],
    anchorCol6: row9[6],
    powerSums7,
    dominantNum,
    dominantPlanet,
    summaryLabel: target === 'en'
      ? `Base 9 ${dominantPlanetLbl} (${dominantNum})`
      : target === 'zh'
        ? `第九基${dominantPlanetLbl}(${dominantNum})`
        : `ฐาน9ดาว${dominantPlanetLbl}(${dominantNum})`
  };

  const domainTargets = DOMAIN_7N9B_COLUMNS[domainKey];
  const domainColSet = new Set(domainTargets.map(([, c]) => c));
  const annual = options?.annualThaksa || userProfile?.annualThaksa || null;
  const kalPlanet = normalizeThaiPlanetKey(annual?.kalakiniJon?.planet || annual?.kalakiniJon);

  const cautionSignals = [];
  const seenCautions = new Set();
  const pushCaution = (col, houseObj, reasonKey, summary) => {
    const dedupe = `${col}_${reasonKey}`;
    if (seenCautions.has(dedupe)) return;
    seenCautions.add(dedupe);
    cautionSignals.push({ col, houseTh: houseObj.th, reasonKey, summary });
  };

  for (const [rIdxCell, cIdxCell] of THUSTHANA_CELLS) {
    const houseObj = SATTALEKH_HOUSES[rIdxCell][cIdxCell];
    const cellNum = rows[rIdxCell][cIdxCell];
    const cellPlanet = NUMBER_TO_PLANET[cellNum];
    const b4Val = fourthRow[cIdxCell];
    const b4Meta = BASE4_POWER_META[b4Val];
    const b9Planet = NUMBER_TO_PLANET[row9[cIdxCell]];
    const hitsBirthOrDomain = cellNum === dayBase || domainColSet.has(cIdxCell);
    const hasBase9Enemy = isEnemyPlanet(cellPlanet, b9Planet)
      || (cellNum === dayBase && isEnemyPlanet(birthPlanet, b9Planet));
    const isCautionBase4 = BASE4_CAUTION_NUMS.has(b4Val);
    if (hitsBirthOrDomain && (hasBase9Enemy || isCautionBase4)) {
      const hLbl = houseObj[target];
      const msg = isCautionBase4
        ? (target === 'en'
            ? `${hLbl} intersects ${b4Meta.en} (${b4Val}); verify commitments carefully`
            : target === 'zh'
              ? `${hLbl}逢${b4Meta.zh}(${b4Val})，行动前须核清条件`
              : `เรือน${houseObj.th}ชน${b4Meta.th}(${b4Val}) ระวังจุดติดขัดก่อนตัดสินใจ`)
        : (target === 'en'
            ? `${hLbl} clashes with Base 9 ${getLocalizedAstroLabel('p', b9Planet, target)}; pace carefully`
            : target === 'zh'
              ? `${hLbl}与第九基${getLocalizedAstroLabel('p', b9Planet, target)}相冲，宜稳慎核对`
              : `เรือน${houseObj.th}ปะทะฐาน9ดาว${getLocalizedAstroLabel('p', b9Planet, target)} ควรเดินเกมแบบรอบคอบ`);
      pushCaution(cIdxCell, houseObj, 'phinthubat_thusthana', msg);
    }
  }

  for (const [rIdxCell, cIdxCell] of domainTargets) {
    const houseObj = SATTALEKH_HOUSES[rIdxCell][cIdxCell];
    const b4Val = fourthRow[cIdxCell];
    const b4Meta = BASE4_POWER_META[b4Val];
    const b9Planet = NUMBER_TO_PLANET[row9[cIdxCell]];
    const cellPlanet = NUMBER_TO_PLANET[rows[rIdxCell][cIdxCell]];

    if (BASE4_CAUTION_NUMS.has(b4Val) && (isEnemyPlanet(birthPlanet, b9Planet) || isEnemyPlanet(cellPlanet, b9Planet))) {
      const msg = target === 'en'
        ? `${houseObj.en} meets ${b4Meta.en} against Base 9 ${getLocalizedAstroLabel('p', b9Planet, target)}`
        : target === 'zh'
          ? `${houseObj.zh}遇${b4Meta.zh}且第九基${getLocalizedAstroLabel('p', b9Planet, target)}相冲`
          : `เรือน${houseObj.th}ตก${b4Meta.th}(${b4Val}) ฐาน9คู่ศัตรู ควรเดินเกมแบบคุมความเสี่ยง`;
      pushCaution(cIdxCell, houseObj, 'base4_caution_enemy', msg);
    }

    if (
      kalPlanet
      && (cellPlanet === kalPlanet || b9Planet === kalPlanet || (kalPlanet === 'rahu' && b4Val === 12))
    ) {
      const kalLbl = getLocalizedAstroLabel('p', kalPlanet, target);
      const msg = target === 'en'
        ? `Annual Kalakini (${kalLbl}) touches ${houseObj.en}; keep clear margin`
        : target === 'zh'
          ? `流年阻力星(${kalLbl})触及${houseObj.zh}，留足缓冲余地`
          : `กาลกิณีจร(${kalLbl})พาดเรือน${houseObj.th} ควรตรวจรายละเอียดซ้ำ`;
      pushCaution(cIdxCell, houseObj, 'kalakini_hit', msg);
    }
  }

  const cautionCols = new Set(cautionSignals.map((s) => s.col));
  const domainHits = domainTargets.map(([rIdxCell, cIdxCell]) => {
    const houseObj = SATTALEKH_HOUSES[rIdxCell][cIdxCell];
    const planetNum = rows[rIdxCell][cIdxCell];
    const planetKey = NUMBER_TO_PLANET[planetNum];
    const base4Value = fourthRow[cIdxCell];
    const b4Meta = BASE4_POWER_META[base4Value];
    const base9Value = row9[cIdxCell];
    const base9PlanetKey = NUMBER_TO_PLANET[base9Value];
    return {
      houseTh: houseObj.th,
      houseEn: houseObj.en,
      houseZh: houseObj.zh,
      rowIndex: rIdxCell,
      colIndex: cIdxCell,
      planetNum,
      planetKey,
      base4Value,
      base4Tag: b4Meta[target],
      base4Tone: b4Meta.tone,
      base9Value,
      base9PlanetKey,
      hasCautionSignal: cautionCols.has(cIdxCell)
    };
  });

  const powerHighlights = cols
    .map((c) => {
      const val = fourthRow[c];
      const meta = BASE4_POWER_META[val];
      return {
        col: c,
        value: val,
        key: meta.key,
        tone: meta.tone,
        label: meta[target],
        inDomain: domainColSet.has(c),
        rank: BASE4_HIGHLIGHT_ORDER.indexOf(val)
      };
    })
    .filter((item) => item.tone === 'good' || item.inDomain)
    .sort((a, b) => {
      const aGood = a.tone === 'good' ? 0 : 1;
      const bGood = b.tone === 'good' ? 0 : 1;
      if (aGood !== bGood) return aGood - bGood;
      if (a.inDomain !== b.inDomain) return a.inDomain ? -1 : 1;
      return a.rank - b.rank;
    })
    .slice(0, 4)
    .map(({ col, value, key, tone, label }) => ({ col, value, key, tone, label }));

  const h0 = domainHits[0];
  const h0Base9Planet = getLocalizedAstroLabel('p', h0.base9PlanetKey, target);
  const rahuTag = isRahuBirth
    ? (target === 'en' ? '[Rahu]' : target === 'zh' ? '[罗睺]' : '[ราหู]')
    : '';
  const bestGoodHit = domainHits.find((h) => h.base4Tone === 'good') || powerHighlights.find((p) => p.tone === 'good');
  const powerOrCaution = cautionSignals.length > 0
    ? cautionSignals[0].summary
    : (bestGoodHit
        ? (target === 'en'
            ? `Highlight=${bestGoodHit.base4Tag || bestGoodHit.label}(${bestGoodHit.base4Value || bestGoodHit.value})`
            : target === 'zh'
              ? `吉格=${bestGoodHit.base4Tag || bestGoodHit.label}(${bestGoodHit.base4Value || bestGoodHit.value})`
              : `ฐานเด่น=${bestGoodHit.base4Tag || bestGoodHit.label}(${bestGoodHit.base4Value || bestGoodHit.value})`)
        : ninthBase.summaryLabel);

  const compactPromptLine = clipText(
    target === 'en'
      ? `Thai 7N9B(${domainKey})${rahuTag}: ${h0.houseEn}=${h0.base4Tag}(${h0.base4Value}) | Base9=${h0Base9Planet} | ${powerOrCaution}`
      : target === 'zh'
        ? `泰式七星九基(${domainKey})${rahuTag}: ${h0.houseZh}=${h0.base4Tag}(${h0.base4Value}) | 第九基=${h0Base9Planet} | ${powerOrCaution}`
        : `เลข7ตัว9ฐาน(${domainKey})${rahuTag}: ${h0.houseTh}=${h0.base4Tag}(${h0.base4Value}) | ฐาน9=${h0Base9Planet} | ${powerOrCaution}`,
    220
  );

  let shortOfflineClause = '';
  if (h0.hasCautionSignal || h0.base4Tone === 'caution') {
    shortOfflineClause = clipText(
      target === 'en'
        ? `7N9B ${h0.houseEn} hits ${h0.base4Tag}; verify details calmly first`
        : target === 'zh'
          ? `七星${h0.houseZh}逢${h0.base4Tag}，先核清条件稳住节奏`
          : `ฐาน${h0.houseTh}ชน${h0.base4Tag} ควรตรวจเงื่อนไขให้ชัวร์ก่อนเดินเกม`,
      95
    );
  } else if (h0.base4Tone === 'good') {
    shortOfflineClause = clipText(
      target === 'en'
        ? `7N9B ${h0.houseEn} holds ${h0.base4Tag} with Base 9 ${h0Base9Planet} backing`
        : target === 'zh'
          ? `七星${h0.houseZh}得${h0.base4Tag}与第九基${h0Base9Planet}顺势支持`
          : `ฐาน${h0.houseTh}ได้กำลัง${h0.base4Tag} หนุนด้วยฐาน9ดาว${h0Base9Planet}`,
      95
    );
  } else {
    shortOfflineClause = clipText(
      target === 'en'
        ? `7N9B ${h0.houseEn} shows ${h0.base4Tag} steadied by Base 9 ${h0Base9Planet}`
        : target === 'zh'
          ? `七星${h0.houseZh}呈${h0.base4Tag}，第九基${h0Base9Planet}居中调和`
          : `ฐาน${h0.houseTh}ได้กำลัง${h0.base4Tag} มีฐาน9ดาว${h0Base9Planet}คุมสมดุล`,
      95
    );
  }

  return {
    available: true,
    domainKey,
    isRahuBirth,
    dayBase,
    monthBase,
    yearBase,
    thaiLunarMonth,
    thaiZodiacIndex,
    thaiLunarDate,
    lunarCalendarSource,
    rows,
    fourthRow,
    ninthBase,
    powerHighlights,
    cautionSignals,
    domainHits,
    compactPromptLine,
    shortOfflineClause
  };
}

// =============================================================================
// Section 7: Tarot Quintessence, Qabalistic Sephiroth & Court Shadow-to-Gift
// =============================================================================

const MAJOR_ARCANA_QUINT_META = Object.freeze([
  ['The Fool', 'คนโง่ผู้เริ่มต้น'],
  ['The Magician', 'The Magician'],
  ['The High Priestess', 'สังฆราชินี'],
  ['The Empress', 'จักรพรรดินี'],
  ['The Emperor', 'จักรพรรดิ'],
  ['The Hierophant', 'พระสังฆราช'],
  ['The Lovers', 'คู่รักและการเลือก'],
  ['The Chariot', 'ราชรถ'],
  ['Strength', 'พละกำลัง'],
  ['The Hermit', 'ฤๅษี'],
  ['Wheel of Fortune', 'กงล้อโชคชะตา'],
  ['Justice', 'ความยุติธรรม'],
  ['The Hanged Man', 'คนแขวนหัว'],
  ['Death', 'ความตายและบทใหม่'],
  ['Temperance', 'ความสมดุล'],
  ['The Devil', 'พันธนาการ'],
  ['The Tower', 'หอคอยทลาย'],
  ['The Star', 'ดวงดาว'],
  ['The Moon', 'ดวงจันทร์'],
  ['The Sun', 'ดวงอาทิตย์'],
  ['Judgement', 'การตื่นรู้'],
  ['The World', 'โลกสมบูรณ์']
]);

const PIP_NUMBERS = Object.freeze({
  Ace: 1,
  Two: 2,
  Three: 3,
  Four: 4,
  Five: 5,
  Six: 6,
  Seven: 7,
  Eight: 8,
  Nine: 9,
  Ten: 10
});

const COURT_NUMBERS = Object.freeze({
  Page: 11,
  Knight: 12,
  Queen: 13,
  King: 14
});

const COURT_SEPHIROTH = Object.freeze({
  King: 2,
  Queen: 3,
  Knight: 6,
  Page: 10
});

const SEPHIROTH_META = Object.freeze({
  1: Object.freeze({
    name: 'Kether',
    tier: 'supernal',
    short: { th: 'คีเธอร์', en: 'Kether', zh: '王冠' },
    label: { th: 'คีเธอร์ · ประกายตั้งต้น', en: 'Kether · Unmanifest Spark', zh: '王冠 · 初启火花' },
    meaning: { th: 'จุดประกายแนวคิดใหม่ รอปั้นสู่รูปธรรม', en: 'pure spark before concrete form', zh: '初生灵感，尚待落地成形' }
  }),
  2: Object.freeze({
    name: 'Chokmah',
    tier: 'supernal',
    short: { th: 'โชคมาห์', en: 'Chokmah', zh: '智慧' },
    label: { th: 'โชคมาห์ · แรงพุ่งริเริ่ม', en: 'Chokmah · Dynamic Impulse', zh: '智慧 · 动能开创' },
    meaning: { th: 'มีแรงขับเคลื่อนแรกชัด รอวางกรอบรองรับ', en: 'strong creative thrust needing form', zh: '有开创冲劲，须配框架承接' }
  }),
  3: Object.freeze({
    name: 'Binah',
    tier: 'supernal',
    short: { th: 'บีนาห์', en: 'Binah', zh: '理解' },
    label: { th: 'บีนาห์ · วางโครงสร้างกรอบชัด', en: 'Binah · Form & Boundary', zh: '理解 · 筑框定界' },
    meaning: { th: 'จัดระเบียบความเข้าใจและขอบเขตให้ชัด', en: 'shaping clear form and boundaries', zh: '先理清边界与结构再推行' }
  }),
  4: Object.freeze({
    name: 'Chesed',
    tier: 'ethical',
    short: { th: 'เชเซด', en: 'Chesed', zh: '慈悲' },
    label: { th: 'เชเซด · ขยายฐานและเมตตา', en: 'Chesed · Expansion & Grace', zh: '慈悲 · 稳步扩展' },
    meaning: { th: 'จังหวะขยับขยายอย่างเป็นระบบและเกื้อกูล', en: 'measured expansion and steady backing', zh: '有序拓展并借助良性支持' }
  }),
  5: Object.freeze({
    name: 'Geburah',
    tier: 'ethical',
    short: { th: 'เกบูราห์', en: 'Geburah', zh: '严厉' },
    label: { th: 'เกบูราห์ · ตัดส่วนเกินคุมวินัย', en: 'Geburah · Pruning & Discipline', zh: '严厉 · 修剪立纪' },
    meaning: { th: 'ตัดสิ่งฟุ่มเฟือยและคุมวินัยให้เฉียบขาด', en: 'cut excess and enforce crisp discipline', zh: '果断剪除冗余并守稳纪律' }
  }),
  6: Object.freeze({
    name: 'Tiphereth',
    tier: 'ethical',
    short: { th: 'ทิเฟอเรธ', en: 'Tiphereth', zh: '美丽' },
    label: { th: 'ทิเฟอเรธ · จุดสมดุลกลางใจ', en: 'Tiphereth · Heart Integration', zh: '美丽 · 中心平衡' },
    meaning: { th: 'ประสานเหตุผลกับความจริงใจให้ลงตัว', en: 'align heart truth with balanced action', zh: '心念与行动回到中正调和' }
  }),
  7: Object.freeze({
    name: 'Netzach',
    tier: 'astral',
    short: { th: 'เนตซาค', en: 'Netzach', zh: '胜利' },
    label: { th: 'เนตซาค · แรงปรารถนาและอึดสู้', en: 'Netzach · Desire & Endurance', zh: '胜利 · 热情耐力' },
    meaning: { th: 'ใช้ความสม่ำเสมอฝ่าแรงเหวี่ยงอารมณ์', en: 'steady drive through emotional waves', zh: '以稳定韧性消化情绪起伏' }
  }),
  8: Object.freeze({
    name: 'Hod',
    tier: 'astral',
    short: { th: 'ฮอด', en: 'Hod', zh: '荣耀' },
    label: { th: 'ฮอด · วิเคราะห์ระบบและข้อมูล', en: 'Hod · Mind & Structure', zh: '荣耀 · 理性解析' },
    meaning: { th: 'เช็กตรรกะ เอกสาร และรายละเอียดให้แม่น', en: 'verify facts, method, and fine details', zh: '核实逻辑、数据与条文细节' }
  }),
  9: Object.freeze({
    name: 'Yesod',
    tier: 'astral',
    short: { th: 'เยซอด', en: 'Yesod', zh: '基础' },
    label: { th: 'เยซอด · รากฐานจิตใต้สำนึก', en: 'Yesod · Subconscious Pattern', zh: '基础 · 潜意识根基' },
    meaning: { th: 'รวบรวมความรู้สึกและนิสัยเดิมให้พร้อม', en: 'align inner habits before outer launch', zh: '先收拢内在习惯再推向台前' }
  }),
  10: Object.freeze({
    name: 'Malkuth',
    tier: 'manifest',
    short: { th: 'มัลคูธ', en: 'Malkuth', zh: '王国' },
    label: { th: 'มัลคูธ · ลงมือจับต้องผลจริง', en: 'Malkuth · Concrete Reality', zh: '王国 · 现实落地' },
    meaning: { th: 'ลงมือจริงบนพื้นดินและวัดผลจับต้องได้', en: 'tangible execution and grounded results', zh: '进入实打实的现实落地兑现' }
  })
});

const COURT_SHADOW_GIFT_META = Object.freeze({
  Wands_Page: Object.freeze({
    shadow: { th: 'ตื่นเต้นไวแล้วฟุ้งกระจาย เปลี่ยนเรื่องบ่อยจนไม่จบ', en: 'scattered novelty chasing sparks without finishing', zh: '三分钟热度、点子四散却难收尾' },
    gift: { th: 'อยากรู้อยากลองอย่างมีทิศทาง ทดสอบก้าวแรกที่วัดผลได้', en: 'grounded curiosity turning spark into a testable first step', zh: '带着方向去试错，把灵光落成可检验的第一步' }
  }),
  Wands_Knight: Object.freeze({
    shadow: { th: 'รีบพุ่งชนด้วยอารมณ์ร้อน ข้ามขั้นตอนและดีเทลสำคัญ', en: 'reckless rush and tunnel vision skipping key details', zh: '急躁猛冲、眼界过窄而漏掉关键细节' },
    gift: { th: 'ความกล้าที่มีวินัย เร่งสปีดได้โดยไม่ทิ้งแผนรองรับ', en: 'disciplined momentum pairing speed with follow-through', zh: '带纪律的冲劲，快推进同时守住落地节奏' }
  }),
  Wands_Queen: Object.freeze({
    shadow: { th: 'เอาความมั่นใจบังหน้า หรืออยากคุมเวทีจนไม่ฟังใคร', en: 'over-controlling spotlight or defensive pride', zh: '用强势自信掩饰不安，或过度主导不听旁人' },
    gift: { th: 'เชื่อมั่นในตัวเองอย่างอบอุ่น ดึงดูดคนรอบตัวด้วยความจริงใจ', en: 'sovereign warmth inspiring allies naturally', zh: '坦荡自信又温暖，靠真诚气场凝聚助力' }
  }),
  Wands_King: Object.freeze({
    shadow: { th: 'อีโก้สูง สั่งการขาดความยืดหยุ่น หรือกดดันทุกคนหนักเกิน', en: 'rigid ego pushing vision without listening', zh: '刚愎强势、只顾宏大目标而忽略他人负荷' },
    gift: { th: 'ผู้นำมีวิสัยทัศน์ที่กล้ารับผิดชอบผลลัพธ์อย่างยุติธรรม', en: 'principled visionary leadership backed by accountability', zh: '有远见又有担当的掌舵力，稳住大局兼顾团队' }
  }),
  Cups_Page: Object.freeze({
    shadow: { th: 'ลังเลอ่อนไหวเกินเหตุ คาดหวังคำตอบทางใจแบบเพ้อฝัน', en: 'naive hesitation and fragile emotional daydreaming', zh: '多愁善感、容易天真犹豫而逃避现实' },
    gift: { th: 'เปิดใจรับรู้ความรู้สึกซื่อตรง สื่อสารอย่างสุภาพจริงใจ', en: 'teachable emotional openness and gentle honesty', zh: '保持赤诚敏锐的感知力，温和坦率地表达心意' }
  }),
  Cups_Knight: Object.freeze({
    shadow: { th: 'เพ้อฝันตามอารมณ์ หนีความจริงเมื่อเจองานหนักหรือปมขัดแย้ง', en: 'passive daydreaming avoiding hard practical friction', zh: '沉溺浪漫想象，遇到现实摩擦就逃避拖延' },
    gift: { th: 'ยึดอุดมคติที่จับต้องได้ รักษาคำพูดด้วยการกระทำสม่ำเสมอ', en: 'committed follow-through grounding sincerity in action', zh: '把理想与温柔落到持续行动上，说到做到' }
  }),
  Cups_Queen: Object.freeze({
    shadow: { th: 'แบกอารมณ์คนอื่นมาเป็นของตัวจนใจล้าและตั้งกำแพงเงียบ', en: 'emotional absorption leading to burnout or silent walls', zh: '过度吸收他人情绪导致内耗，转而沉默设防' },
    gift: { th: 'เข้าใจลึกซึ้งโดยไม่เสียศูนย์ มีขอบเขตที่นุ่มนวลแต่มั่นคง', en: 'calm empathetic receptivity with clear healthy boundaries', zh: '深切共情却不失中心，温柔而清晰地守住边界' }
  }),
  Cups_King: Object.freeze({
    shadow: { th: 'กดอารมณ์ลึกจนดูเฉยชา หรือคุมเกมเงียบด้วยความน้อยใจ', en: 'detached emotional withdrawal or quiet passive control', zh: '把情绪压得太深显得疏离，或暗中以退为进' },
    gift: { th: 'วุฒิภาวะทางใจสูง ดูแลคนรอบข้างด้วยความนิ่งและเมตตา', en: 'steady emotional stewardship holding calm in storms', zh: '情绪沉稳厚重，在风浪中稳稳安顿人心' }
  }),
  Swords_Page: Object.freeze({
    shadow: { th: 'ระแวงจับผิดทุกคำพูด จนฟุ้งซ่านและสร้างปมขัดแย้งเล็กๆ', en: 'scattered hyper-vigilance and nitpicking rumors', zh: '神经过敏、过度抠字眼并陷入无谓猜疑' },
    gift: { th: 'ตั้งคำถามคมชัดอย่างเปิดใจ เช็กข้อเท็จจริงเพื่อเรียนรู้', en: 'alert fact-checking and teachable sharp observation', zh: '敏锐观察并用清醒提问核实事实' }
  }),
  Swords_Knight: Object.freeze({
    shadow: { th: 'คิดเร็วพูดแรงไม่เบรก มองมุมเดียวจนเชือดเฉือนคนรอบข้าง', en: 'blunt tunnel-vision charge causing needless collateral hurt', zh: '言辞过快过锋利、只盯单一念头而误伤人心' },
    gift: { th: 'ตัดความคลุมเครือฉับไวด้วยเหตุผลชัดและน้ำใจที่พอดี', en: 'incisive momentum cutting delay while keeping fair tone', zh: '以理性锐度快速破局，同时顾及沟通分寸' }
  }),
  Swords_Queen: Object.freeze({
    shadow: { th: 'ตั้งกำแพงเย็นชา ปิดใจป้องกันตัวจนคนเข้าหาไม่ติด', en: 'defensive icy wall shutting out honest warmth', zh: '边界筑成冰墙，以冷峻理智挡掉真诚靠近' },
    gift: { th: 'คิดชัดมีขอบเขต พูดตรงอย่างเที่ยงธรรมโดยไม่ทำร้ายใคร', en: 'clear-eyed fairness with crisp, respectful boundaries', zh: '清醒公正且守住底线，不卑不亢讲清道理' }
  }),
  Swords_King: Object.freeze({
    shadow: { th: 'ยึดตรรกะแข็งกระด้างและควบคุมทุกรายละเอียดจนขาดมิติใจคน', en: 'cold intellectual rigidity and detached micromanagement', zh: '唯逻辑至上、冷静到近乎刻板而忽略人心温度' },
    gift: { th: 'ตัดสินใจบนหลักการยุติธรรม มองเกมขาดทั้งระบบระยะยาว', en: 'impartial strategic judgment balancing truth and ethics', zh: '站在全局高度公正裁断，兼顾规则与长远道义' }
  }),
  Pentacles_Page: Object.freeze({
    shadow: { th: 'ลังเลไม่กล้าเริ่มเพราะกลัวไม่สมบูรณ์ ผัดวันในเรื่องพื้นฐาน', en: 'hesitant perfectionism stalling simple practical steps', zh: '因求稳怕错而在起步前犹豫拖延' },
    gift: { th: 'ตั้งใจเรียนรู้ทีละขั้น ลงมือปูฐานจริงอย่างมีวินัย', en: 'grounded curiosity building real skill one step at a time', zh: '踏实好学，一步一个脚印把基础踩稳' }
  }),
  Pentacles_Knight: Object.freeze({
    shadow: { th: 'ดื้อรั้นติดร่องเดิม ช้าจนเสียโอกาสเพราะไม่ยอมปรับวิธี', en: 'stubborn rut resisting necessary adaptation', zh: '固守旧习惯、过于慢热而错失应变时机' },
    gift: { th: 'อึดสม่ำเสมอ ทำตามแผนจนจบงานแบบไว้ใจได้จริง', en: 'committed methodical follow-through finishing the whole mile', zh: '坚韧守信，按步就班把每项承诺做到善终' }
  }),
  Pentacles_Queen: Object.freeze({
    shadow: { th: 'กังวลเรื่องเงินและความปลอดภัยจนหวงของหรือแบกงานคนเดียว', en: 'over-controlling practical care or anxious hoarding', zh: '过度操心现实资源，把所有琐事扛在自己身上' },
    gift: { th: 'ดูแลทรัพยากรและคนรอบตัวให้อบอุ่นมั่นคงอย่างสมดุล', en: 'steady nurturing stewardship sustaining comfort and reserves', zh: '务实温厚地打理资源，在丰足与从容间找到平衡' }
  }),
  Pentacles_King: Object.freeze({
    shadow: { th: 'กลัวความเสี่ยงจนปิดกั้นสิ่งใหม่ ยึดติดสถานะและการควบคุม', en: 'risk-averse rigidity clinging to old control', zh: '过于求稳守成、抗拒合理更新与放权' },
    gift: { th: 'สร้างความมั่งคั่งมั่นคงระยะยาวด้วยวินัยและความรับผิดชอบ', en: 'principled wealth stewardship compounding lasting value', zh: '以长线纪律与可靠担当持续累积稳固成果' }
  })
});

function digitSum(n) {
  let num = Math.abs(Math.trunc(Number(n) || 0));
  let total = 0;
  while (num > 0) {
    total += num % 10;
    num = Math.floor(num / 10);
  }
  return total;
}

function resolveTarotNumericValue(card) {
  const uid = resolveTarotUidEarly(card);
  if (uid.startsWith('M_')) {
    const num = parseInt(uid.slice(2), 10);
    return Number.isInteger(num) && num >= 0 && num <= 21 ? num : null;
  }
  const sep = uid.indexOf('_');
  if (sep > 0) {
    const rank = uid.slice(sep + 1);
    if (PIP_NUMBERS[rank] != null) return PIP_NUMBERS[rank];
    if (COURT_NUMBERS[rank] != null) return COURT_NUMBERS[rank];
  }
  return null;
}

function resolveCardSephirah(card) {
  const uid = resolveTarotUidEarly(card);
  if (uid.startsWith('M_')) {
    const majorId = parseInt(uid.slice(2), 10);
    if (Number.isInteger(majorId) && majorId >= 0 && majorId <= 21) {
      return Math.min(10, Math.max(1, Math.floor((majorId * 9) / 21) + 1));
    }
  }
  const sep = uid.indexOf('_');
  if (sep > 0) {
    const rank = uid.slice(sep + 1);
    if (PIP_NUMBERS[rank] != null) return PIP_NUMBERS[rank];
    if (COURT_SEPHIROTH[rank] != null) return COURT_SEPHIROTH[rank];
  }
  return null;
}

function getMajorShortByUid(uid, target) {
  const idx = parseInt(String(uid || '').replace(/^M_/, ''), 10);
  const meta = MAJOR_ARCANA_QUINT_META[idx];
  if (!meta) return String(uid || '');
  return getLocalizedCardShortName({ uid: `M_${idx}`, name: meta[0], th: meta[1] }, target);
}

/**
 * Compute Tarot Quintessence (0..21 + lesson pair), Qabalistic Sephiroth stage (1..10), and Court Shadow-to-Gift lenses.
 */
export function computeTarotQuintessence(cards = [], options = {}) {
  const target = normalizeLang(options?.lang);
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  if (!list.length) {
    return {
      number: null,
      majorUid: null,
      lessonUid: null,
      reductionChain: [],
      rawSum: 0,
      sephirothStage: null,
      courtShadowToGift: [],
      compactPromptLine: '',
      shortOfflineClause: ''
    };
  }

  let rawSum = 0;
  let validCount = 0;
  const sephirothVals = [];
  const courtShadowToGift = [];

  list.forEach((c, idx) => {
    const numVal = resolveTarotNumericValue(c);
    if (numVal !== null) {
      rawSum += numVal;
      validCount += 1;
    }
    const seph = resolveCardSephirah(c);
    if (seph !== null) sephirothVals.push(seph);

    const uid = resolveTarotUidEarly(c);
    const sepIdx = uid.indexOf('_');
    if (sepIdx > 0) {
      const suit = uid.slice(0, sepIdx);
      const rank = uid.slice(sepIdx + 1);
      const courtMeta = COURT_SHADOW_GIFT_META[`${suit}_${rank}`];
      if (courtMeta) {
        const readableCard = buildReadableCardRef(c, uid);
        const cardElem = resolveCardElement(readableCard) || SUIT_FALLBACK_ELEMENT[suit];
        const neighbors = [list[idx - 1], list[idx + 1]].filter(Boolean);
        const hasWarnOrContraryNeighbor = neighbors.some((nb) => (
          resolveCardTone(nb) === 'warn'
          || classifyElementPair(cardElem, resolveCardElement(nb)).relation === 'contrary'
        ));
        const isShadowActive = Boolean(
          c.reversed || c.isReversed || resolveCardTone(readableCard) === 'warn' || hasWarnOrContraryNeighbor
        );
        courtShadowToGift.push({
          cardUid: uid,
          shortName: getCardShort(readableCard, target),
          suit,
          rank,
          isShadowActive,
          shadow: courtMeta.shadow[target],
          gift: courtMeta.gift[target]
        });
      }
    }
  });

  if (validCount === 0) {
    return {
      number: null,
      majorUid: null,
      lessonUid: null,
      reductionChain: [],
      rawSum: 0,
      sephirothStage: null,
      courtShadowToGift,
      compactPromptLine: '',
      shortOfflineClause: ''
    };
  }

  let number = 0;
  let reductionChain = [0];
  if (rawSum > 0) {
    let reduced = rawSum;
    while (reduced > 21) {
      reduced = digitSum(reduced);
    }
    number = reduced;
    reductionChain = [number];
    let curr = number;
    while (curr >= 10) {
      curr = digitSum(curr);
      reductionChain.push(curr);
    }
  }

  const majorUid = `M_${number}`;
  const lessonNum = number >= 10 ? reductionChain[reductionChain.length - 1] : null;
  const lessonUid = lessonNum != null ? `M_${lessonNum}` : null;

  const dominantSephirah = sephirothVals.length
    ? Math.min(10, Math.max(1, Math.round(sephirothVals.reduce((a, b) => a + b, 0) / sephirothVals.length)))
    : 6;
  const sephMeta = SEPHIROTH_META[dominantSephirah];
  const sephirothStage = {
    dominantSephirah,
    name: sephMeta.name,
    tier: sephMeta.tier,
    label: sephMeta.label[target],
    meaning: sephMeta.meaning[target]
  };

  const majorShort = getMajorShortByUid(majorUid, target);
  const lessonShort = lessonUid ? getMajorShortByUid(lessonUid, target) : '';
  const sephShort = sephMeta.short[target];
  const primaryCourt = courtShadowToGift.find((ct) => ct.isShadowActive) || courtShadowToGift[0] || null;

  const lessonPart = lessonShort
    ? (target === 'en'
        ? ` -> Lesson=${lessonShort}(${lessonNum})`
        : target === 'zh'
          ? ` -> 课题=${lessonShort}(${lessonNum})`
          : ` -> บทเรียน=${lessonShort}(${lessonNum})`)
    : '';

  const courtPart = primaryCourt
    ? (target === 'en'
        ? ` | ${primaryCourt.shortName}: ${clipWordSafe(primaryCourt.isShadowActive ? primaryCourt.shadow : primaryCourt.gift, 38, 'en')}`
        : target === 'zh'
          ? ` | ${primaryCourt.shortName}:${clipWordSafe(primaryCourt.isShadowActive ? primaryCourt.shadow : primaryCourt.gift, 18, 'zh')}`
          : ` | ${primaryCourt.shortName}: ${clipWordSafe(primaryCourt.isShadowActive ? primaryCourt.shadow : primaryCourt.gift, 38, 'th')}`)
    : '';

  const compactPromptLine = clipText(
    target === 'en'
      ? `Quintessence=${majorShort}(${number})${lessonPart} | Sephirah=${sephShort}(${dominantSephirah}/10)${courtPart}`
      : target === 'zh'
        ? `牌阵精髓=${majorShort}(${number})${lessonPart} | 生命之树=${sephShort}(${dominantSephirah}/10)${courtPart}`
        : `แก่นรวมไพ่=${majorShort}(${number})${lessonPart} | ขั้นต้นไม้ชีวิต=${sephShort}(${dominantSephirah}/10)${courtPart}`,
    160
  );

  const shortOfflineClause = clipText(
    lessonShort
      ? (target === 'en'
          ? `Quintessence ${majorShort}/${lessonShort}: ${sephirothStage.meaning}`
          : target === 'zh'
            ? `牌阵精髓${majorShort}/${lessonShort}：${sephirothStage.meaning}`
            : `แก่นไพ่คือ${majorShort}/${lessonShort}: ${sephirothStage.meaning}`)
      : (target === 'en'
          ? `Spread distills to ${majorShort}: ${sephirothStage.meaning}`
          : target === 'zh'
            ? `牌阵归核为${majorShort}：${sephirothStage.meaning}`
            : `แก่นไพ่รวมตัวที่${majorShort}: ${sephirothStage.meaning}`),
    85
  );

  return {
    number,
    majorUid,
    lessonUid,
    reductionChain,
    rawSum,
    sephirothStage,
    courtShadowToGift,
    compactPromptLine,
    shortOfflineClause
  };
}

// =============================================================================
// Section 8: Real-Time Sidereal Planetary Transits (Lahiri Ayanamsa, No Birth Time)
// =============================================================================

const SIDEREAL_SIGNS = Object.freeze([
  { idx: 0, key: 'aries', th: 'ราศีเมษ', shortTh: 'เมษ', en: 'Aries', zh: '白羊宫' },
  { idx: 1, key: 'taurus', th: 'ราศีพฤษภ', shortTh: 'พฤษภ', en: 'Taurus', zh: '金牛宫' },
  { idx: 2, key: 'gemini', th: 'ราศีเมถุน', shortTh: 'เมถุน', en: 'Gemini', zh: '双子宫' },
  { idx: 3, key: 'cancer', th: 'ราศีกรกฎ', shortTh: 'กรกฎ', en: 'Cancer', zh: '巨蟹宫' },
  { idx: 4, key: 'leo', th: 'ราศีสิงห์', shortTh: 'สิงห์', en: 'Leo', zh: '狮子宫' },
  { idx: 5, key: 'virgo', th: 'ราศีกันย์', shortTh: 'กันย์', en: 'Virgo', zh: '室女宫' },
  { idx: 6, key: 'libra', th: 'ราศีตุลย์', shortTh: 'ตุลย์', en: 'Libra', zh: '天秤宫' },
  { idx: 7, key: 'scorpio', th: 'ราศีพิจิก', shortTh: 'พิจิก', en: 'Scorpio', zh: '天蝎宫' },
  { idx: 8, key: 'sagittarius', th: 'ราศีธนู', shortTh: 'ธนู', en: 'Sagittarius', zh: '射手宫' },
  { idx: 9, key: 'capricorn', th: 'ราศีมังกร', shortTh: 'มังกร', en: 'Capricorn', zh: '摩羯宫' },
  { idx: 10, key: 'aquarius', th: 'ราศีกุมภ์', shortTh: 'กุมภ์', en: 'Aquarius', zh: '水瓶宫' },
  { idx: 11, key: 'pisces', th: 'ราศีมีน', shortTh: 'มีน', en: 'Pisces', zh: '双鱼宫' }
]);

const RELATIVE_HOUSE_MEANINGS = Object.freeze({
  1: { th: 'ทับราศีเกิด (จุดโฟกัสชีวิต)', en: '1st house (direct trigger)', zh: '命宫叠合(直接聚焦)' },
  2: { th: 'การเงินและรายได้', en: '2nd house (income & resources)', zh: '财帛宫(收入与资源)' },
  3: { th: 'การติดต่อ สังคม และขยับขยาย', en: '3rd house (outreach & peers)', zh: '迁移沟通(人脉拓展)' },
  4: { th: 'พันธุ บ้าน ครอบครัว และรากฐาน', en: '4th house (home & foundation)', zh: '田宅宫(家业根基)' },
  5: { th: 'ปุตตะ โปรเจกต์ใหม่และการริเริ่ม', en: '5th house (new ventures)', zh: '新创与机遇宫' },
  6: { th: 'อริ อุปสรรคที่ต้องแก้ให้ขาด', en: '6th house (friction to solve)', zh: '磨砺与排障宫' },
  7: { th: 'ปัตนิ เล็งราศีเกิด (คู่ค้า/คู่ครอง)', en: '7th house (opposition / partners)', zh: '对宫关系与合作' },
  8: { th: 'มรณะ จุดเปลี่ยนผ่านและปรับโครงสร้าง', en: '8th house (deep restructuring)', zh: '蜕变与重整宫' },
  9: { th: 'ศุภะ เป้าหมายใหญ่และผู้ใหญ่หนุน', en: '9th house (growth & mentors)', zh: '迁移与贵人远见' },
  10: { th: 'กัมมะ การงานและความรับผิดชอบหลัก', en: '10th house (career & duty)', zh: '事业与责任核心' },
  11: { th: 'ลาภะ โชคลาภและผลตอบแทน', en: '11th house (gains & allies)', zh: '福德与收获宫' },
  12: { th: 'วินาศ เรื่องซ่อนเร้นและเตรียมการเบื้องหลัง', en: '12th house (behind-the-scenes prep)', zh: '隐秘沉淀与蓄力' }
});

const J2000_EL = Object.freeze({
  earth: { a: 1.00000261, e: 0.01671123, de: -0.00004392, I: 0, L: 100.46457166, dL: 35999.37244981, wbar: 102.93768193, dwbar: 0.32327364, node: 0, dnode: 0 },
  jupiter: { a: 5.20288700, e: 0.04838624, de: -0.00013253, I: 1.30439695, L: 34.39644051, dL: 3034.74612775, wbar: 14.72847983, dwbar: 0.21252668, node: 100.47390909, dnode: 0.20469106 },
  saturn: { a: 9.53667594, e: 0.05386179, de: -0.00050991, I: 2.48599187, L: 49.95424423, dL: 1222.49362201, wbar: 92.59887831, dwbar: -0.41897216, node: 113.66242448, dnode: -0.28867794 }
});

const THAI_SIGN_DIGNITY_RULES = Object.freeze({
  jupiter: { own: [8, 11], exalt: [3], detriment: [2, 5], fall: [9] },
  saturn: { own: [9], exalt: [6], detriment: [3], fall: [0] },
  rahu: { own: [10], exalt: [], detriment: [4], fall: [] }
});

function dateToJD(gYear, month, day, hourUtc = 5) {
  return gregorianToJdn(gYear, month, day) - 0.5 + hourUtc / 24;
}

function lahiriAyanamsaDeg(jd) {
  const T = (jd - 2451545.0) / 36525;
  return 23.853055 + 1.39697128 * T;
}

function solveKeplerRad(Mdeg, ecc) {
  const M = normDeg360(Mdeg) * (Math.PI / 180);
  let E = M;
  for (let i = 0; i < 6; i++) {
    E = E - (E - ecc * Math.sin(E) - M) / (1 - ecc * Math.cos(E));
  }
  return E;
}

function helioXY(el, T) {
  const rad = Math.PI / 180;
  const e = el.e + (el.de || 0) * T;
  const I = el.I * rad;
  const L = normDeg360(el.L + el.dL * T);
  const wbar = el.wbar + (el.dwbar || 0) * T;
  const nodeDeg = el.node + (el.dnode || 0) * T;
  const node = nodeDeg * rad;
  const omega = (wbar - nodeDeg) * rad;
  const E = solveKeplerRad(L - wbar, e);
  const xp = el.a * (Math.cos(E) - e);
  const yp = el.a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cosO = Math.cos(node), sinO = Math.sin(node);
  const cosW = Math.cos(omega), sinW = Math.sin(omega);
  const cosI = Math.cos(I), sinI = Math.sin(I);
  return {
    x: (cosW * cosO - sinW * sinO * cosI) * xp + (-sinW * cosO - cosW * sinO * cosI) * yp,
    y: (cosW * sinO + sinW * cosO * cosI) * xp + (-sinW * sinO + cosW * cosO * cosI) * yp
  };
}

function getDignityLabel(planetKey, signIdx, lang) {
  const rule = THAI_SIGN_DIGNITY_RULES[planetKey];
  if (!rule) return '';
  if (rule.own.includes(signIdx)) return lang === 'en' ? 'Own Sign' : lang === 'zh' ? '入庙' : 'เกษตร';
  if (rule.exalt.includes(signIdx)) return lang === 'en' ? 'Exalted' : lang === 'zh' ? '旺相' : 'อุจจ์';
  if (rule.detriment.includes(signIdx)) return lang === 'en' ? 'Detriment' : lang === 'zh' ? '弱势' : 'ประ';
  if (rule.fall.includes(signIdx)) return lang === 'en' ? 'Fall' : lang === 'zh' ? '陷位' : 'นิจ';
  return '';
}

function coerceTransitRefDate(ref) {
  return getBangkokCalendarParts(ref);
}

function computeRawSlowPlanetLongitudes(jd) {
  const T = (jd - 2451545.0) / 36525;
  const ay = lahiriAyanamsaDeg(jd);
  const earth = helioXY(J2000_EL.earth, T);
  const jupXY = helioXY(J2000_EL.jupiter, T);
  const satXY = helioXY(J2000_EL.saturn, T);
  return {
    ay,
    jupiter: Math.atan2(jupXY.y - earth.y, jupXY.x - earth.x) * (180 / Math.PI) - ay,
    saturn: Math.atan2(satXY.y - earth.y, satXY.x - earth.x) * (180 / Math.PI) - ay,
    rahu: (125.04452 - 1934.136261 * T + 0.0020708 * T * T) - ay
  };
}

function signedDegDiff(nextDeg, curDeg) {
  return ((((nextDeg - curDeg) + 540) % 360) + 360) % 360 - 180;
}

// =============================================================================
// Section 8B: Optional Birth-Time Thai Sidereal Lagna (Lahiri Ascendant)
// =============================================================================

const THAI_LAGNA_LORDS = Object.freeze([
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury',
  'venus', 'mars', 'jupiter', 'saturn', 'rahu', 'jupiter'
]);

const THAI_LAGNA_LORD_LABELS = Object.freeze({
  sun: { th: 'อาทิตย์', en: 'Sun', zh: '太阳' },
  moon: { th: 'จันทร์', en: 'Moon', zh: '月亮' },
  mars: { th: 'อังคาร', en: 'Mars', zh: '火星' },
  mercury: { th: 'พุธ', en: 'Mercury', zh: '水星' },
  jupiter: { th: 'พฤหัสบดี', en: 'Jupiter', zh: '木星' },
  venus: { th: 'ศุกร์', en: 'Venus', zh: '金星' },
  saturn: { th: 'เสาร์', en: 'Saturn', zh: '土星' },
  rahu: { th: 'ราหู', en: 'Rahu', zh: '罗睺' }
});

function parseExactBirthClock(birthTime) {
  if (birthTime === undefined || birthTime === null || birthTime === '') return null;
  const raw = String(birthTime).trim();
  const m = raw.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hour = parseInt(m[1], 10);
  const minute = parseInt(m[2], 10);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return {
    hour,
    minute,
    formatted: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  };
}

function getThaiBirthPeriodMeta(hour, lang = 'th') {
  if (hour < 6) {
    return {
      key: 'pre_dawn',
      th: 'ยามดึกก่อนรุ่งสาง (นับวันตามหลักโหราศาสตร์ไทย 06:00 น.)',
      en: 'Pre-Dawn (Thai 06:00 day rule)',
      zh: '黎明前时辰（按泰式06:00换日）',
      label: lang === 'en'
        ? 'Pre-Dawn (Thai 06:00 day rule)'
        : lang === 'zh'
          ? '黎明前时辰（按泰式06:00换日）'
          : 'ยามดึกก่อนรุ่งสาง (นับวันตามหลักโหราศาสตร์ไทย 06:00 น.)'
    };
  }
  if (hour < 12) {
    return {
      key: 'morning',
      th: 'ยามเช้า-สาย',
      en: 'Morning Yam',
      zh: '上午时辰',
      label: lang === 'en' ? 'Morning Yam' : lang === 'zh' ? '上午时辰' : 'ยามเช้า-สาย'
    };
  }
  if (hour < 18) {
    return {
      key: 'afternoon',
      th: 'ยามบ่าย-เย็น',
      en: 'Afternoon Yam',
      zh: '下午时辰',
      label: lang === 'en' ? 'Afternoon Yam' : lang === 'zh' ? '下午时辰' : 'ยามบ่าย-เย็น'
    };
  }
  return {
    key: 'night',
    th: 'ยามค่ำ-กลางคืน',
    en: 'Night Yam',
    zh: '夜间时辰',
    label: lang === 'en' ? 'Night Yam' : lang === 'zh' ? '夜间时辰' : 'ยามค่ำ-กลางคืน'
  };
}

/**
 * Compute authentic Thai Hora / Lahiri Sidereal Lagna (Ascendant) using Meeus obliquity & GMST.
 * Strictly requires an exact HH:MM clock time; returns `{ available: false }` when omitted or keyword-only.
 */
export function computeThaiSiderealLagna(userProfile = {}, options = {}) {
  const target = normalizeLang(options?.lang);
  const birth = resolveBirthDateComponents(userProfile);
  const clock = parseExactBirthClock(userProfile?.birthTime);
  if (!birth || !clock) {
    return { available: false, reason: !birth ? 'MISSING_BIRTH_DATE' : 'MISSING_BIRTH_TIME' };
  }

  const rawLat = options?.lat ?? userProfile?.birthLat;
  const rawLon = options?.lon ?? userProfile?.birthLon;
  const rawTz = options?.tzOffsetHours ?? userProfile?.birthTzOffsetHours;
  const lat = Number.isFinite(Number(rawLat)) ? Number(rawLat) : 13.7563;
  const lon = Number.isFinite(Number(rawLon)) ? Number(rawLon) : 100.5018;
  const tzOffsetHours = Number.isFinite(Number(rawTz)) ? Number(rawTz) : 7;

  const utcHours = clock.hour + clock.minute / 60 - tzOffsetHours;
  const jd = dateToJD(birth.gYear, birth.month, birth.day, utcHours);
  const T = (jd - 2451545.0) / 36525.0;
  const gmstDeg = normDeg360(
    280.46061837
    + 360.98564736629 * (jd - 2451545.0)
    + 0.000387933 * T * T
    - (T * T * T) / 38710000
  );
  const lstDeg = normDeg360(gmstDeg + lon);
  const epsDeg = 23.4392911 - 0.013004167 * T;

  const deg2rad = Math.PI / 180;
  const lstRad = lstDeg * deg2rad;
  const epsRad = epsDeg * deg2rad;
  const latRad = lat * deg2rad;

  // Meeus Astronomical Algorithms: Eastern ecliptic horizon intersection (Ascendant)
  const ascTropicalDeg = normDeg360(
    Math.atan2(
      Math.cos(lstRad),
      -(Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad))
    ) * (180 / Math.PI)
  );
  const ay = lahiriAyanamsaDeg(jd);
  const lagnaSiderealDeg = normDeg360(ascTropicalDeg - ay);
  const signIdx = Math.floor(lagnaSiderealDeg / 30);
  const sign = SIDEREAL_SIGNS[signIdx];
  const degInSign = Number((lagnaSiderealDeg % 30).toFixed(1));
  const lordPlanetKey = THAI_LAGNA_LORDS[signIdx];
  const lordMeta = THAI_LAGNA_LORD_LABELS[lordPlanetKey];
  const lordLabel = lordMeta?.[target] || lordMeta?.th || lordPlanetKey;
  const beforeDawnCutoff = clock.hour < 6;
  const birthPeriod = getThaiBirthPeriodMeta(clock.hour, target);

  const summaryLabel = target === 'en'
    ? `Lagna ${sign.en} (Lord ${lordMeta.en}) · ${clock.formatted}`
    : target === 'zh'
      ? `命宫${sign.zh}（命主${lordMeta.zh}）· ${clock.formatted}`
      : `ลัคนา${sign.shortTh} (ตนุลัคน์${lordMeta.th}) · เวลา ${clock.formatted}`;

  const compactPromptLine = clipText(
    target === 'en'
      ? `Birth Time ${clock.formatted} (${birthPeriod.en}): Lahiri Sidereal Lagna=${sign.en} ${degInSign} deg, Lagna Lord=${lordMeta.en}${beforeDawnCutoff ? ' | Before 06:00 Thai dawn cutoff' : ''}`
      : target === 'zh'
        ? `出生时间 ${clock.formatted}（${birthPeriod.zh}）：恒星拉希里命宫=${sign.zh} ${degInSign}°（命主=${lordMeta.zh}）${beforeDawnCutoff ? ' | 06:00前按泰历前一日计算' : ''}`
        : `ลัคนากำเนิด (นิรายนะลาหิรี) เวลาเกิด ${clock.formatted} น. (${birthPeriod.th}): ลัคนา${sign.th} ${degInSign} องศา ตนุลัคน์ดาว${lordMeta.th}${beforeDawnCutoff ? ' | เกิดก่อน 06:00 น. นับวันตามเกณฑ์โหราศาสตร์ไทย' : ''}`,
    240
  );

  return {
    available: true,
    birthTime: clock.formatted,
    hour: clock.hour,
    minute: clock.minute,
    beforeDawnCutoff,
    lat,
    lon,
    tzOffsetHours,
    ayanamsaDeg: Number(ay.toFixed(2)),
    longitude: Number(lagnaSiderealDeg.toFixed(2)),
    signIdx,
    degInSign,
    sign,
    lordPlanetKey,
    lordMeta,
    lordLabel,
    birthPeriod,
    summaryLabel,
    compactPromptLine
  };
}

/**
 * Compute Birth Sidereal Sun Sign and Real-Time Slow Planetary Transits (Jupiter, Saturn, Rahu) in Lahiri Sidereal Zodiac.
 * Requires only birth date; enriches with authentic Lagna houses when exact HH:MM birthTime is provided.
 */
export function computeSiderealPlanetaryTransits(userProfile = {}, referenceDate = new Date(), options = {}) {
  const target = normalizeLang(options?.lang);
  const birth = resolveBirthDateComponents(userProfile);
  const refCal = coerceTransitRefDate(referenceDate);
  const { year: refY, month: refM, day: refD, isoDate: referenceDateISO } = refCal;

  const refJd = dateToJD(refY, refM, refD, 5); // 12:00 BKK = 05:00 UTC
  const nowPos = computeRawSlowPlanetLongitudes(refJd);
  const nextPos = computeRawSlowPlanetLongitudes(refJd + 1);
  const refAy = nowPos.ay;

  const calcPlanet = (planetKey) => {
    const lonDeg = nowPos[planetKey];
    const signIdx = Math.floor(normDeg360(lonDeg) / 30);
    const sign = SIDEREAL_SIGNS[signIdx];
    const degInSign = Number((normDeg360(lonDeg) % 30).toFixed(1));
    const dignity = getDignityLabel(planetKey, signIdx, target);
    const speedDegPerDay = Number(signedDegDiff(nextPos[planetKey], lonDeg).toFixed(4));
    const isRetrograde = planetKey === 'rahu' ? true : speedDegPerDay < 0;
    const isStationary = planetKey !== 'rahu' && Math.abs(speedDegPerDay) < 0.012;
    return {
      planetKey,
      longitude: Number(normDeg360(lonDeg).toFixed(2)),
      signIdx,
      sign,
      degInSign,
      dignity,
      speedDegPerDay,
      isRetrograde,
      isStationary
    };
  };

  const jupiter = calcPlanet('jupiter');
  const saturn = calcPlanet('saturn');
  const rahu = calcPlanet('rahu');
  const birthLagna = computeThaiSiderealLagna(userProfile, { ...options, lang: target });

  let birthSunSign = null;
  if (birth) {
    const bJd = dateToJD(birth.gYear, birth.month, birth.day, 5);
    const bT = (bJd - 2451545.0) / 36525;
    const bAy = lahiriAyanamsaDeg(bJd);
    const bEarth = helioXY(J2000_EL.earth, bT);
    const bSunLon = Math.atan2(-bEarth.y, -bEarth.x) * (180 / Math.PI) - bAy;
    const bIdx = Math.floor(normDeg360(bSunLon) / 30);
    birthSunSign = {
      signIdx: bIdx,
      longitude: Number(normDeg360(bSunLon).toFixed(2)),
      ...SIDEREAL_SIGNS[bIdx]
    };
  }

  const attachHouse = (tr) => {
    const base = { ...tr, relativeHouse: null, houseMeaning: '' };
    if (birthSunSign) {
      const h = ((tr.signIdx - birthSunSign.signIdx + 12) % 12) + 1;
      base.relativeHouse = h;
      base.houseMeaning = RELATIVE_HOUSE_MEANINGS[h]?.[target] || '';
    }
    if (birthLagna.available) {
      const lh = ((tr.signIdx - birthLagna.signIdx + 12) % 12) + 1;
      base.lagnaHouse = lh;
      base.lagnaHouseMeaning = RELATIVE_HOUSE_MEANINGS[lh]?.[target] || '';
    }
    return base;
  };

  const transits = {
    jupiter: attachHouse(jupiter),
    saturn: attachHouse(saturn),
    rahu: attachHouse(rahu)
  };

  const fmtItem = (lbl, tr) => {
    const signNm = target === 'en' ? tr.sign.en : target === 'zh' ? tr.sign.zh : tr.sign.shortTh;
    const digTag = tr.dignity ? `[${tr.dignity}]` : '';
    const rxTag = tr.planetKey !== 'rahu' && tr.isRetrograde
      ? (target === 'en' ? '[R]' : target === 'zh' ? '[逆行]' : '[พักร์]')
      : '';
    const houseNum = tr.lagnaHouse || tr.relativeHouse;
    const houseMean = tr.lagnaHouse ? tr.lagnaHouseMeaning : tr.houseMeaning;
    const housePrefix = tr.lagnaHouse ? (target === 'en' ? 'LH' : target === 'zh' ? '命宫第' : 'ภพลัค') : (target === 'en' ? 'H' : target === 'zh' ? '第' : 'ภพ');
    const houseTag = houseNum ? `->${housePrefix}${houseNum}(${houseMean})` : '';
    const houseZh = houseNum ? `->${housePrefix}${houseNum}宫(${houseMean})` : '';
    if (target === 'en') return `${lbl} in ${signNm}${digTag}${rxTag}${houseTag}`;
    if (target === 'zh') return `${lbl}在${signNm}${digTag}${rxTag}${houseZh}`;
    return `${lbl}จร${signNm}${digTag}${rxTag}${houseTag}`;
  };

  const lagnaHeader = birthLagna.available
    ? (target === 'en'
        ? `, Lagna=${birthLagna.sign.en}/${birthLagna.lordLabel}`
        : target === 'zh'
          ? `, 命宫=${birthLagna.sign.zh}/${birthLagna.lordLabel}`
          : `, ลัคนา${birthLagna.sign.shortTh}(ตนุลัคน์${birthLagna.lordLabel})`)
    : '';

  const compactPromptLine = clipText(
    target === 'en'
      ? `Sidereal Transits (${referenceDateISO}${birthSunSign ? `, Lahiri Sun=${birthSunSign.en}` : ''}${lagnaHeader}): ${fmtItem('Jupiter', transits.jupiter)} | ${fmtItem('Saturn', transits.saturn)} | ${fmtItem('Rahu', transits.rahu)}`
      : target === 'zh'
        ? `实时恒星行运(${referenceDateISO}${birthSunSign ? `, 恒星本命太阳=${birthSunSign.zh}` : ''}${lagnaHeader}): ${fmtItem('木星', transits.jupiter)} | ${fmtItem('土星', transits.saturn)} | ${fmtItem('罗睺', transits.rahu)}`
        : `ดาวจรใหญ่จริงวันนี้ (${referenceDateISO}${birthSunSign ? `, อาทิตย์กำเนิดนิรายนะลาหิรี=${birthSunSign.th}` : ''}${lagnaHeader}): ${fmtItem('พฤหัส', transits.jupiter)} | ${fmtItem('เสาร์', transits.saturn)} | ${fmtItem('ราหู', transits.rahu)}`,
    340
  );

  const jupHouse = transits.jupiter;
  const satHouse = transits.saturn;
  const jupNum = jupHouse.lagnaHouse || jupHouse.relativeHouse;
  const satNum = satHouse.lagnaHouse || satHouse.relativeHouse;
  const jupMean = jupHouse.lagnaHouse ? jupHouse.lagnaHouseMeaning : jupHouse.houseMeaning;
  const satMean = satHouse.lagnaHouse ? satHouse.lagnaHouseMeaning : satHouse.houseMeaning;
  const shortOfflineClause = (birthSunSign || birthLagna.available)
    ? clipText(
        target === 'en'
          ? `Current Jupiter transit illuminates your H${jupNum} while Saturn tests H${satNum}`
          : target === 'zh'
            ? `当下木星行运照亮第${jupNum}宫，土星则在考验第${satNum}宫的定力`
            : `ดาวพฤหัสจรหนุน${jupMean} ขณะที่เสาร์จรเค้นความนิ่งใน${satMean}`,
        115
      )
    : '';

  return {
    available: true,
    referenceDateISO,
    ayanamsaDeg: Number(refAy.toFixed(2)),
    birthSunSign,
    ...(birthLagna.available ? { birthLagna } : {}),
    transits,
    compactPromptLine,
    shortOfflineClause
  };
}

// =============================================================================
// Section 9: Holistic Thai Name Energy (Lek-Sat Total & Ayatana 6 — No Letters)
// =============================================================================

const THAI_LEKSAT_MAP = Object.freeze({
  'ก': 1, 'ด': 1, 'ถ': 1, 'ท': 1, 'ภ': 1, 'ฤ': 1, 'า': 1, 'ำ': 1, 'ุ': 1, '่': 1,
  'ข': 2, 'ช': 2, 'บ': 2, 'ป': 2, 'ง': 2, 'เ': 2, 'แ': 2, 'ู': 2, '้': 2,
  'ฆ': 3, 'ต': 3, 'ฑ': 3, 'ฒ': 3, '๋': 3,
  'ค': 4, 'ธ': 4, 'ร': 4, 'ญ': 4, 'ษ': 4, 'ะ': 4, 'โ': 4, 'ั': 4, 'ิ': 4,
  'ฉ': 5, 'ฌ': 5, 'ณ': 5, 'น': 5, 'ม': 5, 'ห': 5, 'ฎ': 5, 'ฮ': 5, 'ฬ': 5, 'ึ': 5,
  'จ': 6, 'ล': 6, 'ว': 6, 'อ': 6, 'ใ': 6,
  'ซ': 7, 'ศ': 7, 'ส': 7, 'ี': 7, 'ื': 7, '๊': 7,
  'ย': 8, 'พ': 8, 'ฟ': 8, 'ผ': 8, 'ฝ': 8, '็': 8,
  'ฏ': 9, 'ฐ': 9, 'ไ': 9, '์': 9
});

const PYTHAGOREAN_LATIN_MAP = Object.freeze({
  a: 1, b: 2, c: 3, d: 4, e: 5, f: 8, g: 3, h: 5, i: 1,
  j: 1, k: 2, l: 3, m: 4, n: 5, o: 7, p: 8, q: 1, r: 2,
  s: 3, t: 4, u: 6, v: 6, w: 6, x: 5, y: 1, z: 7
});

const AYATANA6_PROFILES = Object.freeze({
  1: {
    th: { title: 'พลังผู้นำและศักดิ์ศรี', theme: 'กล้าตัดสินใจด้วยตัวเอง เด่นเมื่อคุมทิศทางเอง ต้องระวังแบกความกดดันคนเดียว' },
    en: { title: 'Leadership & Self-Command', theme: 'Thrives when steering the direction independently; watch carrying pressure alone.' },
    zh: { title: '主导与担当能量', theme: '适合独立掌舵与决策，需留意独自承担过高压力。' }
  },
  2: {
    th: { title: 'พลังความเข้าใจและเชื่อมโยง', theme: 'อ่านใจคนเก่ง ประสานความร่วมมือได้ดี จุดอ่อนคือเกรงใจหรือลังเลนานเวลาต้องเลือก' },
    en: { title: 'Empathy & Connection', theme: 'Strong mediator who reads people well; avoid lingering in hesitation to please others.' },
    zh: { title: '共情与连接能量', theme: '善于察觉人心与协调关系，需避免因顾虑他人而迟疑不决。' }
  },
  3: {
    th: { title: 'พลังนักสู้และแรงขับเคลื่อน', theme: 'ลุยเร็ว คิดไว กล้าชนโจทย์ยาก ต้องคุมจังหวะอารมณ์ไม่ให้เร่งหรือปะทะเกินจำเป็น' },
    en: { title: 'Drive & Courage', theme: 'Fast-moving problem solver built for action; pace your temper under tight deadlines.' },
    zh: { title: '行动与突破能量', theme: '反应快、敢于攻坚，需放稳情绪避免急躁硬碰。' }
  },
  4: {
    th: { title: 'พลังสื่อสารและไหวพริบ', theme: 'ปรับตัวเก่ง เจรจาและวิเคราะห์เป็นระบบ จุดที่ต้องระวังคือคิดซ้อนหลายเรื่องจนฟุ้ง' },
    en: { title: 'Clarity & Adaptability', theme: 'Sharp communicator and versatile thinker; guard against mental over-branching.' },
    zh: { title: '沟通与机敏能量', theme: '善于表达与灵活应变，需防过度权衡耗散专注力。' }
  },
  5: {
    th: { title: 'พลังปัญญาและหลักการ', theme: 'มองการณ์ไกล วางแผนเป็นขั้นเป็นตอน น่าเชื่อถือ ระวังยึดมาตรฐานสูงจนตึงเกินไป' },
    en: { title: 'Wisdom & Principle', theme: 'Strategic and trustworthy planner; keep high standards from turning overly rigid.' },
    zh: { title: '智慧与格局能量', theme: '讲求逻辑与长远规划，值得信赖，但忌标准过严导致紧绷。' }
  },
  6: {
    th: { title: 'พลังเสน่ห์และสมดุลชีวิต', theme: 'ดึงดูดโอกาสและผู้คนด้วยรสนิยมกับความจริงใจ ควรแยกเรื่องใจออกจากตัวเลขให้ชัด' },
    en: { title: 'Magnetism & Balance', theme: 'Draws goodwill and opportunities through warmth and taste; keep boundaries clear.' },
    zh: { title: '魅力与平衡能量', theme: '以真诚与审美吸引贵人与机会，宜分清情感与现实边界。' }
  },
  7: {
    th: { title: 'พลังความอึดและโครงสร้าง', theme: 'อดทนสร้างผลระยะยาวได้จริง ไม่ยอมแพ้ง่าย ต้องระวังแบกความเครียดเงียบๆ จนล้า' },
    en: { title: 'Endurance & Structure', theme: 'Built for lasting results through patience; watch bottling up stress quietly.' },
    zh: { title: '坚韧与稳固能量', theme: '能踏实熬出长期成果，需留意长期默默扛压导致耗竭。' }
  },
  8: {
    th: { title: 'พลังพลิกแพลงและวิสัยทัศน์กว้าง', theme: 'จับกระแสเก่ง กล้าลองของใหม่และพลิกเกมไว ระวังใจร้อนเปลี่ยนทิศก่อนฐานนิ่ง' },
    en: { title: 'Resourcefulness & Reach', theme: 'Spotted early trends and pivots sharply; let foundations settle before leaping.' },
    zh: { title: '应变与开拓能量', theme: '嗅觉敏锐、擅长破局与革新，需等根基站稳再加速转向。' }
  },
  9: {
    th: { title: 'พลังตกผลึกและจังหวะหนุน', theme: 'มีเซนส์และภาพใหญ่ที่ชัดกว่าคนทั่วไป เด่นเมื่อทำเรื่องที่มีคุณค่าระยะยาว' },
    en: { title: 'Insight & Long Horizon', theme: 'Strong intuition and big-picture compass; shines in meaningful long-term craft.' },
    zh: { title: '洞察与远见能量', theme: '直觉与大局观突出，适合深耕有长期价值的事业。' }
  }
});

/**
 * Compute holistic full-name energy (Thai Lek-Sat total & Ayatana 6 archetype 1..9)
 * without citing any individual letters from the name.
 */
export function computeHolisticNameEnergy(fullName = '', options = {}) {
  const target = normalizeLang(options?.lang);
  const cleaned = String(fullName || '').replace(/\s+/g, '');
  if (!cleaned) {
    return { available: false, reason: 'EMPTY_NAME' };
  }

  let totalValue = 0;
  let letterCount = 0;
  for (const ch of cleaned) {
    if (Object.prototype.hasOwnProperty.call(THAI_LEKSAT_MAP, ch)) {
      totalValue += THAI_LEKSAT_MAP[ch];
      letterCount += 1;
      continue;
    }
    const low = ch.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(PYTHAGOREAN_LATIN_MAP, low)) {
      totalValue += PYTHAGOREAN_LATIN_MAP[low];
      letterCount += 1;
    }
  }

  if (letterCount === 0 || totalValue <= 0) {
    return { available: false, reason: 'NO_SUPPORTED_CHARS' };
  }

  const ayatana6 = ((totalValue - 1) % 9) + 1;
  const profile = AYATANA6_PROFILES[ayatana6]?.[target] || AYATANA6_PROFILES[ayatana6]?.th;

  const compactPromptLine = clipText(
    target === 'en'
      ? `Holistic Name Energy (Total ${totalValue}, Ayatana 6 = ${ayatana6} · ${profile.title}): ${profile.theme} (read holistically; never cite individual letters)`
      : target === 'zh'
        ? `姓名整体能量（总格 ${totalValue}，六根归数 ${ayatana6} · ${profile.title}）：${profile.theme}（仅作整体结合生辰与牌面解读，严禁拆解单个字母）`
        : `ภาพรวมพลังชื่อจริง (เลขศาสตร์รวม ${totalValue}, อายตนะ 6 = ${ayatana6} · ${profile.title}): ${profile.theme}`,
    220
  );

  const shortOfflineClause = clipText(
    target === 'en'
      ? `overall name energy aligns with ${profile.title} (${ayatana6})`
      : target === 'zh'
        ? `姓名整体能量趋向${profile.title}（${ayatana6}）`
        : `ภาพรวมพลังชื่อจริงหนุนด้าน${profile.title} (อายตนะ 6 = ${ayatana6})`,
    95
  );

  return {
    available: true,
    totalValue,
    ayatana6,
    title: profile.title,
    theme: profile.theme,
    compactPromptLine,
    shortOfflineClause
  };
}
