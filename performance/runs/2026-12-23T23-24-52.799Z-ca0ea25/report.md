# Smoke suite run 2026-12-23T23-24-52.799Z

|  |  |
| --- | --- |
| Started | 2026-12-23T23:24:52.799Z |
| Finished | 2026-12-23T23:27:14.759Z |
| Commit | ca0ea25fb8c23a09851a8c1ba49da61dbc8a9a16 |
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

- Run key: c4803f44-8f0c-4c52-89b6-98c5f13405d3
- Result: passed
- Time: 9.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1838 in, 453 out), 1 embedding (299), $0.0365

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the support work that fills sportsbook queues. That includes withdrawal status, KYC hold-ups, bonus rules, bet settlement questions and the spikes that come with major events.

For Riverline Sportsbook, high withdrawal volume, KYC questions, promo eligibility disputes and big game day spikes make automation a practical fit. Raphie would connect to your player account and ticketing systems, answer from the real account, deflect repeat cases and escalate sensitive issues to people.

Would a short call be useful to see whether Raphie could help Riverline?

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
| tone alignment | 0.163 |
| input-output correlation | 0.553 |
| tone alignment, paragraph 1 | 0.169 |
| input-output correlation, paragraph 1 | 0.525 |
| tone alignment, paragraph 2 | 0.108 |
| input-output correlation, paragraph 2 | 0.602 |
| tone alignment, paragraph 3 | 0.142 |
| input-output correlation, paragraph 3 | 0.353 |
| similarity to the sample | 0.830 |
| similarity to the sample, paragraph 1 | 0.728 |
| similarity to the sample, paragraph 2 | 0.656 |
| similarity to the sample, paragraph 3 | 0.475 |

### Pass 2

- Run key: e198ba98-7eac-4dc8-8ac7-29805e1a2010
- Result: passed
- Time: 22.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1838 in, 686 out), 1 embedding (330), $0.0458

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that builds up in sportsbooks: withdrawals, KYC holds, bet and promo questions, and game-day queues. Raphie resolves routine player requests, guides agents on cases that need a person, and escalates sensitive issues with a full audit trail.

Riverline Sportsbook looks like a strong fit because high withdrawal volume, KYC questions, promo eligibility disputes, and big-game spikes all create repeatable support pressure. Raphie would answer from the player account and ticketing systems, explain status or rules, and pass risk, compliance, or unhappy-player cases to agents. It would help agents move faster during peaks without replacing your current systems.

Would a short call be worth it to see where Raphie could help Riverline’s support team?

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
| tone alignment | 0.171 |
| input-output correlation | 0.559 |
| tone alignment, paragraph 1 | 0.201 |
| input-output correlation, paragraph 1 | 0.510 |
| tone alignment, paragraph 2 | 0.101 |
| input-output correlation, paragraph 2 | 0.600 |
| tone alignment, paragraph 3 | 0.148 |
| input-output correlation, paragraph 3 | 0.393 |
| similarity to the sample | 0.796 |
| similarity to the sample, paragraph 1 | 0.767 |
| similarity to the sample, paragraph 2 | 0.659 |
| similarity to the sample, paragraph 3 | 0.483 |

### Pass 3

- Run key: 1d32e00f-b3d5-4475-8057-c4cc43c764fd
- Result: passed
- Time: 10.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1838 in, 857 out), 1 embedding (356), $0.0527

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the support work that fills sportsbook queues: withdrawal status, KYC holds, bonus terms, bet settlement questions, and responsible gambling escalations. Raphie can resolve approved requests itself, guide agents on the rest, and hand sensitive cases to people with a full audit trail.

Riverline Sportsbook looks like a strong fit because high withdrawal volume, KYC questions, promo disputes, and big game spikes all create repeatable case patterns. We would connect to your account and ticketing systems so answers come from the player’s real account, not a generic knowledge base. That means routine withdrawal, verification, and promo eligibility cases can be handled faster, while upset players or risk cases go to an agent.

Could we have a short call to see where Raphie would help Riverline’s support team, and where it should stay out?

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
| tone alignment | 0.162 |
| input-output correlation | 0.582 |
| tone alignment, paragraph 1 | 0.198 |
| input-output correlation, paragraph 1 | 0.494 |
| tone alignment, paragraph 2 | 0.042 |
| input-output correlation, paragraph 2 | 0.606 |
| tone alignment, paragraph 3 | 0.193 |
| input-output correlation, paragraph 3 | 0.387 |
| similarity to the sample | 0.803 |
| similarity to the sample, paragraph 1 | 0.796 |
| similarity to the sample, paragraph 2 | 0.547 |
| similarity to the sample, paragraph 3 | 0.432 |

