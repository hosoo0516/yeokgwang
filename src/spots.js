// 3D로 세운 명소. stand=찍는 사람과 모델이 서는 자리, look=배경. 좌표 © OpenStreetMap contributors
// flat: 이 반지름(m) 안은 평평하게, side: 가까이 볼 때 카메라가 비켜서는 각도, aside: 배경이 얼굴에 가리지 않게 카메라를 비켜 트는 각도
// fov·tilt: 휴대폰 화각과 올려 드는 각도, ahead: 동네 보기에서 바라보는 거리, lift: 전망 자리가 둘레 땅보다 높은 만큼(어림)
export const SPOTS = {
  'gyeongbokgung': { stand: [37.57792, 126.976955], look: [37.57852, 126.976946], where: '근정전 앞마당', back: '근정전', flat: 900, side: 26, wear: 'hanbok', roofs: 'palace' },
  'n-seoul-tower': { stand: [37.554329, 126.985357], look: [37.5512692, 126.9882959], where: '잠두봉 포토아일랜드', back: 'N서울타워', aside: 11, fov: 58, tilt: 13, ahead: 420, side: 20, trees: 1 },
  'bukchon': { stand: [37.582508, 126.983702], look: [37.583319, 126.983379], where: '북촌5경 골목', back: '오르막 한옥 골목', side: 15, wear: 'hanbok', roofs: 'hanok' },
  'naksan': { stand: [37.5805339, 127.0076085], look: [37.5512692, 126.9882959], where: '낙산공원', back: '남산과 시내', aside: 8, haze: 14000, ahead: 520, side: 24, trees: 0.5 },
  'gwangan-bridge': { stand: [35.1517892, 129.1176595], look: [35.1457694, 129.1283669], where: '광안리해수욕장', back: '광안대교', flat: 1e4, side: 24 },
  'seongsan': { stand: [33.4537662, 126.9255233], look: [33.4588891, 126.9408178], where: '광치기해변', back: '성산일출봉', near: 2300, ahead: 420, side: 26 },
  'bulguksa': { stand: [35.789537, 129.33219], look: [35.789848, 129.332123], where: '청운교·백운교 앞', back: '자하문', flat: 110, side: 26, trees: 1 },
  'jeonju-hanok': { stand: [35.815377, 127.154377], look: [35.8153, 127.149729], where: '오목대 전망 자리', back: '한옥마을 지붕', lift: 7, side: 22, wear: 'hanbok', roofs: 'hanok', trees: 0.5 },
  'cheomseongdae': { stand: [35.834565, 129.218984], look: [35.834702, 129.218984], where: '첨성대 남쪽', back: '첨성대', flat: 900, side: 28, wear: 'hanbok' },
  'donggung': { stand: [35.83478, 129.2276], look: [35.8348, 129.22656], where: '월지 동쪽 못가', back: '복원 전각', flat: 900, side: 24, wear: 'hanbok', trees: 0.4 },
  'seoul-forest': { stand: [37.5433175, 127.0332118], look: [37.5445, 127.0332118], where: '서울숲', back: '숲길', flat: 900, side: 22, trees: 1 },
  'gamcheon': { stand: [35.09778, 129.008596], look: [35.096, 129.0076], where: '어린왕자상 옆', back: '계단식 마을', near: 800, lift: 9, side: 24, roofs: 'color' },
  'banpo': { stand: [37.5105, 126.99507], look: [37.5118, 126.995], where: '반포한강공원 물가', back: '세빛섬', flat: 2600, side: 24 },
};
