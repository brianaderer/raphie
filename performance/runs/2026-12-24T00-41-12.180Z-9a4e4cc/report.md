# Smoke suite run 2026-12-24T00-41-12.180Z

|  |  |
| --- | --- |
| Started | 2026-12-24T00:41:12.180Z |
| Finished | 2026-12-24T00:44:09.558Z |
| Commit | 9a4e4cc55d4517f7f59b6f2eeb9481d0b97bc307 |
| Cases | brief-operator, brief-payments |
| Passes per case | 5 |
| Spending limit | $3 |
| Most drafts per email | 3 |
| Writing model | gpt-5.5 |
| Embedding model | text-embedding-3-small |
| Helper | https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis |

## brief-operator

The brief's first example (C32), compared with its output email.

Inputs: Jane Doe; Riverline Sportsbook; "A sportsbook operator with high withdrawal volume, KYC questions, promo eligibility disputes, and periodic support spikes on big game days"; direct.

### Pass 1

- Run key: 9404325e-11e2-4595-9e69-c56a73c7615e
- Result: passed
- Time: 10.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2910 in, 659 out), 1 embedding (337), $0.0555

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that fills a sportsbook queue: withdrawal status, KYC questions, promo rules, and settlement disputes. Our platform resolves approved requests, guides agents on cases that need them, and hands sensitive issues to people with a clear audit trail.

Riverline Sportsbook is a strong fit because high withdrawal volume and big game-day spikes create repeat tickets just when response time matters. We would connect to your account and ticketing systems, answer from the player’s record, and keep agents focused on exceptions, disputes, and compliance-led handoffs.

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.016 |
| input-output correlation | 0.589 |
| tone alignment, paragraph 1 | 0.058 |
| input-output correlation, paragraph 1 | 0.532 |
| tone alignment, paragraph 2 | -0.006 |
| input-output correlation, paragraph 2 | 0.554 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.822 |
| similarity to the sample, paragraph 1 | 0.764 |
| similarity to the sample, paragraph 2 | 0.558 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 2

- Run key: 0ed6fabf-c8ff-4c92-8467-381b64c15fa9
- Result: passed
- Time: 13.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2910 in, 1000 out), 1 embedding (296), $0.0691

The email:

```text
Hi Jane,

I'm writing from Raphie because we take on the support work that fills a sportsbook queue. That means resolving routine withdrawal, KYC, settlement and promo eligibility questions, guiding agents on harder cases, and handing sensitive issues to people with a clear audit trail.

Riverline Sportsbook looks like a strong fit because high withdrawal volume and game-day spikes create repeat tickets at the exact time agents are busiest. For Riverline, we would connect to the systems you already use and answer from the player's account. Clear cases can be deflected or contained, while KYC, risk or complaint issues go to an agent when policy requires it.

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.018 |
| input-output correlation | 0.602 |
| tone alignment, paragraph 1 | 0.038 |
| input-output correlation, paragraph 1 | 0.527 |
| tone alignment, paragraph 2 | 0.018 |
| input-output correlation, paragraph 2 | 0.590 |
| tone alignment, paragraph 3 | -0.027 |
| input-output correlation, paragraph 3 | 0.185 |
| similarity to the sample | 0.822 |
| similarity to the sample, paragraph 1 | 0.781 |
| similarity to the sample, paragraph 2 | 0.623 |
| similarity to the sample, paragraph 3 | 0.882 |

### Pass 3

- Run key: 8c997132-7aa2-4b54-9d75-7bd135039898
- Result: passed
- Time: 26.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2910 in, 1107 out), 1 embedding (252), $0.0734

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because we take on the support work that fills sportsbook queues. That includes payout status, KYC holds, promo eligibility disputes, and handoffs when a case needs an agent.

Riverline Sportsbook is a strong candidate for support automation because high withdrawal volume and big game days create repeat contacts fast. We would connect to your account and ticketing systems, so answers come from real account data. Approved player questions can be resolved in full, while KYC, complaint, or gambling harm exceptions go to people with an audit trail.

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.024 |
| input-output correlation | 0.540 |
| tone alignment, paragraph 1 | 0.035 |
| input-output correlation, paragraph 1 | 0.486 |
| tone alignment, paragraph 2 | 0.023 |
| input-output correlation, paragraph 2 | 0.583 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.821 |
| similarity to the sample, paragraph 1 | 0.724 |
| similarity to the sample, paragraph 2 | 0.558 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 4

- Run key: 5a237d9f-9b3f-4671-a2fa-5ce82b6a61d6
- Result: passed
- Time: 19.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2910 in, 656 out), 1 embedding (254), $0.0553

The email:

```text
Hi Jane,

