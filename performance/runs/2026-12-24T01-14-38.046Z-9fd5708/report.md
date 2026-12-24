# Smoke suite run 2026-12-24T01-14-38.046Z

|  |  |
| --- | --- |
| Started | 2026-12-24T01:14:38.046Z |
| Finished | 2026-12-24T01:17:24.376Z |
| Commit | 9fd570851589afceeb44574b17173dc1fd071f08 |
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

- Run key: 8580da5a-0bfa-4956-a5f0-6d4190fe5c5a
- Result: passed
- Time: 9.7 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1987 in, 905 out), 1 embedding (452), $0.0561

The email:

```text
Hi Jane,

I'm writing from Raphie because we automate the support work that builds up in sportsbooks: withdrawals, KYC questions, promo disputes and big-game spikes. It connects to account and ticketing systems, resolves approved requests itself, and hands sensitive cases to agents with a full audit trail.

Riverline Sportsbook is a US operator with high support volume, high identity and anti-money-laundering checks, and no crypto workflow to untangle. That makes the queue a strong fit for automation, especially when players are asking why money has not landed or why verification is blocking them. Raphie would answer the repeatable cases from the player's account, guide agents on disputes, and route AML, KYC and harm signals to people.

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
| tone alignment | 0.016 |
| input-output correlation | 0.609 |
| tone alignment, paragraph 1 | 0.050 |
| input-output correlation, paragraph 1 | 0.528 |
| tone alignment, paragraph 2 | 0.015 |
| input-output correlation, paragraph 2 | 0.651 |
| tone alignment, paragraph 3 | -0.027 |
| input-output correlation, paragraph 3 | 0.166 |
| similarity to the sample | 0.857 |
| similarity to the sample, paragraph 1 | 0.804 |
| similarity to the sample, paragraph 2 | 0.630 |
| similarity to the sample, paragraph 3 | 0.882 |

### Pass 2

- Run key: 1484d58f-a0fd-4f09-9828-5b78dc1189b8
- Result: passed
- Time: 12.2 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1987 in, 1000 out), 1 embedding (276), $0.0599

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that slows sportsbook teams down: withdrawal status, KYC holds, promo eligibility, and game-day ticket spikes.

Riverline Sportsbook is a strong candidate for support automation because US operators carry high-volume queues, tight identity and AML checks, and sudden peaks around major events. Raphie would answer approved player requests from the real account record, guide agents on disputed or sensitive cases, and escalate gambling harm or compliance risks. That means fewer repetitive tickets reaching agents, with an audit trail when a person needs to decide.

Would you be open to a 15-minute call to see whether this setup would be useful?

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
| input-output correlation | 0.593 |
| tone alignment, paragraph 1 | 0.032 |
| input-output correlation, paragraph 1 | 0.553 |
| tone alignment, paragraph 2 | 0.027 |
| input-output correlation, paragraph 2 | 0.589 |
| tone alignment, paragraph 3 | -0.026 |
| input-output correlation, paragraph 3 | 0.146 |
| similarity to the sample | 0.834 |
| similarity to the sample, paragraph 1 | 0.692 |
| similarity to the sample, paragraph 2 | 0.676 |
| similarity to the sample, paragraph 3 | 0.818 |

### Pass 3

- Run key: 3aa917d6-da61-4d52-9662-867b0ebea5a1
- Result: passed
- Time: 8.5 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1987 in, 691 out), 1 embedding (342), $0.0475

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because we automate sportsbook support queues where withdrawals, KYC checks, promo questions and bet-related disputes take up agent time. It resolves approved requests itself, guides agents on the rest, and routes sensitive cases to people with an audit trail.

Riverline Sportsbook looks like a strong fit because it is a US operator with high support volume, heavy identity and AML checks, and sharp peaks around big game days. For Riverline, Raphie would pull from account and ticketing systems to answer withdrawal status, KYC hold, and promo eligibility questions before they become agent work. When a case has risk, compliance, or customer harm signals, it would go to an agent instead of staying in automation.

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
| tone alignment | 0.015 |
| input-output correlation | 0.563 |
| tone alignment, paragraph 1 | 0.047 |
| input-output correlation, paragraph 1 | 0.489 |
| tone alignment, paragraph 2 | 0.011 |
| input-output correlation, paragraph 2 | 0.649 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.155 |
| similarity to the sample | 0.848 |
| similarity to the sample, paragraph 1 | 0.765 |
| similarity to the sample, paragraph 2 | 0.699 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 4

- Run key: 76d26dc2-735a-4808-8eca-49f244e339bf
- Result: passed
- Time: 8.2 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1987 in, 663 out), 1 embedding (282), $0.0464

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the sportsbook support work that slows agents down: withdrawal chasers, KYC questions, promo disputes and big-game spikes. It resolves approved requests itself, guides agents on the rest, and hands sensitive cases to people with an audit trail.

Riverline Sportsbook is a strong candidate for this because US operators with high support volume feel every delay in payments, checks and bonus rulings. We would connect to your account and ticketing systems, answer from the player’s record, deflect the repetitive cases and flag AML, KYC or gambling-harm issues.

Would you be open to a 15 minute call to see whether this would be of use?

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
| tone alignment | 0.022 |
| input-output correlation | 0.594 |
| tone alignment, paragraph 1 | 0.045 |
| input-output correlation, paragraph 1 | 0.528 |
| tone alignment, paragraph 2 | 0.020 |
| input-output correlation, paragraph 2 | 0.630 |
| tone alignment, paragraph 3 | -0.031 |
| input-output correlation, paragraph 3 | 0.171 |
| similarity to the sample | 0.811 |
| similarity to the sample, paragraph 1 | 0.750 |
| similarity to the sample, paragraph 2 | 0.565 |
| similarity to the sample, paragraph 3 | 0.877 |

### Pass 5

- Run key: 014ac128-f526-437a-b6af-7a9e8af84b41
- Result: passed
- Time: 8.7 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1987 in, 692 out), 1 embedding (323), $0.0476

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the support work that fills sportsbook queues: withdrawals, KYC questions, promo disputes, bet settlement, and payment status. For high-volume US operators, it can resolve approved requests, guide agents on live cases, and route sensitive identity or responsible gambling issues to people.

Riverline Sportsbook looks like a strong candidate because your support load is both repetitive and time-sensitive. High withdrawal volume, heavy identity and anti-money-laundering checks, and spikes on big game days create queues where players want exact answers from their account. Raphie would connect to your player account and ticketing systems, answer approved withdrawal, KYC, and promotion cases, and give agents a co-pilot for the rest.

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
| tone alignment | 0.026 |
| input-output correlation | 0.581 |
| tone alignment, paragraph 1 | 0.066 |
| input-output correlation, paragraph 1 | 0.570 |
| tone alignment, paragraph 2 | 0.020 |
| input-output correlation, paragraph 2 | 0.637 |
| tone alignment, paragraph 3 | -0.027 |
| input-output correlation, paragraph 3 | 0.166 |
| similarity to the sample | 0.850 |
| similarity to the sample, paragraph 1 | 0.789 |
| similarity to the sample, paragraph 2 | 0.613 |
| similarity to the sample, paragraph 3 | 0.882 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

Helper's stand-in plays: low-confidence.

### Pass 1

- Run key: 7850f7d7-10ac-4125-bebc-c3afee647683
- Result: passed
- Time: 11.9 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 958 out), 1 embedding (399), $0.058

The email:

```text
Hi Jane,

