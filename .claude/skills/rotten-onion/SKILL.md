---
name: rotten-onion
description: Investigate a bug without stopping at the first thing that looks wrong. Trace down from the symptom one layer at a time until nothing is left beneath, sort everything found into root cause, correlated or irrelevant, then try to break that conclusion until it survives a full pass. Use for any bug investigation, "why is this failing", or when an earlier fix did not fix it. Investigation only; the fix is the isolate-and-pin skill.
---

# Rotten onion

The mistake this skill prevents: the first odd thing on the path gets named the cause. It is
usually a symptom of the cause, a side effect of it, or unrelated. A fix aimed at it changes
nothing, or changes the wrong thing.

**Something wrong is one observation. It does not end the investigation.**

Three stages, in order. The third sends you back to the second, or the first, until it passes
clean. Nothing is reported before that.

## Stage 1: go down until there is nothing beneath

1. Write the symptom exactly as it was observed: the raw error, the wrong value, the missing row.
   Not a reading of it. The reading is what makes you stop early.
2. From the symptom, ask what produced it, and go to that. Read the source, inspect the value,
   follow the branch. Record what is there and whether it fits the symptom. Ask again of what
   you found.
3. An oddity is recorded and passed. It is a reason to go further down, never a reason to stop.
4. The bottom is a literal value, an input or setting you have confirmed, an outside boundary you
   have inspected, or source you have read with nothing under it that could reach the symptom.

**The check before leaving this stage.** For every step between the symptom and the bottom, you
have either read its source, or you can say in one sentence why it cannot affect the symptom. A
step with neither has not been examined. Go back to it.

Keep a ledger of every layer, the odd ones and the normal ones alike. Do not trim it. The point
is to have all of it in view before deciding what matters.

```
LEDGER
  L0  symptom: <as observed>
  L1  <what is there>  odd? <y/n>  <note>
  L2  ...
  Ln  bottom: <what it is and why nothing lies beneath>
```

## Stage 2: sort what was found

Each line of the ledger goes into exactly one group:

- **ROOT CAUSE.** Change it and the symptom goes away. The chain from it up to the symptom has no
  gap, and each link is justified.
- **CORRELATED.** It appears with the bug, because it shares a trigger or sits downstream of the
  same cause, but changing it would not remove the symptom.
- **IRRELEVANT.** It looks wrong and has nothing to do with this symptom.

Rules for the sorting:

- Write the chain out, cause to symptom, with the reason for each link. A gap means stage 1 is
  not finished.
- For each correlated item, name the cause it shares with the symptom. If you cannot, it is not
  correlated: it is the cause or it is irrelevant. Decide which.
- Two causes that must both hold is a valid answer. Say so and rank them.
- State how confident you are.

## Stage 3: try to break it

Until you have tried to disprove the conclusion and failed, it is a hypothesis.

- **Start again from nothing.** Put the chain aside. From the bare symptom, reason to a cause
  independently. If you land somewhere else, you have not converged.
- **Look for what clears the suspect.** A guard, a validator, a default, an early return, an
  ordering that makes the claimed cause unreachable or not responsible.
- **Get a confirming observation.** Say what the world would show if the cause is right: a value,
  a branch taken, a row present or absent. Then go and get it with a read-only probe. Failing to
  disprove something is not proof of it.
- **Recheck the discards.** Confirm each correlated and irrelevant item is what you filed it as.
  A misfiled cause hides there.

If any check fails, return to stage 2, or to stage 1 if a new layer opened, and then run all four
again. The conclusion stands when a complete pass produces no failure.

```
CONVERGENCE
  round 1: challenged <claim>  FAILED: <what broke>  changed: <what>
  round 2: full pass, no failures  CONVERGED
```

Stop after four rounds. If it has not settled, report that honestly: the competing hypotheses and
the observation that would decide between them. Do not force a clean answer.

## Report

```
SYMPTOM:     <as observed>
ROOT CAUSE:  <file and symbol, boundary or input, with the chain up to the symptom>
CORRELATED:  <each item and the cause it shares with the symptom>
IRRELEVANT:  <what looked wrong and was not>
PROOF:       <the confirming observation, and how it was obtained>
CONFIDENCE:  <level>, converged after <n> rounds
OPEN:        <anything unresolved>
```

Mark each line VERIFIED or INFERRED (AGENTS.md, rule 2).

## When it will not settle

For a bug that does not converge in one session, hand stage 3 to independent `refuter` subagents
(`.claude/agents/refuter.md`), one per check, each given the symptom and the claim and told to
disprove it. The conclusion then stands only when they agree. This costs more and is for hard
cases only.
