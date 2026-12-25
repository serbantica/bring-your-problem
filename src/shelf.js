// The drafts visitors chose to save, and only those. Each has two secret addresses: the visitor's,
// good for LINK_DAYS, and the owner's, good until the draft is deleted after KEEP_DAYS.
import { LINK_DAYS, KEEP_DAYS } from './config.js';
import { cleanAnswers } from './discovery.js';

const DAY = 86_400_000;

export class Shelf {
  // store: { get, put, delete, list({ prefix }) -> Map }, all may be async.
  constructor(store, { now = () => new Date(), id = () => crypto.randomUUID().replace(/-/g, '') } = {}) {
    Object.assign(this, { store, now, id });
  }

  async save({ markdown, kit, answers, contact }) {
    const [visitor, owner] = [this.id(), this.id()];
    const t = this.now().getTime();
    await this.store.put(`draft:${owner}`, { markdown, ...(kit ? { kit, answers } : {}), contact, visitor, link_until: t + LINK_DAYS * DAY, delete_on: t + KEEP_DAYS * DAY });
    await this.store.put(`link:${visitor}`, owner);
    return { visitor, owner, link_until: t + LINK_DAYS * DAY, delete_on: t + KEEP_DAYS * DAY };
  }

  async #find(id) {
    if (!/^[0-9a-f]{32}$/.test(id ?? '')) return null;
    const own = await this.store.get(`draft:${id}`);
    const owner = own ? id : await this.store.get(`link:${id}`);
    const d = own ?? (owner && (await this.store.get(`draft:${owner}`)));
    const t = this.now().getTime();
    if (!d || t >= d.delete_on || (!own && t >= d.link_until)) return null;
    return { d, owner, isOwner: Boolean(own) };
  }

  async read(id) {
    const f = await this.#find(id);
    if (!f) return null;
    const { markdown, kit, answers, contact, link_until, delete_on } = f.d;
    return { markdown, ...(kit ? { kit, answers } : {}), link_until, delete_on, ...(f.isOwner ? { contact } : {}) };
  }

  // Either address can add answers. What was not sent stays, so two people can work on it.
  async answer({ id, answers }) {
    const f = await this.#find(id);
    if (!f?.d.kit) return false;
    await this.store.put(`draft:${f.owner}`, { ...f.d, answers: { ...f.d.answers, ...cleanAnswers(f.d.kit, answers) } });
    return true;
  }

  // Either address can delete it at any time.
  async forget(id) {
    const f = await this.#find(id);
    if (!f) return false;
    await this.store.delete(`draft:${f.owner}`);
    await this.store.delete(`link:${f.d.visitor}`);
    return true;
  }

  // Deletes what is due and returns when to come back, or null.
  async sweep() {
    const t = this.now().getTime();
    let next = null;
    for (const [key, d] of await this.store.list({ prefix: 'draft:' })) {
      if (t >= d.delete_on) {
        await this.store.delete(key);
        await this.store.delete(`link:${d.visitor}`);
      } else next = Math.min(next ?? Infinity, d.delete_on);
    }
    return next;
  }
}
