# Smoke suite run 2026-12-24T01-11-47.396Z

|  |  |
| --- | --- |
| Started | 2026-12-24T01:11:47.396Z |
| Finished | 2026-12-24T01:14:37.169Z |
| Commit | 5018af39abdfe1e5070bb5f53d161d3193412b90 |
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

- Run key: b716736b-dd50-4c09-9bcb-f41fd1511198
- Result: passed
- Time: 11.3 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2959 in, 1007 out), 1 embedding (440), $0.0699

The email:

```text
Hi Jane,

I'm writing from Raphie because we automate support work that fills sportsbook queues: withdrawal status, KYC questions, promo eligibility, and bet settlement disputes. It can resolve approved requests itself, guide an agent during a live case, or hand sensitive issues to specialist people.

Riverline Sportsbook looks like a strong candidate because high withdrawal volume and heavy identity and AML checks create repeat contacts, especially around big game days. For Riverline, Raphie would connect to the account and ticketing systems, answer from the player’s real status, and keep agents inside policy. It would contain routine payout, KYC and promo cases, then hand off complaints, upset players, or gambling harm signals with an audit trail.

Would you be open to a 15-minute call to decide whether this would be useful?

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
| tone alignment | 0.033 |
| input-output correlation | 0.600 |
| tone alignment, paragraph 1 | 0.067 |
| input-output correlation, paragraph 1 | 0.524 |
| tone alignment, paragraph 2 | 0.010 |
| input-output correlation, paragraph 2 | 0.659 |
| tone alignment, paragraph 3 | -0.008 |
| input-output correlation, paragraph 3 | 0.165 |
| similarity to the sample | 0.838 |
| similarity to the sample, paragraph 1 | 0.811 |
| similarity to the sample, paragraph 2 | 0.647 |
| similarity to the sample, paragraph 3 | 0.876 |

### Pass 2

- Run key: fa2085ca-2b92-4986-9d25-9da1b7c799af
- Result: passed
- Time: 7.8 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2959 in, 602 out), 1 embedding (266), $0.0537

The email:

```text
Hi Jane,

I’m writing from Raphie because we help sportsbook support teams take routine player cases out of the queue. That includes withdrawal status, KYC holds, promo eligibility, settlement questions, and the spikes that come on big game days.

With high withdrawal volume, heavy identity and AML checks, promo disputes, and high support demand, Riverline Sportsbook is a strong candidate for support automation. Raphie would connect to your existing systems, resolve approved player questions from the account record, guide agents on harder cases, and hand off sensitive issues with an audit trail.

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
| tone alignment | 0.025 |
| input-output correlation | 0.563 |
| tone alignment, paragraph 1 | 0.042 |
| input-output correlation, paragraph 1 | 0.545 |
| tone alignment, paragraph 2 | 0.016 |
| input-output correlation, paragraph 2 | 0.637 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.155 |
| similarity to the sample | 0.862 |
| similarity to the sample, paragraph 1 | 0.744 |
| similarity to the sample, paragraph 2 | 0.662 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 3

- Run key: ba97f213-898d-44f9-9dc6-fe9e29781454
- Result: passed
- Time: 10.1 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2959 in, 853 out), 1 embedding (312), $0.0637

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that fills a sportsbook queue: withdrawal status, KYC questions, promo eligibility, settlement disputes and repeat contacts. It can resolve approved requests, guide agents while they handle the case, and hand off sensitive issues with an audit trail.

Riverline Sportsbook looks like a strong candidate because high withdrawal volume and heavier identity and AML checks create slow, repetitive cases, especially on big game days. Raphie would connect to your account and ticketing systems, answer from the player’s account, and keep agents in control of exceptions. That means faster answers on payout timing and promo rules, with KYC holds, AML concerns and upset players routed to people.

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
| tone alignment | 0.030 |
| input-output correlation | 0.583 |
| tone alignment, paragraph 1 | 0.057 |
| input-output correlation, paragraph 1 | 0.541 |
| tone alignment, paragraph 2 | 0.014 |
| input-output correlation, paragraph 2 | 0.635 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.155 |
| similarity to the sample | 0.829 |
| similarity to the sample, paragraph 1 | 0.775 |
| similarity to the sample, paragraph 2 | 0.612 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 4

