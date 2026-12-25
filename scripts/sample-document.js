// Writes docs/sample-document.md from the hand-written reply used in the tests. Calls no model.
import { writeFileSync } from 'node:fs';
import { readJson } from '../src/files.js';
import { finalDiscovery } from '../src/discovery.js';
import { toMarkdown } from '../page/document.js';
import { reply } from '../test/fixtures-discovery.js';

const t = readJson('test/go16.json');
const d = finalDiscovery(reply, { said: t.turns.filter((x) => x.from === 'visitor').map((x) => x.text), brief: t.markdown });
writeFileSync('docs/sample-document.md', `> An example of the form, in Romanian. The case is invented. The questions were written by hand, not by the assistant, and the page puts them together as it does for a visitor.\n\n${toMarkdown(d.kit, d.answers)}`);
