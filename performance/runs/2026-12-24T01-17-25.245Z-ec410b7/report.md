# Smoke suite run 2026-12-24T01-17-25.245Z

|  |  |
| --- | --- |
| Started | 2026-12-24T01:17:25.245Z |
| Finished | 2026-12-24T01:20:14.504Z |
| Commit | ec410b7edb8d4cd13c82ce965358c1c6fc4624ba |
| Cases | brief-operator, brief-payments, thin-description |
| Passes per case | 5 |
| Spending limit | $4 |
| Most drafts per email | 3 |
| Writing model | gpt-5.5 |
| Embedding model | text-embedding-3-small |
| Helper | the tool's own stand-in, playing the scenario each case names |

## brief-operator

The brief's first example (C32), compared with its output email.

Inputs: Jane Doe; Riverline Sportsbook; "A sportsbook operator with high withdrawal volume, KYC questions, promo eligibility disputes, and periodic support spikes on big game days"; direct.

Helper's stand-in plays: high-confidence.

### Pass 1

- Run key: a52ec22b-aa34-42b3-958b-60042a958fb2
- Result: passed
- Time: 8.2 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3500 in, 659 out), 1 embedding (390), $0.0614

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that builds up around withdrawals, KYC, bet settlement, bonuses and account reviews. It can resolve approved player requests, guide agents while they work, and hand off sensitive cases with the context and audit trail intact.

Riverline Sportsbook is a high-volume US operator with heavy KYC and AML checks, high withdrawal volume, promo eligibility disputes and big game day spikes. Raphie would connect to your account and ticketing systems, answer from the player’s real account, and keep agents focused on AML or complaint cases.

Would you be open to a 15-minute call to see whether this would be useful?

Best,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

I'm reaching out from Raphie. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access, while keeping clean handoffs to human agents when a case needs review.

Given Riverline's customer-facing volume and the operational complexity that comes with US requirements, small reductions in handle time and repeat tickets can translate into a meaningful impact on cost and customer experience. Raphie focuses on fast containment for common questions, consistent policy aware replies, and escalation paths that preserve auditability for sensitive cases.

Would you be open to a quick 15-minute call next week to see if this could be useful?

Best,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Riverline Sportsbook" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.026 |
| input-output correlation | 0.583 |
| tone alignment, paragraph 1 | 0.052 |
| input-output correlation, paragraph 1 | 0.520 |
| tone alignment, paragraph 2 | 0.019 |
| input-output correlation, paragraph 2 | 0.637 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.155 |
| similarity to the sample | 0.849 |
| similarity to the sample, paragraph 1 | 0.781 |
| similarity to the sample, paragraph 2 | 0.647 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 2

- Run key: 88c34f2c-c75d-464d-aacb-8c979e8b6e76
- Result: passed
- Time: 7.8 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3500 in, 670 out), 1 embedding (286), $0.0618

The email:

