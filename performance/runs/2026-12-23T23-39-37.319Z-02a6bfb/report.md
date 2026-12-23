# Smoke suite run 2026-12-23T23-39-37.319Z

|  |  |
| --- | --- |
| Started | 2026-12-23T23:39:37.319Z |
| Finished | 2026-12-23T23:41:56.013Z |
| Commit | 7db2c82212e366a3d5236f35bb474d2aa0f25d0b |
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

- Run key: 56f2258b-a642-4f26-b84a-d0f1b2471882
- Result: passed
- Time: 35.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1875 in, 655 out), 1 embedding (329), $0.045

The email:

```text
Hi Jane,

I’m writing from Raphie because sportsbook support teams lose time on withdrawals, KYC holds, promo disputes and match-day ticket spikes. It can check account context, answer approved questions, guide agents, and hand sensitive cases to people with an audit trail.

Riverline Sportsbook looks like a strong fit because high withdrawal volume and big-game spikes create queues where speed and consistency matter. For player cases around withdrawal status, identity checks and promo eligibility, Raphie would pull from the relevant systems, resolve what is approved, and route the rest.

Would you be open to a short call to see which of those queues could be handled before they reach your agents?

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
| tone alignment | 0.124 |
| input-output correlation | 0.566 |
| tone alignment, paragraph 1 | 0.173 |
| input-output correlation, paragraph 1 | 0.532 |
| tone alignment, paragraph 2 | 0.065 |
| input-output correlation, paragraph 2 | 0.581 |
| tone alignment, paragraph 3 | -0.042 |
| input-output correlation, paragraph 3 | 0.211 |
| similarity to the sample | 0.780 |
| similarity to the sample, paragraph 1 | 0.714 |
| similarity to the sample, paragraph 2 | 0.568 |
| similarity to the sample, paragraph 3 | 0.522 |

### Pass 2

- Run key: 6a1c9dc6-3521-4451-8cea-a2c17d42837a
- Result: passed
- Time: 9.6 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1875 in, 675 out), 1 embedding (308), $0.0458

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that piles up in sportsbooks: withdrawal checks, KYC questions, bonus rules, bet settlement queries, and payment status. The platform can resolve approved requests itself, guide agents on the rest, and hand sensitive cases to people with a full audit trail.

Riverline Sportsbook looks like a strong fit because high withdrawal volume, KYC questions, promo disputes, and big game days create repeatable pressure on support. We would connect to your account and ticketing systems, answer from the player’s real account, and escalate upset players, compliance issues, or gambling harm signals.

Would you be open to a short call to see where this could reduce queue pressure without taking sensitive cases out of human hands?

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
| tone alignment | 0.110 |
| input-output correlation | 0.592 |
| tone alignment, paragraph 1 | 0.182 |
| input-output correlation, paragraph 1 | 0.522 |
| tone alignment, paragraph 2 | 0.039 |
| input-output correlation, paragraph 2 | 0.615 |
| tone alignment, paragraph 3 | -0.022 |
| input-output correlation, paragraph 3 | 0.243 |
| similarity to the sample | 0.802 |
| similarity to the sample, paragraph 1 | 0.766 |
| similarity to the sample, paragraph 2 | 0.542 |
| similarity to the sample, paragraph 3 | 0.542 |

### Pass 3

- Run key: 118d3531-5079-4963-a5eb-c1ade6cf69de
- Result: passed
- Time: 14.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1875 in, 672 out), 1 embedding (304), $0.0456

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on sportsbook support work that slows teams down: withdrawal chases, KYC questions, promo disputes and bet settlement queries. The platform can resolve approved requests itself, guide an agent during a case, or route sensitive issues to trained people.

Riverline Sportsbook looks like a strong fit because high withdrawal volume, identity checks and promo eligibility disputes all create repeatable cases, then big game days add spikes. Raphie would connect to your account and ticketing systems, answer from the player's record, and hand off anything unapproved, upset or compliance-sensitive with an audit trail.

Would you be open to a short call to see where automation could take pressure off the queue without losing control of sensitive cases?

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
| tone alignment | 0.140 |
| input-output correlation | 0.557 |
| tone alignment, paragraph 1 | 0.188 |
| input-output correlation, paragraph 1 | 0.506 |
| tone alignment, paragraph 2 | 0.093 |
| input-output correlation, paragraph 2 | 0.584 |
| tone alignment, paragraph 3 | -0.022 |
| input-output correlation, paragraph 3 | 0.222 |
| similarity to the sample | 0.817 |
| similarity to the sample, paragraph 1 | 0.750 |
| similarity to the sample, paragraph 2 | 0.604 |
| similarity to the sample, paragraph 3 | 0.549 |

### Pass 4

- Run key: 8a539b2e-8d70-4f30-a894-31308db81cb0
- Result: passed
- Time: 10.5 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1875 in, 661 out), 1 embedding (280), $0.0452

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because we take on the support work that fills sportsbook queues. We resolve routine player requests around withdrawals, KYC holds, bet settlement, bonus terms and promo eligibility, and route sensitive cases to agents with a full audit trail.

Riverline Sportsbook is a strong candidate because high withdrawal volume, KYC questions, promo disputes and big game day spikes all create avoidable pressure on support. We would connect to the systems your team already uses, answer from the player’s real account, guide agents on harder cases, and hand off anything sensitive.

Would you be open to a short call to see which of those queues could be automated safely first?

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
| tone alignment | 0.105 |
| input-output correlation | 0.555 |
| tone alignment, paragraph 1 | 0.173 |
| input-output correlation, paragraph 1 | 0.500 |
| tone alignment, paragraph 2 | 0.034 |
| input-output correlation, paragraph 2 | 0.616 |
| tone alignment, paragraph 3 | -0.012 |
| input-output correlation, paragraph 3 | 0.211 |
| similarity to the sample | 0.802 |
| similarity to the sample, paragraph 1 | 0.732 |
| similarity to the sample, paragraph 2 | 0.544 |
| similarity to the sample, paragraph 3 | 0.550 |

### Pass 5

- Run key: ace1d215-ac0b-4793-8dc4-125b062444fd
- Result: passed
- Time: 9.8 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1875 in, 674 out), 1 embedding (306), $0.0457

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the sportsbook support work that piles up around withdrawals, KYC checks, bonus rules, and bet questions. We connect to account and ticketing systems, resolve approved requests, guide agents on the rest, and hand sensitive cases to people.

Riverline Sportsbook looks like a strong candidate because high withdrawal volume, KYC questions, promo eligibility disputes, and game-day spikes all create repeatable pressure on support. We would answer routine status and eligibility questions from the player’s account, keep agents inside the policy, and escalate risk, compliance, or upset-player cases with an audit trail.

Would you be open to a short call to see where this could take load out of the queue without losing control of sensitive cases?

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
| tone alignment | 0.106 |
| input-output correlation | 0.585 |
| tone alignment, paragraph 1 | 0.188 |
| input-output correlation, paragraph 1 | 0.520 |
| tone alignment, paragraph 2 | 0.041 |
| input-output correlation, paragraph 2 | 0.627 |
| tone alignment, paragraph 3 | -0.037 |
| input-output correlation, paragraph 3 | 0.254 |
| similarity to the sample | 0.818 |
| similarity to the sample, paragraph 1 | 0.792 |
| similarity to the sample, paragraph 2 | 0.555 |
| similarity to the sample, paragraph 3 | 0.554 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

### Pass 1

- Run key: a4e23ca3-da76-42a8-8f57-04167b720c69
- Result: passed
- Time: 10.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1893 in, 647 out), 1 embedding (325), $0.0448

The email:

```text
Hi Jane,