I hope your week is going smoothly. I’m writing from Raphie, where we automate the support work that piles up around payment flows in betting and casino businesses. That includes payout status, failed deposits, account checks and fraud review handoffs, with sensitive cases kept with people.

ApexPay Gaming sits in a place where small delays create tickets from both operators and their players. With card, ACH and crypto on-ramps, the same question can involve transaction state, player account context and review rules. Raphie would connect to the systems you already use, answer approved status questions from live records, guide agents through reviews, and escalate riskier cases with an audit trail.

Would you be open to a quick, informal chat about whether this could reduce backlog pressure and shorten resolution times for your team?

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
| tone alignment | -0.012 |
| input-output correlation | 0.549 |
| tone alignment, paragraph 1 | -0.018 |
| input-output correlation, paragraph 1 | 0.464 |
| tone alignment, paragraph 2 | -0.040 |
| input-output correlation, paragraph 2 | 0.610 |
| tone alignment, paragraph 3 | 0.040 |
| input-output correlation, paragraph 3 | 0.182 |
| similarity to the sample | 0.900 |
| similarity to the sample, paragraph 1 | 0.752 |
| similarity to the sample, paragraph 2 | 0.845 |
| similarity to the sample, paragraph 3 | 0.759 |

### Pass 2

- Run key: f6739d88-22b1-4907-af33-6ef1d55f6738
- Result: passed
- Time: 13.0 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 1213 out), 1 embedding (350), $0.0682

