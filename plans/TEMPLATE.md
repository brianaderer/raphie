# NN — Name (DRAFT)

[← Index](00-index.md) · [Open questions](90-open-questions.md)

<!-- Copy to plans/NN-<feature>.md. Keep the sections the feature needs and delete the rest.
     Delete these comments. Rules: AGENTS.md, rule 5. -->

## Goal

<!-- What the feature is and why. -->

## Flow

<!-- Include the failure paths, not only the path where everything works. -->

```mermaid
flowchart TD
  A[start] --> B{check}
  B -- passes --> C[result]
  B -- fails --> X[what happens, and what is recorded]
```

## Data model

<!-- Entities, keys, lifecycle. What is never deleted. -->

## Edge contracts

<!-- Per edge: protocol, request and response shapes, auth, errors, what makes a repeat safe. -->

## Tests

<!-- The failing tests written first, each with its full path from the repository root. -->

## Rollout

<!-- The stages, the check at each, and the settings each stage needs. -->

## Open in this plan

<!-- One line per open question, by its OPEN-n, restating the question. The full text lives in
     90-open-questions.md. -->

## Decided

<!-- Newest first. "- YYYY-MM-DD: the decision, as a plain sentence, with its reason."
     Conversation is not quoted.
     A decision that is replaced stays, marked *(superseded)*; the new one says what it replaces. -->

## Change log

<!-- Newest first. "- YYYY-MM-DD: what changed in this plate, or what was built of it, and the
     commit." Rulings go under Decided; this records the changes that followed from them and the
     progress of the build. Kept by the push chain. Nothing is deleted. -->