I know payment support can get noisy quickly. At Raphie, we take on the repeat work around payout status, failed deposits, account checks and fraud review, while routing sensitive cases to people.

ApexPay Gaming handles card, ACH and crypto on-ramps for iGaming operators, with tickets likely coming from both operators and end users. We would connect to the systems your team already uses, answer approved status questions from live account data, guide agents through reviews, and keep an audit trail.

Would you be open to a short call to compare where that work is still manual and where it could be safely automated?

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
| tone alignment | -0.107 |
| input-output correlation | 0.588 |
| tone alignment, paragraph 1 | -0.139 |
| input-output correlation, paragraph 1 | 0.447 |
| tone alignment, paragraph 2 | -0.048 |
| input-output correlation, paragraph 2 | 0.630 |
| tone alignment, paragraph 3 | -0.030 |
| input-output correlation, paragraph 3 | 0.168 |
| similarity to the sample | 0.863 |
| similarity to the sample, paragraph 1 | 0.690 |
| similarity to the sample, paragraph 2 | 0.778 |
| similarity to the sample, paragraph 3 | 0.544 |

### Pass 2

- Run key: ade173ce-b28e-4e72-b983-4749143cbe62
- Result: passed
- Time: 15.0 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1893 in, 1166 out), 1 embedding (254), $0.0656