### Pass 4

- Run key: 578d4367-97b5-471f-9f35-d162aa399133
- Result: passed
- Time: 8.5 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1838 in, 562 out), 1 embedding (284), $0.0409

The email:

```text
Hi Jane,

I'm writing from Raphie because we help sportsbook support teams handle the work that fills the queue after players deposit, bet, and withdraw. That includes withdrawal status, KYC holds, bet settlement, bonus terms, and payment or fraud questions, with sensitive cases routed to people.

Riverline Sportsbook looks like a strong fit for automation because high withdrawal volume, KYC questions, promo eligibility disputes, and big game spikes all create repeatable cases. Raphie would answer approved requests from the player's account and guide agents when a case needs judgement, compliance care, or a full audit trail.

Would it be worth a short call to see where Raphie could take load off your team?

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
| tone alignment | 0.145 |
| input-output correlation | 0.573 |
| tone alignment, paragraph 1 | 0.171 |
| input-output correlation, paragraph 1 | 0.533 |
| tone alignment, paragraph 2 | 0.086 |
| input-output correlation, paragraph 2 | 0.576 |
| tone alignment, paragraph 3 | 0.068 |
| input-output correlation, paragraph 3 | 0.282 |
| similarity to the sample | 0.797 |
| similarity to the sample, paragraph 1 | 0.745 |
| similarity to the sample, paragraph 2 | 0.625 |
| similarity to the sample, paragraph 3 | 0.513 |

### Pass 5

- Run key: ce49999b-d105-4d5c-a6d0-ea72848eabe3
- Result: passed
- Time: 10.3 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1838 in, 636 out), 1 embedding (230), $0.0438

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the support work that slows sportsbook teams down: withdrawals, KYC questions, promo disputes, and bet-settlement queries.

Riverline Sportsbook looks like a strong candidate because those queues are repetitive, time-sensitive, and exposed to spikes around big game days. Raphie would resolve approved player requests from account data, guide agents on sensitive cases, and hand off signs of risk or gambling harm with an audit trail.

Would it be worth a short call to see where this could take pressure off Riverline’s support team?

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
| tone alignment | 0.135 |
| input-output correlation | 0.579 |
| tone alignment, paragraph 1 | 0.183 |
| input-output correlation, paragraph 1 | 0.507 |
| tone alignment, paragraph 2 | 0.096 |
| input-output correlation, paragraph 2 | 0.545 |
| tone alignment, paragraph 3 | 0.037 |
| input-output correlation, paragraph 3 | 0.430 |
| similarity to the sample | 0.797 |
| similarity to the sample, paragraph 1 | 0.755 |
| similarity to the sample, paragraph 2 | 0.654 |
| similarity to the sample, paragraph 3 | 0.502 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

### Pass 1

- Run key: 124479d4-eb8d-4475-9f0a-e4e80ac95c34
- Result: failed
- Time: 24.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1859 in, 1003 out), 1 embedding (421), $0.0587

The email:

```text
Hi Jane,

I know payment support can get noisy quickly. Raphie takes on the payout status, failed deposit, fraud review and KYC questions that fill queues in betting and casino businesses. It can resolve approved cases itself, guide an agent, or pass sensitive work to a person with an audit trail.

ApexPay Gaming sits in a place where operators want clear answers fast, while players and end users are waiting on money. With card, ACH and crypto on-ramps, many questions are likely to need account-specific checks rather than generic replies. Raphie would connect to the systems you already use, answer from the real case data, and escalate fraud, compliance or upset customer cases when needed.

If it is worth comparing notes, I would be glad to have a short call and see whether Raphie would help ApexPay Gaming. Either way, no problem.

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
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.160 |
| input-output correlation | 0.570 |
| tone alignment, paragraph 1 | -0.150 |
| input-output correlation, paragraph 1 | 0.468 |
| tone alignment, paragraph 2 | -0.120 |
| input-output correlation, paragraph 2 | 0.637 |
| tone alignment, paragraph 3 | -0.095 |
| input-output correlation, paragraph 3 | 0.448 |
| similarity to the sample | 0.840 |
| similarity to the sample, paragraph 1 | 0.645 |
| similarity to the sample, paragraph 2 | 0.852 |
| similarity to the sample, paragraph 3 | 0.399 |

