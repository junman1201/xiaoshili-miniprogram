// Reviewed menu keys keep browsing groups independent of legacy database categories.
// New projects must be assigned explicitly after their content has been reviewed.
export const CARE_COLLECTIONS = [
  {
    name: '古法减重', english: 'TRADITIONAL BODY CARE',
    note: '汉方调理，关注体质与轻盈状态',
    image: '/static/images/editorial/v1/service-weight-easy.jpg',
    keys: ['weight-endocrine', 'weight-easy', 'conditioning-lean', 'tcm-seabuckthorn'],
  },
  {
    name: '科技减脂', english: 'BODY CONTOURING',
    note: '仪器护理，关注体态与身体线条',
    image: '/static/images/editorial/v1/service-shaping-indiba.jpg',
    keys: ['weight-indiba', 'shaping-robolex', 'shaping-indiba', 'shaping-naris', 'shaping-cavitzero'],
  },
  {
    name: '面部护理', english: 'FACIAL RITUAL',
    note: '简洁步骤，回应当下肤况',
    image: '/static/images/editorial/v1/service-facial-simone.jpg',
    keys: ['facial-simone', 'facial-super-three', 'facial-super-five', 'facial-super-diamond',
      'antiage-spa', 'antiage-biodroga', 'antiage-eye', 'antiage-firming', 'antiage-magic-hand'],
  },
  {
    name: '身体护理', english: 'BODY & MIND',
    note: '在安静空间里放松紧绷',
    image: '/static/images/editorial/v1/service-body-balance.jpg',
    keys: ['conditioning-local', 'conditioning-full', 'conditioning-qi',
      'women-kncipp-care', 'women-kncipp-detox', 'women-swiss-small', 'women-swiss-full', 'women-hip',
      'tcm-spleen', 'tcm-digestion', 'tcm-shoulder', 'tcm-head', 'tcm-balance', 'tcm-zen',
      'body-balance', 'body-hot-stone'],
  },
];

export function matchesServiceCategory(service, category) {
  if (category === '全部') return true;
  const collection = CARE_COLLECTIONS.find(item => item.name === category);
  return collection ? (service.collection ? service.collection === category : collection.keys.includes(service.menu_key)) : service.category === category;
}
