<!--
Layout only; this comment is not sent. The tools segment, built by the tool module
(src/agent/tools/tools.ts) from its list of tools. While the list is empty the whole segment is
left out, so none of this is sent today. The block between {#tools} and {/tools} is repeated once
per tool, in the list's order, and the line between {#arguments} and {/arguments} once per
argument. {argument_type} is text, number, or true or false; {argument_need} says whether the
argument must be given. The wording is a placeholder until a first tool is added (proposed).
-->
## Tools

You can call these tools.
{#tools}

### {tool_name}

{tool_description}

Arguments:
{#arguments}
- {argument_name} ({argument_type}, {argument_need}): {argument_description}
{/arguments}
{/tools}