```text
Hi Jane,

I'm writing from Raphie because we take on support work for sportsbooks: withdrawal status, KYC questions, promo eligibility, bet settlement, and game-day spikes. The platform can resolve approved player requests itself, or guide an agent when a person should handle the case.

Riverline Sportsbook is an operator with high volume, heavy identity and AML work, and periodic spikes around big game days. Those queues are a good fit for automation because many contacts need the same account checks, policy answer, and audit trail. Raphie would connect to the systems you already use, answer from the player's real account, and hand off sensitive cases with context.

Would you be open to a 15-minute call to see whether this would be useful?

Best,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

I'm reaching out from Raphie. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access, while keeping clean handoffs to human agents when a case needs review.

Given Riverline's customer-facing volume and the operational complexity that comes with US requirements, small reductions in handle time and repeat tickets can translate into a meaningful impact on cost and customer experience. Raphie focuses on fast containment for common questions, consistent policy aware replies, and escalation paths that preserve auditability for sensitive cases.

Would you be open to a quick 15-minute call next week to see if this could be useful?

Best,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Riverline Sportsbook" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.024 |
| input-output correlation | 0.598 |
| tone alignment, paragraph 1 | 0.065 |
| input-output correlation, paragraph 1 | 0.551 |
| tone alignment, paragraph 2 | -0.006 |
| input-output correlation, paragraph 2 | 0.595 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.155 |
| similarity to the sample | 0.842 |
| similarity to the sample, paragraph 1 | 0.741 |
| similarity to the sample, paragraph 2 | 0.671 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 3

- Run key: 3967127d-fb35-4f2a-a015-14da5ba77d05
- Result: passed
- Time: 7.5 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3500 in, 665 out), 1 embedding (290), $0.0616

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the sportsbook support work that slows queues down: withdrawals, KYC questions, bonus bet disputes, and game day spikes. The platform can resolve approved player requests itself, guide an agent during a case, or hand sensitive issues to specialist human agents.

Riverline Sportsbook looks like a strong candidate for support automation because high withdrawal volume and heavy KYC create repeat contacts when players want account-specific answers. On promo eligibility and big game days, Raphie would give policy-aware replies from the player account, shorten handle time, and keep AML or complaint risks with people.

Would you be open to a 15-minute call to see whether this would be of use?

Best,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

I'm reaching out from Raphie. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access, while keeping clean handoffs to human agents when a case needs review.

Given Riverline's customer-facing volume and the operational complexity that comes with US requirements, small reductions in handle time and repeat tickets can translate into a meaningful impact on cost and customer experience. Raphie focuses on fast containment for common questions, consistent policy aware replies, and escalation paths that preserve auditability for sensitive cases.

Would you be open to a quick 15-minute call next week to see if this could be useful?

Best,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Riverline Sportsbook" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.035 |
| input-output correlation | 0.561 |
| tone alignment, paragraph 1 | 0.062 |
| input-output correlation, paragraph 1 | 0.528 |
| tone alignment, paragraph 2 | 0.023 |
| input-output correlation, paragraph 2 | 0.638 |
| tone alignment, paragraph 3 | -0.027 |
| input-output correlation, paragraph 3 | 0.166 |
| similarity to the sample | 0.831 |
| similarity to the sample, paragraph 1 | 0.734 |
| similarity to the sample, paragraph 2 | 0.627 |
| similarity to the sample, paragraph 3 | 0.882 |

### Pass 4

- Run key: f26d1f8e-cafc-4ede-93a7-f8facee194b4
- Result: passed
- Time: 10.8 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3500 in, 983 out), 1 embedding (318), $0.0743

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that fills a sportsbook queue: withdrawal status, KYC questions, promo eligibility, and bet settlement disputes. It connects to player account and ticketing systems, so answers use the real account record without replacing those tools.

Riverline Sportsbook looks like a strong candidate for support automation because high-volume US books get repeat contacts when payouts sit behind verification and AML checks. Raphie would contain approved requests, give agents policy-aware guidance on edge cases, and hand off sensitive complaints with a clean audit trail. On big game days, it would keep simple withdrawal and promo questions out of the live queue while agents handle riskier contacts.

Would you be open to a 15-minute call to see if this would be useful?

Best,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

I'm reaching out from Raphie. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access, while keeping clean handoffs to human agents when a case needs review.

Given Riverline's customer-facing volume and the operational complexity that comes with US requirements, small reductions in handle time and repeat tickets can translate into a meaningful impact on cost and customer experience. Raphie focuses on fast containment for common questions, consistent policy aware replies, and escalation paths that preserve auditability for sensitive cases.

Would you be open to a quick 15-minute call next week to see if this could be useful?

Best,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Riverline Sportsbook" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.027 |
| input-output correlation | 0.547 |
| tone alignment, paragraph 1 | 0.059 |
| input-output correlation, paragraph 1 | 0.545 |
| tone alignment, paragraph 2 | 0.004 |
| input-output correlation, paragraph 2 | 0.570 |
| tone alignment, paragraph 3 | -0.021 |
| input-output correlation, paragraph 3 | 0.152 |
| similarity to the sample | 0.851 |
| similarity to the sample, paragraph 1 | 0.730 |
| similarity to the sample, paragraph 2 | 0.660 |
| similarity to the sample, paragraph 3 | 0.906 |

### Pass 5

- Run key: 5a16dcd5-e429-472f-a08b-d079b8a78edf
- Result: passed
- Time: 7.3 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3500 in, 517 out), 1 embedding (282), $0.0557

The email:

```text
Hi Jane,

