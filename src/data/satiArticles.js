/**
 * SATI Editorial Articles & Divination Guides (Pure Zero-DOM ES Module)
 * Full trilingual support (th / en / zh). Strict zero-emoji and zero-AI-mention compliance.
 */

export const SATI_ARTICLES = Object.freeze([
  {
    id: 'tarot-78-reversed',
    artKey: 'deck78',
    imageUrl: '/images/articles/article-tarot78.jpg',
    readMinutes: 5,
    category: {
      th: 'พื้นฐานไพ่ทาโรต์',
      en: 'Tarot Foundations',
      zh: '塔罗基础'
    },
    title: {
      th: 'คู่มือไพ่ทาโรต์ไรเดอร์-เวต 78 ใบ และความหมายของไพ่กลับหัว',
      en: 'Understanding the 78-Card Rider-Waite Deck & Reversed Cards',
      zh: '深入理解 78 张韦特塔罗牌与逆位牌的真实含义'
    },
    excerpt: {
      th: 'แยกความต่างระหว่างไพ่ชุดใหญ่ 22 ใบ กับไพ่ชุดเล็ก 56 ใบ พร้อมวิธีอ่านไพ่กลับหัวแบบมีสติโดยไม่ตื่นตระหนก',
      en: 'Explore how the 22 Major Arcana and 56 Minor Arcana work together, and read reversals as timing cues rather than bad omens.',
      zh: '厘清 22 张大阿尔克那与 56 张小阿尔克那的分工，并用理性的视角解读逆位牌所提示的阻塞与时机。'
    },
    sections: {
      th: [
        {
          heading: 'โครงสร้างสำรับ 78 ใบที่ต้องรู้ก่อนหยิบไพ่',
          body: 'ไพ่ชุดใหญ่ (Major Arcana) 22 ใบ สะท้อนบทเรียนหลัก จุดเปลี่ยนสำคัญ และกระแสชีวิตระยะยาว ส่วนไพ่ชุดเล็ก (Minor Arcana) 56 ใบ แบ่งตาม 4 ธาตุ คือ ไม้เท้า (ไฟ-แรงลงมือ), ถ้วย (น้ำ-อารมณ์และความสัมพันธ์), ดาบ (ลม-ความคิดและการตัดสินใจ) และเหรียญ (ดิน-การงาน การเงิน และสิ่งที่จับต้องได้) เมื่ออ่านร่วมกันจึงเห็นทั้งภาพใหญ่และรายละเอียดในชีวิตประจำวัน'
        },
        {
          heading: 'ไพ่กลับหัวไม่ใช่เรื่องร้ายเสมอไป',
          body: 'หลายคนกังวลทันทีเมื่อเห็นไพ่กลับหัว แต่ในสำรับแห่งสติ ไพ่กลับหัวทำหน้าที่เหมือนไฟเตือนจังหวะ เช่น พลังงานยังสุกงอมไม่เต็มที่ ต้องจัดการภายในใจก่อน หรือเรื่องที่ถามกำลังมีแรงต้านแฝงที่ควรชะลอและตรวจสอบรายละเอียดเพิ่ม การเห็นสัญญาณล่วงหน้าช่วยให้คุณปรับท่าทีได้ทันท่วงที'
        },
        {
          heading: 'เคล็ดลับการอ่านไพ่ด้วยตัวเองบนโต๊ะ 3 มิติ',
          body: 'ทุกครั้งที่เปิดไพ่บน SATI สำรับจะจำไพ่ที่ถูกหยิบแยกออกจากกองทิ้งจนกว่ารอบนั้นจะจบ คุณสามารถสังเกตทั้งทิศทางธาตุและตำแหน่งที่ไพ่วางเรียง หากต้องการเน้นความหมายแบบตรงตัว สามารถเปิดหรือปิดโหมดไพ่กลับหัวได้ในเมนูตั้งค่า'
        }
      ],
      en: [
        {
          heading: 'How the 78 Cards Divide Life Experience',
          body: 'The 22 Major Arcana mark turning points, deep lessons, and defining seasons of life. The 56 Minor Arcana map day-to-day reality across four elements: Wands (fire and drive), Cups (water and emotion), Swords (air and clarity), and Pentacles (earth, work, and material footing).'
        },
        {
          heading: 'Reversed Cards Are Timing Cues, Not Doom',
          body: 'A reversed card rarely predicts failure. More often it highlights energy that is delayed, turned inward, overloaded, or waiting for honest review. Treating reversals as practical calibration helps you act with calm precision instead of fear.'
        },
        {
          heading: 'Making the Most of the Live 3D Deck',
          body: 'SATI tracks opened cards separately from the remaining deck inside each session, keeping your reading consistent. Whenever you prefer upright-only spreads, you can toggle reversed cards inside the Settings dialog.'
        }
      ],
      zh: [
        {
          heading: '78 张牌如何划分人生课题',
          body: '22 张大阿尔克那代表人生的关键转折与深层课题，而 56 张小阿尔克那则通过四大元素映射日常细节：权杖（火与行动）、圣杯（水与情感）、宝剑（风与思辨）、星币（土与现实资源）。两者结合才能看清全局与细节。'
        },
        {
          heading: '逆位牌不是厄运，而是节奏提示',
          body: '看到逆位不必急着紧张。在思谛牌桌上，逆位更像是一个提醒信号：能量可能尚未成熟、向内收束、过度紧绷，或是需要你放慢脚步核对事实。看清阻力反而有助于你及时调整策略。'
        },
        {
          heading: '在 3D 牌桌上运用完整牌组',
          body: '每轮抽出的牌都会与未开牌堆清晰区分，确保上下文连贯。如果你偏好纯正位解读，也可以随时在设置中开启或关闭逆位牌选项。'
        }
      ]
    }
  },
  {
    id: 'thai-thaksa-lagna',
    artKey: 'thaksa',
    imageUrl: '/images/articles/article-thaksa-lagna.jpg',
    readMinutes: 6,
    category: {
      th: 'โหราศาสตร์ไทย',
      en: 'Thai Astrology',
      zh: '泰式命理'
    },
    title: {
      th: 'โหราศาสตร์ทักษาไทย เลข 7 ตัว 9 ฐาน และลัคนาราศีจากเวลาเกิด',
      en: 'Thai Thaksa, 7-Number 9-Base & Optional Birth-Time Lagna',
      zh: '泰式八宫ทักษา、七数九基与出生时间命宫解读'
    },
    excerpt: {
      th: 'เข้าใจเหตุผลว่าทำไมการใส่เวลาเกิด (ไม่บังคับ) จึงช่วยแยกวันเกิดช่วงก่อน 06:00 น. พุธกลางคืนราหู และลัคนาราศีลาหิรีได้แม่นขึ้น',
      en: 'Learn why entering an optional birth time unlocks the 06:00 Thai dawn day rule, Wednesday Night Rahu, and the authentic Lahiri Lagna ascendant.',
      zh: '了解为何选填出生时间可以解锁泰式 06:00 换日规则、周三夜罗睺以及真正的拉希里恒星命宫。'
    },
    sections: {
      th: [
        {
          heading: 'วงล้อทักษาไทย 8 ภูมิ และพลังวันเกิด',
          body: 'ศาสตร์ทักษาไทยจัดวางดาวทั้ง 8 ดวง (อาทิตย์ จันทร์ อังคาร พุธ เสาร์ พฤหัสบดี ราหู ศุกร์) เป็นภูมิบริวาร อายุ เดช ศรี มูละ อุตสาหะ มนตรี และกาลกิณี เมื่อเดินทักษาจรตามอายุย่างแต่ละปี จึงเห็นว่าช่วงนี้เรื่องไหนมีแรงหนุน และจุดไหนควรระวังเป็นพิเศษ'
        },
        {
          heading: 'กฎตัดวันใหม่ 06:00 น. และพุธกลางคืน (ราหู)',
          body: 'ตามหลักโหราศาสตร์ไทย วันใหม่จะเริ่มตอนรุ่งสาง 06:00 น. ไม่ใช่เที่ยงคืน ดังนั้นคนที่เกิดระหว่าง 00:00–05:59 น. จะนับเป็นวันเกิดก่อนหน้าตามเกณฑ์ไทย และผู้ที่เกิดคืนวันพุธ (18:00–05:59 น.) จะตกอยู่ใต้พลังดาวราหูซึ่งมีจังหวะชีวิตและธาตุแตกต่างจากพุธกลางวันชัดเจน'
        },
        {
          heading: 'ลัคนาราศีนิรายนะลาหิรีเมื่อระบุเวลาเกิด',
          body: 'หากคุณไม่ทราบเวลาเกิด SATI ยังคงคำนวณทักษาไทย เลข 7 ตัว 9 ฐาน และราศีอาทิตย์ได้ครบถ้วน แต่เมื่อเลือกกรอกเวลาเกิด (ชม.:นาที) ระบบจะคำนวณลัคนาราศีแท้แบบลาหิรีพร้อมดาวตนุลัคน์และช่วงยามเกิด เพื่อจับจังหวะดาวจรใหญ่ (พฤหัสบดี เสาร์ ราหู) ที่กระทบภพชีวิตของคุณได้ละเอียดขึ้นอีกชั้น'
        }
      ],
      en: [
        {
          heading: 'The Eight-Planet Thaksa Wheel',
          body: 'Traditional Thai Thaksa arranges eight celestial bodies (Sun, Moon, Mars, Mercury, Saturn, Jupiter, Rahu, Venus) across eight life roles from support and vitality to wealth, effort, mentors, and friction points. Stepping the wheel by annual age reveals shifting focus areas each year.'
        },
        {
          heading: 'The 06:00 Dawn Rule & Wednesday Night Rahu',
          body: 'In Thai astrology a new day begins at 06:00 AM rather than midnight. Births between 00:00 and 05:59 belong to the previous Thai weekday, and Wednesday night births (18:00–05:59) align with Rahu instead of Mercury.'
        },
        {
          heading: 'What Optional Birth Time Unlocks',
          body: 'Even without a birth time, SATI computes your full Thaksa, 7-Number 9-Base, and Lahiri Sun sign. Entering an optional HH:MM birth time adds your authentic Sidereal Lagna (Ascendant), Lagna Lord, and birth Yam so slow planetary transits map directly to your personal houses.'
        }
      ],
      zh: [
        {
          heading: '八星轮转与泰式ทักษา本命格局',
          body: '泰式ทักษา将太阳、月亮、火星、水星、土星、木星、罗睺、金星排入八宫角色，涵盖人缘、精力、权势、福气、根基、勤勉、贵人与忌点。结合每年虚岁流年轮转，能看清不同阶段的重心所在。'
        },
        {
          heading: '06:00 换日规则与周三夜罗睺',
          body: '传统泰历以清晨 06:00 作为新的一天起点，而非午夜零点。因此 00:00–05:59 出生者归属前一个泰历日，而周三 18:00 至次日 05:59 出生者则受罗睺主导，与白昼水星格局截然不同。'
        },
        {
          heading: '选填出生时间带来的精准维度',
          body: '即便不知道出生时间，思谛仍可完整推算ทักษา、七数九基与恒星太阳星座。若补充具体时分，系统将额外计算拉希里恒星命宫（Lagna）、命主星与出生时辰，让木星、土星、罗睺的行运落宫更贴合你的人生节奏。'
        }
      ]
    }
  },
  {
    id: 'how-to-ask-tarot',
    artKey: 'questions',
    imageUrl: '/images/articles/article-ask-tarot.jpg',
    readMinutes: 4,
    category: {
      th: 'เทคนิคการถามไพ่',
      en: 'Asking Better Questions',
      zh: '提问技巧'
    },
    title: {
      th: 'วิธีตั้งคำถามหน้าโต๊ะไพ่ให้ได้คำตอบแม่นยำและนำไปใช้ได้จริง',
      en: 'How to Frame Clear Questions That Lead to Actionable Readings',
      zh: '如何在牌桌前提出清晰问题，获得真正可执行的指引'
    },
    excerpt: {
      th: 'เปลี่ยนคำถามกว้างๆ หรือถามแบบรอโชคชะตา เป็นคำถามที่เจาะจงกรอบเวลาและบทบาทของตัวคุณเอง',
      en: 'Shift from vague fortune-seeking prompts to focused, time-bounded questions that put real choices back in your hands.',
      zh: '把宽泛被动的问题转化为有时间范围、有自身主动权的具体提问。'
    },
    sections: {
      th: [
        {
          heading: 'หลีกเลี่ยงคำถามกว้างเกินไปเมื่อต้องการคำตอบชัด',
          body: 'แทนที่จะถามว่า "ชีวิตปีนี้ดีไหม" ลองระบุหมวดและกรอบเวลาให้ชัด เช่น "งานสายที่ทำอยู่ควรอยู่ต่อหรือเริ่มยื่นที่ใหม่ในช่วง 3-6 เดือนข้างหน้า" หน้าไพ่จะสะท้อนเงื่อนไขจริงและข้อแลกเปลี่ยนได้ตรงจุดมากขึ้น'
        },
        {
          heading: 'ใส่บริบทสั้นๆ ตามความเป็นจริง',
          body: 'การเล่าสถานการณ์จริงสัก 1-2 ประโยค เช่น สถานะความสัมพันธ์ปัจจุบัน ข้อจำกัดด้านงบประมาณ หรือสิ่งที่กำลังลังเลอยู่ ช่วยให้การเชื่อมโยงหน้าไพ่กับทักษาไทยตรงกับชีวิตของคุณจริง ไม่ใช่คำอธิบายเหมารวม'
        },
        {
          heading: 'ตั้งใจถามเพื่อเห็นทางเลือก ไม่ใช่ปล่อยให้ไพ่ตัดสินแทน',
          body: 'คำถามที่ดีที่สุดคือคำถามที่ช่วยให้คุณตัดสินใจอย่างมีสติ เช่น "จุดเสี่ยงที่ผมมองข้ามในดีลนี้คืออะไร" หรือ "ควรปรับวิธีคุยกับอีกฝ่ายอย่างไรให้สถานการณ์คลี่คลาย" เพราะอำนาจการลงมือทำยังอยู่ในมือคุณเสมอ'
        }
      ],
      en: [
        {
          heading: 'Replace Vague Prompts with Scope and Timeframe',
          body: 'Instead of asking "Will this year be good?", frame the exact area and horizon: "Should I stay in my current role or test new offers over the next 3 to 6 months?" Focused context draws sharper meaning from the cards.'
        },
        {
          heading: 'Share One or Two Honest Facts',
          body: 'Adding brief context—such as your current work setup, relationship stage, or real constraint—grounds the reading in your actual situation rather than generic textbook lines.'
        },
        {
          heading: 'Ask to See Choices, Not Surrender Control',
          body: 'Questions like "What blind spot am I missing?" or "How should I approach this talk?" yield practical clarity while keeping final judgment firmly in your own hands.'
        }
      ],
      zh: [
        {
          heading: '用具体范围和时间窗口取代空泛提问',
          body: '与其问“我今年运势好吗？”，不如具体到：“未来 3 到 6 个月，我适合留在现岗位还是开始看新机会？”边界越清晰，牌面给出的取舍与提示越扎实。'
        },
        {
          heading: '补充一两句真实背景',
          body: '简单交代当下的状态、预算限制或核心犹豫点，能让牌阵与泰式命盘更贴合你的现实处境，而不是停留在泛泛而谈。'
        },
        {
          heading: '借牌面看清盲区，把决定权留在手中',
          body: '最有价值的问题往往聚焦在“我忽略了什么风险？”或“如何沟通才能缓和局面？”。占卜的作用是照亮选项，而不是替你做决定。'
        }
      ]
    }
  },
  {
    id: 'spread-1-3-10-guide',
    artKey: 'spreads',
    imageUrl: '/images/articles/article-spreads.jpg',
    readMinutes: 5,
    category: {
      th: 'การเลือกผังไพ่',
      en: 'Spread Selection',
      zh: '牌阵选择'
    },
    title: {
      th: 'ความรัก การงาน การเงิน ควรเลือกเปิดไพ่ 1, 3 หรือ 10 ใบแบบไหนดี',
      en: 'Choosing 1, 3, or 10 Cards for Love, Career & Money Questions',
      zh: '感情、事业、财运问题，何时选 1 张、3 张或 10 张牌阵'
    },
    excerpt: {
      th: 'เปรียบเทียบข้อดีของผังไพ่ทั้ง 3 รูปแบบใน SATI เพื่อให้เลือกหยิบได้คุ้มจังหวะและตรงกับระดับความลึกของเรื่องที่ถาม',
      en: 'Match the depth of your question with the right spread format—from a brisk 1-card pulse check to the full 10-card Celtic Cross.',
      zh: '对比思谛三种核心牌阵的适用场景，让你根据问题的复杂程度选出最匹配的解读深度。'
    },
    sections: {
      th: [
        {
          heading: 'ผัง 1 ใบ: เช็กจังหวะประจำวันและคำถามด่วน',
          body: 'เหมาะสำหรับการหยิบไพ่เตือนสติรายวัน เช็กบรรยากาศวันนี้ หรือถามคำถามสั้นๆ ที่ต้องการคำตอบตรงแกนภายในไม่กี่วินาที เหมาะทั้งกับผู้ที่เพิ่งเริ่มต้นลองเปิดไพ่ครั้งแรกและคนที่แวะมาตั้งสติก่อนเริ่มงาน'
        },
        {
          heading: 'ผัง 3 ใบ: เจาะประเด็น รัก งาน เงิน และตัวเลือก',
          body: 'เป็นผังที่ลงตัวที่สุดสำหรับคำถามเฉพาะเรื่อง เช่น อดีต-ปัจจุบัน-อนาคต, ความรู้สึกเรา-อีกฝ่าย-ทิศทางสัมพันธ์ หรือเปรียบเทียบทางเลือก A กับ B เพื่อให้เห็นทั้งต้นเหตุและแนวโน้มที่ต้องจับตา'
        },
        {
          heading: 'ผังใหญ่ 10 ใบ (Celtic Cross): มองพื้นดวงและภาพยาว 1-2 ปี',
          body: 'ใช้เมื่อโจทย์มีความซับซ้อนหลายตัวแปร เช่น การผูกพื้นดวงกำเนิด 10 ใบแรก การวางแผนย้ายงานใหญ่ ลงทุนก้อนสำคัญ หรือสำรวจแนวโน้มระยะยาว 6-24 เดือน ผังนี้จะกางให้เห็นทั้งแก่นปัญหา อุปสรรคแฝง คนรอบข้าง จิตใต้สำนึก และจุดเปลี่ยนสำคัญครบทุกมุม'
        }
      ],
      en: [
        {
          heading: '1-Card Draw: Daily Pulse & Fast Clarity',
          body: 'Ideal for a mindful morning check-in or one direct question where you want a clean, immediate focal point without heavy complexity.'
        },
        {
          heading: '3-Card Spread: Focused Love, Work & Decisions',
          body: 'The most balanced spread for everyday crossroads—mapping Cause, Friction, and Trajectory, or comparing Option A versus Option B side by side.'
        },
        {
          heading: '10-Card Celtic Cross: Natal Blueprint & Long Horizon',
          body: 'Best reserved for layered turning points: establishing your 10-card natal chart, major career pivots, property choices, or a 6-to-24-month strategic outlook.'
        }
      ],
      zh: [
        {
          heading: '单张牌：每日醒觉与快速定调',
          body: '适合晨间状态校准、当天节奏提醒，或针对一个单一小问题获取直截了当的核心指引。'
        },
        {
          heading: '三张牌阵：聚焦感情、职场与二选一',
          body: '最实用的主力牌阵。可清晰拆解现状-阻碍-走向、彼此心态，或是对比两个选项的利弊与代价。'
        },
        {
          heading: '十张凯尔特十字：本命底盘与中长期全局',
          body: '适用于多变量的重要转折，例如建立个人 10 张本命盘、重大职业转型、置业评估，或审视未来 6 到 24 个月的关键变化节点。'
        }
      ]
    }
  }
]);

export function getSatiArticleById(articleId) {
  const id = String(articleId || '').trim();
  return SATI_ARTICLES.find((a) => a.id === id) || null;
}
