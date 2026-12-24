// The draft as Markdown: what the visitor downloads, and what a coding agent gets.
const WORDS = {
  en: { note: 'Draft written with an AI from a conversation. Lines marked "suggested" are the AI’s ideas, not facts about you. The sample rows are made up.', suggested: 'suggested', unknown: 'not known yet', problem: 'The problem', today: 'How it is done today', proposal: 'What the prototype does', steps: 'Steps', data: 'What goes in and what comes out', sample: 'Sample rows for the demo (made up)', walk: 'What happens to each sample row', row: 'Row', step: 'Step', criteria: 'How you will know that it works', screens: 'What the demo shows', not_in_demo: 'Left out of the demo on purpose', condition: 'Before anyone relies on it', open: 'Not known yet', person: 'person', ai: 'AI', rule: 'fixed rule' },
  ro: { note: 'Draft scris cu un AI, pornind de la o conversație. Rândurile marcate „propunere” sunt idei ale AI-ului, nu fapte despre tine. Rândurile de probă sunt inventate.', suggested: 'propunere', unknown: 'nu se știe încă', problem: 'Problema', today: 'Cum se face azi', proposal: 'Ce face prototipul', steps: 'Pași', data: 'Ce intră și ce iese', sample: 'Rânduri de probă pentru demo (inventate)', walk: 'Ce se întâmplă cu fiecare rând de probă', row: 'Rândul', step: 'Pasul', criteria: 'Cum afli că merge', screens: 'Ce arată demoul', not_in_demo: 'Lăsat intenționat în afara demoului', condition: 'Înainte să se bazeze cineva pe el', open: 'Ce nu se știe încă', person: 'om', ai: 'AI', rule: 'regulă fixă' },
};
const line = (s) => String(s).replace(/\s+/g, ' ').trim();
const cell = (s) => line(s).replace(/\|/g, '\\|');

export function toMarkdown(d) {
  const w = WORDS[d.language?.slice(0, 2)] ?? WORDS.en;
  const items = (list) => list.map((i) => `- ${line(i.text)}${i.basis === 'said' ? '' : ` _(${w[i.basis]})_`}`).join('\n') || `- _${w.unknown}_`;
  const part = (title, body) => `## ${title}\n\n${body}\n`;
  const row = (r) => `| ${r.map(cell).join(' | ')} |`;
  return [
    `# ${line(d.title)}\n\n> ${w.note}\n`,
    ...(d.condition?.trim() ? [part(w.condition, `${line(d.condition)} _(${w.suggested})_`)] : []),
    part(w.problem, items(d.problem)), part(w.today, items(d.today)), part(w.proposal, items(d.proposal)),
    part(w.steps, d.steps.map((s, i) => `${i + 1}. **${w[s.by]}:** ${line(s.text)} _(${w.suggested}: ${line(s.exactly)})_`).join('\n')),
    part(w.data, items(d.data)),
    part(w.sample, [row(['#', ...d.sample.columns]), row(['---', ...d.sample.columns.map(() => '---')]), ...d.sample.rows.map((r, i) => row([i + 1, ...r]))].join('\n')),
    part(w.walk, [row([w.row, ...d.steps.map((_, i) => `${w.step} ${i + 1}`)]), row(['---', ...d.steps.map(() => '---')]), ...d.sample.walkthrough.map((x) => row([x.row, ...x.outcomes]))].join('\n')),
    part(w.criteria, items(d.criteria)),
    part(w.screens, d.screens.map((s, i) => `${i + 1}. **${line(s.name)}:** ${line(s.shows)}`).join('\n')),
    part(w.not_in_demo, d.not_in_demo.map((s) => `- ${line(s)}`).join('\n') || '-'),
    part(w.open, d.unknown.map((i) => `- ${line(i.text)}`).join('\n') || '-'),
  ].join('\n');
}
