// Everyday activity themes; dates are confirmed by the store.
export const activityThemes = [
  {
    "id": "care-day",
    "category": "护理体验",
    "title": "会员护理日",
    "subtitle": "留一点时间，听听身体的感受",
    "image": "/static/images/store-lounge.jpg",
    "description": "从日常护理的疑问聊起，和顾问一起了解自己的护理偏好，让每一次到店都更有方向。",
    "highlights": [
      "日常护理交流",
      "护理方式介绍",
      "个人需求沟通"
    ],
    "details": "围绕日常护理习惯、关注部位与体验偏好展开交流。具体体验内容及参与条件以门店公布为准。"
  },
  {
    "id": "aroma-gathering",
    "category": "主题沙龙",
    "title": "芳香放松小聚",
    "subtitle": "在香气与闲谈之间，慢下来",
    "image": "/static/images/editorial/v1/product-spa.jpg",
    "description": "认识植物香气，分享自己的放松方式。在轻松的交流中，为忙碌的日常留下一段安静时光。",
    "highlights": [
      "认识植物香气",
      "分享放松习惯",
      "交流体验偏好"
    ],
    "details": "以植物香气与日常放松为交流主题。具体内容、所用材料及是否收费请向门店确认。"
  },
  {
    "id": "birthday-gathering",
    "category": "生日关怀",
    "title": "生日月相聚",
    "subtitle": "把这个月的一天，留给自己",
    "image": "/static/images/store-flowers.jpg",
    "description": "与门店聊聊生日月的相聚安排，用一次轻松的到店交流，为自己的生日留下温暖记忆。",
    "highlights": [
      "生日月交流",
      "到店相聚",
      "专属心意沟通"
    ],
    "details": "生日月主题的参与方式、具体日期与关怀安排，以门店当期公布为准；可先咨询心仪门店。"
  }
];

// Transcribed from the four supplied anniversary posters. Amounts are recharge tiers.
// October extras retain their original wording; no current validity is inferred.
export const anniversaryOffers = [
  { amount: 10000, bonus: 3000, experiences: 1, facialValue: 1280, extraCare: '肩颈疼痛管理 / INDIBA 眼部热护理 2 选 1', tone: 'champagne' },
  { amount: 20000, bonus: 8000, experiences: 3, facialValue: 3840, extraCare: '肩颈疼痛管理 / INDIBA 眼部热护理 各一次', tone: 'sage' },
  { amount: 30000, bonus: 14000, experiences: 6, facialValue: 7680, extraCare: '肩颈疼痛管理 / INDIBA 眼部热护理 6 次', tone: 'umber' },
  { amount: 50000, bonus: 20000, experiences: 12, facialValue: 15360, extraCare: '肩颈疼痛管理 / INDIBA 眼部热护理 12 次', tone: 'ink' },
].sort((a, b) => a.amount - b.amount).map(offer => ({
  ...offer,
  id: `anniversary-${offer.amount}`,
  kind: 'anniversary',
  title: `12 周年店庆 · 充值 ¥${offer.amount.toLocaleString('en-US')}`,
  poster: `/static/images/activities/anniversary-${offer.amount}.jpg`,
  gifts: [
    { name: '【美濃烧】日本江户小纹 匠人手作茶杯礼品套装', value: 980 },
    ...(offer.amount > 10000 ? [{ name: '日本 Refa 黎珐塑形护发精油', value: 298 }] : []),
  ],
}));

export const activityCatalog = [...anniversaryOffers, ...activityThemes];