The email:

```text
Hi Jane,

I know payment support can get crowded quickly. At Raphie, we take on the repetitive cases around payout status, failed deposits, account checks, and fraud reviews for gaming businesses.

With high ticket volume across card, ACH, and crypto, ApexPay Gaming is the kind of payments business where small delays can turn into repeated chasers from operators and end users. It would connect to existing systems, answer approved status and review questions from account data, and route sensitive fraud or compliance cases to people with an audit trail.

Would you be open to a short call to compare where automation could take load off the payout and review queue?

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
| tone alignment | -0.084 |
| input-output correlation | 0.569 |
| tone alignment, paragraph 1 | -0.142 |
| input-output correlation, paragraph 1 | 0.490 |
| tone alignment, paragraph 2 | -0.025 |
| input-output correlation, paragraph 2 | 0.658 |
| tone alignment, paragraph 3 | 0.017 |
| input-output correlation, paragraph 3 | 0.284 |
| similarity to the sample | 0.862 |
| similarity to the sample, paragraph 1 | 0.671 |
| similarity to the sample, paragraph 2 | 0.808 |
| similarity to the sample, paragraph 3 | 0.632 |

### Pass 3

- Run key: 2fd55ae2-b22f-419c-b45d-ea19d69d38f0
- Result: passed
- Time: 10.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1893 in, 796 out), 1 embedding (306), $0.0508

The email:

```text
Hi Jane,

I know payment support can get noisy quickly. At Raphie, I help teams automate the cases that slow queues down: payout status, failed deposits, fraud reviews, account checks, and handoffs to operators.

ApexPay Gaming sits in a place where support pressure can come from both sides, with operators asking for answers and end users waiting on money. For card, ACH, and crypto flows, we would connect to the systems behind each case, so answers come from the real record. The platform can resolve approved requests, guide agents on the rest, and route sensitive fraud or compliance issues to a person with an audit trail.

Would you be open to a short call to see whether this could take some of that payout and review load off the team?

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
| tone alignment | -0.080 |
| input-output correlation | 0.522 |
| tone alignment, paragraph 1 | -0.133 |
| input-output correlation, paragraph 1 | 0.419 |
| tone alignment, paragraph 2 | -0.063 |
| input-output correlation, paragraph 2 | 0.621 |
| tone alignment, paragraph 3 | 0.051 |
| input-output correlation, paragraph 3 | 0.330 |
| similarity to the sample | 0.870 |
| similarity to the sample, paragraph 1 | 0.720 |
| similarity to the sample, paragraph 2 | 0.840 |
| similarity to the sample, paragraph 3 | 0.599 |

### Pass 4

- Run key: 269e63ec-e341-4619-860a-9aeabdd1c36c
- Result: passed
- Time: 10.3 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1893 in, 863 out), 1 embedding (334), $0.0535

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we help iGaming support teams take work out of queues around payments, onboarding, fraud checks and compliance. That can mean resolving payout status questions, guiding an agent through a review, or handing a sensitive case to a person.

ApexPay Gaming sits in a busy part of that chain, with card, ACH and crypto on-ramps and payout status and fraud review tickets from operators and end users. For a payments provider, those cases need quick, account-specific answers without losing the audit trail. We would connect to the systems already used, answer approved questions from real account data, and escalate anything unclear, upset or risky to a human agent.

Would you be open to a short call to see where automation could take pressure off those payment and review queues?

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
| tone alignment | -0.101 |
| input-output correlation | 0.568 |
| tone alignment, paragraph 1 | -0.122 |
| input-output correlation, paragraph 1 | 0.455 |
| tone alignment, paragraph 2 | -0.069 |
| input-output correlation, paragraph 2 | 0.664 |
| tone alignment, paragraph 3 | 0.008 |
| input-output correlation, paragraph 3 | 0.283 |
| similarity to the sample | 0.889 |
| similarity to the sample, paragraph 1 | 0.747 |
| similarity to the sample, paragraph 2 | 0.838 |
| similarity to the sample, paragraph 3 | 0.682 |

