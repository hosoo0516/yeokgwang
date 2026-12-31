// GenRank 순위와 답변에 나온 이름을 우리 명소와 잇는다. 서는 자리와 배경은 spots.js에 있다.
const P = [
  { id: 'gyeongbokgung', name: '경복궁', area: '서울 종로구', match: ['경복궁'] },
  { id: 'n-seoul-tower', name: 'N서울타워', area: '서울 용산구', match: ['N서울타워', '남산서울타워', '남산타워'] },
  { id: 'bukchon', name: '북촌 한옥마을', area: '서울 종로구', match: ['북촌 한옥마을', '북촌'] },
  { id: 'naksan', name: '낙산공원', area: '서울 종로구', match: ['낙산공원', '서울 낙산공원 성곽길'] },
  { id: 'gwangan-bridge', name: '광안대교', area: '부산 수영구', match: ['광안대교', '광안리', '광안리 해수욕장'] },
  { id: 'seongsan', name: '성산일출봉', area: '제주 서귀포시', match: ['성산일출봉'] },
  { id: 'bulguksa', name: '불국사', area: '경북 경주시', match: ['불국사'] },
  { id: 'jeonju-hanok', name: '전주 한옥마을', area: '전북 전주시', match: ['전주 한옥마을'] },
  { id: 'cheomseongdae', name: '첨성대', area: '경북 경주시', match: ['첨성대'] },
  { id: 'donggung', name: '동궁과 월지', area: '경북 경주시', match: ['동궁과 월지'] },
  { id: 'seoul-forest', name: '서울숲', area: '서울 성동구', match: ['서울숲'] },
  { id: 'gamcheon', name: '감천문화마을', area: '부산 사하구', match: ['감천문화마을'] },
  { id: 'banpo', name: '반포한강공원', area: '서울 서초구', match: ['반포한강공원'] },
];
export const places = P;
const norm = (s) => s.toLowerCase().replace(/\s|\(.*?\)/g, '');
export const findPlace = (name) => places.find((p) => p.match.some((m) => norm(m) === norm(name)));
