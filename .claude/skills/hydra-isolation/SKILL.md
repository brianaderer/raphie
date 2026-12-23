---
name: hydra-isolation
description: For a defect that keeps coming back after it was fixed. Stop merging, write down every plausible root cause, test each one in its own worktree in parallel, then build one structural fix from the verdicts. Use when the same finding or a variant of it returns in two rounds running, when a fix moved a behaviour instead of giving it an owner, or when the owner says the fixes are churning.
---

# Hydra isolation

Cut off one head and two grow back. When a kind of defect survives several rounds of passing
fixes, fixing each symptom is what keeps it alive: every fix is right for the states its author
had in view and silently drops the rest. This skill turns that churn into an experiment that ends
in one fix.

Each lane follows the `isolate-and-pin` skill in full. This skill adds the structure around the
lanes and removes none of that skill's rules.

## When to use it

- The same finding, or a clear variant, shows up in two consecutive rounds after being fixed.
- A fix moved a behaviour to a new place and it still has no single owner.
- The tests pass, but they assert something easier to observe than the property that matters:
  that a thing was produced when the point is that it was seen, the order of text when the point
  is behaviour, a helper's return value when the point is what reaches the person.

## Steps

**0. Freeze.** Nothing merges into the working branch until step 6. A lane is an experiment. A
lane that merges is one more fix round.

**1. Write down every plausible root cause before opening a lane.** Causes, not symptoms. The one
left unwritten is the one that returns. Ask at three levels, because the same shape tends to
repeat at each:

| Level | Question |
|---|---|
| The code | What about the structure lets this defect exist? No owner, duplicated paths, a global concern decided separately in each part. |
| The fixing | Why was each earlier fix right where it was applied and wrong overall? |
| The tests | Why did every wrong state pass? Can the property be expressed at all in a test the runner collects? |

A set of hypotheses about the code alone produces a fix whose test has the same flaw as the code.

**2. One lane per hypothesis.** Each lane is a `hypothesis-lane` subagent
(`.claude/agents/hypothesis-lane.md`) in its own worktree, all started in one message so they run
together. They share the starting commit and nothing else. No lane merges or pushes.

**3. Each lane returns a verdict:**

- CONFIRMED, REFUTED or PARTIAL, with the commands run and the source read.
- The smallest fix, as a commit on the lane's branch, or the reason there is none.
- The table of pins proven to fail when the fix is undone.
- **Each pin run against history.** Check out a past state that shipped the bug and run the pin
  there. A pin that passes on a state known to be broken is not a pin, whatever it catches today.
- The shape of a complete fix, as seen from that lane.
- Anything that could not be expressed in a test, said plainly, with nothing substituted for it.

**4. Read the verdicts together, not in the order they arrive.** Lanes that agree outline the
fix. A refuted hypothesis is a result: record why, so the next round does not test it again. When
lanes disagree, a hypothesis is usually missing. Add a lane. Do not average two answers.

**5. Describe the problem in plain words, as properties.** A description of the instance ("this
element was in the wrong branch") does not survive the next refactor. A description of the
properties does: what is shared, what decides its place, why its absence goes unnoticed. Then
list where else in the codebase those properties hold. The description predicts its siblings.

**6. One fix, in a fresh lane.** Design a change that removes the properties, not the instance.
Usually that means giving the behaviour one owner, moving the property to where a collected test
can express it, and preferring a mechanism that cannot have the whole class of defect over a
better placement of the old one. Build it under `isolate-and-pin`. After it merges, run every
earlier lane's proof again on the merged result: a merge with no text conflict can still break a
pin.

**7. Write it up** in one document at the root of the work: every hypothesis including the
refuted ones, each verdict with its evidence, the problem in plain words, the fix, and the
predicted siblings. This is what stops the next round from deriving this round again.

## Known traps

- **The test can inherit the flaw.** A pin can assert a stand-in just as the code relied on one.
  Running pins against history, in step 3, is the defence that has worked.
- **Lanes collide on shared setup.** Worktrees often share a dependency directory or an
  environment with the main checkout. Confirm each lane runs its own code, and do not install or
  add a dependency from inside a lane.
- **Two lanes that propose incompatible fixes** are answering different questions. Reread both
  before combining anything.

## Limits

Never push. Never merge a hypothesis lane. Stage files by name. Commit locally per slice. A pin
that was never seen to fail is a hope.
