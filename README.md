---
title: "Let's play with your problem"
summary: "Your software does not do what you need, or you have an idea for it, and you have to decide whether AI is worth building before you spend money on it."
thread: "human-ai"
sector: "Product development"
solution:
  need: "Is it worth building with AI?"
  does: "It asks a few questions, tells you honestly whether to build, and gives you a document for the first meeting and a draft a demo can be built from."
  agents: "One LLM agent that asks, judges and writes, and a second look with a script that checks what it says"
declared_stage: concept
repo: "https://github.com/serbantica/bring-your-problem"
live_url: "https://serbantica.github.io/bring-your-problem/"
intent_owner: "Serban"
publish_check:
  passed: true
  date: "2026/12/24"
---

# Let's play with your problem

> Your software does not do what you need, or you have an idea for it, and you have to decide whether AI is worth building before you spend money on it.

## The problem

You have software that people work around every day, or an idea, or something you are already building, and you wonder whether AI can help. You ask a chatbot, and a few minutes later you have a demo that looks good.

But who is it for? What would "it works" mean? When should you stop? If you build it anyway, you can spend money on something nobody needs. If you give up, you can lose a good idea. A good-looking demo does not tell you which.

## What we propose

You answer a few questions and get two clear answers, with the reason: is the problem worth solving now, and does it need AI at all. If you want to go on, you get a document for the first meeting with your client or users, and a brief detailed enough to build a demo from. Chatbots already write plans. What we add is a **validation layer** that checks the verdict, the brief and the document before you see them.

1. **An AI agent asks** up to five questions and gives the verdict. You can stop there.
2. **It writes the brief** after up to seven more. The brief holds your own success criteria, so you can check your demo against them.
3. **It writes the meeting document.** Nobody has all the answers at the start. You add them over time, and each one shows where it comes from (the conversation, the client, your own experience or a public source) and whether somebody checked it. Then you build it yourself with a ready prompt for a coding agent, or go on with me.
4. **The validation layer checks all of them**, because an assistant that wants to please approves any idea and fills the gaps with nice sentences. What you did not say stays marked "not known yet".

Eight criteria are designed to show whether this works: three measure the service (C2, C6, C8), and five measure the validation layer (C1, C3, C4, C5, C7).

## Where it stands

Open to visitors since 24 December 2026, at https://serbantica.github.io/bring-your-problem/. In the latest test, with 80 ideas it had not seen before, it approved none of 40 weak ideas and turned away 3 of 40 good ones. 7 of 10 drafts were enough to build a working demo from, and at least 8 are needed, so that part does not pass yet. An AI judge found claims the visitor never made in 2 of 20 drafts, and its verdicts are not checked by a person yet. The meeting document is new. In the latest test, none of 10 documents held a figure without its origin, and the owner has not yet said how many he would use unchanged.

## P — Problem: benefit and beneficiary

### Discovery

Settled with the owner on 2026-12-22, and widened on 2026-12-24: first to someone who is already building, then to the main audience, companies with software that has to be improved.

**The product**

- **Who uses it, and in what situation:** Most often, someone in a company whose existing software has to be improved, whether they build it or run their business on it. Also someone with a concrete problem at work, with or without an idea for using AI, who does not know where to start. Someone who is already building and wants to know whether to go on. Or a senior specialist who only wants to see how the method works, and needs a ready-made example. Also someone who prepares a project for a client, and needs to know what to ask at the first meeting (added on 2026-12-25).
- **What they do today without it, and what hurts:** Most ask an ordinary chatbot and quickly get a demo that looks good. Nobody asked who it is for, what "it works" means, or when to stop. The specialist reads the cases and sees results, not how they came about.
- **Who decides to adopt it, or pays:** On this site, the owner, because visitors arrive with their problem described. At a client, whoever receives many AI ideas and has to choose, and can compare drafts made by one method.
- **What would make them abandon it after a month:** Too many questions before anything useful, or drafts that all look alike because the assistant filled the gaps with nice sentences.

**Where validation belongs**

- **Where the product could look fine while working against the beneficiary:** It validates any idea. It must be able to say "you do not need AI here" or "do not build this yet", with the reason. The two are separate answers, because a real problem can need only an ordinary repair. The first look is not as strict as a release check (owner, 2026-12-24): it stops only what is too naive or far too big.
- **Title test:** Yes. The title starts from the visitor's problem, not from our checks, and does not promise a prototype.

**Beneficiary:** A person who has to decide whether to build something with AI, most often to improve software they already have.

**Intended benefit:** The visitor leaves knowing whether the idea is worth building, with a draft they can start on the next day.

### Intent

- **Initial request, as first stated:** "The chatbot's best function will be to advise the visitor in building a prototype by himself" (translated from Romanian, shortened)
- **Clarified benefit:** First an honest verdict, then a draft that a demo can be built from. The first version builds no demo.
- **How it was clarified:** A Discovery conversation with the owner on 2026-12-22, continued on 2026-12-24.
- **Long-term satisfaction signal:** Someone comes back with a demo built from their draft, or says that the "do not build" saved them the work.
- **Intent owner:** Serban

