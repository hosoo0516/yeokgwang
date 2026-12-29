// GenRank.com API를 읽어 data/genrank.json에 저장한다. 한 번에 요청 4~5건.
import { readFile, writeFile } from 'node:fs/promises';
import { CATEGORY, shrink } from '../src/genrank.js';
const KEY = process.env.GENRANK_API_KEY;
const OUT = new URL('../data/genrank.json', import.meta.url);
if (!KEY) { console.error('GENRANK_API_KEY가 없습니다. .env.example을 .env.local로 복사해 키를 넣어 주세요.'); process.exit(1); }

async function api(path, tries = 3) {
  const res = await fetch(`https://www.genrank.com/api/v2${path}`, {
    headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(20000),
  });
  if (res.ok) return res.json();
  const body = await res.json().catch(() => ({}));
  const wait = Number(res.headers.get('retry-after')) || 10;
  if ((res.status === 429 || res.status === 503) && body.code !== 'QUOTA_EXCEEDED' && tries > 1 && wait <= 90) {
    console.log(`${res.status} ${body.code || ''}: ${wait}초 뒤 다시 읽습니다`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    return api(path, tries - 1);
  }
  throw new Error(`${path.split('?')[0]} → ${res.status} ${body.code || ''} ${body.error || ''}`);
}

const old = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => null);
const p1 = await api(`/categories/${CATEGORY}/rankings?language=ko&limit=100`);
if (old && !old.sample && old.week === p1.week_start && !process.argv.includes('--force')) {
  console.log(`${old.week} 주를 이미 저장했습니다. 새로 읽지 않습니다.`);
  process.exit(0);
}
const p2 = await api(`/categories/${CATEGORY}/rankings?language=ko&limit=100&offset=100`);
const { questions } = await api(`/categories/${CATEGORY}/questions?language=ko&limit=50`);
const slugs = questions.filter((q) => q.status === 'active').map((q) => q.slug);
const bulk = await api(`/questions/results?language=ko&slugs=${slugs.map(encodeURIComponent).join(',')}`);
const data = shrink({ pages: [p1, p2], bulk, now: new Date().toISOString() });
if (!data.rankings.length || !data.questions.length) throw new Error('맞는 명소나 질문이 없습니다. 저장하지 않습니다.');
await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
console.log(`${data.week} 주 저장: 명소 ${data.rankings.length}곳, 질문 ${data.questions.length}개`);