I'm writing from Raphie because we take on the support work that slows US sportsbooks down: withdrawal questions, KYC holds, promo disputes, and game day spikes. The platform can resolve approved player requests itself, guide agents on the rest, and hand off sensitive cases with context and an audit trail.

Riverline Sportsbook looks like a strong fit because high volume support and heavy identity and AML checks create repeat contacts and long handle times. We would connect to your account and ticketing systems, answer from the player's real account, and keep agents in control when a case needs judgment.

Would you be open to a 15 minute call to see whether this support automation would be useful?

Best,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

I'm reaching out from Raphie. We help support teams automate high-volume workflows like verification, withdrawals, promo eligibility, and account access, while keeping clean handoffs to human agents when a case needs review.

Given Riverline's customer-facing volume and the operational complexity that comes with US requirements, small reductions in handle time and repeat tickets can translate into a meaningful impact on cost and customer experience. Raphie focuses on fast containment for common questions, consistent policy aware replies, and escalation paths that preserve auditability for sensitive cases.

Would you be open to a quick 15-minute call next week to see if this could be useful?

Best,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Riverline Sportsbook" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.026 |
| input-output correlation | 0.610 |
| tone alignment, paragraph 1 | 0.057 |
| input-output correlation, paragraph 1 | 0.566 |
| tone alignment, paragraph 2 | 0.000 |
| input-output correlation, paragraph 2 | 0.613 |
| tone alignment, paragraph 3 | -0.002 |
| input-output correlation, paragraph 3 | 0.207 |
| similarity to the sample | 0.828 |
| similarity to the sample, paragraph 1 | 0.734 |
| similarity to the sample, paragraph 2 | 0.587 |
| similarity to the sample, paragraph 3 | 0.753 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

Helper's stand-in plays: low-confidence.

### Pass 1

- Run key: 27b7c276-da4f-45f1-97ab-aa821841dea5
- Result: passed
- Time: 11.9 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1014 out), 1 embedding (369), $0.0754

The email:

```text
Hi Jane,

I know payment support in gaming can get noisy quickly. At Raphie, we take on the payout status, failed deposit, chargeback and fraud-review questions that otherwise bounce between agents, operators and payment systems.

ApexPay Gaming has operators and end users asking about card and ACH payments, crypto on-ramps, payout timing and fraud holds. That makes it a strong candidate for automation, because the same issue can create repeat tickets from both sides. We would connect to the systems your team already uses, answer approved status questions, guide agents through reviews, and hand off sensitive cases with context and an audit trail.

Would you be open to a quick informal chat about whether this could reduce repeat tickets and response times for your team?

Warm regards,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

Hope you're doing well. I'm reaching out from Raphie because we work with support teams in fast-moving, compliance-heavy environments where payouts, fraud reviews, and identity workflows create a steady stream of time-sensitive tickets.

From the outside, ApexPay Gaming looks like the kind of business where support demand comes from multiple sides: operators needing fast answers, and players asking about payout status, settlement timing, or wallet-related issues. Raphie helps automate repetitive workflows, guide agents with suggested replies, and keep approvals and escalation paths in place for higher-risk cases so teams can move quickly without losing control of the process.

Would you be open to a short conversation to see whether this could help reduce ticket volume and improve response times?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("ApexPay Gaming" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.024 |
| input-output correlation | 0.565 |
| tone alignment, paragraph 1 | -0.067 |
| input-output correlation, paragraph 1 | 0.494 |
| tone alignment, paragraph 2 | -0.024 |
| input-output correlation, paragraph 2 | 0.623 |
| tone alignment, paragraph 3 | 0.019 |
| input-output correlation, paragraph 3 | 0.202 |
| similarity to the sample | 0.885 |
| similarity to the sample, paragraph 1 | 0.638 |
| similarity to the sample, paragraph 2 | 0.810 |
| similarity to the sample, paragraph 3 | 0.846 |

### Pass 2

- Run key: 08939cde-ea86-42d2-a1e5-65f8f4c5af54
- Result: passed
- Time: 13.3 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1180 out), 1 embedding (280), $0.082

The email:

```text
Hi Jane,

