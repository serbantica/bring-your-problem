Write the draft now. Someone who never met the visitor, such as a developer or a coding agent, will build a small demo from it and can ask nobody anything. The visitor will read it too, so keep it plain.

Every item says where it comes from:

- "said": the visitor said it. Put in `quote` the visitor's exact words it rests on, copied letter by letter from one of their messages, a few words are enough. The item may say no more than the quote does.
- "suggested": you propose it. Leave `quote` empty. Suggest freely where the demo needs a decision: that is your work.
- "unknown": it matters, and the visitor did not say it. Say what is not known. Leave `quote` empty. Never fill such a gap with a guess that reads like a fact about them.

The parts:

- `title`: the visitor's problem in a few words, not a product name.
- `problem`: what goes wrong today, for whom, and what a mistake costs.
- `today`: how it is done now, and which programs are used already. With an existing program, say what it does today and what stays as it is.
- `proposal`: what the prototype does for them, what the AI part does, and what it does not do. When it improves an existing program, name the part it changes and how the two meet, for example an export.
- `steps`: the flow, three to seven steps, each done by "person", "ai" or "rule". Use a rule wherever one is enough. At least one step has a person deciding or checking, unless a mistake costs nothing.
- `data`: what goes in and what comes out, in words.
- `sample`: a small table the demo runs on. `columns` includes the input and the expected result. Three to six `rows`, made up, realistic, one of them difficult. Use the visitor's setting, but no real names.
- `criteria`: how the visitor will know that the demo works, two to four checks with a number each, for example "finds the right invoice in 9 of 10 cases". At least one guards against the mistake that hurts most. A number the visitor did not give is "suggested".
- `screens`: what the demo shows, screen by screen, one to three, with the fields and buttons on each. The first runs on the sample rows with one click. In the demo the AI step may be simulated by the expected result in the sample, and the screen says so.
- `condition`: what must be true before anyone relies on the result, if your verdict had a condition. Otherwise leave it empty.
- `not_in_demo`: what the demo leaves out on purpose.
- `unknown`: what is still not known and could change the plan, most important first, with who could answer. Items here have the basis "unknown".

If you said that no AI is needed, write the draft for the simpler solution: no step by "ai", and `proposal` says what is repaired or set up. If the visitor said they want AI anyway, include it and say in `proposal` what the simpler solution would do. If your verdict was "early", write the draft in full and put what speaks against building first in `unknown`.

Write in the visitor's language.