I'm writing from Raphie because we automate the support work that fills a sportsbook queue: withdrawal updates, KYC questions, promo disputes, and game-day spikes. Raphie can resolve approved requests itself, guide agents on the cases that need a person, and hand off sensitive issues with an audit trail.

Riverline Sportsbook looks like a strong candidate because those questions repeat, but still need account context and the right policy applied. We would connect to your player account and ticketing systems, answer from the real account, and leave agents with the cases where judgment is needed.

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.026 |
| input-output correlation | 0.550 |
| tone alignment, paragraph 1 | 0.059 |
| input-output correlation, paragraph 1 | 0.505 |
| tone alignment, paragraph 2 | 0.007 |
| input-output correlation, paragraph 2 | 0.542 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.861 |
| similarity to the sample, paragraph 1 | 0.815 |
| similarity to the sample, paragraph 2 | 0.563 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 5

- Run key: 2e699b85-45cc-4aff-a9b2-bf1a9c188f9e
- Result: passed
- Time: 9.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2910 in, 658 out), 1 embedding (274), $0.0554

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because we automate the support work that fills sportsbook queues: withdrawals, KYC checks, promo questions and bet settlement issues.

Riverline Sportsbook has high withdrawal volume, KYC questions, promo eligibility disputes and spikes on big game days. That makes it a strong fit for support automation, because many contacts need the same policy-aware checks before an agent can answer. Raphie would connect to your account and ticketing systems, resolve approved requests, guide agents on the rest, and hand off sensitive cases with an audit trail.

Would you be open to a 20-minute call to decide whether support automation would be of use?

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.023 |
| input-output correlation | 0.488 |
| tone alignment, paragraph 1 | 0.045 |
| input-output correlation, paragraph 1 | 0.484 |
| tone alignment, paragraph 2 | 0.027 |
| input-output correlation, paragraph 2 | 0.583 |
| tone alignment, paragraph 3 | 0.005 |
| input-output correlation, paragraph 3 | 0.197 |
| similarity to the sample | 0.839 |
| similarity to the sample, paragraph 1 | 0.723 |
| similarity to the sample, paragraph 2 | 0.666 |
| similarity to the sample, paragraph 3 | 0.704 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

### Pass 1

- Run key: 6508e834-57ed-4025-88bc-89839d28acf4
- Result: passed
- Time: 15.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1167 out), 1 embedding (329), $0.0761

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the payment-support work that crowds iGaming queues: payout updates, fraud review questions, failed deposits and chargebacks.

ApexPay Gaming supports card, ACH and crypto on-ramps, so a lot of contact is likely to be status checks where operators and end users need the same answer quickly. We would automate the approved answers, guide agents through reviews that need care, and hand off anything sensitive with the case history intact.

Would you be open to a short, informal call to see whether this could reduce repeats and shorten resolution times for your team?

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.018 |
| input-output correlation | 0.571 |
| tone alignment, paragraph 1 | -0.020 |
| input-output correlation, paragraph 1 | 0.457 |
| tone alignment, paragraph 2 | -0.037 |
| input-output correlation, paragraph 2 | 0.597 |
| tone alignment, paragraph 3 | 0.022 |
| input-output correlation, paragraph 3 | 0.170 |
| similarity to the sample | 0.874 |
| similarity to the sample, paragraph 1 | 0.697 |
| similarity to the sample, paragraph 2 | 0.795 |
| similarity to the sample, paragraph 3 | 0.717 |

### Pass 2

- Run key: f30d9ef9-adec-4e4a-8838-1b45573d8bf4
- Result: passed
- Time: 36.6 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 2
- Paragraphs: 3
- Calls: 2 writing (6140 in, 2186 out), 1 embedding (324), $0.1488

The email:

