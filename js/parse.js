// Turns the two kinds of input into one shape:
// { source, days: {"2026-12-05": count}, hours: number[24], models: {name: tokens}, sessions, tools, longest }
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isRecord = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const count = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addTo = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);
const isDay = (d) => typeof d === 'string' && DAY.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`));

// In January and February people still want last year's city, not a nearly empty new one.
export const wrapYear = (now = new Date()) => String(now.getFullYear() - (now.getMonth() < 2 ? 1 : 0));
function pickYear(days, now) {
  const wanted = wrapYear(now);
  return days.some((d) => d.startsWith(wanted)) ? wanted : days.reduce((max, d) => (d > max ? d : max), '').slice(0, 4);
}

export const NO_STATS = 'This does not look like Claude stats. Use stats-cache.json from Claude Code, or the zip from your claude.ai export.';

export function parseJson(text) {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(NO_STATS);
  }
}

export function parseAny(json, now = new Date()) {
  if (Array.isArray(json)) return parseChats(json, now);
  if (isRecord(json) && Array.isArray(json.dailyActivity)) return parseCode(json, now);
  throw new Error(NO_STATS);
}

export function parseCode(json, now = new Date()) {
  const activity = json.dailyActivity.filter((d) => isRecord(d) && isDay(d.date) && count(d.messageCount) > 0);
  if (!activity.length) throw new Error('The Claude Code file has no active days yet. Use Claude Code a bit, type /stats there, then try again.');
  const year = pickYear(activity.map((d) => d.date), now);
  const inYear = activity.filter((d) => d.date.startsWith(year));

  const days = new Map();
  inYear.forEach((d) => addTo(days, d.date, count(d.messageCount)));

  // Hours and model totals cover all time, so they only count when Claude Code was first used this year.
  const startedThisYear = String(json.firstSessionDate ?? '').startsWith(year);
  const hours = Array.from({ length: 24 }, (_, h) => (startedThisYear ? count(json.hourCounts?.[h]) : 0));

  const models = new Map();
  if (startedThisYear && isRecord(json.modelUsage)) {
    Object.entries(json.modelUsage).forEach(([id, u]) => addTo(models, modelName(id), count(u?.outputTokens)));
  } else if (Array.isArray(json.dailyModelTokens)) {
    json.dailyModelTokens.filter((d) => isRecord(d?.tokensByModel) && String(d.date).startsWith(year))
      .forEach((d) => Object.entries(d.tokensByModel).forEach(([id, n]) => addTo(models, modelName(id), count(n))));
  }

  return {
    source: 'code',
    year,
    days: Object.fromEntries(days),
    hours,
    models: Object.fromEntries([...models].filter(([, n]) => n > 0)),
    sessions: inYear.reduce((sum, d) => sum + count(d.sessionCount), 0),
    tools: inYear.reduce((sum, d) => sum + count(d.toolCallCount), 0),
    longest: 0,
  };
}

export function parseChats(list, now = new Date()) {
  const chats = list.filter(isRecord).map((c) => {
    const messages = c.chat_messages ?? c.messages;
    const times = (Array.isArray(messages) ? messages : [])
      .map((m) => new Date(m?.created_at ?? c.created_at)).filter((d) => !Number.isNaN(d.getTime()));
    const started = new Date(c.created_at ?? NaN);
    return { times, started: Number.isNaN(started.getTime()) ? times[0] : started };
  }).filter((c) => c.times.length);
  if (!chats.length) throw new Error('No chats found in this export. Make a new export with a longer date range.');

  const year = pickYear(chats.flatMap((c) => c.times.map(localDay)), now);
  const days = new Map();
  const hours = Array(24).fill(0);
  let sessions = 0;
  let longest = 0;
  for (const chat of chats) {
    const times = chat.times.filter((d) => localDay(d).startsWith(year));
    times.forEach((d) => addTo(days, localDay(d), 1));
    longest = Math.max(longest, times.length);
    if (localDay(chat.started).startsWith(year)) {
      sessions += 1;
      hours[chat.started.getHours()] += 1;
    }
  }
  return { source: 'chat', year, days: Object.fromEntries(days), hours, models: {}, sessions, tools: 0, longest };
}

export function modelName(id) {
  const bare = String(id).toLowerCase().replace(/^.*claude-/, '').replace(/-?\d{8}.*$/, '').replace(/[^a-z0-9.-]/g, '');
  const parts = bare.split('-').filter(Boolean);
  const family = parts.find((p) => /^[a-z]+$/.test(p));
  if (!family) return 'Other';
  const version = parts.filter((p) => /^[\d.]+$/.test(p)).join('.');
  return `${family[0].toUpperCase()}${family.slice(1)}${version ? ` ${version}` : ''}`.slice(0, 24);
}
