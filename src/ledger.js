// Counts and money. What is always kept about a conversation is here: fixed labels and how far it
// got. No method accepts what a visitor wrote.
import { MONTHLY_CAP_USD, DRAFTS_PER_DAY, VERDICTS, TOOLS, PROBLEMS, FIELDS } from './config.js';

const empty = () => ({ spent: 0, held: 0, drafts: 0, saved: 0, reached: {}, verdicts: {}, tools: {}, problems: {}, fields: {} });
const add = (counts, key) => { counts[key] = (counts[key] ?? 0) + 1; };
const known = (list, v) => (list.includes(v) ? v : 'other');

export class Ledger {
  // store: { get(key), put(key, value) }, both may be async. now: () => Date
  constructor(store, now = () => new Date()) {
    this.store = store;
    this.now = now;
  }
  #month() { return `month:${this.now().toISOString().slice(0, 7)}`; }
  async #read(key) { return (await this.store.get(key)) ?? empty(); }

  // Books the most a step can cost. Refused when that could pass the cap.
  async reserve(usd) {
    const key = this.#month();
    const m = await this.#read(key);
    if (m.spent + m.held + usd > MONTHLY_CAP_USD) return { ok: false };
    m.held += usd;
    await this.store.put(key, m);
    return { ok: true, key };
  }

  // step: how many times the visitor has written so far. verdict: the labels, on the verdict step.
  async settle({ key, held, spent, step, verdict, draft }) {
    const m = await this.#read(key);
    m.held = Math.max(0, m.held - held);
    m.spent += spent;
    if (Number.isInteger(step)) add(m.reached, step);
    if (verdict) {
      if (VERDICTS.includes(verdict.verdict)) add(m.verdicts, verdict.verdict);
      if (TOOLS.includes(verdict.tool)) add(m.tools, verdict.tool);
      add(m.problems, known(PROBLEMS, verdict.problem));
      add(m.fields, known(FIELDS, verdict.field));
    }
    if (draft) m.drafts += 1;
    await this.store.put(key, m);
  }

  async takeSaveSlot() {
    const day = `day:${this.now().toISOString().slice(0, 10)}`;
    const n = (await this.store.get(day)) ?? 0;
    if (n >= DRAFTS_PER_DAY) return { ok: false };
    await this.store.put(day, n + 1);
    const key = this.#month();
    const m = await this.#read(key);
    m.saved += 1;
    await this.store.put(key, m);
    return { ok: true };
  }

  async stats() {
    const key = this.#month();
    const { held, ...m } = await this.#read(key);
    return { month: key.slice(6), cap_usd: MONTHLY_CAP_USD, open: m.spent + held < MONTHLY_CAP_USD, ...m };
  }
}
