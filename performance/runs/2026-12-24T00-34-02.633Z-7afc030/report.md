# Smoke suite run 2026-12-24T00-34-02.633Z

|  |  |
| --- | --- |
| Started | 2026-12-24T00:34:02.633Z |
| Finished | 2026-12-24T00:36:43.069Z |
| Commit | 7afc030e603faff80a0d712c7b0f2264fd6d3822 |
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

- Run key: 72e01764-dc14-4a23-8b20-29cf1f441fef
- Result: passed
- Time: 22.6 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3451 in, 649 out), 1 embedding (319), $0.0605

The email:

```text
Hi Jane,

I'm writing from Raphie because we help sportsbooks take repetitive player contacts out of the queue. That includes withdrawal status, KYC questions, promo eligibility and the routine follow-ups that build up around big game days.

Riverline Sportsbook looks like a strong fit because high withdrawal volume, KYC questions, promo eligibility disputes, and game-day spikes all create repeat contacts. Raphie would resolve approved player requests from account data, guide agents on the rest, and hand off sensitive KYC or complaint cases with a full audit trail.

Would you be open to a 15 minute call to see whether this support cover would be useful?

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
| tone alignment | 0.027 |
| input-output correlation | 0.575 |
| tone alignment, paragraph 1 | 0.042 |
| input-output correlation, paragraph 1 | 0.541 |
| tone alignment, paragraph 2 | 0.028 |
| input-output correlation, paragraph 2 | 0.626 |
| tone alignment, paragraph 3 | -0.001 |
| input-output correlation, paragraph 3 | 0.213 |
| similarity to the sample | 0.843 |
| similarity to the sample, paragraph 1 | 0.745 |
| similarity to the sample, paragraph 2 | 0.614 |
| similarity to the sample, paragraph 3 | 0.785 |

### Pass 2

- Run key: b58733a1-dc63-4970-97e1-dafa92f89041
- Result: passed
- Time: 23.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3451 in, 853 out), 1 embedding (308), $0.0686

The email:

```text
Hi Jane,

I’m writing from Raphie because we automate the sportsbook support work that slows down queues. That means withdrawals, KYC questions, promo eligibility, bet settlement, and game day spikes, with clean handoffs when a person should take over.

Riverline Sportsbook looks like a strong candidate because high payout volume and verification questions create repeat contacts, while promos add policy edge cases. Raphie would answer approved player requests from the real account record, explain promo rules consistently, and give agents suggested replies when cases need review. For withdrawals held by KYC or AML, upset customers, and anything outside policy, it hands off with context and an audit trail.

Would you be open to a 15-minute call to decide whether this would be of use?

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
| tone alignment | 0.031 |
| input-output correlation | 0.551 |
| tone alignment, paragraph 1 | 0.041 |
| input-output correlation, paragraph 1 | 0.511 |
| tone alignment, paragraph 2 | 0.025 |
| input-output correlation, paragraph 2 | 0.609 |
| tone alignment, paragraph 3 | -0.012 |
| input-output correlation, paragraph 3 | 0.189 |
| similarity to the sample | 0.838 |
| similarity to the sample, paragraph 1 | 0.759 |
| similarity to the sample, paragraph 2 | 0.612 |
| similarity to the sample, paragraph 3 | 0.863 |

### Pass 3

- Run key: 70e5a932-54c3-4a3a-b5de-f25bc82706c1
- Result: passed
- Time: 10.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3451 in, 657 out), 1 embedding (270), $0.0608

The email:

```text
Hi Jane,

I’m with Raphie, and I’m writing because we take on the support work that builds up around withdrawals, KYC and game-day spikes. We resolve approved requests end to end, guide agents on the rest, and hand sensitive cases to people with the context attached.

Riverline Sportsbook has the mix that makes support automation useful: high withdrawal volume, KYC questions, promo eligibility disputes and big game-day spikes. Raphie would answer account-based status questions from your systems, apply your promo rules, shorten agent handle time, and keep audit trails for escalations.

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
| input-output correlation | 0.521 |
| tone alignment, paragraph 1 | 0.036 |
| input-output correlation, paragraph 1 | 0.444 |
| tone alignment, paragraph 2 | 0.021 |
| input-output correlation, paragraph 2 | 0.580 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.849 |
| similarity to the sample, paragraph 1 | 0.730 |
| similarity to the sample, paragraph 2 | 0.633 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 4

- Run key: f2da321c-ab38-4268-81c0-c1f53d74ce43
- Result: passed
- Time: 10.8 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3451 in, 690 out), 1 embedding (318), $0.0621

The email:

```text
Hi Jane,

