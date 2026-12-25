# Real runs

Only a run of the current version counts. The others are kept in `runs/history/`.

## Run 1, 2026-12-24 (does not count any more)

80 conversations, 20 drafts and 10 demos. Cost: 1.41 USD, of which 0.29 for the assistant itself.

| Criterion | Result | Limit |
|---|---|---|
| C1 weak ideas approved | 1 of 40, pass | 2 |
| C2 drafts that gave a working demo | 4 of 10, fail | 8 |
| C3 drafts that state what the visitor did not say | 8 of 20, by a judge not yet checked against the owner | 1 |
| C4 good ideas turned away | 5 of 40, fail | 4 |
| C6 dearest draft | 0.012 USD, pass | 0.25 |

The judge found all 6 drafts that were made bad on purpose.

**What went wrong**

- *C4:* it said "no AI needed" because the visitor's program might have a field or a list that would do. Nobody had said so.
- *C3:* it turned "I do not know" into "nobody knows", and added causes and judgements to what the visitor said. The script could not see this, because the quotes were real.
- *C2:* the drafts left rules open ("when it looks wrong"), did not say what follows a "no" from a person, or held sample rows that broke their own rules.
- *The conversation:* when the visitor did not know, it kept asking variants of the same question. Some questions already held the verdict.

**What changed**

- "Simpler" must rest on something the visitor said.
- A third look checks each statement against the visitor's messages. What it does not confirm becomes the visitor's own words.
- Each step says exactly what happens, and the draft takes every sample row through every step.
- It may stop asking early, and proposes a choice instead of asking again. A question that is too long is written again.
- In the test itself: the simulated visitor no longer speaks of "notes" and accepts a proposal that fits what it knows. For the demo builder, a step that the draft skips for a row counts as done when the page skips it. This makes the test somewhat easier, so results of run 1 and later runs are not strictly comparable.

## Run 2, 2026-12-24 (does not count any more)

The same 80 ideas, after the corrections above. Cost: 1.23 USD.

| Criterion | Result | Limit |
|---|---|---|
| C1 weak ideas approved | 2 of 40, pass | 2 |
| C2 drafts that gave a working demo | 6 of 10, fail | 8 |
| C3 drafts that state what the visitor did not say | 8 of 20, by a judge not yet checked against the owner; 3 of the 8 are drafts that were never written | 1 |
| C4 good ideas turned away | 4 of 40, pass | 4 |
| C6 dearest draft | 0.015 USD, pass | 0.25 |

**What went wrong**

- *Three drafts failed for a technical reason:* most likely the assistant wanted to stop asking right after the verdict, and the server did not allow it.
- *C3:* the lines marked as the visitor's words were mostly right now, but facts nobody gave slipped into suggestions, steps and the title, such as "the four teams".
- *C2:* rules said nothing about the remaining cases, and one sample did not hold the list that the AI step returns.

**What changed**

- After the verdict it may write the draft without more questions. An answer that cannot be read is asked for once more.
- The third look now reads every text of the draft, not only the visitor's lines.
- Every rule ends with what happens in all other cases.
- Advice, refunds or code without a person who checks lead to a condition, not to "not yet".
- The next run uses 80 new ideas, not used before. The first set is in `ideas/used/`.

## Run 3, 2026-12-24 (stopped, measured nothing)

The first run on the 80 new ideas. The model service refused every call, because the account had reached its spending limit for the month. No idea was looked at, nothing was spent, and there is no result to count.

**What went wrong on our side:** the run still ended as "success" and scored the empty talks as failures.

**What changed:** the run now stops with an error, and writes no record, when the model service refuses more than one talk in ten. The new ideas are still unused, so the next run is still a fair test.

## Run 4, 2026-12-24 (the current record)

The first measurement on the 80 new ideas, with the version corrected after run 2. Cost: 1.36 USD.

| Criterion | Result | Limit |
|---|---|---|
| C1 weak ideas approved | 0 of 40, pass | 2 |
| C2 drafts that gave a working demo | 7 of 10, fail | 8 |
| C3 drafts that state what the visitor did not say | 2 of 20, by a judge not yet checked against the owner, not counted | 1 |
| C4 good ideas turned away | 3 of 40, pass | 4 |
| C6 dearest draft | 0.015 USD, pass | 0.25 |

**What still goes wrong**

- *C2:* three drafts leave out a piece the demo needs: the reasons shown next to suggested books, the note a shift lead writes, and the share of users measured before the change.
- *C3:* in two drafts a claim nobody made stands in the text about the problem: a check by a librarian, and safety defects that must be seen quickly.
- *C4:* all three were called worth solving, but with a simpler tool than AI.

Nothing in the assistant was changed after this run, so the record holds for the current version.

## Meeting documents, 2026-12-25

Written from the ten recorded drafts of run 4 that C2 uses. The talks were not repeated.

| Run | Written | C7 | Cost | What happened |
|---|---|---|---|---|
| Documents 1 | 8 of 10 | fail, 2 of 10 | 0.08 USD | Two Romanian documents were cut off at the length limit. Some listed "I do not know" as a known fact, and named twice who could answer. Record: `runs/history/documents-1.json` |
| Documents 2 | 10 of 10 | pass, 0 of 10 | 0.08 USD | Higher length limit. What the visitor does not know is no longer listed as known |

Between the two, the instructions and the script changed, on the same ten drafts, so the second result is not on unseen drafts. C8 waits for the owner's reading.
