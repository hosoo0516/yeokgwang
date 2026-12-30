// GenRank.com API v2 응답을 이 서비스에 필요한 만큼만 줄인다. 답변 원문은 저장하지 않는다.
import { findPlace } from './places.js';
export const CATEGORY = 'places-travel-attractions';
export const SITE = 'https://www.genrank.com/ko-kr';
export const link = {
  category: `${SITE}/c/${CATEGORY}`,
  entity: (slug) => `${SITE}/e/${encodeURIComponent(slug)}`,
  question: (slug) => `${SITE}/q/${encodeURIComponent(slug)}`,
};
// 답변에 찾아갈 시각이나 시간대가 적혀 있는가
// '성산일출봉', '일출 명소', '아름다운 노을'처럼 이름이나 풍경만 말한 것은 세지 않는다.
export const TIME_WORDS = /(오전|오후|새벽|아침|저녁|밤)\s*\d{1,2}\s*시|\d{1,2}\s*시\s*(이전|이후|전후|쯤|경|~|-)|(일출|일몰|노을|석양)\s?(무렵|시간|시각|때|직전|직후|전후|즈음|녘)|해\s?(질|뜰)\s?(녘|무렵|때|즈음)|골든\s?아워|매직\s?아워|이른\s?아침|늦은\s?오후|(오전|오후|아침|저녁)에\s/;
export const LIGHT_WORDS = /역광|순광|(햇빛|햇볕)\S{0,2}\s?(방향|등지|마주)|해를\s?(등지|마주)/;
// 낮의 햇빛 순서로 보여 줄 수 있는 질문인가(야경·실내 질문과 맞는 명소가 없는 질문은 뺀다)
export const usable = (q) => q.picks.length > 0 && !/야경|밤|실내/.test(q.text);

export function shrink({ pages, bulk, now }) {
  const first = pages[0];
  const rankings = [];
  for (const r of pages.flatMap((p) => p.rankings)) {
    const p = findPlace(r.name);
    if (!p || rankings.some((x) => x.place === p.id)) continue; // 순위가 높은 이름 하나만
    rankings.push({ place: p.id, slug: r.slug, name: r.name, rank: r.rank, prev: r.previous_rank ?? null });
  }
  // 우리 명소 사이에 낀 다른 순위도 이름만 남긴다. 화면에서 번호가 건너뛰지 않게 보여 주기 위해서다
  const last = rankings.at(-1)?.rank ?? 0, shown = new Set(rankings.map((x) => x.rank));
  const others = pages.flatMap((p) => p.rankings).filter((r) => r.rank < last && !shown.has(r.rank)).map((r) => ({ rank: r.rank, slug: r.slug, name: r.name }));
  const questions = bulk.results
    .filter((q) => q.question.status === 'active')
    .map((q) => {
      const ok = q.responses.filter((r) => r.status === 'ok');
      // GenRank 화면과 같은 기준: 최근 4주 동안 AI들이 낸 답변 가운데 이름이 나온 답변 수
      const count = new Map();
      for (const c of q.cells_4w?.cells || []) {
        const cur = count.get(c.entity_id) || { mentions: 0, trials: 0 };
        cur.mentions += c.mentions; cur.trials += c.trials;
        count.set(c.entity_id, cur);
      }
      const picks = new Map();
      for (const e of q.entities || []) {
        const p = findPlace(e.name), c = count.get(e.id);
        if (!p || !c?.mentions) continue;
        // 이름이 여럿이면(광안대교, 광안리 해수욕장) 합치지 않고 가장 많이 나온 이름 하나만 쓴다
        if (c.mentions > (picks.get(p.id)?.mentions || 0)) picks.set(p.id, { place: p.id, slug: e.slug, name: e.name, ...c });
      }
      return {
        slug: q.question.slug, text: q.question.text, week: q.week_start,
        answers: ok.length,
        withTime: ok.filter((r) => TIME_WORDS.test(r.response_text || '')).length,
        withLight: ok.filter((r) => LIGHT_WORDS.test(r.response_text || '')).length,
        picks: [...picks.values()].sort((a, b) => b.mentions - a.mentions),
      };
    });
  return { sample: false, fetchedAt: now, week: first.week_start, total: first.total, rankings, others, questions };
}