```text
Hi Jane,

I hope your week is going smoothly. I’m with Raphie, which takes on iGaming support work like payout status checks, payment failures, chargeback questions and fraud review updates. It can resolve approved cases, guide agents on the ones that need care, and hand sensitive issues to people with the record kept.

ApexPay Gaming looks like a strong candidate because payments support sits between operators, processors and players. The same payout or review can create repeat tickets from more than one side. For your card, ACH and crypto on-ramp flows, we would contain routine status work, keep replies within policy, and help agents move faster when a fraud question needs judgment.

Would you be open to a short, informal chat about whether this could reduce contact volume and make response times easier to hold?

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

- Draft 1: rejected
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - REJECTED: no long sentence "ApexPay Gaming looks like a strong candidate because payments support sits between operators, processors and players, so the same payout or review can create repeat tickets from more than one side.": This sentence has 31 words; the most allowed is 30.
  - passed: no salutation in the body

  ```text
  Hi Jane,
  I hope your week is going smoothly. I’m with Raphie, which takes on iGaming support work like payout status checks, payment failures, chargeback questions and fraud review updates. It can resolve approved cases, guide agents on the ones that need care, and hand sensitive issues to people with the record kept.
  
  ApexPay Gaming looks like a strong candidate because payments support sits between operators, processors and players, so the same payout or review can create repeat tickets from more than one side. For your card, ACH and crypto on-ramp flows, we would contain the routine status work, keep replies within policy, and help agents move faster when a fraud question needs judgment.
  
  Would you be open to a short, informal chat about whether this could reduce contact volume and make response times easier to hold?
  Warm regards,
  Raphie
  ```

- Draft 2: passed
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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 2 answered writing call(s) for 2 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.011 |
| input-output correlation | 0.580 |
| tone alignment, paragraph 1 | -0.023 |
| input-output correlation, paragraph 1 | 0.441 |
| tone alignment, paragraph 2 | -0.013 |
| input-output correlation, paragraph 2 | 0.653 |
| tone alignment, paragraph 3 | 0.013 |
| input-output correlation, paragraph 3 | 0.200 |
| similarity to the sample | 0.871 |
| similarity to the sample, paragraph 1 | 0.706 |
| similarity to the sample, paragraph 2 | 0.823 |
| similarity to the sample, paragraph 3 | 0.800 |

### Pass 3

- Run key: 1cfc3339-0fb7-4556-a0e1-07a0e2a99b5e
- Result: passed
- Time: 18.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1679 out), 1 embedding (338), $0.0966

The email:

```text
Hi Jane,

I know payments support can get noisy quickly. At Raphie, we take on the payout status, failed payment, chargeback and fraud-review questions that fill iGaming support queues, with handoff when a case needs a person.

ApexPay Gaming supports card, ACH and crypto on-ramps for operators, and handles a high volume of payout status and fraud review tickets from operators and end users. That mix is a strong candidate for automation, because the same case often needs a fast answer, the right policy line, and a clean record. Raphie would answer routine status questions from the relevant systems, guide agents on review-sensitive cases, and hand off anything that should stay with a person.

Would you be open to a short, informal call to see whether this could mean shorter queues and fewer repeat contacts for your team?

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.013 |
| input-output correlation | 0.545 |
| tone alignment, paragraph 1 | -0.039 |
| input-output correlation, paragraph 1 | 0.480 |
| tone alignment, paragraph 2 | -0.035 |
| input-output correlation, paragraph 2 | 0.625 |
| tone alignment, paragraph 3 | 0.040 |
| input-output correlation, paragraph 3 | 0.192 |
| similarity to the sample | 0.880 |
| similarity to the sample, paragraph 1 | 0.663 |
| similarity to the sample, paragraph 2 | 0.870 |
| similarity to the sample, paragraph 3 | 0.732 |

### Pass 4

- Run key: 5d5199ce-f35d-4b96-bc81-02c31fc6f89e
- Result: passed
- Time: 15.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1181 out), 1 embedding (286), $0.0767

The email:

```text
Hi Jane,

I hope your week is going smoothly. I’m with Raphie, where we take on the payment support work that can swamp iGaming teams: payout status, failed deposits, fraud review updates, chargebacks and handoffs that need care.

ApexPay Gaming sits in a place where small delays can create tickets from both operators and end users. With card, ACH and crypto on-ramps in the flow, Raphie would answer status questions and keep replies aligned with policy. Sensitive fraud reviews would go to people, with the context and audit trail kept together.

Would you be open to a short, informal call to see whether this could reduce repeat contact and shorten resolution times for the team?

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.001 |
| input-output correlation | 0.526 |
| tone alignment, paragraph 1 | 0.012 |
| input-output correlation, paragraph 1 | 0.443 |
| tone alignment, paragraph 2 | -0.040 |
| input-output correlation, paragraph 2 | 0.641 |
| tone alignment, paragraph 3 | 0.026 |
| input-output correlation, paragraph 3 | 0.195 |
| similarity to the sample | 0.863 |
| similarity to the sample, paragraph 1 | 0.696 |
| similarity to the sample, paragraph 2 | 0.825 |
| similarity to the sample, paragraph 3 | 0.764 |

### Pass 5

- Run key: 8cb8de7f-b36a-43d7-9f94-9a3d29e52c2e
- Result: passed
- Time: 12.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1026 out), 1 embedding (316), $0.0705

The email:

```text
Hi Jane,

