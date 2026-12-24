# Smoke suite run 2026-12-24T00-13-03.276Z

|  |  |
| --- | --- |
| Started | 2026-12-24T00:13:03.276Z |
| Finished | 2026-12-24T00:16:07.643Z |
| Commit | 01f0a7703cc68f2fa8e363120418400cd86daeb7 |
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

- Run key: 2cc00dc6-8d74-4258-b458-3cffbb14704d
- Result: passed
- Time: 10.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1938 in, 646 out), 1 embedding (311), $0.0452

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate sportsbook support work around withdrawals, KYC, promo questions and big-game peaks. The aim is to cut repetitive tickets and give agents better help on cases that need a person.

Riverline Sportsbook looks like a strong candidate because high withdrawal volume, KYC questions and promo eligibility disputes create queues that need accurate account context. Raphie would connect to the systems behind those cases, answer approved requests from the player’s account data, and hand off sensitive cases with an audit trail.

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
| input-output correlation | 0.536 |
| tone alignment, paragraph 1 | 0.044 |
| input-output correlation, paragraph 1 | 0.517 |
| tone alignment, paragraph 2 | 0.029 |
| input-output correlation, paragraph 2 | 0.608 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.853 |
| similarity to the sample, paragraph 1 | 0.774 |
| similarity to the sample, paragraph 2 | 0.593 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 2

- Run key: be8b0188-6804-43d0-9e38-da32b4926e77
- Result: passed
- Time: 9.7 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1938 in, 664 out), 1 embedding (268), $0.0459

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on sportsbook support work that slows queues down: withdrawal updates, KYC holds, promo rules, and bet settlement questions. It can resolve approved requests itself, guide agents on live cases, and pass sensitive or out-of-policy issues to people with an audit trail.

Riverline Sportsbook looks like a strong fit because high withdrawal volume, KYC questions, promo eligibility disputes, and big game spikes all create repeatable support load. We would connect to the account and ticketing systems you already use, answer from the player’s account, and route higher-risk cases to agents.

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
| tone alignment | 0.021 |
| input-output correlation | 0.565 |
| tone alignment, paragraph 1 | 0.056 |
| input-output correlation, paragraph 1 | 0.512 |
| tone alignment, paragraph 2 | 0.007 |
| input-output correlation, paragraph 2 | 0.610 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.821 |
| similarity to the sample, paragraph 1 | 0.746 |
| similarity to the sample, paragraph 2 | 0.544 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 3

- Run key: 2c2d1ad1-8258-496f-b4ec-872f1e70ed58
- Result: passed
- Time: 10.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1938 in, 670 out), 1 embedding (300), $0.0462

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the support work that slows sportsbook teams down: withdrawals, KYC questions, promo disputes and game-day spikes. Raphie connects to account and ticketing systems, so it can answer from the player's real account or guide an agent while they handle the case.

Riverline Sportsbook is a strong candidate because withdrawal status, KYC holds, promo eligibility and big-game demand all create repeat contacts that agents still need to control. For Riverline, we would resolve approved requests end to end, give agents the next best step on tougher tickets, and hand off sensitive cases with a full audit trail.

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
| tone alignment | 0.021 |
| input-output correlation | 0.574 |
| tone alignment, paragraph 1 | 0.053 |
| input-output correlation, paragraph 1 | 0.487 |
| tone alignment, paragraph 2 | 0.011 |
| input-output correlation, paragraph 2 | 0.610 |
| tone alignment, paragraph 3 | -0.027 |
| input-output correlation, paragraph 3 | 0.185 |
| similarity to the sample | 0.853 |
| similarity to the sample, paragraph 1 | 0.792 |
| similarity to the sample, paragraph 2 | 0.590 |
| similarity to the sample, paragraph 3 | 0.882 |

### Pass 4

- Run key: 69efefef-2467-4e2c-a5ce-07777ada10a5
- Result: passed
- Time: 15.1 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 2
- Paragraphs: 3
- Calls: 2 writing (4105 in, 1039 out), 1 embedding (256), $0.0826

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the support work that fills sportsbook queues. That includes withdrawal status, identity checks, bonus rules, bet settlement questions, and the handoffs that should stay with an agent.

Riverline Sportsbook has high withdrawal volume, KYC questions, promo eligibility disputes, and spikes around big game days, which makes it a strong candidate for support automation. Raphie would connect to your existing systems, answer approved player questions from account data, and help agents move faster. Sensitive cases would still go to people, with a clear audit trail.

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

