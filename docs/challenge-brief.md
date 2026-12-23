# The challenge brief, as received

Received 2026-12-23. Kept word for word, so that every requirement in `README.md` can be checked
against its source. The one omission is the temporary OpenAI key the brief supplied: a key is
never written into this repository (`AGENTS.md`, rule 8).

---

Hi Brian!

Your task is to set up a Node.js application and build a command-line interface (CLI) that
interacts with OpenAI's API to generate cold outreach emails, under strict constraints. The
hypothetical email generator will be used by Raphie to send outbound emails to potential
customers who may benefit from customer service automation, primarily in the iGaming and sports
betting ecosystem (operators, B2B suppliers, affiliates, payments, risk, data, compliance).

## Challenge Overview

### 1) Set up a Node.js application

Initialize a new Node.js project using npm init.

### 2) Build a Command-Line Interface

Create a CLI that takes input parameters (we suggest using the readline module).

The CLI should prompt for the following information:

- Recipient's name (e.g. "Alex Gould")
- Company name (e.g. "Big Bet Sports")
- A short description of the company (e.g., "A sportsbook operator with high withdrawal volume
  and frequent KYC tickets")
- A flag for tone (select from "direct" or "warm")

### 3) Integrate OpenAI SDK

Use the OpenAI SDK (openai package) to generate an email based on the following constraints:

**Context**

The email is sent from Raphie to a company that might be a good fit for customer service
automation (cold outreach).

The email must include:

- Recipient's name
- Company's name
- Commentary on why the company's space (derived from the company description) is a strong
  candidate for automation
- A clear value proposition for Raphie (automating support workflows, improving resolution time,
  deflecting repetitive tickets, helping agents)
- A suggestion to meet up / hop on a short call
- It should take into account the user's preference for tone

You may use the following temporary OpenAI Key: *(not recorded here)*

### 4) Go-to-Market Helper

You've been given a public helper endpoint that returns structured go-to-market hints based on
the company name. You should integrate this endpoint and use it when it responds successfully.

Endpoint: POST https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis

Body: JSON with a single parameter name containing the company name from the CLI.

Example:

```json
{ "name": "Big Bet Sports" }
```

Response: a structured JSON payload with go-to-market hints like:

```json
{
  "vertical": "igaming",
  "companyType": "operator",
  "operatingRegions": ["US"],
  "supportMotion": "high_volume",
  "isCryptoRelated": false,
  "kycAmlIntensity": "high",
  "confidence": 0.0
}
```

**Reliability and Confidence**

Responses are typically fast but can occasionally take several seconds.

Under moderate load the endpoint may return 503 Service Unavailable a small percentage of the
time.

The confidence field (0.0–1.0) reflects how much the endpoint knows about the company. Your
application must handle low-confidence responses differently from high-confidence ones. A
response with confidence: 0.15 should not be treated the same as one with confidence: 0.85. You
decide where to draw the line and what "differently" means. Document your reasoning in a code
comment or README.

### 5) Using the Helper Response

The helper endpoint returns structured go-to-market data about the company. Not all fields will
be equally useful for every email. Your application should use the helper response to
meaningfully tailor the email beyond what the company description alone provides.

At minimum, the email should feel like it was written by someone who understands what kind of
company the recipient works at (e.g., an operator vs. a B2B platform vs. an affiliate) and what
their support challenges likely look like. Beyond that, use your judgment about which fields add
value and which are noise.

The examples below demonstrate the kind of tailoring we expect.

### 6) Output Constraints

Raphie has a clear directive that outbound emails must not feel AI-generated. Enforce the
following:

Hard bans (must never appear):

- Em dashes (—)
- "Furthermore" or "Additionally" at the start of a sentence
- The word "fantastic"

Structural constraints:

- No more than one exclamation mark in the entire email
- No two consecutive sentences may start with the same word
- No single sentence may exceed 30 words

## Examples

### Example #1 (Operator, US, high volume)

**Input**

- Recipient's name: Jane Doe
- Company name: Riverline Sportsbook
- Description: A sportsbook operator with high withdrawal volume, KYC questions, promo
  eligibility disputes, and periodic support spikes on big game days
- Tone: direct

**Output Email**

> Hi Jane,
>
> I'm reaching out from Raphie. We help support teams automate high-volume workflows like
> verification, withdrawals, promo eligibility, and account access, while keeping clean handoffs
> to human agents when a case needs review.
>
> Given Riverline's customer-facing volume and the operational complexity that comes with US
> requirements, small reductions in handle time and repeat tickets can translate into a
> meaningful impact on cost and customer experience. Raphie focuses on fast containment for
> common questions, consistent policy aware replies, and escalation paths that preserve
> auditability for sensitive cases.
>
> Would you be open to a quick 15-minute call next week to see if this could be useful?
>
> Best,
> Raphie

### Example #2 (Payments supplier, crypto-related, mixed motion)

**Input**

- Recipient's name: Jane Doe
- Company name: ApexPay Gaming
- Description: A payments provider for iGaming operators that supports card, ACH, and crypto
  on-ramps, and handles a high volume of payout status and fraud review tickets from operators
  and end users
- Tone: warm

**Output Email**

> Hi Jane,
>
> Hope you're doing well. I'm reaching out from Raphie because we work with support teams in
> fast-moving, compliance-heavy environments where payouts, fraud reviews, and identity workflows
> create a steady stream of time-sensitive tickets.
>
> From the outside, ApexPay Gaming looks like the kind of business where support demand comes
> from multiple sides: operators needing fast answers, and players asking about payout status,
> settlement timing, or wallet-related issues. Raphie helps automate repetitive workflows, guide
> agents with suggested replies, and keep approvals and escalation paths in place for higher-risk
> cases so teams can move quickly without losing control of the process.
>
> Would you be open to a short conversation to see whether this could help reduce ticket volume
> and improve response times?
>
> Warm regards,
> Raphie

## Completion Instructions

**Coding Assistance.** You are encouraged to use coding assistants like Cursor, Codex, Claude
Code if you think useful.

**Expected Timeline.** This task is designed to take around 2-3 hours. Do not worry if you are
unable to complete everything you want in that time. Note down any ideas that you have for what
you'd do with more time.

**What We're Looking For**

- Clean and well-organized code.
- Thoughtful prompt design and dynamic conditioning based on the description and helper response.

**Submission.** Please share your code on GitHub and tag `@agould65` by 10pm ET today. I will
reach out following submission to schedule a time to talk through it with you.

Good luck, and we're excited to see your work. Feel free to send emails at any time throughout
the day and we will endeavor to provide guidance.