I’m writing from Raphie because we help sportsbooks automate the support work that builds up around withdrawals, KYC, promotions and game-day spikes. It can answer a player from their account context, guide an agent during a case, or hand sensitive issues to a specialist human. That keeps routine contacts moving without losing the audit trail a regulated operator needs.

Riverline Sportsbook has the kind of queue where automation usually fits well: high volume, repeat questions, and rules that agents must apply consistently. Raphie would check the player’s real account and policy, answer what can be answered, and pass exceptions to a person with context. On big game days, it would deflect repeat questions and help agents keep handle time down when contacts spike.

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
| tone alignment | 0.025 |
| input-output correlation | 0.557 |
| tone alignment, paragraph 1 | 0.041 |
| input-output correlation, paragraph 1 | 0.552 |
| tone alignment, paragraph 2 | 0.005 |
| input-output correlation, paragraph 2 | 0.504 |
| tone alignment, paragraph 3 | -0.020 |
| input-output correlation, paragraph 3 | 0.174 |
| similarity to the sample | 0.839 |
| similarity to the sample, paragraph 1 | 0.791 |
| similarity to the sample, paragraph 2 | 0.670 |
| similarity to the sample, paragraph 3 | 0.899 |

### Pass 5

- Run key: a372fce6-f98c-4172-bdee-b873f09fd95c
- Result: passed
- Time: 10.2 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3451 in, 669 out), 1 embedding (298), $0.0613

The email:

```text
Hi Jane,

I’m writing from Raphie because we take on the sportsbook support work that tends to slow queues down: withdrawal updates, KYC questions, promo eligibility, and bet settlement questions. We connect to account and ticketing systems, resolve approved cases, and hand sensitive ones to agents with context.

Riverline Sportsbook is a strong candidate for automation because those issues are repetitive, account-specific, and spike hardest when game-day volume is least forgiving. Raphie would answer from the player’s real account, guide agents with policy-aware replies, and keep clean handoffs and audit trails for KYC, promos, and payout holds.

Would you be open to a 15-minute call to see whether this support automation would be of use?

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
| tone alignment | 0.029 |
| input-output correlation | 0.512 |
| tone alignment, paragraph 1 | 0.050 |
| input-output correlation, paragraph 1 | 0.524 |
| tone alignment, paragraph 2 | 0.022 |
| input-output correlation, paragraph 2 | 0.570 |
| tone alignment, paragraph 3 | -0.004 |
| input-output correlation, paragraph 3 | 0.208 |
| similarity to the sample | 0.845 |
| similarity to the sample, paragraph 1 | 0.762 |
| similarity to the sample, paragraph 2 | 0.647 |
| similarity to the sample, paragraph 3 | 0.757 |

## brief-payments

The brief's second example (C32), compared with its output email.

Inputs: Jane Doe; ApexPay Gaming; "A payments provider for iGaming operators that supports card, ACH, and crypto on-ramps, and handles a high volume of payout status and fraud review tickets from operators and end users"; warm.

### Pass 1

- Run key: fc7a605d-e121-4558-9adf-9a4f48369f37
- Result: passed
- Time: 24.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 681 out), 1 embedding (395), $0.0621

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the payment support work that fills queues around payout status, failed deposits, fraud checks, and on-ramp questions. When a case needs care, we hand it to a person with the context kept intact.

ApexPay Gaming looks like a strong candidate for automation because card, ACH, and crypto payment support creates repeat contacts from both operators and end users. For the routine cases, we would answer from the systems your team already uses and keep replies inside approved policy. Sensitive fraud reviews, chargebacks, or unclear payout holds would stay with agents, with a clear audit trail.

Would you be open to a short, informal call to see whether this could ease response times, backlog, and repeat contacts for your team?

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
| tone alignment | -0.005 |
| input-output correlation | 0.548 |
| tone alignment, paragraph 1 | -0.016 |
| input-output correlation, paragraph 1 | 0.408 |
| tone alignment, paragraph 2 | -0.026 |
| input-output correlation, paragraph 2 | 0.617 |
| tone alignment, paragraph 3 | 0.030 |
| input-output correlation, paragraph 3 | 0.208 |
| similarity to the sample | 0.879 |
| similarity to the sample, paragraph 1 | 0.725 |
| similarity to the sample, paragraph 2 | 0.809 |
| similarity to the sample, paragraph 3 | 0.769 |

### Pass 2

- Run key: 599f35ac-ce3b-43f2-b527-fef9b73d08d6
- Result: passed
- Time: 14.8 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1231 out), 1 embedding (384), $0.0841

The email:

```text
Hi Jane,

