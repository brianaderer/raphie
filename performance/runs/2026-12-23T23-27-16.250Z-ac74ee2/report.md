# Smoke suite run 2026-12-23T23-27-16.250Z

|  |  |
| --- | --- |
| Started | 2026-12-23T23:27:16.250Z |
| Finished | 2026-12-23T23:30:10.185Z |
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

- Run key: 64df855f-eefb-4e9d-b471-b11ef1fbd827
- Result: passed
- Time: 9.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1728 in, 661 out), 1 embedding (341), $0.0437

The email:

```text
Hi Jane,

I’m writing from Raphie because Riverline Sportsbook looks like the kind of operator where support automation can remove real queue pressure.

High withdrawal volume, KYC questions, promo eligibility disputes, and big game day spikes create work that is repetitive, time-sensitive, and easy to misroute. Raphie handles those requests inside the systems you already use: withdrawal status, account checks, bonus terms, bet settlement questions, and routine onboarding queries. When a case is sensitive, outside policy, or shows responsible gambling risk, it goes to a person with a full audit trail.

Would it be worth a short call to see where Raphie could reduce support load at Riverline Sportsbook?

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
| tone alignment | 0.144 |
| input-output correlation | 0.605 |
| tone alignment, paragraph 1 | 0.139 |
| input-output correlation, paragraph 1 | 0.534 |
| tone alignment, paragraph 2 | 0.110 |
| input-output correlation, paragraph 2 | 0.531 |
| tone alignment, paragraph 3 | 0.096 |
| input-output correlation, paragraph 3 | 0.462 |
| similarity to the sample | 0.793 |
| similarity to the sample, paragraph 1 | 0.592 |
| similarity to the sample, paragraph 2 | 0.584 |
| similarity to the sample, paragraph 3 | 0.389 |

### Pass 2

- Run key: 270f86b5-d522-4a4e-8095-f2fc17aa9259
- Result: passed
- Time: 28.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1728 in, 569 out), 1 embedding (286), $0.04

The email:

```text
Hi Jane,

I'm with Raphie, and I'm writing because Riverline Sportsbook looks like a good fit for support automation. High withdrawal volume, KYC questions, promo eligibility disputes, and big game spikes are exactly the kinds of queues we built for.

Raphie can resolve routine player requests from end to end, using the player's account and ticket data rather than generic answers. It can also guide agents on cases like bonus terms, withdrawal status, bet settlement, and identity checks. Sensitive issues, upset players, and responsible gambling signals stay with people, with a full audit trail.

Would it be worth a short call to see where this would help Riverline and where you would want humans in control?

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
| tone alignment | 0.147 |
| input-output correlation | 0.584 |
| tone alignment, paragraph 1 | 0.149 |
| input-output correlation, paragraph 1 | 0.598 |
| tone alignment, paragraph 2 | 0.193 |
| input-output correlation, paragraph 2 | 0.413 |
| tone alignment, paragraph 3 | 0.089 |
| input-output correlation, paragraph 3 | 0.374 |
| similarity to the sample | 0.791 |
| similarity to the sample, paragraph 1 | 0.701 |
| similarity to the sample, paragraph 2 | 0.615 |
| similarity to the sample, paragraph 3 | 0.461 |

### Pass 3

- Run key: 3b293222-4db8-404d-8378-72db92c77757
- Result: passed
- Time: 8.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1728 in, 589 out), 1 embedding (312), $0.0408

The email:

```text
Hi Jane,

I’m writing from Raphie because Riverline Sportsbook looks like the kind of operator where support automation can take real volume out of the queue.

High withdrawal volume, KYC questions, promo eligibility disputes and big game spikes are exactly the cases that slow agents down. Raphie connects to account and ticketing systems, so it can answer from the player’s real account rather than a script. It can resolve approved withdrawal, identity check, bet settlement and bonus questions itself, or guide an agent while they handle the case. Sensitive cases, angry customers and responsible gambling signals go to a person with a full audit trail.

Would it be worth a short call to see where Raphie could reduce Riverline Sportsbook’s repetitive tickets and protect the cases that need agents?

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
| tone alignment | 0.149 |
| input-output correlation | 0.570 |
| tone alignment, paragraph 1 | 0.145 |
| input-output correlation, paragraph 1 | 0.555 |
| tone alignment, paragraph 2 | 0.115 |
| input-output correlation, paragraph 2 | 0.486 |
| tone alignment, paragraph 3 | 0.117 |
| input-output correlation, paragraph 3 | 0.460 |
| similarity to the sample | 0.783 |
| similarity to the sample, paragraph 1 | 0.614 |
| similarity to the sample, paragraph 2 | 0.561 |
| similarity to the sample, paragraph 3 | 0.416 |

### Pass 4

- Run key: f7bdd027-78b8-4830-88c7-8cf1a625410d
- Result: passed
- Time: 20.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1728 in, 911 out), 1 embedding (286), $0.0537

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because Riverline Sportsbook looks like the kind of operator where support automation can take real load off the team.

High withdrawal volume, KYC questions, promo eligibility disputes, and big game-day spikes create repeat work that still needs careful handling. Raphie automates those player requests inside the systems you already use, so answers can come from the player’s real account. It can resolve routine cases end to end, guide agents on the ones they keep, and pass sensitive issues to people with an audit trail.

Would a short call be worth it to see whether Raphie could help Riverline cut the queue on busy days without losing control of the cases?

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
| tone alignment | 0.148 |
| input-output correlation | 0.548 |
| tone alignment, paragraph 1 | 0.146 |
| input-output correlation, paragraph 1 | 0.517 |
| tone alignment, paragraph 2 | 0.101 |
| input-output correlation, paragraph 2 | 0.486 |
| tone alignment, paragraph 3 | 0.105 |
| input-output correlation, paragraph 3 | 0.343 |
| similarity to the sample | 0.808 |
| similarity to the sample, paragraph 1 | 0.633 |
| similarity to the sample, paragraph 2 | 0.579 |
| similarity to the sample, paragraph 3 | 0.432 |

### Pass 5

- Run key: a1561f49-ec5c-4659-8243-8ecf40a2cacb
- Result: passed
- Time: 9.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1728 in, 580 out), 1 embedding (332), $0.0405

The email:

```text
Hi Jane,

