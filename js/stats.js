import { wrapYear } from './parse.js';

const DAY_MS = 86400000;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const dayNumber = (day) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;

export const number = (n) => n.toLocaleString('en-US');
export const formatDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const formatHour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

function longestStreak(days) {
  let best = 0;
  let run = 0;
  days.forEach((day, i) => {
    run = i > 0 && dayNumber(day) - dayNumber(days[i - 1]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** Combines one or two parsed sources into the numbers the story shows. */
export function summarise(sources, now = new Date()) {
  const years = sources.map((s) => s.year).sort();
  const year = years.includes(wrapYear(now)) ? wrapYear(now) : years.at(-1);
  const current = sources.filter((s) => s.year === year);
  const messages = new Map();
  current.forEach((s) => Object.entries(s.days).forEach(([d, n]) => messages.set(d, (messages.get(d) ?? 0) + n)));

  const days = [...messages].sort(([a], [b]) => a.localeCompare(b)).map(([date, n]) => ({ date, messages: n }));
  const total = sum(days.map((d) => d.messages));
  const hours = Array.from({ length: 24 }, (_, h) => sum(current.map((s) => s.hours[h])));
  const span = dayNumber(days.at(-1).date) - dayNumber(days[0].date) + 1;
  const code = current.find((s) => s.source === 'code');
  const chat = current.find((s) => s.source === 'chat');
  const modelTotal = sum(Object.values(code?.models ?? {}));

  return {
    year,
    days,
    total,
    hours,
    busiest: days.reduce((best, d) => (d.messages > best.messages ? d : best)),
    peakHour: sum(hours) ? hours.indexOf(Math.max(...hours)) : null,
    streak: longestStreak(days.map((d) => d.date)),
    activeShare: days.length / span,
    codeShare: code ? sum(Object.values(code.days)) / total : 0,
    models: Object.entries(code?.models ?? {}).map(([name, n]) => ({ name, share: n / modelTotal }))
      .sort((a, b) => b.share - a.share),
    tools: code?.tools ?? 0,
    chats: chat?.sessions ?? 0,
    longestChat: chat?.longest ?? 0,
  };
}

const TIMES = [[5, 'Morning'], [12, 'Afternoon'], [18, 'Evening'], [23, 'Midnight']];
const JOBS = {
  code: 'Builder', games: 'Game Maker', writing: 'Writer', docs: 'Planner',
  learning: 'Explorer', data: 'Number Cruncher', plans: 'Strategist', art: 'Artist',
};

export function persona(peakHour, make) {
  const time = peakHour === null ? 'Daily' : TIMES.filter(([from]) => peakHour >= from).at(-1)?.[1] ?? 'Midnight';
  return `${time} ${JOBS[make[0]] ?? 'Builder'}`;
}

/** Made-up numbers for the demo city. The same every time. */
export function demoSources() {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const days = {};
  for (let i = 0; i < 120; i += 1) {
    const roll = random();
    if (roll < 0.35) continue;
    const date = new Date(Date.UTC(2026, 7, 20 + i)).toISOString().slice(0, 10);
    days[date] = Math.round(20 + random() ** 3 * 900);
  }
  const hours = [6, 3, 1, 0, 0, 0, 1, 4, 11, 18, 22, 19, 12, 16, 24, 27, 23, 17, 12, 15, 26, 34, 29, 14];
  return [
    { source: 'code', year: '2026', days, hours, models: { 'Opus 5.5': 61, 'Sonnet 5.5': 30, 'Haiku 5.5': 9 }, sessions: 210, tools: 4180, longest: 0 },
    { source: 'chat', year: '2026', days: {}, hours: Array(24).fill(0), models: {}, sessions: 96, tools: 0, longest: 74 },
  ];
}
