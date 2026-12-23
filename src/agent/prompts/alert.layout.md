<!--
Layout only; this comment is not sent. The alert segment: what the guards reported on the latest
rejected draft, passed back to the model. Left out on a first draft. It is the last thing in the
prompt. The line between {#issues} and {/issues} is repeated once per issue, without the
markers. {issue_rule} is the rule broken, in the words of the Rules; {issue_location} is the part
of the text that broke it (the shape of an issue is proposed in plans/12-guards.md).
-->
## Issues to fix

The program rejected draft {draft_number} for these reasons:
{#issues}
- {issue_rule}. Where: {issue_location}
{/issues}