I'm writing from Raphie because Riverline Sportsbook looks like the kind of operator where support automation can take real load out of the queue. High withdrawal volume, KYC questions, promo eligibility disputes, and big game day spikes are exactly the work that slows agents down.

Raphie connects to your player account and ticketing systems, then resolves approved player requests or guides agents through them with account-aware answers. That means withdrawals, bonus terms, identity checks, bet settlement questions, and compliance-sensitive cases can be handled faster without replacing your stack. Anything outside policy, an upset player, or a sign of gambling harm is handed to a person with an audit trail.

Would it be worth a short call to see whether Raphie could help Riverline reduce repetitive tickets and keep agents focused on the cases that need them?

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
| tone alignment | 0.159 |
| input-output correlation | 0.585 |
| tone alignment, paragraph 1 | 0.133 |
| input-output correlation, paragraph 1 | 0.624 |
| tone alignment, paragraph 2 | 0.191 |
| input-output correlation, paragraph 2 | 0.431 |
| tone alignment, paragraph 3 | 0.130 |
| input-output correlation, paragraph 3 | 0.379 |
| similarity to the sample | 0.789 |
| similarity to the sample, paragraph 1 | 0.680 |
| similarity to the sample, paragraph 2 | 0.600 |
| similarity to the sample, paragraph 3 | 0.470 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

### Pass 1

- Run key: 35ff2086-150b-4463-8545-9e715e8fca1b
- Result: failed
- Time: 9.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 4
- Calls: 1 writing (1749 in, 689 out), 1 embedding (209), $0.0451

The email:

```text
Hi Jane,

I hope your week is going smoothly.

ApexPay Gaming sits in a support-heavy part of iGaming, with operators and end users asking about payout status, payment rails, and fraud reviews. Those questions can be repetitive, but they still need accurate answers from account, transaction, and review data.

Raphie helps automate that work without replacing the systems you use. It can resolve approved payout and onboarding questions, guide agents on fraud or payments cases, and hand sensitive reviews to people with a full audit trail.

If it would be useful, I’d be glad to have a short call and see whether Raphie could take some of that load off your team.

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
- FAILED: three paragraphs: introduction, the company's problems, the call to action (4 paragraphs)
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.136 |
| input-output correlation | 0.533 |
| similarity to the sample | 0.849 |

### Pass 2

- Run key: bead611d-f8ca-4d6a-b6f2-46f58ebd9ef9
- Result: failed
- Time: 23.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 4
- Calls: 1 writing (1749 in, 678 out), 1 embedding (156), $0.0446

The email:

```text
Hi Jane,

Hope your week is going smoothly.

ApexPay Gaming sits in a tough support spot: operators and end users both need clear answers on payout status, card, ACH and crypto on-ramps, and fraud reviews. Those tickets are often urgent, repetitive, and sensitive, which is exactly where a support queue can get stretched.

At Raphie, we automate the parts that can be answered from connected account and ticketing systems, then route exceptions to people with a full audit trail. For ApexPay Gaming, that could mean handling routine payout status questions, guiding agents through fraud review cases, and keeping sensitive escalations with humans.

Would it be worth a short call to see whether Raphie could take some of that work off your team? If not, no worries.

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
- FAILED: three paragraphs: introduction, the company's problems, the call to action (4 paragraphs)
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.133 |
| input-output correlation | 0.587 |
| similarity to the sample | 0.867 |

### Pass 3

- Run key: 9650b49e-0bdb-4317-9dae-2034cf25bc9f
- Result: failed
- Time: 12.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 4
- Calls: 1 writing (1749 in, 1018 out), 1 embedding (166), $0.0582

The email:

```text
Hi Jane,

Hope your week is going smoothly.

ApexPay Gaming sits in a support-heavy part of iGaming payments: card, ACH and crypto on-ramps, plus high volumes of payout status and fraud review tickets from operators and end users. That kind of queue is a strong candidate for automation because many cases need fast account-specific answers, while some need a human and a clear trail.

Raphie automates those repetitive payments and fraud queries, connects to the systems already holding the case and account data, and hands sensitive or unapproved cases to an agent. It can also guide agents with the next step when a payout or review cannot be fully automated.

Would you be open to a short call to see whether Raphie would be useful for ApexPay Gaming? If it is not a fit, that is completely fine.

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
- FAILED: three paragraphs: introduction, the company's problems, the call to action (4 paragraphs)
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.108 |
| input-output correlation | 0.585 |
| similarity to the sample | 0.864 |

### Pass 4

- Run key: 6fedb60b-3894-4e44-a527-362baea6725c
- Result: failed
- Time: 21.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 4
- Calls: 1 writing (1749 in, 675 out), 1 embedding (154), $0.0445

The email:

```text
Hi Jane,

Hope your week is going smoothly.

ApexPay Gaming sits in a hard support spot, with operators and end users asking about payout status, fraud reviews, and payment rails across card, ACH, and crypto. Those tickets are repetitive, but they are also time-sensitive and often need the answer to come from the real account context.

Raphie can handle approved payment and review queries end to end, or guide an agent with the right account details while they work. Cases that look sensitive, disputed, or outside policy are routed to a person with an audit trail.

If it is useful, I would be glad to compare notes on where ApexPay Gaming's queue could be safely automated. Open to a short call, and equally happy if now is not the moment.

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
- FAILED: three paragraphs: introduction, the company's problems, the call to action (4 paragraphs)
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.085 |
| input-output correlation | 0.613 |
| similarity to the sample | 0.840 |

### Pass 5

- Run key: 00012162-c92d-4802-bf88-fe6468b7b7e1
- Result: failed
- Time: 23.3 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 4
- Calls: 1 writing (1749 in, 666 out), 1 embedding (144), $0.0441

The email:

```text
Hi Jane,

Hope your week is going smoothly.

ApexPay Gaming sits in a support-heavy part of iGaming, where operators and players want quick answers on payout status, on-ramps, and fraud reviews. When money is involved, those tickets tend to be urgent, repetitive, and sensitive at the same time.

Raphie automates that support work without replacing the systems you already use. It can resolve routine payout and payment questions end to end, guide agents through fraud or KYC-related cases, and route sensitive issues to humans with an audit trail.

If it would be useful, I’d be glad to have a short call and see whether Raphie could take some load off ApexPay Gaming’s support team.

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
- FAILED: three paragraphs: introduction, the company's problems, the call to action (4 paragraphs)
- FAILED: C10, a hint only: the body ends with a question (ends without a question mark)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 1 answered writing call(s) for 1 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.127 |
| input-output correlation | 0.574 |
| similarity to the sample | 0.880 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 9.2 s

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
| tone alignment | 0.148 | 0.144 | 0.159 | 0.002 |
| input-output correlation | 0.584 | 0.548 | 0.605 | 0.015 |
| tone alignment, paragraph 1 | 0.145 | 0.133 | 0.149 | 0.006 |
| input-output correlation, paragraph 1 | 0.555 | 0.517 | 0.624 | 0.064 |
| tone alignment, paragraph 2 | 0.115 | 0.101 | 0.193 | 0.081 |
| input-output correlation, paragraph 2 | 0.486 | 0.413 | 0.531 | 0.055 |
| tone alignment, paragraph 3 | 0.105 | 0.089 | 0.130 | 0.022 |
| input-output correlation, paragraph 3 | 0.379 | 0.343 | 0.462 | 0.086 |
| similarity to the sample | 0.791 | 0.783 | 0.808 | 0.004 |
| similarity to the sample, paragraph 1 | 0.633 | 0.592 | 0.701 | 0.066 |
| similarity to the sample, paragraph 2 | 0.584 | 0.561 | 0.615 | 0.020 |
| similarity to the sample, paragraph 3 | 0.432 | 0.389 | 0.470 | 0.045 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 0%
- Passes that passed every check: 0%
- Median time of a pass: 21.2 s

| Check | Share passed |
| --- | --- |
| C6: the recipient's first name is in the greeting | 100% |
| C7: the company's name, or its first word, is in the body | 100% |
| three paragraphs: introduction, the company's problems, the call to action | 0% |
| C10, a hint only: the body ends with a question | 0% |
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
| tone alignment | -0.127 | -0.136 | -0.085 | 0.025 |
| input-output correlation | 0.585 | 0.533 | 0.613 | 0.013 |
| similarity to the sample | 0.864 | 0.840 | 0.880 | 0.018 |

## Totals

- Writing calls: 10 (10 attempts)
- Embedding calls: 11
- Tokens, as the answers reported them: 17385 input and 7036 output for writing, 3090 for embedding
- Spent, at the set prices: $0.4554