The email:

```text
Hi Jane,

I hope your week is going smoothly. I’m reaching out from Raphie, where we take on the support work that builds up around payments, fraud checks, onboarding, and regulated player accounts. That can mean resolving routine questions itself, guiding an agent, or moving sensitive cases to a person with a clear audit trail.

ApexPay Gaming sits in a spot where support pressure can come from both operators and their customers, especially around card, ACH, and crypto movement. For payout status and fraud review tickets, we would connect to the systems your team already uses, answer from the real case data, and escalate anything outside policy. That keeps the simple updates moving while agents stay on reviews that need judgment.

Would you be open to a short, informal call to see if this could help your team cut queues, reply faster, and keep handle time under control?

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
| tone alignment | 0.002 |
| input-output correlation | 0.528 |
| tone alignment, paragraph 1 | -0.011 |
| input-output correlation, paragraph 1 | 0.433 |
| tone alignment, paragraph 2 | -0.028 |
| input-output correlation, paragraph 2 | 0.638 |
| tone alignment, paragraph 3 | 0.020 |
| input-output correlation, paragraph 3 | 0.206 |
| similarity to the sample | 0.887 |
| similarity to the sample, paragraph 1 | 0.775 |
| similarity to the sample, paragraph 2 | 0.840 |
| similarity to the sample, paragraph 3 | 0.772 |

### Pass 3

- Run key: 7c140953-b682-4087-84cd-ef284d58c932
- Result: passed
- Time: 16.0 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 2
- Paragraphs: 3
- Calls: 2 writing (4170 in, 1539 out), 1 embedding (264), $0.1033

The email:

```text
Hi Jane,

I know these queues can get noisy quickly. At Raphie, we take on the payment support work that fills iGaming queues, from payout status and failed deposits to fraud-review updates and verification holds.

ApexPay Gaming sits in a spot where both operators and their customers likely ask for answers when money is delayed, blocked, or under review. We would connect to the account, payments, and ticketing systems you already use, resolve approved requests, guide agents, and pass sensitive cases to people with an audit trail.

Would you be open to a short, informal call to see whether this could help your team cut response time and reduce repeat contacts?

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
  - REJECTED: no long sentence "We would connect to the account, payments, and ticketing systems you already use, resolve approved requests automatically, guide agents on others, and hand sensitive cases to people with an audit trail.": This sentence has 31 words; the most allowed is 30.
  - passed: no salutation in the body

  ```text
  Hi Jane,
  I know these queues can get noisy quickly. At Raphie, we take on the payment support work that fills iGaming queues, from payout status and failed deposits to fraud-review updates and verification holds.
  
  ApexPay Gaming sits in a spot where both operators and their customers likely ask for answers when money is delayed, blocked, or under review. We would connect to the account, payments, and ticketing systems you already use, resolve approved requests automatically, guide agents on others, and hand sensitive cases to people with an audit trail.
  
  Would you be open to a short, informal call to see whether this could help your team cut response time and reduce repeat contacts?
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
- passed: the record is whole: every call the run made is stored under its run key (1 helper attempt(s), 2 answered writing call(s) for 2 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | -0.018 |
| input-output correlation | 0.529 |
| tone alignment, paragraph 1 | -0.030 |
| input-output correlation, paragraph 1 | 0.439 |
| tone alignment, paragraph 2 | -0.050 |
| input-output correlation, paragraph 2 | 0.630 |
| tone alignment, paragraph 3 | 0.014 |
| input-output correlation, paragraph 3 | 0.213 |
| similarity to the sample | 0.871 |
| similarity to the sample, paragraph 1 | 0.626 |
| similarity to the sample, paragraph 2 | 0.837 |
| similarity to the sample, paragraph 3 | 0.776 |

### Pass 4

- Run key: 138ddb87-298c-4337-af4d-103fa7c31671
- Result: passed
- Time: 11.3 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 992 out), 1 embedding (260), $0.0594

The email:

```text
Hi Jane,