I hope your week is going smoothly. I’m writing from Raphie, where we help betting and gaming support teams handle the cases that pile up around payments, verification, and fraud review. That can mean answering payout status questions from an account, guiding an agent through a sensitive hold, or handing off anything that needs a person.

ApexPay Gaming sits in a busy part of the chain: operators need answers they can pass on, and end users want to know where their money is. With card, ACH, and crypto on-ramp flows, the same queue likely mixes simple status checks with chargebacks, fraud reviews, and cases where wording matters. Raphie would connect to the systems your team already uses, resolve approved routine requests, and give agents policy-aware help on the ones that need review.

Would you be open to a short, informal call to see whether this could ease response times, backlog, and repeat contacts for the team?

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
| tone alignment | -0.015 |
| input-output correlation | 0.549 |
| tone alignment, paragraph 1 | -0.027 |
| input-output correlation, paragraph 1 | 0.440 |
| tone alignment, paragraph 2 | -0.036 |
| input-output correlation, paragraph 2 | 0.613 |
| tone alignment, paragraph 3 | 0.029 |
| input-output correlation, paragraph 3 | 0.211 |
| similarity to the sample | 0.893 |
| similarity to the sample, paragraph 1 | 0.738 |
| similarity to the sample, paragraph 2 | 0.851 |
| similarity to the sample, paragraph 3 | 0.781 |

### Pass 3

- Run key: c9714858-f380-4b8c-894b-2c785c3e8345
- Result: passed
- Time: 17.4 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1226 out), 1 embedding (374), $0.0839

The email:

```text
Hi Jane,

I hope your week is going smoothly. At Raphie, we take on the support work around payouts, payment failures, fraud checks and account reviews, where the answer depends on the customer’s actual status. Simple status questions can be resolved directly, while risk or compliance cases are handed to an agent with the context attached.

For ApexPay Gaming, support probably comes from both operators and end users. Operators ask about card, ACH and on-ramp flows, while customers ask where money is or why a review is still open. That kind of queue is a strong fit for automation because many tickets are repetitive, but the sensitive ones still need care. We would connect to the systems your team already uses, give clear status answers, suggest agent replies, and keep an audit trail when a case moves to a person.

Would you be open to an informal chat about whether this could cut repeat tickets and help response times feel steadier?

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
| tone alignment | -0.020 |
| input-output correlation | 0.528 |
| tone alignment, paragraph 1 | -0.038 |
| input-output correlation, paragraph 1 | 0.406 |
| tone alignment, paragraph 2 | -0.028 |
| input-output correlation, paragraph 2 | 0.559 |
| tone alignment, paragraph 3 | 0.018 |
| input-output correlation, paragraph 3 | 0.180 |
| similarity to the sample | 0.885 |
| similarity to the sample, paragraph 1 | 0.740 |
| similarity to the sample, paragraph 2 | 0.820 |
| similarity to the sample, paragraph 3 | 0.825 |

### Pass 4

- Run key: 50cca475-f8aa-4fb1-9981-be02b20a2ff4
- Result: passed
- Time: 15.8 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 1179 out), 1 embedding (280), $0.082

The email:

```text
Hi Jane,

Hope the week is treating you well. I’m reaching out from Raphie because we take on the support work that builds up around iGaming payments: payout status, failed deposits, chargebacks, fraud reviews and on-ramp questions.

ApexPay Gaming sits in a place where both operators and end users need quick, careful answers, especially when money is held while a review runs. In that setting, Raphie would give clear status, pull the right context into the ticket, and hand fraud-sensitive cases to a person. The audit trail stays intact.

Would you be open to a short, informal call about whether this could ease response times, backlog and repeat contacts for your team?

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
| input-output correlation | 0.549 |
| tone alignment, paragraph 1 | -0.010 |
| input-output correlation, paragraph 1 | 0.490 |
| tone alignment, paragraph 2 | -0.047 |
| input-output correlation, paragraph 2 | 0.606 |
| tone alignment, paragraph 3 | 0.031 |
| input-output correlation, paragraph 3 | 0.222 |
| similarity to the sample | 0.893 |
| similarity to the sample, paragraph 1 | 0.731 |
| similarity to the sample, paragraph 2 | 0.812 |
| similarity to the sample, paragraph 3 | 0.778 |