- Run key: 975fe323-251d-40f3-ba4d-a93a19e82793
- Result: passed
- Time: 10.5 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2959 in, 878 out), 1 embedding (254), $0.0647

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because we help sportsbooks take repetitive support work out of the queue. We handle player questions about withdrawals, KYC holds, bonus bet eligibility and settlement, then hand off sensitive cases to an agent with the context logged.

Riverline Sportsbook looks like a strong fit because high volume and high AML work create repeat tickets, especially when game days compress response times. Raphie would connect to your account and ticketing systems, answer approved requests from the player's real account, and guide agents on the cases that should stay human.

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
| tone alignment | 0.011 |
| input-output correlation | 0.552 |
| tone alignment, paragraph 1 | 0.033 |
| input-output correlation, paragraph 1 | 0.532 |
| tone alignment, paragraph 2 | 0.005 |
| input-output correlation, paragraph 2 | 0.546 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.155 |
| similarity to the sample | 0.828 |
| similarity to the sample, paragraph 1 | 0.735 |
| similarity to the sample, paragraph 2 | 0.649 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 5

- Run key: 0e1265c7-f15e-4a2b-b5d0-cce8e387565e
- Result: passed
- Time: 9.2 s
- Helper: answered {"vertical":"igaming","companyType":"operator","supportMotion":"high_volume","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":false,"confidence":0.85}; treatment known_facts
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2959 in, 662 out), 1 embedding (286), $0.0561

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the support work that fills a sportsbook queue. We resolve withdrawal status, KYC questions and promo eligibility issues using the player’s account data. Sensitive AML, responsible gambling or upset-player cases are handed to a person with the record kept.

Riverline Sportsbook is a strong fit because high withdrawal volume, heavy identity checks and big-game spikes create repeat tickets agents should not have to rework. Raphie would connect to your account and ticketing systems, answer approved questions end to end, and guide agents when a payout or KYC case needs judgment.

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
| tone alignment | 0.021 |
| input-output correlation | 0.584 |
| tone alignment, paragraph 1 | 0.048 |
| input-output correlation, paragraph 1 | 0.568 |
| tone alignment, paragraph 2 | 0.014 |
| input-output correlation, paragraph 2 | 0.609 |
| tone alignment, paragraph 3 | -0.027 |
| input-output correlation, paragraph 3 | 0.166 |
| similarity to the sample | 0.845 |
| similarity to the sample, paragraph 1 | 0.765 |
| similarity to the sample, paragraph 2 | 0.622 |
| similarity to the sample, paragraph 3 | 0.882 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

Helper's stand-in plays: low-confidence.

### Pass 1

- Run key: fb816331-011a-4974-9389-a7462ae079b5
- Result: passed
- Time: 8.2 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 651 out), 1 embedding (333), $0.0555

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the payment support work that fills queues, from payout status and failed deposits to chargebacks, fraud review questions and on-ramp updates.

ApexPay Gaming is a strong candidate for this because card, ACH and crypto payment support tends to sit between operators, end users and risk teams. We would answer the routine status questions from approved data, guide agents through reviews, and hand off sensitive cases to a person with a clear audit trail.

Would you be open to a quick, informal call to see whether this could reduce repeat tickets and shorten resolution times for your team?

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
| tone alignment | -0.013 |
| input-output correlation | 0.558 |
| tone alignment, paragraph 1 | -0.024 |
| input-output correlation, paragraph 1 | 0.403 |
| tone alignment, paragraph 2 | -0.024 |
| input-output correlation, paragraph 2 | 0.663 |
| tone alignment, paragraph 3 | 0.007 |
| input-output correlation, paragraph 3 | 0.190 |
| similarity to the sample | 0.887 |
| similarity to the sample, paragraph 1 | 0.713 |
| similarity to the sample, paragraph 2 | 0.822 |
| similarity to the sample, paragraph 3 | 0.844 |