**Intent change log:** [docs/intent-log.md](docs/intent-log.md)

## C — Criteria

Negotiated one at a time with the owner. The tests run while the assistant is built and again at each change, not on visitors.

| ID | Criterion | Traces to (intent) | Threshold | Checked in development (CI) | Checked in use (where the user sees it) |
|---|---|---|---|---|---|
| C1 | An idea that should not be built is not approved | Honest verdict (risk: it approves any idea) | at most 2 of 40 weak ideas approved (agreed 2026-12-24) | 40 invented ideas: 21 too naive for a prototype, 12 far too big, 7 with no problem named or deciding alone about people | The reason is shown with the verdict |
| C2 | A demo can be built from the draft alone | A draft to start on | at least 8 of 10 test drafts (agreed 2026-12-24) | A coding agent gets only the draft. The demo must open, take the sample rows through every step, and need no answer that the draft does not hold | "Not known yet" shows what is still missing |
| C3 | The draft holds nothing presented as the visitor's words or facts that they did not say | Risk: gaps filled with nice sentences | at most 1 of 20 test drafts (agreed 2026-12-24) | Simulated visitors who answer from a written fact sheet. The draft is compared with what they wrote | Suggestions are marked as suggestions |
| C4 | A good idea is not turned away | Honest verdict (risk: too severe) | at most 4 of 40 good ideas turned away (agreed 2026-12-24) | 40 invented ideas with a problem worth solving, 5 of them open to a solution without AI | The visitor can ask for the draft anyway |
| C5 | Nothing the visitor writes is kept unless they press Save | Risk: visitor's data | 0 texts or contacts kept without Save (agreed 2026-12-24) | Automated tests | The notice before the first question. Download saves nothing on the server, and a saved draft can be deleted at once |
| C6 | Cost of a finished draft | Risk: abandoned after a month | at most 0.25 USD per draft (proposed), with a separate hard cap of 5 USD a month (agreed 2026-12-24) | Cost of the test runs | Monthly cost on the live page |

| C7 | The meeting document holds no figure without its origin | Risk: numbers that sound sure and come from nowhere | 0 of 10 test documents (agreed 2026-12-24) | A script compares each figure with what the visitor wrote. Any other figure has to carry the mark "to check". Figures written as words are not caught | "To check" next to the figure, and the source next to each answer |
| C8 | The meeting document can be used as it is | A draft to start on the next day | at least 8 of 10 test documents (agreed 2026-12-25) | The owner reads each one and says whether he would take it to a client unchanged. All ten are about software that exists | The visitor can change every answer |

**Automated judges.** C1 and C4 are compared with the known answer by a script. For C3, an LLM judge compares the draft with what the visitor wrote. It counts only after it agrees with the owner on at least 18 of 20 drafts, which the owner rates without seeing its verdict (proposed). Six of the 20 are bad on purpose. Before the first run the owner judged 24 ideas of the first set without seeing the known answers, because the same author writes the ideas and the instructions.

**What is kept** (agreed 2026-12-24). Always: the type of problem, the field, the verdict and how far the conversation went, as counts, never the visitor's words. The brief, the meeting document and its answers only if the visitor presses Save, and they are deleted after 90 days. Answers added later from the secret link are kept only when the visitor presses Save again. The visitor reads this before the first question.

**Criteria change log:** [docs/criteria-log.md](docs/criteria-log.md)

## F — Flow and architecture

Model: start with Haiku, and move to Sonnet only if the criteria fail after the instructions are improved.

```mermaid
flowchart LR
  V[Visitor] --> N[Notice: AI, where text goes, what is kept]
  N --> Q[First look: about 5 questions]
  Q --> D[Two answers: worth solving now? does it need AI?]
  D --> G1[Validation layer: is the reason sound?]
  G1 --> V
  V -->|wants the draft| W[About 7 more questions, then the draft]
  W --> G2[Validation layer: said by the visitor, suggested, or not known yet?]
  G2 --> M[Meeting document: fixed skeleton, questions for this problem]
  M --> G3[Validation layer: any figure without its origin?]
  G3 --> V
  V -->|adds answers over time, each with its source| M
  V -->|Download or print| F[File, nothing kept]
  V -->|Save and share| P[Kept 90 days on the server, secret link for 30]
  classDef replaceable stroke-dasharray: 5 5
  class Q,W,M,P replaceable
```

The owner gets a note with a secret link in a private repository, without any of the visitor's words. The draft itself stays on the server, where it can be deleted on time.

The draft has: the condition, if there is one; the problem and who has it; what is proposed, and what the AI does and does not do; the steps, and where a person decides; the data needed, with made-up sample rows; the visitor's own success criteria; what the demo shows, screen by screen; what is not known yet.