I know payments support can get pulled in several directions at once. Raphie takes on the repetitive parts of iGaming payment support, like payout status, payment failures, chargebacks and fraud review updates, while handing sensitive cases to people.

ApexPay Gaming sits in a place where the same question can come from an operator and an end user. With card, ACH and crypto on-ramp flows, small delays or reviews likely create a lot of tickets that need accurate, policy aware replies. Raphie would connect to the systems behind those answers, resolve approved status requests, guide agents through fraud or payout cases, and keep an audit trail.

Would you be open to a short, informal call to see whether this could mean fewer repeat contacts and faster resolutions for your team?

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
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.021 |
| input-output correlation | 0.527 |
| tone alignment, paragraph 1 | -0.036 |
| input-output correlation, paragraph 1 | 0.488 |
| tone alignment, paragraph 2 | -0.051 |
| input-output correlation, paragraph 2 | 0.620 |
| tone alignment, paragraph 3 | 0.032 |
| input-output correlation, paragraph 3 | 0.204 |
| similarity to the sample | 0.888 |
| similarity to the sample, paragraph 1 | 0.660 |
| similarity to the sample, paragraph 2 | 0.870 |
| similarity to the sample, paragraph 3 | 0.725 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 13.1 s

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
| tone alignment | 0.023 | 0.016 | 0.026 | 0.005 |
| input-output correlation | 0.550 | 0.488 | 0.602 | 0.049 |
| tone alignment, paragraph 1 | 0.045 | 0.035 | 0.059 | 0.019 |
| input-output correlation, paragraph 1 | 0.505 | 0.484 | 0.532 | 0.040 |
| tone alignment, paragraph 2 | 0.018 | -0.006 | 0.027 | 0.017 |
| input-output correlation, paragraph 2 | 0.583 | 0.542 | 0.590 | 0.029 |
| tone alignment, paragraph 3 | -0.020 | -0.027 | 0.005 | 0.000 |
| input-output correlation, paragraph 3 | 0.174 | 0.174 | 0.197 | 0.010 |
| similarity to the sample | 0.822 | 0.821 | 0.861 | 0.017 |
| similarity to the sample, paragraph 1 | 0.764 | 0.723 | 0.815 | 0.057 |
| similarity to the sample, paragraph 2 | 0.563 | 0.558 | 0.666 | 0.065 |
| similarity to the sample, paragraph 3 | 0.899 | 0.704 | 0.899 | 0.017 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 80%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 15.4 s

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
| no long sentence | 1 |
| no salutation in the body | 0 |

| Score | Median | Lowest | Highest | Spread (interquartile range) |
| --- | --- | --- | --- | --- |
| tone alignment | -0.013 | -0.021 | 0.001 | 0.006 |
| input-output correlation | 0.545 | 0.526 | 0.580 | 0.045 |
| tone alignment, paragraph 1 | -0.023 | -0.039 | 0.012 | 0.016 |
| input-output correlation, paragraph 1 | 0.457 | 0.441 | 0.488 | 0.037 |
| tone alignment, paragraph 2 | -0.037 | -0.051 | -0.013 | 0.005 |
| input-output correlation, paragraph 2 | 0.625 | 0.597 | 0.653 | 0.021 |
| tone alignment, paragraph 3 | 0.026 | 0.013 | 0.040 | 0.010 |
| input-output correlation, paragraph 3 | 0.195 | 0.170 | 0.204 | 0.007 |
| similarity to the sample | 0.874 | 0.863 | 0.888 | 0.009 |
| similarity to the sample, paragraph 1 | 0.696 | 0.660 | 0.706 | 0.034 |
| similarity to the sample, paragraph 2 | 0.825 | 0.795 | 0.870 | 0.047 |
| similarity to the sample, paragraph 3 | 0.732 | 0.717 | 0.800 | 0.040 |

## Totals

- Writing calls: 11 (11 attempts)
- Embedding calls: 11
- Tokens, as the answers reported them: 32458 input and 11319 output for writing, 3779 for embedding
- Spent, at the set prices: $0.7774