- Draft 1: rejected
  - passed: no em dash
  - passed: no banned opener
  - passed: no fantastic
  - passed: one exclamation mark at most
  - passed: no repeated first word
  - REJECTED: no long sentence "Raphie would connect to the systems you already use, answer approved player questions from real account data, help agents move faster, and route sensitive cases to people with an audit trail.": This sentence has 31 words; the most allowed is 30.
  - passed: no salutation in the body

  ```text
  Hi Jane,
  I’m writing from Raphie because we take on the support work that fills sportsbook queues. That includes withdrawal status, identity checks, bonus rules, bet settlement questions, and the handoffs that should stay with an agent.
  
  Riverline Sportsbook has high withdrawal volume, KYC questions, promo eligibility disputes, and spikes around big game days, which makes it a strong candidate for support automation. Raphie would connect to the systems you already use, answer approved player questions from real account data, help agents move faster, and route sensitive cases to people with an audit trail.
  
  Would you be open to a 15-minute call to see whether this would be useful?
  Best,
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
- passed: C7: the company's name, or its first word, is in the body ("Riverline Sportsbook" named)
- passed: three paragraphs: introduction, the company's problems, the call to action (3 paragraphs)
- passed: C10, a hint only: the body ends with a question (ends with a question)
- passed: no salutation from the model: the body neither greets nor signs off (none)
- passed: the record is whole: every call the run made is stored under its run key (3 helper attempt(s), 2 answered writing call(s) for 2 draft(s))

| Score | Value |
| --- | --- |
| tone alignment | 0.023 |
| input-output correlation | 0.535 |
| tone alignment, paragraph 1 | 0.035 |
| input-output correlation, paragraph 1 | 0.507 |
| tone alignment, paragraph 2 | 0.019 |
| input-output correlation, paragraph 2 | 0.597 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.850 |
| similarity to the sample, paragraph 1 | 0.736 |
| similarity to the sample, paragraph 2 | 0.618 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 5

- Run key: 33f9d710-f9bd-4255-bf86-9a54eadf360d
- Result: passed
- Time: 28.5 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1938 in, 905 out), 1 embedding (294), $0.0556

The email:

```text
Hi Jane,

I'm writing from Raphie because we take on the support work that fills sportsbook queues: withdrawal chases, KYC hold-ups, bet and promo questions, and account checks. The platform can resolve approved cases itself, guide agents on the rest, and pass sensitive or unapproved issues to people with a full audit trail.

Riverline Sportsbook looks like a strong candidate for this because high withdrawal volume, KYC questions, promo eligibility disputes, and big-game spikes all create repetitive, time-sensitive contacts. We would connect to the systems your team already uses, answer from the player's real account, deflect routine tickets, and give agents the next action when a case needs judgment.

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
| tone alignment | 0.014 |
| input-output correlation | 0.582 |
| tone alignment, paragraph 1 | 0.049 |
| input-output correlation, paragraph 1 | 0.514 |
| tone alignment, paragraph 2 | 0.010 |
| input-output correlation, paragraph 2 | 0.605 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.838 |
| similarity to the sample, paragraph 1 | 0.768 |
| similarity to the sample, paragraph 2 | 0.567 |
| similarity to the sample, paragraph 3 | 0.899 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

### Pass 1

- Run key: e2eccbd6-8a60-4c4b-939a-4a1cfd264e97
- Result: passed
- Time: 24.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 1215 out), 1 embedding (425), $0.0683

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we help iGaming support teams handle payment questions, payout updates, account checks, and fraud-related cases without pushing everything to agents.

ApexPay Gaming sits in a place where small delays become tickets quickly: operators want answers, and end users want to know where money is. For a payments provider covering card, ACH, and crypto on-ramps, that mix is a strong fit for automation. Many requests follow repeatable checks, but still need accurate account context and a clear handoff when risk or compliance needs a person. We would connect to the systems your team already uses, answer approved status questions, guide agents on reviews, and log the cases that need escalation.

