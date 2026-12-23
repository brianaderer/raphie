---
name: prompt-review
description: Review a model's prompt as a whole, the way the model reads it. Use when the owner asks for a prompt review, when a model ignores an instruction that is plainly in its prompt, after several decisions have each added a section to one prompt, and before changing any prompt that grew section by section. Reads the exact prompt a real turn sent and asks: given this prompt and nothing else, would you know what to do?
---

# Prompt review

The owner, 2026-11-27: "read the prompt, and ask, if you were given this prompt and this prompt
only, would you know what to do? When we build prompts iteratively, we have a habit of losing the
holistic signal."

A prompt grows one decision at a time. Each decision adds or rewords one section, and that
section is tested alone. Nobody rereads the whole, so sections come to contradict each other, and
the model follows whichever instruction is earliest, most specific or most absolute. The case
that started this: a new section told the model to lay out several options and then ask two
questions, while two older lines in the same prompt told it to ask one particular thing as early
as possible and to ask at most one question per reply. The model obeyed the older lines and the
new behaviour never appeared.

## 1. Get the prompt a real turn sent

Review what was sent, not the source files. Prompts are assembled from parts that vary by mode,
route and caller, and the source does not show the order they arrive in.

- Take the assembled request from the turn's record or the service's log, read-only. If neither
  holds the full request, that is a defect to report (AGENTS.md rule 9, item 6).
- Review one prompt for each kind of turn that matters. The same model receives different
  sections on different turns.
- Change nothing while collecting: no restarts, no writes, no settings.

## 2. Read it as the model

Read the whole prompt from top to bottom as if it were all you knew. Then answer in writing:

1. **What would I do on this turn?** One or two sentences, from the prompt alone.
2. **Is that what was decided?** Find the plan and the logged decision for the behaviour, and
   quote it.
3. **Where do instructions pull against each other?** Quote each pair with the heading it sits
   under. Look hardest for:
   - an absolute ("never", "always", "at most one", "before anything else") that rules out what a
     newer section asks for;
   - two sections that each claim the same moment;
   - a condition in a newer section that an older line lets the model treat as already met;
   - a role line at the top that frames the turn against a mode added later;
   - an instruction a later decision replaced, still present.
4. **Which one wins, and why?** Earlier, more specific, more absolute, or repeated. Check the
   answer against what the model actually replied on that turn. The reply is the evidence.
5. **What is missing?** Anything the model would need in order to do this correctly and is not
   told.

## 3. Report to the owner

- What the model did, quoted from the real reply.
- What the prompt told it: each conflicting pair, quoted, with where it sits.
- Why the model chose as it did.
- What would have to change, stated as concepts: which instruction gives way, merges or moves.
  Mark it *(proposed)*. The owner decides the wording.

Do not change the prompt during the review. A prompt change is the owner's decision, recorded in
the plan before the code changes.

## 4. After the owner rules: change, smoke, keep the result

The review ends with the owner's ruling, not with the report. Once the owner has decided what
changes (ruled 2026-12-23):

1. Record the ruling in the plan, then change the prompt, in one commit.
2. Run one live call on the changed prompt and read the whole reply before anything else.
3. Run the smoke suite on the cases the review was about, with the same cases and the same
   number of passes as the last run kept for them in `performance/index.md`, so the two can be
   set side by side (`plans/15-smoke-and-evals.md`; `npm run smoke`).
4. Keep the run: copy its folder into `performance/runs/`, named for the time it started and
   the commit that holds the changed prompt, add its rows to `performance/index.md` with a
   paragraph on what changed, and commit them (`performance/README.md`, Adding a run). The run
   is made from that commit with nothing uncommitted, so the commit named is the code measured.
5. If the change alters a request that the end-to-end recordings pin, record those cases again
   in the same piece of work (`plans/16-end-to-end-tests.md`).
6. Give the owner the figures before and after, side by side, including any that got worse.

A review whose change was never measured, or whose measurement was not kept, is not finished.

## Rules that still apply

- No sample answers in any text a model reads. A fix states the concept (AGENTS.md rule 9).
- A base prompt is not edited to correct one mode. The mode's own section says plainly where it
  departs from the base.
- Never claim the result is good. Give the owner the prompt, the reply and the pairs to read.
- Run one call and read it before any batch.
- The README's account of confidence is kept up to date (ruled 2026-12-23). `README.md` has a
  section, "How the tool handles confidence", stating how the helper's confidence scores are
  handled and why. A review of any prompt that carries the helper's hints reads that section
  beside the prompt and reports every place they differ. A proposed change that alters how
  confidence is handled names the change to that section with it, and the two change in the
  same commit.
