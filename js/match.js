import { FEATURES } from './features.js';
import { COUNTRIES } from './countries.js';

const GROUP_WEIGHT = { use: 1, make: 1.2, how: 1, intensity: 0.6 };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Usage per person is very skewed, so it is compared on a log scale.
const scaled = (value, feature) => (feature.id === 'intensity' ? Math.log(value + 0.01) : value);

const SPREAD = FEATURES.map((f, i) => {
  const column = COUNTRIES.map((row) => scaled(row[i + 1], f));
  const avg = mean(column);
  const sd = Math.sqrt(mean(column.map((x) => (x - avg) ** 2))) || 1;
  return { avg, sd, rawAvg: mean(COUNTRIES.map((row) => row[i + 1])) };
});

const normalise = (vector) => {
  const length = Math.hypot(...vector) || 1;
  return vector.map((x) => x / length);
};

// Each group of features becomes one direction of equal length, so a country
// that is extreme in everything does not win every comparison.
function shape(zScores) {
  const parts = Object.keys(GROUP_WEIGHT).flatMap((group) => {
    const values = zScores.filter((_, i) => FEATURES[i].group === group);
    if (group === 'intensity') return values.map((v) => clamp(v / 1.5, -1, 1) * GROUP_WEIGHT[group]);
    return normalise(values).map((v) => v * GROUP_WEIGHT[group]);
  });
  return parts;
}

const COUNTRY_SHAPES = COUNTRIES.map((row) =>
  shape(FEATURES.map((f, i) => clamp((scaled(row[i + 1], f) - SPREAD[i].avg) / SPREAD[i].sd, -2.5, 2.5))));

function userScores({ use, make, how, activeShare, codeShare }) {
  const picked = new Set([use, how, ...make]);
  const groupSize = (g) => FEATURES.filter((f) => f.group === g).length;
  const pickedIn = { use: 1, how: 1, make: Math.max(1, make.length) };
  return FEATURES.map((f) => {
    if (f.group === 'intensity') return (activeShare * 2 - 1) * 1.5;
    const base = picked.has(f.id) ? 1 : -pickedIn[f.group] / (groupSize(f.group) - pickedIn[f.group]);
    return f.id === 'code' ? base + 0.5 * codeShare : base;
  });
}

/**
 * Finds the countries whose Claude use looks most like this person's.
 * @param {{use:string, make:string[], how:string, activeShare:number, codeShare:number}} person
 */
export function matchCountries(person) {
  const target = shape(userScores(person));
  const picked = [person.use, ...person.make, person.how];
  return COUNTRIES.map((row, c) => {
    const distance = Math.hypot(...target.map((v, i) => v - COUNTRY_SHAPES[c][i]));
    const facts = FEATURES.map((f, i) => ({ id: f.id, text: f.fact, pct: row[i + 1], average: SPREAD[i].rawAvg }))
      .filter((f) => picked.includes(f.id))
      .sort((a, b) => b.pct / b.average - a.pct / a.average);
    return { name: row[0], distance, facts };
  }).sort((a, b) => a.distance - b.distance);
}