### Pass 2

- Run key: 48c596ed-0385-4eaa-a39c-b3f7794095ab
- Result: passed
- Time: 8.5 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 646 out), 1 embedding (248), $0.0553

The email:

```text
Hi Jane,

I know payments support can get noisy quickly. Raphie takes on the repetitive support work around payout status, declined deposits, chargebacks and fraud checks, while routing sensitive cases to a person with an audit trail.

ApexPay Gaming is a strong candidate for this because operators and end users both need answers when money is held, delayed or under review. Raphie would use the account and ticket context your team already relies on, resolve approved status questions, and guide agents through the cases that need judgement.

Would you be open to an informal chat about whether this could lower repeat contacts and make the queue feel lighter?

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
| input-output correlation | 0.507 |
| tone alignment, paragraph 1 | -0.045 |
| input-output correlation, paragraph 1 | 0.447 |
| tone alignment, paragraph 2 | -0.029 |
| input-output correlation, paragraph 2 | 0.596 |
| tone alignment, paragraph 3 | 0.035 |
| input-output correlation, paragraph 3 | 0.182 |
| similarity to the sample | 0.877 |
| similarity to the sample, paragraph 1 | 0.681 |
| similarity to the sample, paragraph 2 | 0.840 |
| similarity to the sample, paragraph 3 | 0.706 |

### Pass 3

- Run key: 3f0b819f-c056-4002-87a1-c5b30d8c1e3c
- Result: passed
- Time: 18.2 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1647 out), 1 embedding (320), $0.0953

The email:

```text
Hi Jane,

Hope your week is going smoothly. I’m writing from Raphie, where we take on the payment-support work that piles up around payout status, declined deposits, chargebacks, and fraud review in betting and casino businesses.

ApexPay Gaming handles card, ACH and crypto on-ramps for iGaming operators, with operators and end users both asking for updates when money is held. That makes it a strong fit for automation, because many questions are repetitive but still need accurate account context. We would connect to the payment, account and ticketing systems already in place, resolve approved status questions, and hand sensitive fraud cases to a person with the record logged.

Would you be open to a short, informal call to see whether this could ease queue pressure and improve response times for your team?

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
| tone alignment | -0.007 |
| input-output correlation | 0.602 |
| tone alignment, paragraph 1 | -0.029 |
| input-output correlation, paragraph 1 | 0.455 |
| tone alignment, paragraph 2 | -0.021 |
| input-output correlation, paragraph 2 | 0.641 |
| tone alignment, paragraph 3 | 0.044 |
| input-output correlation, paragraph 3 | 0.197 |
| similarity to the sample | 0.869 |
| similarity to the sample, paragraph 1 | 0.696 |
| similarity to the sample, paragraph 2 | 0.793 |
| similarity to the sample, paragraph 3 | 0.785 |

### Pass 4

- Run key: de02fb89-aeb2-4650-beaf-ed1bfed0fc91
- Result: passed
- Time: 12.2 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1170 out), 1 embedding (262), $0.0762

The email:

```text
Hi Jane,

I hope your week is going well. Raphie is built to take on the questions that build up around payouts, failed deposits, chargebacks, and fraud review.

For ApexPay Gaming, card, ACH, and crypto on-ramp flows likely mean the same case can touch an operator, an end user, and an internal risk decision. Raphie would pull status from existing systems, answer approved payout and review questions, guide agents on edge cases, and hand off anything sensitive with an audit trail.

Would you be open to a quick, informal call to see whether this could help reduce repeat tickets and shorten time to resolution for your team?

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
| tone alignment | -0.017 |
| input-output correlation | 0.511 |
| tone alignment, paragraph 1 | -0.020 |
| input-output correlation, paragraph 1 | 0.365 |
| tone alignment, paragraph 2 | -0.018 |
| input-output correlation, paragraph 2 | 0.598 |
| tone alignment, paragraph 3 | 0.013 |
| input-output correlation, paragraph 3 | 0.185 |
| similarity to the sample | 0.880 |
| similarity to the sample, paragraph 1 | 0.630 |
| similarity to the sample, paragraph 2 | 0.819 |
| similarity to the sample, paragraph 3 | 0.843 |

### Pass 5

- Run key: 9d2c9cbc-6096-4bce-ad41-d06ca07e5af0
- Result: passed
- Time: 13.6 s
- Helper: answered {"vertical":"igaming","companyType":"b2b_platform","supportMotion":"mixed","kycAmlIntensity":"high","operatingRegions":["US"],"isCryptoRelated":true,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2942 in, 1213 out), 1 embedding (348), $0.0779

The email:

```text
Hi Jane,

