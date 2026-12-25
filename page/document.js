// The Discovery document as the page shows it, prints it and downloads it, and the prompt for a
// coding agent. Used by the page, the server and the tests. Nothing here calls a model.
export const SOURCES = ['chat', 'client', 'firm', 'public'];
const WORDS = {
  en: { chat: 'said in the conversation', client: 'client or users', firm: 'own experience', public: 'public source', question: 'Question', answer: 'Answer', from: 'From', checked: 'Checked', status: 'Status', yes: 'checked', no: 'not checked', cols: ['First', 'Second', 'Third'], open: 'to clarify' },
  ro: { chat: 'spus în conversație', client: 'client sau utilizatori', firm: 'experiența firmei', public: 'sursă publică', question: 'Întrebare', answer: 'Răspuns', from: 'De la', checked: 'Verificat', status: 'Stare', yes: 'verificat', no: 'neverificat', cols: ['Primul', 'Al doilea', 'Al treilea'], open: 'de clarificat' },
};
export const wordsFor = (language) => WORDS[language?.slice(0, 2)] ?? WORDS.en;

const line = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const cell = (s) => line(s).replace(/\|/g, '\\|');
const row = (r) => `| ${r.map(cell).join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
const star = (a) => (a.star ? '★ ' : '') + a.q;

// Every place an answer can go: [id, question]. A grid has three answers for each question.
export const asksOf = (kit) => kit.blocks.flatMap((b) => (b.t === 'asks' ? b.asks.map((a) => ({ ...a, cells: [a.id] })) : b.t === 'grid' ? b.asks.map((a) => ({ ...a, about: b.about, cells: [0, 1, 2].map((i) => `${a.id}.${i}`) })) : []));

const textOf = (a, answers) => a.cells.map((c) => line(answers[c]?.text)).filter(Boolean).join('; ');
const sourceOf = (a, answers) => answers[a.id]?.from ?? a.from;

export function toMarkdown(kit, answers = {}) {
  const w = wordsFor(kit.language);
  const tail = (a) => [w[sourceOf(a, answers)], !textOf(a, answers) ? w.open : answers[a.id]?.ok ? w.yes : w.no];
  const show = {
    h1: (b) => `# ${line(b.text)}`, h2: (b) => `## ${line(b.text)}`, h3: (b) => `### ${line(b.text)}`, h4: (b) => `#### ${line(b.text)}`, p: (b) => line(b.text),
    ul: (b) => b.items.map((i) => `- ${line(i)}`).join('\n'), ol: (b) => b.items.map((i, n) => `${n + 1}. ${line(i)}`).join('\n'),
    table: (b) => table(b.head, b.rows),
    asks: (b) => table([w.question, w.answer, w.from, w.status], b.asks.map((a) => [star(a), answers[a.id]?.text ?? '', ...tail({ ...a, cells: [a.id] })])),
    grid: (b) => table([w.question, ...w.cols, w.from, w.status], b.asks.map((a) => { const cells = [0, 1, 2].map((i) => `${a.id}.${i}`); return [star(a), ...cells.map((c) => answers[c]?.text ?? ''), ...tail({ ...a, cells })]; })),
  };
  return kit.blocks.map((b) => show[b.t](b)).join('\n\n') + '\n';
}

// What the visitor pastes into a coding agent: fixed instructions, the brief, and what was learned
// since. In English, because it is written for the agent; the texts of the demo follow the brief.
export function codingPrompt(brief, kit, answers = {}) {
  const w = wordsFor('en');
  const asks = kit ? asksOf(kit) : [];
  const known = asks.filter((a) => textOf(a, answers));
  const open = asks.filter((a) => a.star && !textOf(a, answers));
  const about = (a) => (a.about ? `${a.about}: ` : '') + line(a.q);
  return `Build a small demo from the brief below.

# Rules

- One HTML file with its own CSS and JavaScript. No libraries, no network, no real data. It must work on a phone and on a computer.
- Write what the user sees in the language of the brief.
- Put all the sample rows of the brief in the page, unchanged. Where the brief has an AI step, simulate it with the expected result from the sample, and say so on the screen. The demo shows the steps. It does not show that the AI part works.
- Follow the steps and the screens of the brief. A person's step is a button or a field that can really be used.
- The answers under "Learned since the brief" are newer than the brief. Where a checked answer disagrees with the brief, follow the answer. Where an unchecked one does, keep the brief and tell me.
- Do not fill a gap in silence. Never invent a fact, a number, a price or a specification. Ask me first when a missing answer changes what you build; otherwise write it on a list called "Assumed" and go on.

# Order of work

1. Read everything. List what is missing or contradictory, and ask me at most five questions.
2. Build the first screen with the sample rows, then the steps in order.
3. Take every sample row through every step by yourself. Compare what the page shows with the brief, and correct the demo until they agree.
4. Tell me in plain words how to open the demo, which rows you tried, what does not work and what you assumed.

# Learned since the brief

${known.map((a) => `- ${about(a)} → ${textOf(a, answers)} (${w[sourceOf(a, answers)]}, ${answers[a.id]?.ok ? 'checked' : 'not checked'})`).join('\n') || '- Nothing yet.'}

# Still open

${open.map((a) => `- ${about(a)}`).join('\n') || '- See the end of the brief.'}

# The brief

${brief.trim()}
`;
}