### Pass 5

- Run key: be4bc991-0059-487a-9b52-a5022166f331
- Result: passed
- Time: 11.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1893 in, 817 out), 1 embedding (294), $0.0516

The email:

```text
Hi Jane,

I know payment support can get noisy quickly. At Raphie, we take on the repeat work around payout status, account checks, failed deposits and fraud-review updates, while routing sensitive cases to people.

ApexPay Gaming sits between operators, payment rails and players, so the same status questions can arrive from more than one side. That makes it a strong candidate for automation that checks the right system, gives a clear update, logs the decision, and hands fraud or compliance exceptions to an agent. Raphie would connect to the tools behind those tickets, answer approved payout and payment questions, and keep review paths visible for agents.

Would you be open to a short call to see where this could ease the payout and review queue?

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
| tone alignment | -0.122 |
| input-output correlation | 0.529 |
| tone alignment, paragraph 1 | -0.140 |
| input-output correlation, paragraph 1 | 0.449 |
| tone alignment, paragraph 2 | -0.108 |
| input-output correlation, paragraph 2 | 0.613 |
| tone alignment, paragraph 3 | 0.009 |
| input-output correlation, paragraph 3 | 0.296 |
| similarity to the sample | 0.873 |
| similarity to the sample, paragraph 1 | 0.698 |
| similarity to the sample, paragraph 2 | 0.861 |
| similarity to the sample, paragraph 3 | 0.678 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.5 s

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
| tone alignment | 0.110 | 0.105 | 0.140 | 0.018 |
| input-output correlation | 0.566 | 0.555 | 0.592 | 0.028 |
| tone alignment, paragraph 1 | 0.182 | 0.173 | 0.188 | 0.015 |
| input-output correlation, paragraph 1 | 0.520 | 0.500 | 0.532 | 0.015 |
| tone alignment, paragraph 2 | 0.041 | 0.034 | 0.093 | 0.026 |
| input-output correlation, paragraph 2 | 0.615 | 0.581 | 0.627 | 0.032 |
| tone alignment, paragraph 3 | -0.022 | -0.042 | -0.012 | 0.015 |
| input-output correlation, paragraph 3 | 0.222 | 0.211 | 0.254 | 0.032 |
| similarity to the sample | 0.802 | 0.780 | 0.818 | 0.016 |
| similarity to the sample, paragraph 1 | 0.750 | 0.714 | 0.792 | 0.034 |
| similarity to the sample, paragraph 2 | 0.555 | 0.542 | 0.604 | 0.024 |
| similarity to the sample, paragraph 3 | 0.549 | 0.522 | 0.554 | 0.007 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.7 s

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
| tone alignment | -0.101 | -0.122 | -0.080 | 0.023 |
| input-output correlation | 0.568 | 0.522 | 0.588 | 0.040 |
| tone alignment, paragraph 1 | -0.139 | -0.142 | -0.122 | 0.007 |
| input-output correlation, paragraph 1 | 0.449 | 0.419 | 0.490 | 0.008 |
| tone alignment, paragraph 2 | -0.063 | -0.108 | -0.025 | 0.021 |
| input-output correlation, paragraph 2 | 0.630 | 0.613 | 0.664 | 0.038 |
| tone alignment, paragraph 3 | 0.009 | -0.030 | 0.051 | 0.009 |
| input-output correlation, paragraph 3 | 0.284 | 0.168 | 0.330 | 0.014 |
| similarity to the sample | 0.870 | 0.862 | 0.889 | 0.010 |
| similarity to the sample, paragraph 1 | 0.698 | 0.671 | 0.747 | 0.029 |
| similarity to the sample, paragraph 2 | 0.838 | 0.778 | 0.861 | 0.032 |
| similarity to the sample, paragraph 3 | 0.632 | 0.544 | 0.682 | 0.079 |

## Totals

- Writing calls: 10 (10 attempts)
- Embedding calls: 11
- Tokens, as the answers reported them: 18840 input and 7626 output for writing, 3741 for embedding
- Spent, at the set prices: $0.4935