### Pass 2

- Run key: 4acc3251-357a-4869-96b0-67a65933ff4e
- Result: passed
- Time: 18.3 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1859 in, 648 out), 1 embedding (252), $0.0445

The email:

```text
Hi Jane,

I know payment support can be relentless. At Raphie, we take on the support work around betting payments, from payout status and failed deposits to fraud reviews and sensitive escalations.

ApexPay Gaming supports card, ACH, and crypto on-ramps, so operators and end users are likely asking for clear answers on payouts, failed deposits, and reviews. Raphie would connect to the systems behind those questions, answer approved status queries, guide agents on fraud-review cases, and escalate anything risky.

Would you be open to a short call to see whether this would take useful work out of the ApexPay Gaming queue?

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
| tone alignment | -0.112 |
| input-output correlation | 0.561 |
| tone alignment, paragraph 1 | -0.143 |
| input-output correlation, paragraph 1 | 0.454 |
| tone alignment, paragraph 2 | -0.125 |
| input-output correlation, paragraph 2 | 0.627 |
| tone alignment, paragraph 3 | 0.009 |
| input-output correlation, paragraph 3 | 0.467 |
| similarity to the sample | 0.859 |
| similarity to the sample, paragraph 1 | 0.682 |
| similarity to the sample, paragraph 2 | 0.849 |
| similarity to the sample, paragraph 3 | 0.624 |

### Pass 3

- Run key: e76af48a-5750-449b-b487-114e6daa8bb2
- Result: failed
- Time: 10.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1859 in, 651 out), 1 embedding (260), $0.0446

The email:

```text
Hi Jane,

I hope your week is going smoothly. Raphie helps support teams take on payout status, failed deposit, verification and fraud-review questions, while routing sensitive cases to people.

ApexPay Gaming supports card, ACH and crypto on-ramps for iGaming operators, so the same issue can involve an operator, an end user and a risk decision. We would connect to the systems your team already uses, answer approved status questions from real account data, guide agents on review cases and keep an audit trail.

Would it be worth a short call to see where Raphie could take pressure off your support queue? If not, no problem.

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
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.155 |
| input-output correlation | 0.551 |
| tone alignment, paragraph 1 | -0.163 |
| input-output correlation, paragraph 1 | 0.388 |
| tone alignment, paragraph 2 | -0.052 |
| input-output correlation, paragraph 2 | 0.639 |
| tone alignment, paragraph 3 | -0.077 |
| input-output correlation, paragraph 3 | 0.192 |
| similarity to the sample | 0.849 |
| similarity to the sample, paragraph 1 | 0.724 |
| similarity to the sample, paragraph 2 | 0.780 |
| similarity to the sample, paragraph 3 | 0.532 |

### Pass 4

- Run key: b1ac0a49-a507-44c5-9642-ba94adfc3b43
- Result: failed
- Time: 12.6 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1859 in, 936 out), 1 embedding (264), $0.056

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the support work that piles up around payments in betting, from payout status questions to fraud reviews and account checks.

ApexPay Gaming sits in a place where small delays can create many contacts, because operators and end users both need clear answers on card, ACH, and crypto movement. Raphie would handle approved status questions itself, guide agents through fraud-review cases, and pass sensitive or unusual issues to people with a full audit trail.

Would it be worth a short call to see whether this would take pressure off the team at ApexPay Gaming? If not, no problem.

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
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.136 |
| input-output correlation | 0.581 |
| tone alignment, paragraph 1 | -0.129 |
| input-output correlation, paragraph 1 | 0.401 |
| tone alignment, paragraph 2 | -0.134 |
| input-output correlation, paragraph 2 | 0.635 |
| tone alignment, paragraph 3 | 0.013 |
| input-output correlation, paragraph 3 | 0.496 |
| similarity to the sample | 0.858 |
| similarity to the sample, paragraph 1 | 0.710 |
| similarity to the sample, paragraph 2 | 0.873 |
| similarity to the sample, paragraph 3 | 0.482 |

### Pass 5

