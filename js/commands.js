const SITE = 'https://itzalexzprime.github.io/claude-wrapped/';
const MISSING = 'No stats yet. Open Claude Code, type /stats, then run this again.';

export const SYSTEMS = {
  windows: {
    name: 'Windows',
    where: 'PowerShell',
    command: `$f="$HOME\\.claude\\stats-cache.json"; if(Test-Path $f){Get-Content $f -Raw -Encoding UTF8 | Set-Clipboard; Start-Process "${SITE}#paste"}else{"${MISSING}"}`,
    then: 'Your browser opens. Press Ctrl+V there.',
  },
  mac: {
    name: 'Mac',
    where: 'Terminal',
    command: `f=~/.claude/stats-cache.json; if [ -f "$f" ]; then pbcopy < "$f" && open "${SITE}#paste"; else echo "${MISSING}"; fi`,
    then: 'Your browser opens. Press Cmd+V there.',
  },
  linux: {
    name: 'Linux',
    where: 'a terminal',
    command: `f=~/.claude/stats-cache.json; if [ -f "$f" ]; then xdg-open "${SITE}#z=$(gzip -c "$f" | base64 | tr -d '\\n' | tr '+/' '-_')"; else echo "${MISSING}"; fi`,
    then: 'Your browser opens with your stats already loaded.',
  },
};

export function detectSystem(agent = navigator.userAgent) {
  if (/Mac|iPhone|iPad/.test(agent)) return 'mac';
  if (/Linux|X11/.test(agent) && !/Android/.test(agent)) return 'linux';
  return 'windows';
}

const LIMIT = 8 * 1024 * 1024;

/** Unpacks the stats that the Linux command puts after the # in the address. */
export async function readFragment(fragment) {
  const packed = fragment.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > LIMIT) throw new Error('These stats are too large to open.');
    text += decoder.decode(value, { stream: true });
  }
}
