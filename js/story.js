import { matchCountries } from './match.js';
import { formatDay, formatHour, number, persona } from './stats.js';

const NEEDS_THE = /^(United|Netherlands|Philippines|Maldives|Bahamas|Dominican|Democratic|Republic|Gambia|Palestinian)/;
const inCountry = (name) => (NEEDS_THE.test(name) ? `the ${name}` : name);
const percent = (n) => `${n < 10 ? n.toFixed(1) : Math.round(n)}%`;
const plural = (n, word) => `${number(n)} ${word}${n === 1 ? '' : 's'}`;

/** Turns the numbers and answers into the list of slides. */
export function buildStory(stats, answers) {
  const matches = matchCountries({ ...answers, activeShare: stats.activeShare, codeShare: stats.codeShare });
  const [closest, second, third] = matches;
  const title = persona(stats.peakHour, answers.make);
  const first = formatDay(stats.days[0].date);
  const last = formatDay(stats.days.at(-1).date);
  const [topModel] = stats.models;

  const slides = [
    {
      scene: 'city', skyName: 'morning',
      title: `You and Claude traded ${plural(stats.total, 'message')}`,
      text: `Welcome to ${answers.city}. Every building is a day you showed up: ${plural(stats.days.length, 'day')}${first === last ? `, on ${first}` : ` between ${first} and ${last}`}.`,
    },
    {
      scene: 'busiest', skyName: 'noon',
      title: `${formatDay(stats.busiest.date)} is your tallest building`,
      text: `${plural(stats.busiest.messages, 'message')} in one day. Your longest streak was ${plural(stats.streak, 'day')} in a row.`,
    },
    stats.peakHour !== null && {
      scene: 'hours', skyName: 'dusk',
      title: `The lights come on at ${formatHour(stats.peakHour)}`,
      text: 'Each column is an hour of the day. More lit windows means you started more sessions then.',
    },
    topModel && {
      scene: 'models', skyName: 'evening',
      title: `${topModel.name} did the most building`,
      text: 'Share of the tokens each model used in Claude Code.',
    },
    stats.chats > 0 && {
      scene: 'chats', skyName: 'evening',
      title: `You started ${plural(stats.chats, 'chat')}`,
      text: `The longest one this year reached ${plural(stats.longestChat, 'message')}.`,
    },
    {
      scene: 'office', skyName: 'night',
      title: `You are the ${title}`,
      text: stats.tools > 0
        ? `Someone was still at the desk. Claude used its tools ${plural(stats.tools, 'time')} for you.`
        : 'Someone was still at the desk when the rest of the city went to sleep.',
    },
    {
      scene: 'road', skyName: 'dawn', country: closest.name,
      title: `Your closest neighbour is ${inCountry(closest.name)}`,
      text: `${closest.facts.slice(0, 2).map((f) => `${percent(f.pct)} of chats there ${f.text} (average ${percent(f.average)}).`).join(' ')} Next closest: ${inCountry(second.name)} and ${inCountry(third.name)}.`,
      note: 'Based on your answers, how often you use Claude, and Anthropic’s public data on claude.ai chats in 121 countries, May 2026.',
    },
    { scene: 'busiest', skyName: 'golden', title: `${answers.city}, ${stats.year}`, text: 'Your skyline is ready to post.', share: true },
  ].filter(Boolean);
  return { slides, title, country: closest.name };
}