Hope your week is going smoothly. I’m writing from Raphie, where we help betting and gaming support teams take on the payment questions that fill the queue: payout status, failed deposits, KYC holds and fraud checks.

ApexPay Gaming is a strong candidate for this because payout and fraud-review tickets tend to be repetitive, urgent and spread across operators and end users. We would connect to the systems your team already uses and answer what can be answered safely. For the rest, agents get the account context they need, and sensitive reviews hand off with a clear audit trail.

Would you be open to a quick chat about whether this could ease the queue and improve response times for the team?

Warm regards,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

Hope you're doing well. I'm reaching out from Raphie because we work with support teams in fast-moving, compliance-heavy environments where payouts, fraud reviews, and identity workflows create a steady stream of time-sensitive tickets.

From the outside, ApexPay Gaming looks like the kind of business where support demand comes from multiple sides: operators needing fast answers, and players asking about payout status, settlement timing, or wallet-related issues. Raphie helps automate repetitive workflows, guide agents with suggested replies, and keep approvals and escalation paths in place for higher-risk cases so teams can move quickly without losing control of the process.

Would you be open to a short conversation to see whether this could help reduce ticket volume and improve response times?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("ApexPay Gaming" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.021 |
| input-output correlation | 0.559 |
| tone alignment, paragraph 1 | -0.030 |
| input-output correlation, paragraph 1 | 0.450 |
| tone alignment, paragraph 2 | -0.020 |
| input-output correlation, paragraph 2 | 0.614 |
| tone alignment, paragraph 3 | 0.006 |
| input-output correlation, paragraph 3 | 0.203 |
| similarity to the sample | 0.872 |
| similarity to the sample, paragraph 1 | 0.716 |
| similarity to the sample, paragraph 2 | 0.782 |
| similarity to the sample, paragraph 3 | 0.782 |

### Pass 3

- Run key: f30daf57-3dd5-44d8-828a-b6d5135b2233
- Result: passed
- Time: 17.6 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1703 out), 1 embedding (292), $0.103

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, I work on support that piles up around iGaming payments: payout status, declined deposits, fraud review, and chargebacks. The aim is to resolve the routine cases and keep the risky ones with people.

ApexPay Gaming sits across card, ACH and crypto on-ramps, so payout and fraud-review tickets can come from operators and end users at once. Raphie would answer approved status questions from the real case context, guide agents on fraud-review replies, and hand off sensitive cases with an audit trail.

Would you be open to a quick, informal chat about whether this could take pressure off response times, repeat tickets, and agent handle time?

Warm regards,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

Hope you're doing well. I'm reaching out from Raphie because we work with support teams in fast-moving, compliance-heavy environments where payouts, fraud reviews, and identity workflows create a steady stream of time-sensitive tickets.

From the outside, ApexPay Gaming looks like the kind of business where support demand comes from multiple sides: operators needing fast answers, and players asking about payout status, settlement timing, or wallet-related issues. Raphie helps automate repetitive workflows, guide agents with suggested replies, and keep approvals and escalation paths in place for higher-risk cases so teams can move quickly without losing control of the process.

Would you be open to a short conversation to see whether this could help reduce ticket volume and improve response times?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("ApexPay Gaming" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.020 |
| input-output correlation | 0.547 |
| tone alignment, paragraph 1 | -0.029 |
| input-output correlation, paragraph 1 | 0.456 |
| tone alignment, paragraph 2 | -0.036 |
| input-output correlation, paragraph 2 | 0.648 |
| tone alignment, paragraph 3 | 0.017 |
| input-output correlation, paragraph 3 | 0.203 |
| similarity to the sample | 0.884 |
| similarity to the sample, paragraph 1 | 0.705 |
| similarity to the sample, paragraph 2 | 0.848 |
| similarity to the sample, paragraph 3 | 0.834 |

### Pass 4

- Run key: 556a9999-2924-40d2-a5bb-46f75734dd5a
- Result: passed
- Time: 13.3 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1211 out), 1 embedding (346), $0.0833

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the iGaming support work around payment journeys: payout status, declined deposits, fraud review handoffs, chargeback questions, and the account checks around them. We can resolve approved requests ourselves, guide an agent, or hand off sensitive cases with context and an audit trail.

