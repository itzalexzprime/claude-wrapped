import { detectSystem, readFragment, SYSTEMS } from './commands.js';
import { NO_STATS, parseAny, parseJson } from './parse.js';
import { SKIES } from './pixels.js';
import { QUESTIONS } from './questions.js';
import { makeCard } from './share.js';
import { createStage } from './stage.js';
import { demoSources, number, summarise } from './stats.js';
import { buildStory } from './story.js';
import { readFromZip } from './zip.js';

const $ = (id) => document.getElementById(id);
const stage = createStage($('stage'));
const demo = summarise(demoSources());
const DEFAULT_CITY = 'Promptville';

let sources = {}; // { code, chat }
let stats = demo;
let answers = { make: [] };
let question = 0;
let story = null;
let slide = 0;
let cardUrl = null;

function showScreen(name) {
  ['start', 'quiz', 'story'].forEach((id) => { $(id).hidden = id !== name; });
  document.body.dataset.screen = name;
  scrollTo(0, 0);
}

const press = (group, isOn) => group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(isOn(b))));

function say(text, isError = false) {
  $('status').textContent = text;
  $('status').classList.toggle('error', isError);
}

/* Start screen */

function chooseSource(source) {
  press($('source-switch'), (b) => b.dataset.source === source);
  $('code-help').hidden = source !== 'code';
  $('chat-help').hidden = source !== 'chat';
  $('drop-text').textContent = source === 'code' ? 'Or drop stats-cache.json here' : 'Drop the zip here, or choose it';
}

function chooseSystem(id) {
  const system = SYSTEMS[id];
  press($('system-switch'), (b) => b.dataset.system === id);
  $('where').textContent = system.where;
  $('command').textContent = system.command;
  $('then').textContent = system.then;
}

function addSource(parsed) {
  sources = { ...sources, [parsed.source]: parsed };
  const loaded = Object.values(sources);
  stats = summarise(loaded);
  stage.show({ scene: 'city', skyName: 'morning', stats });
  const label = (s) => (s.source === 'code' ? 'Claude Code' : 'claude.ai chats');
  const names = loaded.filter((s) => s.year === stats.year).map(label).join(' and ');
  const leftOut = loaded.filter((s) => s.year !== stats.year).map((s) => ` ${label(s)} has nothing from ${stats.year}, so it is left out.`).join('');
  const other = loaded.length === 1 ? ` You can add ${parsed.source === 'code' ? 'claude.ai chats' : 'Claude Code'} too.` : '';
  say(`${names} loaded: ${number(stats.total)} messages from ${stats.year}.${leftOut}${other}`);
  $('go').hidden = false;
  $('go').focus();
}

async function attempt(work) {
  try {
    await work();
  } catch (error) {
    say(error instanceof Error && error.message ? error.message : NO_STATS, true);
  }
}

const readText = (text) => addSource(parseAny(parseJson(text)));

async function readFiles(files) {
  for (const file of files) {
    say(`Reading ${file.name}`);
    const isZip = /\.zip$/i.test(file.name);
    const texts = isZip ? await readFromZip(file, (n) => /(^|\/)conversations[^/]*\.json$/.test(n)) : [await file.text()];
    if (!texts.length) throw new Error('There is no conversations.json in this zip. Use the zip from the claude.ai export email.');
    const parsed = texts.map(parseJson);
    addSource(parseAny(parsed.every(Array.isArray) ? parsed.flat() : parsed[0]));
  }
}

async function readAddress() {
  const hash = location.hash;
  if (!hash) return;
  history.replaceState(null, '', location.pathname);
  if (hash === '#paste') {
    chooseSource('code');
    say('Your stats are copied. Press Ctrl+V (Cmd+V on a Mac) to load them.');
  } else if (hash.startsWith('#z=')) {
    await attempt(async () => {
      const text = await readFragment(hash.slice(3)).catch(() => { throw new Error('The stats in this link are damaged. Run the command again.'); });
      readText(text);
    });
  }
}

function setUpStart() {
  Object.entries(SYSTEMS).forEach(([id, system]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.system = id;
    button.textContent = system.name;
    button.addEventListener('click', () => chooseSystem(id));
    $('system-switch').append(button);
  });
  $('source-switch').addEventListener('click', (e) => e.target.dataset.source && chooseSource(e.target.dataset.source));
  $('copy').addEventListener('click', () => attempt(async () => {
    await navigator.clipboard.writeText($('command').textContent).catch(() => { throw new Error('Copying was blocked. Select the command and copy it yourself.'); });
    $('copy').textContent = 'Copied';
    setTimeout(() => { $('copy').textContent = 'Copy'; }, 2000);
  }));
  $('paste').addEventListener('click', () => attempt(async () => {
    const text = await navigator.clipboard.readText().catch(() => { throw new Error('Your browser blocked this button. Press Ctrl+V or Cmd+V instead.'); });
    readText(text);
  }));
  document.addEventListener('paste', (e) => {
    if ($('start').hidden) return;
    e.preventDefault();
    const { files } = e.clipboardData;
    attempt(() => (files.length ? readFiles([...files]) : readText(e.clipboardData.getData('text'))));
  });
  $('file').addEventListener('change', (e) => {
    const files = [...e.target.files];
    attempt(() => readFiles(files)).then(() => { $('file').value = ''; });
  });
  addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.add('over'); });
  addEventListener('dragleave', () => $('drop').classList.remove('over'));
  addEventListener('drop', (e) => {
    e.preventDefault();
    $('drop').classList.remove('over');
    if (!$('start').hidden) attempt(() => readFiles([...e.dataTransfer.files]));
  });
  $('go').addEventListener('click', startQuiz);
  $('demo').addEventListener('click', () => { sources = {}; stats = demo; say(''); $('go').hidden = true; startQuiz(); });
  addEventListener('hashchange', readAddress);
}

