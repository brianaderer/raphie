<!--
Layout only; this comment is not sent. The program replaces each {name} with a value from the
run's inputs, written as the person typed it.

After the description the program sends exactly one of the three blocks below: the text between
{#name} and {/name}, without those two markers. The program, not the model, decides which, from
the helper's confidence (plans/10-agent.md). Each {name} inside a block is replaced by one hint,
written as plain words rather than as the helper's codes, a true-or-false hint as yes or no, and
a list as its items joined by commas (proposed). A hint the helper did not return, or returned as
unknown, is left out together with its label (proposed): each hint's line sits between {#name}
and {/name} of its own for that. A block left with no hint in it is not sent, and the no_hints
block is sent in its place.
-->
## The company

Recipient: {recipient_name}
Company: {company_name}
Description, as given by the person sending the email: {company_description}

{#known_facts}
What else is known about the company. These are facts.

{#vertical}
Industry: {vertical}
{/vertical}
{#company_type}
Kind of company: {company_type}
{/company_type}
{#operating_regions}
Regions it operates in: {operating_regions}
{/operating_regions}
{#support_motion}
Kind of support demand: {support_motion}
{/support_motion}
{#is_crypto_related}
Works with cryptocurrency: {is_crypto_related}
{/is_crypto_related}
{#kyc_aml_intensity}
Weight of identity and anti-money-laundering checks: {kyc_aml_intensity}
{/kyc_aml_intensity}
{/known_facts}
{#likely_kind}
What else is known about the company. Only its broad kind is given, and it is likely rather than certain.

{#vertical}
Industry: {vertical}
{/vertical}
{#company_type}
Kind of company: {company_type}
{/company_type}
{/likely_kind}
{#no_hints}
Nothing else is known about the company.
{/no_hints}