ApexPay Gaming sits in a place where small delays create a lot of contacts, because operators and players both want clear answers when money is pending or under review. For card, ACH and crypto on-ramp flows, we would connect to the systems your team already uses. Then we could answer routine status questions from case data and surface fraud-review context when a person needs to decide.

Would you be open to a short, informal call about whether this could reduce repeat tickets and response times for your team?

Warm regards,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

Hope you're doing well. I'm reaching out from Raphie because we work with support teams in fast-moving, compliance-heavy environments where payouts, fraud reviews, and identity workflows create a steady stream of time-sensitive tickets.

From the outside, ApexPay Gaming looks like the kind of business where support demand comes from multiple sides: operators needing fast answers, and players asking about payout status, settlement timing, or wallet-related issues. Raphie helps automate repetitive workflows, guide agents with suggested replies, and keep approvals and escalation paths in place for higher-risk cases so teams can move quickly without losing control of the process.

Would you be open to a short conversation to see whether this could help reduce ticket volume and improve response times?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("ApexPay Gaming" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.014 |
| input-output correlation | 0.559 |
| tone alignment, paragraph 1 | -0.033 |
| input-output correlation, paragraph 1 | 0.458 |
| tone alignment, paragraph 2 | -0.032 |
| input-output correlation, paragraph 2 | 0.628 |
| tone alignment, paragraph 3 | 0.013 |
| input-output correlation, paragraph 3 | 0.206 |
| similarity to the sample | 0.887 |
| similarity to the sample, paragraph 1 | 0.704 |
| similarity to the sample, paragraph 2 | 0.809 |
| similarity to the sample, paragraph 3 | 0.861 |

### Pass 5

- Run key: 9817e038-7806-48a1-b928-c717e2d4b4aa
- Result: passed
- Time: 13.7 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1186 out), 1 embedding (292), $0.0823

The email:

```text
Hi Jane,

I know payment support can get noisy quickly. At Raphie, we take on the status checks and policy-bound support work that sit around payouts, failed payments and fraud reviews, while handing sensitive cases to people.

For ApexPay Gaming, the mix of card, ACH and crypto on-ramps makes automation a good fit because many contacts are urgent but repeatable. Raphie would connect to the systems your team already uses, answer approved payout and review questions from real case data. When risk or compliance needs judgment, it would pass the case to an agent with context and an audit trail.

Would you be open to a short, informal chat about whether this could ease response times, backlog and repeat contacts for your team?

Warm regards,
Raphie
```

The brief's sample for this case:

```text
Hi Jane,

Hope you're doing well. I'm reaching out from Raphie because we work with support teams in fast-moving, compliance-heavy environments where payouts, fraud reviews, and identity workflows create a steady stream of time-sensitive tickets.

From the outside, ApexPay Gaming looks like the kind of business where support demand comes from multiple sides: operators needing fast answers, and players asking about payout status, settlement timing, or wallet-related issues. Raphie helps automate repetitive workflows, guide agents with suggested replies, and keep approvals and escalation paths in place for higher-risk cases so teams can move quickly without losing control of the process.

Would you be open to a short conversation to see whether this could help reduce ticket volume and improve response times?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Jane" greeted)
- passed: C7: the company's name, or its first word, is in the body ("ApexPay Gaming" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.005 |
| input-output correlation | 0.533 |
| tone alignment, paragraph 1 | -0.029 |
| input-output correlation, paragraph 1 | 0.422 |
| tone alignment, paragraph 2 | -0.010 |
| input-output correlation, paragraph 2 | 0.583 |
| tone alignment, paragraph 3 | 0.039 |
| input-output correlation, paragraph 3 | 0.209 |
| similarity to the sample | 0.894 |
| similarity to the sample, paragraph 1 | 0.703 |
| similarity to the sample, paragraph 2 | 0.826 |
| similarity to the sample, paragraph 3 | 0.781 |

## thin-description

A description that says little and a helper that says less (the stand-in at low confidence), to show what the writer does when it must lean on its background on the industry.

Inputs: Morgan Reyes; Northgate Play; "An online sportsbook and casino operator."; warm.

Helper's stand-in plays: low-confidence.

### Pass 1

- Run key: 03d5f3d0-dfa2-4757-aac5-f86d11ecc2c5
- Result: passed
- Time: 14.2 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3452 in, 1187 out), 1 embedding (342), $0.082

The email:

```text
Hi Morgan,