Would you be open to a short, informal call to see whether this could bring down queue pressure and help people get to resolution faster?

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
| tone alignment | -0.008 |
| input-output correlation | 0.572 |
| tone alignment, paragraph 1 | -0.016 |
| input-output correlation, paragraph 1 | 0.455 |
| tone alignment, paragraph 2 | -0.028 |
| input-output correlation, paragraph 2 | 0.630 |
| tone alignment, paragraph 3 | 0.014 |
| input-output correlation, paragraph 3 | 0.182 |
| similarity to the sample | 0.892 |
| similarity to the sample, paragraph 1 | 0.729 |
| similarity to the sample, paragraph 2 | 0.825 |
| similarity to the sample, paragraph 3 | 0.785 |

### Pass 2

- Run key: 20460ab2-3e34-463d-b4c8-ef2a2b393acf
- Result: passed
- Time: 11.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 688 out), 1 embedding (332), $0.0472

The email:

```text
Hi Jane,

Hope your week is going smoothly. At Raphie, we take on the support work that piles up around payments in betting and casino businesses. That can mean status checks, account-specific answers, and handoffs when a case needs an agent or a compliance trail.

ApexPay Gaming supports card, ACH, and crypto on-ramps, with a high volume of payout status and fraud review tickets from operators and end users. That mix is a strong fit for automation because many requests need fast, accurate context, while some still need careful human review. We would connect to the systems your team already uses, answer approved queries from real account data, and route sensitive cases with a clear audit trail.

Would you be open to a short, informal call to see whether this could help your team bring down wait times and reopens?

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
| input-output correlation | 0.580 |
| tone alignment, paragraph 1 | -0.015 |
| input-output correlation, paragraph 1 | 0.416 |
| tone alignment, paragraph 2 | -0.021 |
| input-output correlation, paragraph 2 | 0.637 |
| tone alignment, paragraph 3 | 0.035 |
| input-output correlation, paragraph 3 | 0.185 |
| similarity to the sample | 0.897 |
| similarity to the sample, paragraph 1 | 0.735 |
| similarity to the sample, paragraph 2 | 0.795 |
| similarity to the sample, paragraph 3 | 0.745 |

### Pass 3

- Run key: f824e54b-6586-4511-9a9a-452b5b6dd4c2
- Result: passed
- Time: 28.0 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 1198 out), 1 embedding (342), $0.0676

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on support work around betting payments: payout status checks, failed on-ramps, and fraud review questions. When a case is sensitive, it moves to a human with the context and audit trail intact.

ApexPay Gaming sits in a part of the stack where small delays quickly turn into tickets from both operators and end users. For a payments provider handling cards, ACH, and crypto, those tickets are likely to cluster around status, reversals, risk checks, and account-specific explanations. We would connect to the systems your team already uses, answer approved cases from real account data, and guide agents on the reviews that need judgment.

Would you be open to a short, informal call to see whether this could reduce repeat tickets and make resolution times feel steadier for your team?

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
| tone alignment | -0.002 |
| input-output correlation | 0.552 |
| tone alignment, paragraph 1 | -0.006 |
| input-output correlation, paragraph 1 | 0.443 |
| tone alignment, paragraph 2 | -0.028 |
| input-output correlation, paragraph 2 | 0.625 |
| tone alignment, paragraph 3 | 0.037 |
| input-output correlation, paragraph 3 | 0.176 |
| similarity to the sample | 0.884 |
| similarity to the sample, paragraph 1 | 0.743 |
| similarity to the sample, paragraph 2 | 0.796 |
| similarity to the sample, paragraph 3 | 0.817 |

### Pass 4

- Run key: 80acb0a9-ce1d-40a0-b261-ddfdee48c246
- Result: passed
- Time: 20.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 849 out), 1 embedding (270), $0.0537

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the support work that piles up around gaming payments: payout status, failed deposits, verification holds, fraud checks, and handoffs to an agent when needed.

ApexPay Gaming sits between operators, payment rails, and players, so the same issue can arrive from more than one side and need a clear audit trail. Raphie would connect to the systems behind each case, answer the simple ones from real account data, and route fraud or sensitive cases to people.

Would you be open to a quick informal chat about whether this could help your team cut queue pressure and give faster, cleaner answers?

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
| tone alignment | -0.016 |
| input-output correlation | 0.544 |
| tone alignment, paragraph 1 | -0.025 |
| input-output correlation, paragraph 1 | 0.452 |
| tone alignment, paragraph 2 | -0.040 |
| input-output correlation, paragraph 2 | 0.612 |
| tone alignment, paragraph 3 | 0.026 |
| input-output correlation, paragraph 3 | 0.207 |
| similarity to the sample | 0.887 |
| similarity to the sample, paragraph 1 | 0.709 |
| similarity to the sample, paragraph 2 | 0.808 |
| similarity to the sample, paragraph 3 | 0.751 |

### Pass 5

- Run key: fba01e7a-f6c7-464c-babd-d1a9cddaad6e
- Result: passed
- Time: 24.9 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (1970 in, 1050 out), 1 embedding (294), $0.0617

The email:

```text
Hi Jane,

