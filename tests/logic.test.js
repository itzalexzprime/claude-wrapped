import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { parseAny, parseJson, modelName } from '../js/parse.js';
import { summarise, persona, demoSources } from '../js/stats.js';
import { readFromZip } from '../js/zip.js';
import { matchCountries } from '../js/match.js';
import { FEATURES } from '../js/features.js';

const code = {
  dailyActivity: [
    { date: '2025-12-30', messageCount: 999, sessionCount: 1, toolCallCount: 9 },
    { date: '2026-03-01', messageCount: 10, sessionCount: 0, toolCallCount: 2 },
    { date: '2026-03-02', messageCount: 40, sessionCount: 3, toolCallCount: 5 },
    { date: '2026-03-05', messageCount: 5, sessionCount: 1, toolCallCount: 0 },
    { date: 'evil', messageCount: 5 }, null,
  ],
  hourCounts: { 9: 2, 21: 7 },
  firstSessionDate: '2025-12-30T00:00:00Z',
  modelUsage: { 'claude-opus-5-5': { outputTokens: 1 } },
  dailyModelTokens: [{ date: '2026-03-01', tokensByModel: { 'claude-sonnet-4-5-20250929': 30, 'claude-haiku-5-5': 10 } }],
};
const chats = [
  { created_at: '2026-03-02T12:00:00', chat_messages: [{ created_at: '2026-03-02T12:00:00' }, { created_at: '2026-03-03T12:00:00' }] },
  { created_at: '2026-03-04T12:00:00', chat_messages: [] },
];

test('Claude Code file keeps only the latest year', () => {
  const s = summarise([parseAny(code)]);
  assert.equal(s.total, 55);
  assert.equal(s.busiest.date, '2026-03-02');
  assert.equal(s.peakHour, null, 'hours include older years, so they are not shown');
  assert.equal(s.streak, 2);
  assert.equal(s.tools, 7);
  assert.deepEqual(s.models[0], { name: 'Sonnet 4.5', share: 0.75 });
});

test('chats and code merge by day', () => {
  const s = summarise([parseAny(code), parseAny(chats)]);
  assert.equal(s.total, 57);
  assert.equal(s.streak, 3);
  assert.equal(s.chats, 1);
  assert.equal(s.longestChat, 2);
});

test('hours count when the first session was this year', () => {
  assert.equal(summarise([parseAny({ ...code, firstSessionDate: '2026-03-01T00:00:00Z' })]).peakHour, 21);
});

test('January still shows last year', () => {
  const january = new Date(2027, 0, 1);
  const file = { dailyActivity: [{ date: '2026-11-02', messageCount: 9 }, { date: '2027-01-01', messageCount: 3 }] };
  assert.equal(summarise([parseAny(file, january)], january).total, 9);
  assert.equal(summarise([parseAny(file, new Date(2027, 5, 1))], new Date(2027, 5, 1)).total, 3);
  const onlyNew = parseAny({ dailyActivity: [{ date: '2027-01-01', messageCount: 3 }] }, january);
  assert.equal(summarise([onlyNew, parseAny(chats, january)], january).year, '2026');
});

test('impossible dates are ignored', () => {
  const file = { dailyActivity: [{ date: '2026-99-99', messageCount: 5 }, { date: ['2026-01-01'], messageCount: 5 }, { date: '2026-02-01', messageCount: 1 }] };
  assert.equal(summarise([parseAny(file)]).total, 1);
});

test('chats work alone', () => {
  const s = summarise([parseAny(chats)]);
  assert.equal(s.total, 2);
  assert.equal(s.models.length, 0);
  assert.equal(s.peakHour, 12);
});

test('bad input gives a readable error', () => {
  for (const bad of ['nope', '{}', 'null', '5']) assert.throws(() => parseAny(parseJson(bad)), /does not look like/);
  assert.throws(() => parseAny([]), /No chats/);
  assert.throws(() => parseAny({ dailyActivity: [] }), /no active days/);
});

test('model ids become names', () => {
  assert.equal(modelName('claude-opus-5-5'), 'Opus 5.5');
  assert.equal(modelName('claude-3-5-sonnet-20241022'), 'Sonnet 3.5');
  assert.equal(modelName('us.anthropic.claude-haiku-4-5-20251001-v1:0'), 'Haiku 4.5');
  assert.equal(modelName('<img onerror=x>'), 'Imgonerrorx');
});

function makeZip(name, text) {
  const data = deflateRawSync(Buffer.from(text));
  const n = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(n.length, 26);
  const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(8, 10);
  dir.writeUInt32LE(data.length, 20); dir.writeUInt32LE(text.length, 24); dir.writeUInt16LE(n.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10);
  end.writeUInt32LE(46 + n.length, 12); end.writeUInt32LE(30 + n.length + data.length, 16);
  return new Blob([local, n, data, dir, n, end]);
}

test('zip is read in place', async () => {
  const [text] = await readFromZip(makeZip('data/conversations.json', JSON.stringify(chats)), (n) => n.endsWith('conversations.json'));
  assert.equal(parseAny(parseJson(text)).sessions, 1);
  await assert.rejects(readFromZip(new Blob(['not a zip']), () => true), /damaged/);
});

test('persona covers every hour', () => {
  assert.equal(persona(16, ['code']), 'Afternoon Builder');
  assert.equal(persona(2, ['art']), 'Midnight Artist');
  assert.equal(persona(null, []), 'Daily Builder');
});

test('demo has data', () => assert.ok(summarise(demoSources()).days.length > 50));

test('country matching is spread out and never crashes', () => {
  const ids = (g) => FEATURES.filter((f) => f.group === g).map((f) => f.id);
  const makes = ids('make');
  const picks = makes.flatMap((a, i) => [[a], ...makes.slice(i + 1).flatMap((b, j) => [[a, b], ...makes.slice(i + j + 2).map((c) => [a, b, c])])]);
  const wins = new Map();
  let total = 0;
  for (const use of ids('use')) for (const how of ids('how')) for (const make of picks) for (const activeShare of [0.1, 0.5, 0.95]) for (const codeShare of [0, 1]) {
    const [best] = matchCountries({ use, how, make, activeShare, codeShare });
    assert.ok(Number.isFinite(best.distance));
    wins.set(best.name, (wins.get(best.name) ?? 0) + 1);
    total += 1;
  }
  const top = [...wins].sort((a, b) => b[1] - a[1]);
  console.info(`${wins.size} countries can win, top: ${top.slice(0, 6).map(([n, c]) => `${n} ${(100 * c / total).toFixed(1)}%`).join(', ')}`);
  assert.ok(wins.size >= 50);
  assert.ok(top[0][1] / total < 0.1);
});
