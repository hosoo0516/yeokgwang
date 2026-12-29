// 좌표: © OpenStreetMap contributors (ODbL). cam은 서는 자리(from)에서 배경(to)을 보는 방위로 계산한다.
// from/to가 없는 곳은 정해진 배경이 없어 사용자가 방향을 고른다.
import { bearing } from './sun.js';
const P = [
  { id: 'gyeongbokgung', name: '경복궁', area: '서울 종로구', art: 'palace', match: ['경복궁'],
    stand: '근정문 앞', back: '근정전', from: [37.5777381, 126.9769467], to: [37.5785445, 126.9769904] },
  { id: 'n-seoul-tower', name: 'N서울타워', area: '서울 용산구', art: 'tower', match: ['N서울타워', '남산서울타워', '남산타워'],
    stand: '잠두봉 포토아일랜드', back: '타워', from: [37.554329, 126.985357], to: [37.5512692, 126.9882959] },
  { id: 'bukchon', name: '북촌 한옥마을', area: '서울 종로구', art: 'alley', match: ['북촌 한옥마을', '북촌한옥마을', '북촌'],
    stand: '가회동 골목 아래쪽(북촌5경)', back: '오르막 한옥 지붕', from: [37.582508, 126.983702], to: [37.583319, 126.983379] },
  { id: 'naksan', name: '낙산공원', area: '서울 종로구', art: 'tower', match: ['낙산공원', '서울 낙산공원 성곽길'],
    stand: '낙산공원', back: '남산 쪽 시내', from: [37.5805339, 127.0076085], to: [37.5512692, 126.9882959] },
  { id: 'gwangan-bridge', name: '광안대교', area: '부산 수영구', art: 'bridge', match: ['광안대교', '광안리', '광안리 해수욕장', '광안리해수욕장'],
    stand: '광안리해수욕장', back: '광안대교', from: [35.1508879, 129.1167806], to: [35.1456901, 129.1283872] },
  { id: 'seongsan', name: '성산일출봉', area: '제주 서귀포시', art: 'peak', match: ['성산일출봉'],
    stand: '광치기해변', back: '성산일출봉', from: [33.4537662, 126.9255233], to: [33.4588891, 126.9408178] },
  { id: 'bulguksa', name: '불국사', area: '경북 경주시', art: 'palace', match: ['불국사'],
    stand: '청운교·백운교 앞', back: '자하문', from: [35.789701, 129.33216], to: [35.790153, 129.332064] },
  { id: 'jeonju-hanok', name: '전주 한옥마을', area: '전북 전주시', art: 'alley', match: ['전주 한옥마을', '전주한옥마을'],
    stand: '오목대', back: '한옥마을 지붕', from: [35.814393, 127.154498], to: [35.8153, 127.149729] },
  { id: 'cheomseongdae', name: '첨성대', area: '경북 경주시', art: 'stone', match: ['첨성대'], at: [35.834704, 129.218985] },
  { id: 'donggung', name: '동궁과 월지', area: '경북 경주시', art: 'palace', match: ['동궁과 월지', '동궁과월지'], at: [35.8347003, 129.2264375] },
  { id: 'seoul-forest', name: '서울숲', area: '서울 성동구', art: 'trees', match: ['서울숲'], at: [37.5433175, 127.0332118] },
  { id: 'gamcheon', name: '감천문화마을', area: '부산 사하구', art: 'alley', match: ['감천문화마을'], at: [35.0963371, 129.0087897] },
  { id: 'banpo', name: '반포한강공원', area: '서울 서초구', art: 'bridge', match: ['반포한강공원', '반포 한강공원'], at: [37.508873, 126.9939435] },
];
const pt = ([lat, lon]) => ({ lat, lon });
export const places = P.map(({ from, to, at, ...p }) => {
  const c = pt(from || at);
  return { ...p, ...c, fixed: !!from, cam: from ? Math.round(bearing(pt(from), pt(to))) : 0 };
});
export const DIRS = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
export const dirName = (deg) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
const norm = (s) => s.toLowerCase().replace(/\s|\(.*?\)/g, '');
export const findPlace = (name) => places.find((p) => p.match.some((m) => norm(m) === norm(name)));