I hope your week is going smoothly. Raphie helps support teams take on the payment questions that pile up around deposits, withdrawals, account checks, and fraud reviews, without leaving sensitive cases to automation.

ApexPay Gaming sits in a place where delays quickly become tickets from both operators and end users. With card, ACH, and crypto on-ramps, the same payout and review questions can be hard to answer fast and consistently. Raphie would connect to the systems behind each case, answer approved requests, guide agents on the rest, and keep a clear audit trail.

Would you be open to a short, informal chat about whether this could help your team feel a difference in response time, consistency, and queue pressure?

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
| tone alignment | -0.011 |
| input-output correlation | 0.528 |
| tone alignment, paragraph 1 | -0.016 |
| input-output correlation, paragraph 1 | 0.392 |
| tone alignment, paragraph 2 | -0.047 |
| input-output correlation, paragraph 2 | 0.626 |
| tone alignment, paragraph 3 | 0.054 |
| input-output correlation, paragraph 3 | 0.203 |
| similarity to the sample | 0.896 |
| similarity to the sample, paragraph 1 | 0.732 |
| similarity to the sample, paragraph 2 | 0.872 |
| similarity to the sample, paragraph 3 | 0.765 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 80%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.9 s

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
| tone alignment | 0.021 | 0.014 | 0.026 | 0.002 |
| input-output correlation | 0.565 | 0.535 | 0.582 | 0.039 |
| tone alignment, paragraph 1 | 0.049 | 0.035 | 0.056 | 0.008 |
| input-output correlation, paragraph 1 | 0.512 | 0.487 | 0.517 | 0.007 |
| tone alignment, paragraph 2 | 0.011 | 0.007 | 0.029 | 0.009 |
| input-output correlation, paragraph 2 | 0.608 | 0.597 | 0.610 | 0.005 |
| tone alignment, paragraph 3 | -0.020 | -0.027 | -0.020 | 0.000 |
| input-output correlation, paragraph 3 | 0.174 | 0.174 | 0.185 | 0.000 |
| similarity to the sample | 0.850 | 0.821 | 0.853 | 0.015 |
| similarity to the sample, paragraph 1 | 0.768 | 0.736 | 0.792 | 0.028 |
| similarity to the sample, paragraph 2 | 0.590 | 0.544 | 0.618 | 0.026 |
| similarity to the sample, paragraph 3 | 0.899 | 0.882 | 0.899 | 0.000 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 24.4 s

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
| tone alignment | -0.008 | -0.016 | 0.001 | 0.009 |
| input-output correlation | 0.552 | 0.528 | 0.580 | 0.028 |
| tone alignment, paragraph 1 | -0.016 | -0.025 | -0.006 | 0.002 |
| input-output correlation, paragraph 1 | 0.443 | 0.392 | 0.455 | 0.036 |
| tone alignment, paragraph 2 | -0.028 | -0.047 | -0.021 | 0.012 |
| input-output correlation, paragraph 2 | 0.626 | 0.612 | 0.637 | 0.006 |
| tone alignment, paragraph 3 | 0.035 | 0.014 | 0.054 | 0.011 |
| input-output correlation, paragraph 3 | 0.185 | 0.176 | 0.207 | 0.021 |
| similarity to the sample | 0.892 | 0.884 | 0.897 | 0.008 |
| similarity to the sample, paragraph 1 | 0.732 | 0.709 | 0.743 | 0.005 |
| similarity to the sample, paragraph 2 | 0.808 | 0.795 | 0.872 | 0.029 |
| similarity to the sample, paragraph 3 | 0.765 | 0.745 | 0.817 | 0.034 |

## Totals

- Writing calls: 11 (11 attempts)
- Embedding calls: 11
- Tokens, as the answers reported them: 21707 input and 8924 output for writing, 3865 for embedding
- Spent, at the set prices: $0.5741