I hope your week is going smoothly. We built Raphie to take on the support work that piles up around iGaming payments, including payout status questions, failed funding attempts, fraud checks and account review updates.

ApexPay Gaming sits in a place where small delays turn into repeated tickets from operators and end users. For a payments provider handling card, ACH and crypto rails, Raphie would answer approved status questions, guide agents through reviews, and pass sensitive cases to people with an audit trail.

Would you be open to a short, informal call to see whether this could reduce repeat contacts and make busy queues feel easier to manage?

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
| tone alignment | -0.010 |
| input-output correlation | 0.530 |
| tone alignment, paragraph 1 | -0.016 |
| input-output correlation, paragraph 1 | 0.452 |
| tone alignment, paragraph 2 | -0.046 |
| input-output correlation, paragraph 2 | 0.629 |
| tone alignment, paragraph 3 | 0.030 |
| input-output correlation, paragraph 3 | 0.171 |
| similarity to the sample | 0.875 |
| similarity to the sample, paragraph 1 | 0.693 |
| similarity to the sample, paragraph 2 | 0.849 |
| similarity to the sample, paragraph 3 | 0.749 |

### Pass 5

- Run key: cb52f8a2-ac52-4699-a780-cd77315a5025
- Result: passed
- Time: 12.8 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 1200 out), 1 embedding (320), $0.0677

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the support work around payment questions in betting and gaming, especially payout status, failed deposits, identity checks, and fraud reviews.

ApexPay Gaming sits in a difficult spot because operators want clear answers, while players just want to know where their money is. With card, ACH, and crypto on-ramps, a single case can touch risk, payment rails, and the operator’s own support team. Raphie would resolve approved, repetitive tickets from account data, guide agents on review cases, and pass anything sensitive to a person with a clear audit trail.

Would you be open to a short, informal call to see whether this kind of help could make queues, handoffs, and response times feel steadier?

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
| tone alignment | -0.019 |
| input-output correlation | 0.557 |
| tone alignment, paragraph 1 | -0.024 |
| input-output correlation, paragraph 1 | 0.449 |
| tone alignment, paragraph 2 | -0.048 |
| input-output correlation, paragraph 2 | 0.631 |
| tone alignment, paragraph 3 | 0.033 |
| input-output correlation, paragraph 3 | 0.205 |
| similarity to the sample | 0.886 |
| similarity to the sample, paragraph 1 | 0.709 |
| similarity to the sample, paragraph 2 | 0.861 |
| similarity to the sample, paragraph 3 | 0.745 |

## thin-description

A description that says little and a helper that says less (the stand-in at low confidence), to show what the writer does when it must lean on its background on the industry.

Inputs: Morgan Reyes; Northgate Play; "An online sportsbook and casino operator."; warm.

Helper's stand-in plays: low-confidence.

### Pass 1

- Run key: 90d4056d-17c0-4ef1-bfcd-8c7d1a93aa1e
- Result: passed
- Time: 8.6 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1939 in, 760 out), 1 embedding (312), $0.0498

The email:

```text
Hi Morgan,

I thought this might be relevant to the pressure around player support. At Raphie, we take on the sportsbook and casino queries that fill queues: withdrawal updates, bet settlement questions, bonus terms, account checks and payment issues.

For an operator like Northgate Play, support automation is strongest when it can answer from the player's real account and still know when to hand off. Raphie connects with existing account and ticketing systems, resolves approved requests, guides agents on trickier cases, and routes sensitive issues to people with an audit trail.

Would you be open to a short, informal chat about whether this could reduce queue pressure and resolution time for your team?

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
| tone alignment | 0.018 |
| input-output correlation | 0.377 |
| tone alignment, paragraph 1 | -0.001 |
| input-output correlation, paragraph 1 | 0.407 |
| tone alignment, paragraph 2 | -0.027 |
| input-output correlation, paragraph 2 | 0.372 |
| tone alignment, paragraph 3 | 0.036 |
| input-output correlation, paragraph 3 | 0.136 |

### Pass 2

- Run key: 4ec3925a-9ca9-41c4-95d8-f2444124cfd0
- Result: passed
- Time: 8.4 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1939 in, 659 out), 1 embedding (276), $0.0458

The email:

```text
Hi Morgan,