### Pass 5

- Run key: 189341be-2477-4d3b-9209-c70e3bca564b
- Result: passed
- Time: 10.5 s
- Helper: gave nothing (No usable answer after 3 attempt(s): answered, unavailable.); treatment no_hints
- Drafts: 1
- Paragraphs: 3
- Calls: 1 writing (3483 in, 649 out), 1 embedding (258), $0.0608

The email:

```text
Hi Jane,

Payment support has a way of piling up even when the underlying issue is simple. Raphie takes on payout status, failed deposits, card, ACH and on-ramp questions, and hands fraud reviews or upset customers to people with context attached.

ApexPay Gaming sits between operators, payment rails and players, so its queue is a strong fit for support automation. Raphie would connect to the systems your team already uses, answer routine status questions from real records, and help agents handle reviews that need judgment.

Would you be open to a short, informal call about whether this could help with response times, backlog and repeat contacts?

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
| tone alignment | -0.020 |
| input-output correlation | 0.518 |
| tone alignment, paragraph 1 | -0.038 |
| input-output correlation, paragraph 1 | 0.492 |
| tone alignment, paragraph 2 | -0.023 |
| input-output correlation, paragraph 2 | 0.574 |
| tone alignment, paragraph 3 | 0.016 |
| input-output correlation, paragraph 3 | 0.227 |
| similarity to the sample | 0.862 |
| similarity to the sample, paragraph 1 | 0.573 |
| similarity to the sample, paragraph 2 | 0.865 |
| similarity to the sample, paragraph 3 | 0.788 |

## Figures per case

### brief-operator

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 10.8 s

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
| tone alignment | 0.027 | 0.024 | 0.031 | 0.004 |
| input-output correlation | 0.551 | 0.512 | 0.575 | 0.036 |
| tone alignment, paragraph 1 | 0.041 | 0.036 | 0.050 | 0.001 |
| input-output correlation, paragraph 1 | 0.524 | 0.444 | 0.552 | 0.029 |
| tone alignment, paragraph 2 | 0.022 | 0.005 | 0.028 | 0.004 |
| input-output correlation, paragraph 2 | 0.580 | 0.504 | 0.626 | 0.040 |
| tone alignment, paragraph 3 | -0.012 | -0.020 | -0.001 | 0.016 |
| input-output correlation, paragraph 3 | 0.189 | 0.174 | 0.213 | 0.033 |
| similarity to the sample | 0.843 | 0.838 | 0.849 | 0.006 |
| similarity to the sample, paragraph 1 | 0.759 | 0.730 | 0.791 | 0.017 |
| similarity to the sample, paragraph 2 | 0.633 | 0.612 | 0.670 | 0.033 |
| similarity to the sample, paragraph 3 | 0.863 | 0.757 | 0.899 | 0.113 |

### brief-payments

- Passes: 5
- Passes that produced an email: 100%
- Passes whose first draft passed the guards: 100%
- Passes with three paragraphs: 100%
- Passes that passed every check: 100%
- Median time of a pass: 15.8 s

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
| tone alignment | -0.015 | -0.020 | -0.005 | 0.012 |
| input-output correlation | 0.548 | 0.518 | 0.549 | 0.021 |
| tone alignment, paragraph 1 | -0.027 | -0.038 | -0.010 | 0.022 |
| input-output correlation, paragraph 1 | 0.440 | 0.406 | 0.492 | 0.082 |
| tone alignment, paragraph 2 | -0.028 | -0.047 | -0.023 | 0.011 |
| input-output correlation, paragraph 2 | 0.606 | 0.559 | 0.617 | 0.039 |
| tone alignment, paragraph 3 | 0.029 | 0.016 | 0.031 | 0.012 |
| input-output correlation, paragraph 3 | 0.211 | 0.180 | 0.227 | 0.014 |
| similarity to the sample | 0.885 | 0.862 | 0.893 | 0.014 |
| similarity to the sample, paragraph 1 | 0.731 | 0.573 | 0.740 | 0.013 |
| similarity to the sample, paragraph 2 | 0.820 | 0.809 | 0.865 | 0.039 |
| similarity to the sample, paragraph 3 | 0.781 | 0.769 | 0.825 | 0.010 |

## Totals

- Writing calls: 10 (10 attempts)
- Embedding calls: 11
- Tokens, as the answers reported them: 34670 input and 8484 output for writing, 3977 for embedding
- Spent, at the set prices: $0.6861