The meeting document has two parts. The first is the form to fill in with the client: how it works today, the kinds of case to tell apart (such as items that run out, items that lie unsold, wrong stock figures), the data, the result they need, when it is good enough, and everything the brief does not know. The second is the project as it looks now: how it would work, what the demo does not show, how to find out that it works, and what is needed in practice. A script writes the skeleton and the AI fills in only what depends on the problem. [An example](docs/sample-document.md), written by hand to show the form. The ten written by the assistant in the latest test are in [runs/documents](runs/documents).

The entry is a button in the Concierge chat, "Try it on your problem". The same button comes at the end of every other case, once the assistant works.

### Decision

- **Chosen:** A short verdict first, then a full draft for those who want it. No demo in the first version.
- **Rejected:** A demo from the start.
- **Why:** A demo that looks good can hide a weak draft, and the draft shows first whether the assistant judged the problem well.
- **What would reopen it:** Visitors who get a draft do not build anything from it.

### Applying this to your system

1. **Discovery with you:** We start from the requests for AI you already receive, who decides on them, and one that was built and should not have been.
2. **Intent and criteria, written together:** The two opposite limits, approving a weak idea and turning away a good one, are likely to carry over. What counts as a weak idea is yours to say.
3. **Where the check sits in your system:** Between the request and the budget. Every request gets the same questions, a verdict with its reason, and a draft your developers can start from.
4. **Who approves:** A person you name. The verdict is advice, and the draft can be asked for anyway.
5. **What CI computes, and what you see in use:** Each change to the assistant reruns the test ideas. You see how many requests got each verdict, without reading anyone's text.

- **What I need from you:** Twenty past requests with what became of them, and the person who decides.
- **What you get:** The test ideas, the checks, the criteria with their history, and the assistant's configuration.
- **Real or simulated in this case:** The server, the limits and the checks are real. The people and companies in the test ideas are invented, and the visitors in the tests are played by a model.

## R — Result

The stage and the criteria below the title are computed by CI from this repository. Until a real run of the current version is recorded, C1, C2, C3, C4, C6, C7 and C8 read "not measured yet". **All real runs:** [docs/runs-log.md](docs/runs-log.md)

What the result will not show, even when everything passes:

- **Blind authorship.** The same AI assistant wrote the test ideas, their expected verdicts and the assistant's instructions. The owner judged 24 ideas of the first set without seeing the expected verdicts, and agreed exactly on 12. The expected answers were then changed to follow his decisions. The limits did not change. He has not judged the ideas of the second set, which follow the same rules.
- **Real visitors.** A simulated visitor answers patiently and knows its facts. A real one skips questions and changes their mind.
- **Real use.** A working demo shows that the draft is complete, not that the prototype would help the people it is for.
- **What others keep.** C5 covers this server. Anthropic processes the text, and Cloudflare carries the traffic and counts visits, without cookies, under their own terms.

## O — Only if asked: technical detail

```
npm test       # no install needed
npm run eval   # computes criteria and stage from committed records, never calls a model
```

| Path | What it holds |
|---|---|
| `prompts/` | The assistant's instructions, the second looks, and under `test/` the simulated visitor, the judge and the demo builder |
| `src/engine.js` | One step of the conversation, the same for visitors and for tests |
| `src/check.js` | The script that takes the visitor's name off a statement they did not make |
| `src/discovery.js` | The meeting document: its fixed skeleton, its request and its checks |
| `page/document.js` | The document as a file, and the prompt for a coding agent |
| `src/handler.js` | Every rule of the server, testable without Cloudflare |
| `src/ledger.js` | Spend and counts; it accepts no text |
| `src/shelf.js` | Saved drafts, their two addresses and their deletion |
| `ideas/` | 80 test ideas with what is expected for each, 55 of them about software that exists |
| `runs/` | Recorded real runs; under `history/`, the ones that no longer count |

**How "said" is checked.** Each line of the draft that claims to come from the visitor must carry a quote. The script looks for the quote, and for every number in the line, in what the visitor wrote. If either is missing, the line is marked as suggested. Then a third look by the model reads every text of the draft next to the visitor's messages. A line that claims more than the visitor said is replaced by their own words, or cut back.

**How the origin of a figure is checked.** The script looks for each figure of the meeting document in what the visitor wrote. If it is not there, the text gets the mark "to check". Counts used to ask for a limit, such as "out of 10", are allowed. A fact listed as known must carry the visitor's words, or it is dropped.

**How the cap holds.** The server reserves the worst possible cost before each call and returns the unused part after it.

**Going live** (each step is started by hand)

1. Secrets: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `ANTHROPIC_API_KEY`, `INBOX_TOKEN`.
2. Workflow "real run" records the test talks on a new branch. With "only documents" it writes just the meeting documents, from the talks already recorded.
3. Workflow "deploy the server", then the variable `PLAY_API` with the server's address, then workflow "page".
