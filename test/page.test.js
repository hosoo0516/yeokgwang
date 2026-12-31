import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextTurn, topBright, weekendOf, addDays, sumOf } from '../src/day.js';
import { orderList, plateText, rankNote, weekNote, pickLine, planCell, soonList, ics } from '../src/views.js';
const root = new URL('../', import.meta.url), spot = (o) => ({ id: 'x', name: '첨성대', where: '남쪽', back: '첨성대', stand: [37.5665, 126.978], cam: 0, sky: Array(360).fill(0), rank: 3, prev: 5, url: 'https://www.genrank.com/ko-kr/e/x', ...o });
const src = { url: 'https://www.genrank.com/ko-kr/c/places-travel-attractions', week: '2026-12-27', total: 665 };

// 주마다 순위와 질문이 바뀌어도 배포가 멈추지 않도록, 그 주의 숫자가 아니라 지켜야 할 모양만 본다
function checkPages(dir) {
  execFileSync(process.execPath, [join(dir, 'scripts/build.mjs')]);
  const data = JSON.parse(readFileSync(join(dir, 'data/genrank.json'), 'utf8')), ranked = new Set(data.rankings.map((r) => r.place));
  const pages = ['index.html', ...['places', 'questions'].flatMap((d) => readdirSync(join(dir, 'dist', d)).map((n) => `${d}/${n}/index.html`))];
  assert.equal(pages.filter((p) => p.startsWith('places/')).length, 13);
  for (const p of pages) {
    const h = readFileSync(join(dir, 'dist', p), 'utf8'), id = h.match(/data-place="([\w-]+)"/)[1];
    assert.match(h, ranked.has(id) ? /AI 추천 관광 명소 <b>\d+위<\/b><small>출처: GenRank\.com<\/small>/ : /순위에는 없어요<small>출처: GenRank\.com<\/small>/, p);
    assert.match(h, /출처: <a href="https:\/\/www\.genrank\.com\/[^"]+">GenRank\.com/, p);
    assert.match(h, /class="intro"><b>역광 주의<\/b> AI 추천 명소에서/, p); assert.match(h, /id="pick">.*(먼저예요|번째예요|가장 높아요|밝게 찍혀요|시간이 없어요)/, p);
    assert.match(h, /<b>이번 주말<\/b>/, p); assert.match(h, /다음에 오면 달라져요/, p);
    assert.doesNotMatch(h, /<!--[가-힣 ]+-->|undefined|NaN/, p);
    const no = [...h.matchAll(/<a class="no" href="([^"]+)"[^>]*>(\d+)</g)]; // 순위 목록은 번호마다 링크가 있고 끊기지 않는다
    assert.deepEqual(no.map((m) => +m[2]), no.map((_, i) => i + 1), p); assert.ok(no.every((m) => m[1].startsWith('https://www.genrank.com/')), p);
    assert.match(h, /id="src">\d+월 \d+일, /, p); // 적힌 시각이 어느 날의 것인지 늘 함께 적는다
  }
}
test('모든 페이지의 원본 HTML에 출처와 GenRank 링크가 있다', () => checkPages(fileURLToPath(root)));
test('명소가 순위에서 빠지고 질문이 줄어든 주에도 페이지가 만들어진다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'yeokgwang-'));
  try {
    for (const d of ['data', 'public', 'scripts', 'src', 'package.json']) cpSync(new URL(d, root), join(dir, d), { recursive: true });
    const f = join(dir, 'data/genrank.json'), d = JSON.parse(readFileSync(f, 'utf8')), [out] = d.rankings.splice(1, 1); d.rankings.pop(); d.questions.pop(); d.questions.shift();
    d.others.push({ rank: out.rank, slug: 'new', name: '처음 보는 곳' }); const last = Math.max(...d.rankings.map((r) => r.rank)); d.others = d.others.filter((o) => o.rank < last); writeFileSync(f, JSON.stringify(d));
    checkPages(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('주말, 밝은 시간이 바뀌는 날, 첫 화면 명소', () => {
  assert.equal(weekendOf('2026-12-31'), '2027-01-02'); assert.equal(weekendOf('2027-01-03'), '2027-01-03'); assert.equal(weekendOf('2027-01-04'), '2027-01-09');
  assert.equal(nextTurn(spot(), '2027-01-09'), null);
  const dark = spot({ id: 'dark', cam: 180, rank: 1 }); assert.equal(sumOf(dark, '2027-01-09').windows.length, 0);
  assert.equal(topBright([dark, spot({ id: 'b', rank: 7 }), spot({ id: 'a', rank: 4 })], '2027-01-09').id, 'a');
  assert.equal(topBright([dark], '2027-01-09').id, 'dark', '밝은 곳이 없어도 한 곳은 연다');
});
test('첫 화면의 결론은 순위와 이날의 빛으로 정해진다', () => {
  const D = '2027-01-09', dark = spot({ id: 'd', name: '어두운산', cam: 180, rank: 1 }), a = spot({ id: 'a', name: '밝은숲', rank: 4 }), b = spot({ id: 'b', name: '밝은다리', rank: 7 }), all = [dark, a, b];
  const say = (s, list = all) => pickLine(list, s, D, '/').replace(/<[^>]*>/g, '');
  assert.equal(say(a), 'AI 추천 1위 어두운산은 이날 밝은 시간이 없어요. 밝은 곳 중에는 4위 밝은숲이 먼저예요.');
  assert.equal(say(b), 'AI 추천 7위, 이날 밝은 2곳 중에는 2번째예요. 첫 번째는 4위 밝은숲이에요.');
  assert.equal(say(dark), 'AI 추천 1위지만 이날은 밝은 시간이 없어요. 밝은 곳 중에는 4위 밝은숲이 먼저예요.');
  assert.match(say(a, [a, b]), /순위가 가장 높아요/); assert.match(say(spot({ rank: 1 }), [spot({ rank: 1 })]), /얼굴도 밝게/);
  assert.match(say(a, [dark, spot({ id: 'e', cam: 180, rank: 2 }), a]), /순위가 더 높은 2곳은 이날/); assert.match(say(spot({ id: 'n', rank: null })), /순위에는 없는 곳이에요\. 밝은 곳 중에는 4위/);
  assert.equal(say(dark, [dark]), '이날은 살펴본 명소 모두 얼굴이 밝은 시간이 없어요.');
  assert.match(pickLine(all, dark, D, '/x/'), /data-id="a" data-day="2027-01-09" href="\/x\/places\/a\/\?d=2027-01-09"/);
});
test('빈 결과와 오래된 자료를 글로 알린다', () => {
  assert.match(orderList([], '2027-01-09', '/'), /아직 없어요/);
  assert.match(soonList([spot({ prev: 3 })], '2027-01-09', '/', src), /바뀌는 곳이 없어요[\s\S]*지난주와 순위가 같아요/);
  assert.match(plateText(spot({ rank: null })), /순위에는 없어요/); assert.doesNotMatch(rankNote(spot({ rank: null }), src, '2026-12-31'), /null|undefined/);
  assert.doesNotMatch(weekNote('2026-12-27', '2027-01-04'), /못해/); assert.match(weekNote('2026-12-27', '2027-01-20'), /받지 못해/);
});
test('약속은 지나면 사라지고, 캘린더에는 전날 저녁 알림이 있다', () => {
  const plan = { id: 'x', ymd: '2027-01-09', min: 750 }, at = (d) => planCell(plan, [spot()], d, '/');
  assert.match(at('2027-01-07'), /2일 전/); assert.match(at('2027-01-09'), /오늘/); assert.equal(at(addDays('2027-01-09', 1)), '');
  assert.equal(planCell(null, [spot()], '2027-01-07', '/'), ''); assert.equal(planCell({ ...plan, id: '없음' }, [spot()], '2027-01-07', '/'), '');
  assert.equal(planCell({ id: 'x', ymd: '<b>', min: 1 }, [spot()], '2027-01-07', '/'), '');
  const file = (now) => ics(spot(), '2027-01-09', 750, 'good', 'https://example.com/', new Date(now));
  assert.match(file('2027-01-01T00:00:00Z'), /TRIGGER:-PT990M/); assert.doesNotMatch(file('2027-01-08T12:00:00Z'), /VALARM/);
});
