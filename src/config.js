// The limits agreed in the README. Changing one is a criteria change: log it in docs/criteria-log.md.
export const MODEL = 'claude-haiku-5-5';
export const MONTHLY_CAP_USD = 5;
export const MAX_COST_PER_DRAFT_USD = 0.25;

export const FIRST_QUESTIONS = 5; // then the verdict, or sooner when more would not help
export const MIN_QUESTIONS = 2;
export const MAX_QUESTION_CHARS = 350;
export const MORE_QUESTIONS = 7; // then the draft
export const MAX_ANSWER_CHARS = 1500;
export const MAX_CONTACT_CHARS = 200;
export const DRAFTS_PER_DAY = 20;
export const LINK_DAYS = 30; // the visitor's link
export const KEEP_DAYS = 90; // then the draft is deleted
export const MAX_TOKENS = { talk: 3000, draft: 12000 };
export const EFFORT = 'medium';

// USD per million tokens, prompts up to 100K tokens (Anthropic price list, 2026-12).
export const PRICES = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-6': { input: 2, output: 10 },
};

export const VERDICTS = ['go', 'conditional', 'early']; // is it worth working on now?
export const TOOLS = ['ai', 'simpler']; // does it need AI?
// The only words about a visitor that are always kept: fixed labels, chosen from these lists.
export const PROBLEMS = ['find-information', 'sort-or-prioritise', 'read-documents', 'write-text', 'answer-people', 'predict', 'images-or-sound', 'fixed-rule', 'automate-steps', 'check-quality', 'other'];
export const FIELDS = ['agriculture', 'education', 'health-and-care', 'industry', 'it', 'legal-and-finance', 'office-work', 'public-sector', 'retail', 'transport', 'culture-and-media', 'hospitality', 'other'];
