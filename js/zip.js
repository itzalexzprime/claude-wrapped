// Minimal zip reader: finds one file by name and unpacks it in the browser.
const u16 = (v, o) => v.getUint16(o, true);
const u32 = (v, o) => v.getUint32(o, true);
const view = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());

const TOO_BIG = 'This zip uses a format the page cannot open. Unzip it, then drop conversations.json here.';
const NOT_ZIP = 'This zip looks damaged. Download the export again.';

export async function readFromZip(blob, matches) {
  const tailStart = Math.max(0, blob.size - 65557);
  const tail = await view(blob, tailStart, blob.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && u32(tail, end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error(NOT_ZIP);

  const count = u16(tail, end + 10);
  const dirSize = u32(tail, end + 12);
  const dirStart = u32(tail, end + 16);
  if (count === 0xffff || dirStart === 0xffffffff) throw new Error(TOO_BIG);

  const dir = await view(blob, dirStart, dirStart + dirSize);
  const found = [];
  for (let at = 0; at + 46 <= dir.byteLength && u32(dir, at) === 0x02014b50;) {
    const nameLength = u16(dir, at + 28);
    const name = new TextDecoder().decode(new Uint8Array(dir.buffer, at + 46, nameLength));
    if (matches(name)) {
      found.push({ method: u16(dir, at + 10), packed: u32(dir, at + 20), size: u32(dir, at + 24), start: u32(dir, at + 42) });
    }
    at += 46 + nameLength + u16(dir, at + 30) + u16(dir, at + 32);
  }
  return Promise.all(found.map((entry) => unpack(blob, entry)));
}

async function unpack(blob, { method, packed, size, start }) {
  if ([packed, size, start].includes(0xffffffff)) throw new Error(TOO_BIG);
  const head = await view(blob, start, start + 30);
  if (head.byteLength < 30 || u32(head, 0) !== 0x04034b50) throw new Error(NOT_ZIP);
  const dataStart = start + 30 + u16(head, 26) + u16(head, 28);
  const data = blob.slice(dataStart, dataStart + packed);
  if (method === 0) return data.text();
  if (method !== 8) throw new Error(TOO_BIG);
  return new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