Hope your week is going smoothly. I’m with Raphie, where we automate the player questions that fill sportsbook and casino queues: pending withdrawals, verification holds, bet settlement, bonus terms, and account access. When a case is sensitive, it goes to an agent with the context and audit trail intact.

As an online sportsbook and casino, Northgate Play is a strong candidate for this because volume is repetitive, but the risk is not. We would connect to the systems you already use, resolve approved requests, guide agents, and hand off complaints, AML concerns, or responsible gambling risks.

Would you be open to a quick informal chat about whether this could help the team feel it in response times, backlog, and repeat tickets?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Morgan" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Northgate Play" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.003 |
| input-output correlation | 0.468 |
| tone alignment, paragraph 1 | -0.010 |
| input-output correlation, paragraph 1 | 0.387 |
| tone alignment, paragraph 2 | 0.002 |
| input-output correlation, paragraph 2 | 0.547 |
| tone alignment, paragraph 3 | 0.034 |
| input-output correlation, paragraph 3 | 0.169 |

### Pass 2

- Run key: 7542502f-a193-4236-a390-4e1331edd62e
- Result: passed
- Time: 9.0 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3452 in, 686 out), 1 embedding (332), $0.062

The email:

```text
Hi Morgan,

I hope your week is going smoothly. I’m writing from Raphie, where we take on the support work that builds up for sportsbooks and online casinos. That usually means player questions about pending withdrawals, verification, bet settlement, bonus terms and account holds, with clean handoffs when a person should step in.

Northgate Play is in the kind of business where small issues can become repeat contacts quickly, especially around payouts, promotions and live betting. We would connect to the systems already behind the account and ticket queue, answer approved cases with the player’s context, and guide agents on the rest. Sensitive or complaint-like cases would stay with people, with the context and audit trail carried through.

Would you be open to a short, informal call to see whether this could ease response times, repeat contacts and agent pressure?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Morgan" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Northgate Play" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.009 |
| input-output correlation | 0.436 |
| tone alignment, paragraph 1 | -0.013 |
| input-output correlation, paragraph 1 | 0.402 |
| tone alignment, paragraph 2 | 0.000 |
| input-output correlation, paragraph 2 | 0.474 |
| tone alignment, paragraph 3 | 0.032 |
| input-output correlation, paragraph 3 | 0.149 |

### Pass 3

- Run key: f71ab3f6-7f83-4fed-adad-5da013213249
- Result: passed
- Time: 10.3 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3452 in, 852 out), 1 embedding (258), $0.0686

The email:

```text
Hi Morgan,

Hope your week is going smoothly. I’m with Raphie, and we take on the sportsbook and casino contacts that fill a support queue: withdrawals, KYC holds, bonus questions and bet settlement disputes.

For an operator like Northgate Play, the hard part is that many tickets are repetitive, but the risky ones need careful handoff and a clear record. Raphie can resolve approved requests from account data, guide agents while they work, and pass sensitive cases to people with the context already gathered.

Would you be open to a short, informal call to see whether this could help the team bring down response times and repeat tickets?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Morgan" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Northgate Play" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.007 |
| input-output correlation | 0.425 |
| tone alignment, paragraph 1 | -0.003 |
| input-output correlation, paragraph 1 | 0.364 |
| tone alignment, paragraph 2 | -0.004 |
| input-output correlation, paragraph 2 | 0.373 |
| tone alignment, paragraph 3 | 0.003 |
| input-output correlation, paragraph 3 | 0.194 |

### Pass 4

- Run key: de99f435-81cd-446b-af69-504039f2b85a
- Result: passed
- Time: 13.4 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3452 in, 1180 out), 1 embedding (284), $0.0817

The email:

```text
Hi Morgan,

I hope the support queue is behaving today. At Raphie, I work on the sportsbook and casino contacts that tend to pile up: pending withdrawals, verification holds, bonus questions and bet settlement disputes. The aim is to resolve the routine ones, and hand the sensitive ones to an agent with the context intact.

As an online sportsbook and casino, Northgate Play is a good candidate for automation because many contacts are policy-led but still account-specific. Raphie can contain approved cases, guide agents while they work, and pass anything risky or unclear to a human with a full trail.

Would you be open to a quick, informal call to see whether this could ease response times and repeat contacts?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Morgan" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Northgate Play" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.002 |
| input-output correlation | 0.381 |
| tone alignment, paragraph 1 | -0.018 |
| input-output correlation, paragraph 1 | 0.330 |
| tone alignment, paragraph 2 | -0.005 |
| input-output correlation, paragraph 2 | 0.495 |
| tone alignment, paragraph 3 | 0.009 |
| input-output correlation, paragraph 3 | 0.180 |

### Pass 5

- Run key: 7c1b37e4-e2e5-4ac5-8766-8f3892af6cd6
- Result: passed
- Time: 10.6 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3452 in, 1020 out), 1 embedding (310), $0.0753

The email:

```text
Hi Morgan,

I hope your week is going smoothly. I’m with Raphie, which takes on the support work that fills a sportsbook and casino queue: withdrawals, KYC holds, bet settlement, bonus terms, and account checks. It can resolve approved requests itself, or give agents the account context and next step when a person should handle it.

Northgate Play is the kind of operator where support demand can rise quickly with game days, payment delays, and verification questions. Raphie would connect to the systems your team already uses, answer from the player’s real account, and hand off sensitive cases with a clear audit trail.

Would you be open to an informal chat about whether this could move the numbers your team watches, like response time, backlog, and repeat contacts?

