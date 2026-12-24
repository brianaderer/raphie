<!--
Layout only; this comment is not sent. The whole segment is left out on a first draft. On a
rewrite, the block between {#drafts} and {/drafts} is repeated once per rejected draft, oldest
first, without the markers. {draft_text} is the body exactly as the model streamed it, without
the greeting and sign-off the program adds. The block between {#findings} and {/findings} is sent
for every draft but the latest, whose issues are in the alert segment
(src/agent/prompts/alert.layout.md); the line between {#issues} and {/issues} in it is repeated
once per issue.
-->
## Earlier drafts

{#drafts}
Draft {draft_number}, rejected:

<draft>
{draft_text}
</draft>
{#findings}

What was found in draft {draft_number}:
{#issues}
- {issue_rule}. Where: {issue_location}
{/issues}
{/findings}

{/drafts}
