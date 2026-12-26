import takes from '../src/dub.json' with { type: 'json' };
import { CHAPTERS } from '../src/story.js';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

export const lines = new Map();
function visit(value, chapter) {
  if (!value || typeof value !== 'object') return;
  if (value.say && /[a-z]/i.test(value.text)) {
    const key = [value.say, value.text].join('|');
    const id = createHash('sha256').update(key).digest('hex').slice(0, 12);
    if (!lines.has(key)) lines.set(key, { id, chapter, ...value });
  }
  for (const child of Object.values(value)) visit(child, chapter);
}
for (const chapter of CHAPTERS) visit(chapter.beats, chapter.id);

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manifest = process.argv.includes('--manifest');
  const missing = process.argv.includes('--missing');
  const clips = new Set(takes);
  const entries = [...lines].filter(([, line]) => !missing || !clips.has(line.id));
  const data = manifest ? Object.fromEntries(entries.map(([key, line]) => [key, line.id])) : entries.map(([, line]) => line);
  console.log(JSON.stringify(data, null, manifest ? 2 : 0));
}