Thought I’d reach out because player support in betting rarely arrives in a neat shape. Raphie takes on the repeat requests that fill an operator’s queue: withdrawal chases, bet settlement questions, bonus terms, KYC holds, payments and account checks.

Northgate Play is the kind of sportsbook and casino where those questions can pile up quickly, especially when live events, promotions and withdrawals all collide. We would connect to the account and ticketing systems already in place, resolve approved requests, guide agents on others, and hand off sensitive cases with an audit trail.

Would you be open to a quick informal call to see whether this could take pressure off response times and escalations?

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
| tone alignment | -0.011 |
| input-output correlation | 0.434 |
| tone alignment, paragraph 1 | -0.050 |
| input-output correlation, paragraph 1 | 0.388 |
| tone alignment, paragraph 2 | 0.002 |
| input-output correlation, paragraph 2 | 0.509 |
| tone alignment, paragraph 3 | 0.031 |
| input-output correlation, paragraph 3 | 0.141 |

### Pass 3

- Run key: 32105686-05ad-4307-b86f-e3fe4c276f22
- Result: passed
- Time: 12.6 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1939 in, 1114 out), 1 embedding (278), $0.064

The email:

```text
Hi Morgan,

I thought it was worth a quick note, Morgan. At Raphie, we take on the support work that fills a sportsbook and casino queue: withdrawal updates, bet settlement questions, bonus rules, identity checks and responsible gambling handoffs.

Northgate Play is the kind of operator where small repeats can drain a support team, especially when payments, account reviews and promotions all need clear answers. We connect to the systems already in place, resolve approved player requests, guide agents on the rest, and hand sensitive cases to people with a full audit trail.

Would you be open to a short, informal call to see if this could help your team feel less stretched while keeping response times under control?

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
| tone alignment | 0.011 |
| input-output correlation | 0.516 |
| tone alignment, paragraph 1 | -0.009 |
| input-output correlation, paragraph 1 | 0.522 |
| tone alignment, paragraph 2 | -0.024 |
| input-output correlation, paragraph 2 | 0.464 |
| tone alignment, paragraph 3 | 0.057 |
| input-output correlation, paragraph 3 | 0.169 |

### Pass 4

- Run key: 3be23d3b-a038-423f-8252-9cc562e3e561
- Result: passed
- Time: 12.9 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1939 in, 1169 out), 1 embedding (264), $0.0662

The email:

```text
Hi Morgan,

I hope your week is going smoothly. Raphie helps sportsbook and casino support teams take on the player questions that build up fast, from withdrawals and bet settlement to bonus terms and account checks.

Northgate Play is likely dealing with high-volume player contact across both betting and casino, with payments, onboarding, KYC and safer gambling mixed into the same operation. We connect to existing account and ticketing systems, resolve approved requests where safe, and guide agents or hand over sensitive cases to a person.

Would you be open to a short, informal call to see whether this kind of support lift could mean calmer queues and faster resolutions for the team?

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
| tone alignment | 0.012 |
| input-output correlation | 0.441 |
| tone alignment, paragraph 1 | -0.012 |
| input-output correlation, paragraph 1 | 0.349 |
| tone alignment, paragraph 2 | -0.000 |
| input-output correlation, paragraph 2 | 0.507 |
| tone alignment, paragraph 3 | 0.033 |
| input-output correlation, paragraph 3 | 0.167 |

### Pass 5

- Run key: dfbac454-74ee-467c-9745-e4bcf75bee04
- Result: passed
- Time: 11.2 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1939 in, 893 out), 1 embedding (324), $0.0551

The email:

```text
Hi Morgan,

I hope your week is going smoothly. At Raphie, we take on the repeat support work that builds up around sportsbook and casino players. That can mean answering withdrawal, bet settlement, bonus, account check and onboarding questions, or guiding an agent when a case needs a person.

Northgate Play is an online sportsbook and casino, so support is likely to see sharp peaks, urgent payment queries and regulated cases mixed together. That makes it a strong candidate for automation, provided the handoff is clear. Raphie would connect to the account and ticketing systems you already use, resolve approved player requests, and pass sensitive or unclear cases to people with an audit trail.

Would you be open to a quick, informal chat about whether this could ease wait times and agent load for your team?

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
| input-output correlation | 0.413 |
| tone alignment, paragraph 1 | -0.005 |
| input-output correlation, paragraph 1 | 0.366 |
| tone alignment, paragraph 2 | -0.009 |
| input-output correlation, paragraph 2 | 0.501 |
| tone alignment, paragraph 3 | 0.052 |
| input-output correlation, paragraph 3 | 0.152 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 8.7 s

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
| tone alignment | 0.022 | 0.015 | 0.026 | 0.009 |
| input-output correlation | 0.593 | 0.563 | 0.609 | 0.012 |
| tone alignment, paragraph 1 | 0.047 | 0.032 | 0.066 | 0.005 |
| input-output correlation, paragraph 1 | 0.528 | 0.489 | 0.570 | 0.024 |
| tone alignment, paragraph 2 | 0.020 | 0.011 | 0.027 | 0.006 |
| input-output correlation, paragraph 2 | 0.637 | 0.589 | 0.651 | 0.020 |
| tone alignment, paragraph 3 | -0.027 | -0.031 | -0.020 | 0.001 |
| input-output correlation, paragraph 3 | 0.166 | 0.146 | 0.171 | 0.011 |
| similarity to the sample | 0.848 | 0.811 | 0.857 | 0.015 |
| similarity to the sample, paragraph 1 | 0.765 | 0.692 | 0.804 | 0.039 |
| similarity to the sample, paragraph 2 | 0.630 | 0.565 | 0.699 | 0.062 |
| similarity to the sample, paragraph 3 | 0.882 | 0.818 | 0.899 | 0.005 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 80%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 12.8 s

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
| tone alignment | -0.012 | -0.019 | 0.002 | 0.007 |
| input-output correlation | 0.530 | 0.528 | 0.557 | 0.020 |
| tone alignment, paragraph 1 | -0.018 | -0.030 | -0.011 | 0.008 |
| input-output correlation, paragraph 1 | 0.449 | 0.433 | 0.464 | 0.013 |
| tone alignment, paragraph 2 | -0.046 | -0.050 | -0.028 | 0.009 |
| input-output correlation, paragraph 2 | 0.630 | 0.610 | 0.638 | 0.002 |
| tone alignment, paragraph 3 | 0.030 | 0.014 | 0.040 | 0.013 |
| input-output correlation, paragraph 3 | 0.205 | 0.171 | 0.213 | 0.024 |
| similarity to the sample | 0.886 | 0.871 | 0.900 | 0.012 |
| similarity to the sample, paragraph 1 | 0.709 | 0.626 | 0.775 | 0.059 |
| similarity to the sample, paragraph 2 | 0.845 | 0.837 | 0.861 | 0.009 |
| similarity to the sample, paragraph 3 | 0.759 | 0.745 | 0.776 | 0.023 |

### thin-description

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 11.2 s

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
| tone alignment | 0.011 | -0.011 | 0.018 | 0.003 |
| input-output correlation | 0.434 | 0.377 | 0.516 | 0.028 |
| tone alignment, paragraph 1 | -0.009 | -0.050 | -0.001 | 0.007 |
| input-output correlation, paragraph 1 | 0.388 | 0.349 | 0.522 | 0.041 |
| tone alignment, paragraph 2 | -0.009 | -0.027 | 0.002 | 0.024 |
| input-output correlation, paragraph 2 | 0.501 | 0.372 | 0.509 | 0.043 |
| tone alignment, paragraph 3 | 0.036 | 0.031 | 0.057 | 0.019 |
| input-output correlation, paragraph 3 | 0.152 | 0.136 | 0.169 | 0.025 |

## Totals

- Writing calls: 16 (16 attempts)
- Embedding calls: 16
- Tokens, as the answers reported them: 31680 input and 14448 output for writing, 5495 for embedding
- Spent, at the set prices: $0.8948