/* Questions */

function startQuiz() {
  answers = { make: [], city: '' };
  question = 0;
  showScreen('quiz');
  showQuestion();
}

const isAnswered = (q) => q.text || (q.max ? answers[q.id].length > 0 : Boolean(answers[q.id]));

function pick(q, value) {
  if (!q.max) {
    answers = { ...answers, [q.id]: value };
    return nextQuestion();
  }
  const chosen = answers[q.id];
  if (chosen.includes(value)) answers = { ...answers, [q.id]: chosen.filter((v) => v !== value) };
  else if (chosen.length < q.max) answers = { ...answers, [q.id]: [...chosen, value] };
  return markPicked(q);
}

function markPicked(q) {
  press($('quiz-options'), (b) => [answers[q.id]].flat().includes(b.dataset.value));
  $('quiz-next').disabled = !isAnswered(q);
}

function showQuestion() {
  const q = QUESTIONS[question];
  $('quiz-count').textContent = `Question ${question + 1} of ${QUESTIONS.length}`;
  $('quiz-title').textContent = q.title;
  $('quiz-hint').textContent = q.hint ?? '';
  $('quiz-next').textContent = question === QUESTIONS.length - 1 ? 'Start the story' : 'Next';
  if (q.text) {
    const input = document.createElement('input');
    input.maxLength = 18;
    input.value = answers[q.id];
    input.setAttribute('aria-labelledby', 'quiz-title');
    input.addEventListener('input', () => { answers = { ...answers, [q.id]: input.value }; });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault(); // or the same key press also clicks Next in the story
      nextQuestion();
    });
    $('quiz-options').replaceChildren(input);
    $('quiz-next').disabled = false;
    input.focus();
    return;
  }
  $('quiz-options').replaceChildren(...q.options.map(([value, text]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.value = value;
    button.textContent = text;
    button.addEventListener('click', () => pick(q, value));
    return button;
  }));
  markPicked(q);
  $('quiz-title').focus({ preventScroll: true });
}

function nextQuestion() {
  if (question < QUESTIONS.length - 1) {
    question += 1;
    return showQuestion();
  }
  answers = { ...answers, city: answers.city.trim() || DEFAULT_CITY };
  return startStory();
}

function setUpQuiz() {
  $('quiz-next').addEventListener('click', nextQuestion);
  $('quiz-back').addEventListener('click', () => {
    if (question === 0) {
      showScreen('start');
      return $($('go').hidden ? 'demo' : 'go').focus();
    }
    question -= 1;
    return showQuestion();
  });
}

/* Story */

function startStory() {
  story = buildStory(stats, answers);
  slide = 0;
  $('progress').replaceChildren(...story.slides.map(() => document.createElement('i')));
  showScreen('story');
  showSlide();
  $('next').focus();
}

function showSlide() {
  const s = story.slides[slide];
  stage.show({ ...s, stats });
  $('story').classList.toggle('dark', SKIES[s.skyName].dark);
  $('slide-title').textContent = s.title;
  $('slide-text').textContent = s.text;
  $('slide-note').textContent = s.note ?? '';
  [...$('progress').children].forEach((bar, i) => bar.classList.toggle('done', i <= slide));
  $('back').disabled = slide === 0;
  $('next').hidden = Boolean(s.share);
  $('share').hidden = !s.share;
  if (s.share) showCard().catch(() => { $('slide-text').textContent = 'The picture could not be made. Go back one step and try again.'; });
}

async function showCard() {
  const blob = await makeCard({ stats, answers, title: story.title, country: story.country });
  if (cardUrl) URL.revokeObjectURL(cardUrl);
  cardUrl = URL.createObjectURL(blob);
  $('card').src = cardUrl;
  $('card').alt = `${answers.city}, ${stats.year}. ${story.title}. ${number(stats.total)} messages with Claude. Closest country: ${story.country}.`;
  $('download').href = cardUrl;
  if (!$('share').hidden) $('download').focus({ preventScroll: true });
  const file = new File([blob], 'claude-wrapped.png', { type: 'image/png' });
  $('send').hidden = !navigator.canShare?.({ files: [file] });
  $('send').onclick = () => navigator.share({ files: [file] }).catch((error) => {
    if (error.name !== 'AbortError') $('slide-text').textContent = 'Sharing did not work here. Download the picture instead.';
  });
}

function move(step) {
  const target = slide + step;
  if (target < 0 || target >= story.slides.length) return;
  slide = target;
  scrollTo(0, 0);
  showSlide();
}

function setUpStory() {
  $('next').addEventListener('click', () => move(1));
  $('back').addEventListener('click', () => move(-1));
  $('restart').addEventListener('click', () => { showScreen('start'); stage.show({ scene: 'city', skyName: 'morning', stats }); $($('go').hidden ? 'demo' : 'go').focus(); });
  addEventListener('keydown', (e) => {
    if ($('story').hidden) return;
    if (e.key === 'ArrowRight') move(1);
    if (e.key === 'ArrowLeft') move(-1);
  });
}

setUpStart();
setUpQuiz();
setUpStory();
chooseSource(/Android|iPhone|iPad/.test(navigator.userAgent) ? 'chat' : 'code'); // no terminal on phones
chooseSystem(detectSystem());
stage.show({ scene: 'city', skyName: 'morning', stats });
document.fonts.load('20px Jersey').catch(() => {});
readAddress();
