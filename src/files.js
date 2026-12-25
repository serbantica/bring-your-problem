import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const at = (path) => new URL(`../${path}`, import.meta.url);
export const readText = (path) => readFileSync(at(path), 'utf8');
export const readJson = (path) => JSON.parse(readText(path));
export const readJsonIf = (path) => (existsSync(at(path)) ? readJson(path) : null);
export const hash = (...texts) => createHash('sha256').update(texts.join('\u0000')).digest('hex').slice(0, 16);
export const prompts = () => ({ assistant: readText('prompts/assistant.md'), verdictReview: readText('prompts/verdict-review.md'), draft: readText('prompts/draft.md'), draftReview: readText('prompts/draft-review.md'), draftVerify: readText('prompts/draft-verify.md'), discovery: readText('prompts/discovery.md'), discoveryReview: readText('prompts/discovery-review.md') });

export const IDEAS = 'ideas/ideas.json';
export const JUDGE_MODEL = 'claude-sonnet-5-6';
export const BUILDER_MODEL = 'claude-sonnet-5-6';

// What a recorded run depends on. When any of it changes, the record no longer counts.
const PRODUCT = ['prompts/assistant.md', 'prompts/verdict-review.md', 'prompts/draft.md', 'prompts/draft-review.md', 'prompts/draft-verify.md', 'src/config.js', 'src/prompt.js', 'src/engine.js', 'src/check.js', 'src/render.js'];
export const runKey = () => hash(...[...PRODUCT, 'prompts/test/visitor.md', IDEAS].map(readText));
export const judgeKey = () => hash(readText('prompts/test/judge.md'), JUDGE_MODEL);
export const builderKey = () => hash(readText('prompts/test/builder.md'), BUILDER_MODEL, readText('scripts/build-demos.js'));
// The meeting document has its own record: changing it does not touch the talks and the drafts.
export const documentKey = () => hash(...['prompts/discovery.md', 'prompts/discovery-review.md', 'src/discovery.js', 'page/document.js'].map(readText));
