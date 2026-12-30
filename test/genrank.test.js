import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { shrink, usable, TIME_WORDS, LIGHT_WORDS, link } from '../src/genrank.js';
import { places, findPlace } from '../src/places.js';
import { whySkipped } from '../src/skip.js';
// API 문서의 응답 모양대로 만든 가짜 응답
const resp = (m, text, names, status = 'ok') => ({ model_id: m, status, response_text: text, entities: names.map((n) => ({ name: n, slug: n })) });
const input = {
  now: '2027-01-01T00:00:00Z',
  pages: [{ week_start: '2026-12-27', total: 3, rankings: [
    { name: 'N서울타워', slug: 'n서울타워', rank: 1, previous_rank: 1 },
    { name: '모르는 곳', slug: 'x', rank: 2, previous_rank: null },
    { name: '남산서울타워', slug: 'y', rank: 3, previous_rank: 9 }] }],
  bulk: { results: [{ question: { slug: 'q', text: '질문', status: 'active' }, week_start: '2026-12-27', responses: [
    resp('a', '경복궁은 오전 10시쯤 좋아요', ['경복궁', '경복궁']), resp('b', '경복궁과 광안대교', ['경복궁', '광안대교']),
    resp('c', '', ['첨성대'], 'failed')],
    entities: [{ id: '1', slug: '광안대교', name: '광안대교' }, { id: '2', slug: '광안리-해수욕장', name: '광안리 해수욕장' }, { id: '3', slug: '경복궁', name: '경복궁' }, { id: '4', slug: '첨성대', name: '첨성대' }],
    cells_4w: { cells: [['1', 'a', 1], ['1', 'b', 1], ['2', 'a', 3], ['2', 'b', 0], ['3', 'a', 4], ['3', 'b', 2], ['4', 'a', 0], ['4', 'b', 0]].map(([entity_id, model_id, mentions]) => ({ entity_id, model_id, mentions, trials: 4 })) } }] },
};
test('응답을 줄인다', () => {
  const d = shrink(input);
  assert.deepEqual(d.rankings.map((r) => [r.place, r.rank]), [['n-seoul-tower', 1]]);
  assert.deepEqual(d.others, [], '우리 명소보다 아래 순위는 남기지 않는다');
  const q = d.questions[0];
  assert.equal(q.answers, 2); assert.equal(q.withTime, 1);
  assert.deepEqual(q.picks.map((p) => [p.place, p.name, p.mentions, p.trials]), [['gyeongbokgung', '경복궁', 6, 8], ['gwangan-bridge', '광안리 해수욕장', 3, 8]]);
  assert.ok(!JSON.stringify(d).includes('오전 10시쯤 좋아요'), '답변 원문을 저장하지 않는다');
});
test('시간대 낱말', () => {
  for (const s of ['오후 3시에 가세요', '일몰 무렵', '이른 아침 추천']) assert.ok(TIME_WORDS.test(s), s);
  for (const s of ['24시간 운영', '서울 도시 여행', '3시간 걸려요', '성산일출봉·우도', '일출 명소', '아름다운 노을과 해변']) assert.ok(!TIME_WORDS.test(s), s);
});
test('햇빛 낱말과 쓸 수 있는 질문', () => {
  assert.ok(LIGHT_WORDS.test('오전에는 역광이에요')); assert.ok(LIGHT_WORDS.test('해를 등지고 서세요')); assert.ok(!LIGHT_WORDS.test('해운대 방향으로 가세요'));
  const picks = [{ place: 'banpo', mentions: 1 }];
  assert.ok(usable({ text: '데이트하기 좋은 명소', picks })); assert.ok(!usable({ text: '야경 예쁜 명소 어디야?', picks })); assert.ok(!usable({ text: '실내 명소', picks: [] }));
});
test('명소 이름과 주소', () => {
  assert.equal(findPlace('별마당 도서관 (Starfield Library)'), undefined);
  assert.equal(findPlace('전주한옥마을').id, 'jeonju-hanok');
  assert.equal(new Set(places.map((p) => p.id)).size, places.length);
  assert.ok(link.entity('경복궁').endsWith('%EA%B2%BD%EB%B3%B5%EA%B6%81'));
});
test('지도 좌표로 계산한 촬영 방향', () => {
  const cam = Object.fromEntries(places.map((p) => [p.id, p.cam]));
  assert.ok(cam.gyeongbokgung < 10); assert.ok(cam['gwangan-bridge'] > 100 && cam['gwangan-bridge'] < 130);
});
test('우리 명소 사이에 낀 순위는 이름을 남긴다', () => {
  const [page] = input.pages, d = shrink({ ...input, pages: [{ ...page, rankings: [...page.rankings, { name: '경복궁', slug: '경복궁', rank: 4 }, { name: '끝', slug: 'z', rank: 5 }] }] });
  assert.deepEqual(d.others.map((o) => [o.rank, o.name]), [[2, '모르는 곳'], [3, '남산서울타워']]);
});
test('저장한 순위는 번호가 끊기지 않고 빠진 이유가 있다', async () => {
  const d = JSON.parse(await readFile(new URL('../data/genrank.json', import.meta.url), 'utf8')), all = [...d.rankings, ...d.others].map((r) => r.rank).sort((a, b) => a - b);
  assert.deepEqual(all, all.map((_, i) => i + 1));
  assert.equal(whySkipped('에펠탑'), '해외'); assert.equal(whySkipped('별마당 도서관 (Starfield Library)'), '실내'); assert.equal(whySkipped('처음 보는 곳'), '아직 3D 없음');
});
