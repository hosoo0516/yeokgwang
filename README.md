# 역광 주의

AI가 추천한 명소에서 **몇 시에 서야 얼굴이 밝게 찍히는지** 알려 주는 웹입니다.
내일 친구나 연인과 사진 찍으러 갈 사람이 약속 시각을 정할 때 씁니다.

- 첫 화면은 명소를 3D로 세운 화면입니다. 시간 막대를 밀면 그 시각의 햇빛과 그늘이 모델 얼굴에 그대로 드러납니다.
- 순위 지도에서는 AI 추천 순위와 지금 얼굴이 밝은 명소를 한눈에 봅니다.
- 밝은 시간이 없는 날에는 다음으로 밝은 날을 알려 주고, 누르면 그날로 넘어갑니다.
- 고른 시각을 캘린더 파일로 담거나 같이 갈 친구에게 보냅니다.
- 화면을 내리면 그날의 밝은 시각 순서와 달마다 밝은 시간을 봅니다. 명소마다(`/places/…/`), 질문마다(`/questions/…/`) 주소가 따로 있습니다.

데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr/c/places-travel-attractions)

## 실행 방법

Node.js 22 이상이 필요합니다. 설치할 패키지는 없습니다.

```
copy .env.example .env.local     # 파일을 열어 GENRANK_API_KEY에 키를 넣습니다
npm run data                     # GenRank 데이터를 받아 data/genrank.json에 저장
npm run build                    # dist/에 페이지 생성
npm start                        # http://localhost:4173
npm test
```

키가 없어도 저장소에 든 `data/genrank.json`으로 `npm run build`와 `npm start`가 됩니다. 순위 없는 견본은 `npm run build -- --sample`로 만들고, 견본은 검색 노출을 막아 둡니다.

## 쓴 GenRank.com API

| 경로 | 쓰는 곳 |
|---|---|
| `GET /api/v2/categories/places-travel-attractions/rankings` | 어떤 명소를 보여 줄지, 추천 순위 |
| `GET /api/v2/categories/places-travel-attractions/questions` | 질문별 페이지 |
| `GET /api/v2/questions/results` | 최근 4주 답변 가운데 명소를 언급한 답변 수, 시간대나 역광을 적은 답변 수 |

API는 빌드 전에만 부르고 키는 브라우저로 보내지 않습니다. 같은 주의 데이터가 있으면 다시 읽지 않습니다. 답변 원문은 저장하지 않습니다.

## 계산 방법과 한계

- 해의 방위와 높이는 NOAA 근사식으로 계산합니다(`src/sun.js`).
- 얼굴이 향하는 쪽은 서는 자리와 배경의 지도 좌표로 구합니다(`src/spots.js`).
- 건물과 산이 해를 가리는 시각은 그늘로 칩니다(`src/shade.js`).
- 이 셋을 합쳐 하루의 빛을 정하는 곳은 `src/day.js` 하나입니다. 화면, 순위 지도, 달마다 표, 빌드가 모두 이 계산을 씁니다.
- 구름 예보는 Open-Meteo에서 받아 글로만 알려 주고 시각 계산에는 넣지 않습니다.
- "시간대를 적은 답변"은 `오후 3시`, `일몰`, `이른 아침` 같은 낱말이, "역광을 적은 답변"은 `역광`, `순광` 같은 낱말이 있는지로 셉니다(`src/genrank.js`).

## 첫 화면: 3D와 순위 지도

GenRank AI 추천 순위에 있는 야외 명소 13곳을 3D로 세웠습니다. `/places/n-seoul-tower/?d=2027-01-10`처럼 명소와 날짜를 주소로 바로 열 수 있습니다. 오른쪽 아래 순위 지도의 핀 숫자는 GenRank 순위, 핀 색은 고른 시각에 얼굴에 닿는 빛입니다.

순위 목록은 번호가 건너뛰지 않도록 3D가 없는 곳도 이유와 함께 보여 줍니다. `해외`, `실내`, `넓은 지역` 구분은 GenRank 값이 아니라 `src/skip.js`에서 직접 나눈 것입니다.

- 자리와 배경: `src/spots.js`
- 땅, 건물, 물, 나무: `scripts/map3d.mjs`가 받아 둔 원본을 줄여 `public/3d/map/`에 저장합니다(광안대교는 `scripts/map3d.py`).
- 그늘: `src/shade.js`가 건물과 산의 하늘선을 만들고, 빌드가 순위와 함께 `dist/3d/spots.json`에 넣습니다.
- 하늘, 물결, 땅의 결은 `public/3d/sky.js`가 해 높이에 맞춰 그립니다. 구름은 꾸밈이며 실제 날씨가 아닙니다.
- 상징 건물(`public/3d/landmarks.js`)과 사람(`public/3d/people.js`)은 코드로 직접 만들었습니다. 겉모습은 단순화했습니다.
- "가까이" 화면의 촬영 자리(`public/3d/sets.js`)는 그 명소에서 사진을 많이 찍는 곳의 사진을 보고 13곳을 손으로 지은 무대입니다. 돌, 기와, 나무 같은 재질과 부품은 `public/3d/kit.js`가 코드로 그립니다. 실제 치수를 잰 모형이 아니며, 나무와 꽃 위치, 철마다 바뀌는 잎 색은 꾸밈입니다.
- 가까이 화면은 한 바퀴 돌려 볼 수 있습니다. 찍는 사람 뒤와 양옆은 `public/3d/backs.js`가 짓는데, 사진이 아니라 그 방향에 실제로 있는 산, 건물, 길을 어림한 것입니다. 옆에서 볼 때 두 사람을 가리는 담과 나무는 잠시 치웁니다.
- 얼굴이 밝은지 어두운지는 무대가 아니라 실제 건물과 산 자료로 계산합니다. 밝다고 나온 시각에는 무대의 나무나 처마 그림자가 얼굴을 가리지 않게 비우고, 그늘이라고 나온 시각에는 두 사람 둘레를 그늘로 덮습니다. "동네" 화면은 실제 지도 자료로 세운 모습입니다.

어림한 것: OSM에 층수가 없는 건물의 높이, 숲 안 나무의 위치, 전주와 감천 전망 자리의 높이. 땅 높이는 약 30m 간격 자료라 가파른 곳이 낮게 나옵니다(성산일출봉 꼭대기 약 142m, 실제 약 180m). 나무 그늘은 시각 계산에 넣지 않습니다.

자료: © OpenStreetMap contributors(ODbL), [Terrain Tiles](https://github.com/tilezen/joerd/blob/master/docs/attribution.md), Natural Earth(공공 영역), three.js 0.170.0(MIT, jsDelivr).

## 배포

GitHub Pages로 배포합니다(`.github/workflows/deploy.yml`). 저장소 설정의 Pages 소스를 GitHub Actions로 바꾸고, Actions 비밀 값에 `GENRANK_API_KEY`를 넣습니다. 월·화요일 오전에 새 주 데이터가 있으면 갱신합니다.

## 출처와 AI 사용

- 좌표: © OpenStreetMap contributors (ODbL)
- 구름 예보: Open-Meteo
- 글꼴: Pretendard, Gowun Batang (SIL Open Font License)
- 코드와 3D 모형, 문구, 시연 영상을 만드는 데 Claude를 썼습니다.