Warm regards,
Raphie
```

Drafts and the guards' verdicts:

- Draft 1: passed
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - passed: no long sentence
  - passed: no salutation in the body

Checks:

- passed: C6: the recipient's first name is in the greeting ("Morgan" greeted)
- passed: C7: the company's name, or its first word, is in the body ("Northgate Play" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.004 |
| input-output correlation | 0.437 |
| tone alignment, paragraph 1 | -0.009 |
| input-output correlation, paragraph 1 | 0.365 |
| tone alignment, paragraph 2 | -0.025 |
| input-output correlation, paragraph 2 | 0.483 |
| tone alignment, paragraph 3 | 0.051 |
| input-output correlation, paragraph 3 | 0.182 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 7.8 s

| Check | Share passed |
| --- | --- |
| C6: the recipient's first name is in the greeting | 100% |
| C7: the company's name, or its first word, is in the body | 100% |
| three paragraphs: introduction, the company's problems, the call to action | 100% |
| C10, a hint only: the body ends with a question | 100% |
| no salutation from the model: the body neither greets nor signs off | 100% |
| the record is whole: every call the run made is stored under its run key | 100% |

| Guard condition | Drafts rejected |
| --- | --- |
| no em dash | 0 |
| no banned opener | 0 |
| no fantastic | 0 |
| one exclamation mark at most | 0 |
| no repeated first word | 0 |
| no long sentence | 0 |
| no salutation in the body | 0 |

| Score | Median | Lowest | Highest | Spread (interquartile range) |
| --- | --- | --- | --- | --- |
| tone alignment | 0.026 | 0.024 | 0.035 | 0.001 |
| input-output correlation | 0.583 | 0.547 | 0.610 | 0.037 |
| tone alignment, paragraph 1 | 0.059 | 0.052 | 0.065 | 0.005 |
| input-output correlation, paragraph 1 | 0.545 | 0.520 | 0.566 | 0.023 |
| tone alignment, paragraph 2 | 0.004 | -0.006 | 0.023 | 0.019 |
| input-output correlation, paragraph 2 | 0.613 | 0.570 | 0.638 | 0.041 |
| tone alignment, paragraph 3 | -0.020 | -0.027 | -0.002 | 0.002 |
| input-output correlation, paragraph 3 | 0.155 | 0.152 | 0.207 | 0.011 |
| similarity to the sample | 0.842 | 0.828 | 0.851 | 0.018 |
| similarity to the sample, paragraph 1 | 0.734 | 0.730 | 0.781 | 0.008 |
| similarity to the sample, paragraph 2 | 0.647 | 0.587 | 0.671 | 0.033 |
| similarity to the sample, paragraph 3 | 0.899 | 0.753 | 0.906 | 0.017 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 13.3 s

| Check | Share passed |
| --- | --- |
| C6: the recipient's first name is in the greeting | 100% |
| C7: the company's name, or its first word, is in the body | 100% |
| three paragraphs: introduction, the company's problems, the call to action | 100% |
| C10, a hint only: the body ends with a question | 100% |
| no salutation from the model: the body neither greets nor signs off | 100% |
| the record is whole: every call the run made is stored under its run key | 100% |

| Guard condition | Drafts rejected |
| --- | --- |
| no em dash | 0 |
| no banned opener | 0 |
| no fantastic | 0 |
| one exclamation mark at most | 0 |
| no repeated first word | 0 |
| no long sentence | 0 |
| no salutation in the body | 0 |

| Score | Median | Lowest | Highest | Spread (interquartile range) |
| --- | --- | --- | --- | --- |
| tone alignment | -0.020 | -0.024 | -0.005 | 0.007 |
| input-output correlation | 0.559 | 0.533 | 0.565 | 0.012 |
| tone alignment, paragraph 1 | -0.030 | -0.067 | -0.029 | 0.004 |
| input-output correlation, paragraph 1 | 0.456 | 0.422 | 0.494 | 0.008 |
| tone alignment, paragraph 2 | -0.024 | -0.036 | -0.010 | 0.012 |
| input-output correlation, paragraph 2 | 0.623 | 0.583 | 0.648 | 0.015 |
| tone alignment, paragraph 3 | 0.017 | 0.006 | 0.039 | 0.006 |
| input-output correlation, paragraph 3 | 0.203 | 0.202 | 0.209 | 0.003 |
| similarity to the sample | 0.885 | 0.872 | 0.894 | 0.003 |
| similarity to the sample, paragraph 1 | 0.704 | 0.638 | 0.716 | 0.002 |
| similarity to the sample, paragraph 2 | 0.810 | 0.782 | 0.848 | 0.017 |
| similarity to the sample, paragraph 3 | 0.834 | 0.781 | 0.861 | 0.064 |

### thin-description

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.6 s

| Check | Share passed |
| --- | --- |
| C6: the recipient's first name is in the greeting | 100% |
| C7: the company's name, or its first word, is in the body | 100% |
| three paragraphs: introduction, the company's problems, the call to action | 100% |
| C10, a hint only: the body ends with a question | 100% |
| no salutation from the model: the body neither greets nor signs off | 100% |
| the record is whole: every call the run made is stored under its run key | 100% |

| Guard condition | Drafts rejected |
| --- | --- |
| no em dash | 0 |
| no banned opener | 0 |
| no fantastic | 0 |
| one exclamation mark at most | 0 |
| no repeated first word | 0 |
| no long sentence | 0 |
| no salutation in the body | 0 |

| Score | Median | Lowest | Highest | Spread (interquartile range) |
| --- | --- | --- | --- | --- |
| tone alignment | 0.004 | -0.002 | 0.009 | 0.004 |
| input-output correlation | 0.436 | 0.381 | 0.468 | 0.012 |
| tone alignment, paragraph 1 | -0.010 | -0.018 | -0.003 | 0.004 |
| input-output correlation, paragraph 1 | 0.365 | 0.330 | 0.402 | 0.023 |
| tone alignment, paragraph 2 | -0.004 | -0.025 | 0.002 | 0.005 |
| input-output correlation, paragraph 2 | 0.483 | 0.373 | 0.547 | 0.021 |
| tone alignment, paragraph 3 | 0.032 | 0.003 | 0.051 | 0.024 |
| input-output correlation, paragraph 3 | 0.180 | 0.149 | 0.194 | 0.013 |

## Totals

- Writing calls: 15 (15 attempts)
- Embedding calls: 16
- Tokens, as the answers reported them: 52175 input and 14713 output for writing, 5444 for embedding
- Spent, at the set prices: $1.1104
