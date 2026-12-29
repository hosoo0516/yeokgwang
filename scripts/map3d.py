# OpenStreetMap(Overpass) 응답을 3D 화면용 작은 파일로 줄인다. 단위 m, x=동, z=남, 원점=서는 자리.
# 사용: python scripts/map3d.py <overpass.json> public/3d/map/gwangan-bridge.json
import json, math, sys
LAT, LON = 35.1517892, 129.1176595  # 모래사장 안에서 건물 그늘이 적은 자리
KX, KZ = 111320 * math.cos(math.radians(LAT)), -110950
xy = lambda p: ((p['lon'] - LON) * KX, (p['lat'] - LAT) * KZ)
def simp(pts, tol):
    if len(pts) < 3: return pts
    (ax, ay), (bx, by) = pts[0], pts[-1]
    L = math.hypot(bx - ax, by - ay)
    d = [abs((bx-ax)*(ay-y) - (ax-x)*(by-ay)) / L if L > .01 else math.hypot(x-ax, y-ay) for x, y in pts]
    i = max(range(len(d)), key=d.__getitem__)
    return [pts[0], pts[-1]] if d[i] < tol else simp(pts[:i+1], tol)[:-1] + simp(pts[i:], tol)
flat = lambda pts, n=1: [round(v, n) for p in pts for v in p]
def area(p): return abs(sum(p[i-1][0]*p[i][1] - p[i][0]*p[i-1][1] for i in range(len(p)))) / 2
els = json.load(open(sys.argv[1], encoding='utf-8'))['elements']
E = [e for e in els if 'geometry' in e]
buildings, guessed = [], 0
for e in E:
    t = e['tags']
    if 'building' not in t: continue
    p = simp([xy(q) for q in e['geometry']], .4)[:-1]
    if len(p) < 3 or area(p) < 12: continue
    try: h = float(str(t.get('height', '')).replace('m', ''))
    except ValueError:
        try: h = float(t['building:levels']) * 3.2 + 1
        except (KeyError, ValueError): h = 8 if area(p) < 150 else 13; guessed += 1
    buildings.append([round(h, 1)] + flat(p))
coast = [[xy(q) for q in e['geometry']] for e in E if e['tags'].get('natural') == 'coastline' and e['geometry'][0] != e['geometry'][-1]]
def chain(cs):
    cs = cs[:]; out = []
    while cs:
        c = cs.pop(0); go = True
        while go:
            go = False
            for o in cs:
                if math.dist(c[-1], o[0]) < .5: c = c + o[1:]; cs.remove(o); go = True; break
                if math.dist(o[-1], c[0]) < .5: c = o + c[1:]; cs.remove(o); go = True; break
        out.append(c)
    return out
land = []
for c in chain(coast):
    a, b = c[0], c[-1]
    print('해안선', len(c), [round(v) for v in a + b])
    side = 6000 if max(p[0] for p in c) > 3000 else -6000   # 진행 방향 왼쪽이 땅
    land.append(flat(simp(c, 1.2) + [(side, b[1]), (side, a[1])], 0))
beach = [flat(simp([xy(q) for q in e['geometry']], 1)[:-1]) for e in E if e['tags'].get('natural') == 'beach']
W = {'secondary': 16, 'tertiary': 11, 'residential': 6, 'pedestrian': 6}
roads = [[W[e['tags']['highway']]] + flat(simp([xy(q) for q in e['geometry']], .8)) for e in E if e['tags'].get('highway') in W and 'man_made' not in e['tags'] and 'bridge' not in e['tags']]
deck = {e['id']: [xy(q) for q in e['geometry']] for e in E if e['tags'].get('name') == '광안대로'}
ends = [xy({'lat': 35.148996, 'lon': 129.1314637}), xy({'lat': 35.1425428, 'lon': 129.12527})]
out = dict(stand=[LAT, LON], src='© OpenStreetMap contributors (ODbL)', guessed=guessed, buildings=buildings, land=land, beach=beach, roads=roads,
           bridge=dict(ends=[[round(v, 1) for v in p] for p in ends], approach=[flat(simp(p, 1)) for i, p in deck.items() if i in (382760156, 580959067, 382760546)]))
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('건물', len(buildings), '높이 어림', guessed, '길', len(roads), '다리 길이', round(math.dist(*ends)))
B = beach[0]; pts = list(zip(B[::2], B[1::2]))
ins = False
for i in range(len(pts)):
    (x1, y1), (x2, y2) = pts[i-1], pts[i]
    if (y1 > 0) != (y2 > 0) and 0 < (x2-x1)*(-y1)/(y2-y1) + x1: ins = not ins
print('서는 자리가 모래사장 안인가', ins, '가장 가까운 건물(m)', round(min(min(math.hypot(x, z) for x, z in zip(b[1::2], b[2::2])) for b in buildings)))