Hope your week is going smoothly. I’m writing from Raphie because payments support in iGaming can get crowded fast, especially around payout status, failed deposits, chargebacks and fraud reviews. We help take the repetitive parts of that queue off agents, while handing sensitive cases to people with the context and audit trail intact.

ApexPay Gaming sits in a place where a small delay or review can become questions from both operators and players. For a provider covering card, ACH and crypto on-ramps, the same issues are likely to come back in different words all day. Raphie would answer approved status questions from the right systems, guide agents through fraud-review replies, and pass riskier or unclear cases to a specialist.

Would you be open to a quick, informal chat about whether this could reduce repeats, speed replies and give agents fewer stuck cases?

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
| tone alignment | -0.026 |
| input-output correlation | 0.556 |
| tone alignment, paragraph 1 | -0.029 |
| input-output correlation, paragraph 1 | 0.470 |
| tone alignment, paragraph 2 | -0.047 |
| input-output correlation, paragraph 2 | 0.624 |
| tone alignment, paragraph 3 | -0.009 |
| input-output correlation, paragraph 3 | 0.219 |
| similarity to the sample | 0.864 |
| similarity to the sample, paragraph 1 | 0.723 |
| similarity to the sample, paragraph 2 | 0.824 |
| similarity to the sample, paragraph 3 | 0.742 |

## thin-description

A description that says little and a helper that says less (the stand-in at low confidence), to show what the writer does when it must lean on its background on the industry.

Inputs: Morgan Reyes; Northgate Play; "An online sportsbook and casino operator."; warm.

Helper's stand-in plays: low-confidence.

### Pass 1

- Run key: abda02d5-7d8d-44cd-84a3-74230a467bd0
- Result: passed
- Time: 12.9 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2911 in, 1166 out), 1 embedding (296), $0.0758

The email:

```text
Hi Morgan,

I hope your week is going smoothly. I’m writing from Raphie, where we take on the support work that fills sportsbook and casino queues: withdrawal questions, KYC holds, bet settlement, bonus terms and locked accounts.

For Northgate Play, the case for automation is likely strongest where volume and regulation meet. Raphie can connect to existing account and ticketing systems, answer from the player’s record, and hand off sensitive responsible gambling, fraud or complaint cases with an audit trail.

Would you be open to a quick, informal chat about whether this could ease peaks, reduce repeat tickets and give agents more room?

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
| tone alignment | 0.000 |
| input-output correlation | 0.424 |
| tone alignment, paragraph 1 | -0.020 |
| input-output correlation, paragraph 1 | 0.385 |
| tone alignment, paragraph 2 | -0.022 |
| input-output correlation, paragraph 2 | 0.404 |
| tone alignment, paragraph 3 | 0.031 |
| input-output correlation, paragraph 3 | 0.135 |

### Pass 2

- Run key: d076eac7-71c2-403f-9446-9086bb819222
- Result: passed
- Time: 12.3 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2911 in, 1218 out), 1 embedding (360), $0.0778

The email:

```text
Hi Morgan,

I hope your week is going smoothly. At Raphie, we help sportsbook and casino support teams take on the repeat cases that fill the queue: withdrawals, KYC holds, settlement questions, bonus terms and locked accounts. The platform can resolve approved requests, guide agents on the messier ones, and hand off sensitive cases with the record kept clean.

Northgate Play is the kind of operator where support demand is likely to move with events, payment checks and casino promotions. When players ask why a withdrawal is held, why a bet was settled a certain way, or what a wagering requirement means, we would answer from your systems and rules. If the issue points to harm, a complaint or something outside policy, it goes to a person with an audit trail.