- Run key: 1cae4690-4290-4e05-8389-3615d9f6b2e6
- Result: failed
- Time: 13.8 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1859 in, 1040 out), 1 embedding (352), $0.0602

The email:

```text
Hi Jane,

I hope your week is going smoothly. Raphie takes on the support work around payments, fraud review and account checks in iGaming. That can mean answering payout status questions, checking what is holding a transfer, or moving a sensitive case to a person with the audit trail intact.

ApexPay Gaming sits in a place where support pressure can build quickly: operators need clear answers for their own teams, while end users want to know where money is. Raphie would connect to the systems you already use, resolve approved status and routing questions, guide agents on fraud review tickets, and escalate anything outside policy or showing risk.

If it would be useful, I’d be glad to compare notes on the ticket types your team sees and whether Raphie could take some of that load. A short call is enough, and no problem if now is not the right moment.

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
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.141 |
| input-output correlation | 0.491 |
| tone alignment, paragraph 1 | -0.139 |
| input-output correlation, paragraph 1 | 0.464 |
| tone alignment, paragraph 2 | -0.127 |
| input-output correlation, paragraph 2 | 0.597 |
| tone alignment, paragraph 3 | -0.071 |
| input-output correlation, paragraph 3 | 0.224 |
| similarity to the sample | 0.855 |
| similarity to the sample, paragraph 1 | 0.715 |
| similarity to the sample, paragraph 2 | 0.900 |
| similarity to the sample, paragraph 3 | 0.623 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.3 s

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
| tone alignment | 0.162 | 0.135 | 0.171 | 0.018 |
| input-output correlation | 0.573 | 0.553 | 0.582 | 0.020 |
| tone alignment, paragraph 1 | 0.183 | 0.169 | 0.201 | 0.027 |
| input-output correlation, paragraph 1 | 0.510 | 0.494 | 0.533 | 0.018 |
| tone alignment, paragraph 2 | 0.096 | 0.042 | 0.108 | 0.015 |
| input-output correlation, paragraph 2 | 0.600 | 0.545 | 0.606 | 0.026 |
| tone alignment, paragraph 3 | 0.142 | 0.037 | 0.193 | 0.080 |
| input-output correlation, paragraph 3 | 0.387 | 0.282 | 0.430 | 0.040 |
| similarity to the sample | 0.797 | 0.796 | 0.830 | 0.006 |
| similarity to the sample, paragraph 1 | 0.755 | 0.728 | 0.796 | 0.022 |
| similarity to the sample, paragraph 2 | 0.654 | 0.547 | 0.659 | 0.031 |
| similarity to the sample, paragraph 3 | 0.483 | 0.432 | 0.513 | 0.027 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 20%
- Median time of a pass: 13.8 s

| Check | Share passed |
| --- | --- |
| C6: the recipient's first name is in the greeting | 100% |
| C7: the company's name, or its first word, is in the body | 100% |
| three paragraphs: introduction, the company's problems, the call to action | 100% |
| C10, a hint only: the body ends with a question | 20% |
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
| tone alignment | -0.141 | -0.160 | -0.112 | 0.019 |
| input-output correlation | 0.561 | 0.491 | 0.581 | 0.019 |
| tone alignment, paragraph 1 | -0.143 | -0.163 | -0.129 | 0.010 |
| input-output correlation, paragraph 1 | 0.454 | 0.388 | 0.468 | 0.063 |
| tone alignment, paragraph 2 | -0.125 | -0.134 | -0.052 | 0.007 |
| input-output correlation, paragraph 2 | 0.635 | 0.597 | 0.639 | 0.010 |
| tone alignment, paragraph 3 | -0.071 | -0.095 | 0.013 | 0.086 |
| input-output correlation, paragraph 3 | 0.448 | 0.192 | 0.496 | 0.243 |
| similarity to the sample | 0.855 | 0.840 | 0.859 | 0.009 |
| similarity to the sample, paragraph 1 | 0.710 | 0.645 | 0.724 | 0.033 |
| similarity to the sample, paragraph 2 | 0.852 | 0.780 | 0.900 | 0.024 |
| similarity to the sample, paragraph 3 | 0.532 | 0.399 | 0.624 | 0.141 |

## Totals

- Writing calls: 10 (10 attempts)
- Embedding calls: 11
- Tokens, as the answers reported them: 18485 input and 7472 output for writing, 3752 for embedding
- Spent, at the set prices: $0.4838