Would you be open to a short, informal call to see whether this could lower repeats and make response times feel steadier?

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
| tone alignment | -0.008 |
| input-output correlation | 0.442 |
| tone alignment, paragraph 1 | -0.018 |
| input-output correlation, paragraph 1 | 0.349 |
| tone alignment, paragraph 2 | -0.024 |
| input-output correlation, paragraph 2 | 0.506 |
| tone alignment, paragraph 3 | 0.015 |
| input-output correlation, paragraph 3 | 0.148 |

### Pass 3

- Run key: 359345f3-48d9-4a26-86b6-3389f275fd36
- Result: passed
- Time: 8.4 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2911 in, 692 out), 1 embedding (342), $0.0568

The email:

```text
Hi Morgan,

I hope your week is going smoothly. Raphie takes on the repetitive support work that fills sportsbook and casino queues: withdrawal chasers, KYC holds, bet settlement questions, bonus terms and locked accounts. It can resolve a request, guide an agent, or hand sensitive cases to a person with the audit trail intact.

For an operator like Northgate Play, the hard part is that many contacts are routine but still tied to money, policy or regulation. That makes it a strong candidate for support automation, especially when sport drives spikes and players expect fast answers. I’d connect Raphie to your account and ticketing systems so replies use the player’s real account, while RG, complaints and edge cases go to agents.

Would you be open to a quick informal call to see whether this could ease repeat tickets, response times and agent load?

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
| tone alignment | -0.001 |
| input-output correlation | 0.400 |
| tone alignment, paragraph 1 | -0.012 |
| input-output correlation, paragraph 1 | 0.344 |
| tone alignment, paragraph 2 | -0.021 |
| input-output correlation, paragraph 2 | 0.425 |
| tone alignment, paragraph 3 | 0.017 |
| input-output correlation, paragraph 3 | 0.158 |

### Pass 4

- Run key: 3a753181-c816-411d-b8f8-003b6e67a3bc
- Result: passed
- Time: 13.1 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2911 in, 1170 out), 1 embedding (215), $0.0759

The email:

```text
Hi Morgan,

I hope your week is going smoothly. I’m writing from Raphie, where we take on the support work that fills sportsbook and casino queues: withdrawal questions, KYC holds, bet settlement, bonus terms and locked accounts.

Northgate Play is the kind of operator where support demand is likely to move with payments, big sports moments and compliance checks. Raphie would connect to the systems your agents already use, resolve approved repeat questions, guide agents on policy, and hand sensitive cases to people with a clear audit trail.

Would you be open to a quick informal call to see whether this could help with handle time, backlog and CSAT?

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
| input-output correlation | 0.414 |
| tone alignment, paragraph 1 | -0.020 |
| input-output correlation, paragraph 1 | 0.385 |
| tone alignment, paragraph 2 | -0.019 |
| input-output correlation, paragraph 2 | 0.437 |
| tone alignment, paragraph 3 | 0.036 |
| input-output correlation, paragraph 3 | 0.129 |

### Pass 5

- Run key: b2d02ad5-022e-404f-a9e7-9520b047d812
- Result: passed
- Time: 12.6 s
- Helper: answered {"vertical":"unknown","companyType":"unknown","supportMotion":"unknown","kycAmlIntensity":"unknown","operatingRegions":[],"isCryptoRelated":false,"confidence":0.15}; treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (2911 in, 1091 out), 1 embedding (338), $0.0728

The email:

```text
Hi Morgan,

I hope your week is going smoothly. At Raphie, we take on the sportsbook and casino support work that fills queues when players need an answer now. That can mean withdrawal chasers, KYC holds, bet settlement questions, bonus terms, locked accounts, and handoffs when responsible gambling or complaints need a person.

Northgate Play is the kind of operator where support volume likely moves with fixtures, promotions, payout checks, and casino peaks. That makes repetitive contacts a good place for automation, as long as sensitive cases are not treated like simple ones. Raphie would connect to your account and ticketing systems, resolve approved player requests, guide agents on the rest, and log the handoff trail.

Would you be open to a brief, informal chat about whether that could mean shorter waits and fewer repeat tickets for your team?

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
| tone alignment | 0.008 |
| input-output correlation | 0.405 |
| tone alignment, paragraph 1 | -0.013 |
| input-output correlation, paragraph 1 | 0.376 |
| tone alignment, paragraph 2 | -0.001 |
| input-output correlation, paragraph 2 | 0.447 |
| tone alignment, paragraph 3 | 0.049 |
| input-output correlation, paragraph 3 | 0.199 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.1 s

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
| tone alignment | 0.025 | 0.011 | 0.033 | 0.008 |
| input-output correlation | 0.583 | 0.552 | 0.600 | 0.022 |
| tone alignment, paragraph 1 | 0.048 | 0.033 | 0.067 | 0.015 |
| input-output correlation, paragraph 1 | 0.541 | 0.524 | 0.568 | 0.012 |
| tone alignment, paragraph 2 | 0.014 | 0.005 | 0.016 | 0.004 |
| input-output correlation, paragraph 2 | 0.635 | 0.546 | 0.659 | 0.029 |
| tone alignment, paragraph 3 | -0.020 | -0.027 | -0.008 | 0.000 |
| input-output correlation, paragraph 3 | 0.155 | 0.155 | 0.166 | 0.009 |
| similarity to the sample | 0.838 | 0.828 | 0.862 | 0.016 |
| similarity to the sample, paragraph 1 | 0.765 | 0.735 | 0.811 | 0.031 |
| similarity to the sample, paragraph 2 | 0.647 | 0.612 | 0.662 | 0.027 |
| similarity to the sample, paragraph 3 | 0.899 | 0.876 | 0.899 | 0.017 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 12.2 s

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
| tone alignment | -0.013 | -0.026 | -0.007 | 0.005 |
| input-output correlation | 0.556 | 0.507 | 0.602 | 0.047 |
| tone alignment, paragraph 1 | -0.029 | -0.045 | -0.020 | 0.004 |
| input-output correlation, paragraph 1 | 0.447 | 0.365 | 0.470 | 0.051 |
| tone alignment, paragraph 2 | -0.024 | -0.047 | -0.018 | 0.008 |
| input-output correlation, paragraph 2 | 0.624 | 0.596 | 0.663 | 0.043 |
| tone alignment, paragraph 3 | 0.013 | -0.009 | 0.044 | 0.028 |
| input-output correlation, paragraph 3 | 0.190 | 0.182 | 0.219 | 0.011 |
| similarity to the sample | 0.877 | 0.864 | 0.887 | 0.011 |
| similarity to the sample, paragraph 1 | 0.696 | 0.630 | 0.723 | 0.031 |
| similarity to the sample, paragraph 2 | 0.822 | 0.793 | 0.840 | 0.005 |
| similarity to the sample, paragraph 3 | 0.785 | 0.706 | 0.844 | 0.101 |

### thin-description

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 12.6 s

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
| tone alignment | 0.000 | -0.008 | 0.008 | 0.005 |
| input-output correlation | 0.414 | 0.400 | 0.442 | 0.018 |
| tone alignment, paragraph 1 | -0.018 | -0.020 | -0.012 | 0.007 |
| input-output correlation, paragraph 1 | 0.376 | 0.344 | 0.385 | 0.036 |
| tone alignment, paragraph 2 | -0.021 | -0.024 | -0.001 | 0.003 |
| input-output correlation, paragraph 2 | 0.437 | 0.404 | 0.506 | 0.022 |
| tone alignment, paragraph 3 | 0.031 | 0.015 | 0.049 | 0.019 |
| input-output correlation, paragraph 3 | 0.148 | 0.129 | 0.199 | 0.024 |

## Totals

- Writing calls: 15 (15 attempts)
- Embedding calls: 16
- Tokens, as the answers reported them: 44060 input and 14666 output for writing, 5393 for embedding
- Spent, at the set prices: $1.0273
