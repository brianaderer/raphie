# Sports betting and iGaming support: the sources behind the prompt's industry knowledge

Compiled 2026-12-23. Every page cited here was opened with a fetch tool and read. Where a page refused the fetch (HTTP 403, 404 or 429), it is listed in section 6 and **not** cited. Quotes are under 25 words; "paraphrase" marks a close restatement of what the page says. Numbers are here for our own understanding only. The email tool must not quote them.

Status key: **SUPPORTED** (a source says it), **PARTLY SUPPORTED** (part of it is sourced; says which part), **CONTRADICTED**, **NOT FOUND**.

Source numbers [n] refer to the list in section 5.

This is the research behind the industry part of `src/agent/prompts/background.md`. The prompt states nothing about the industry that is not marked SUPPORTED or PARTLY SUPPORTED here.

---

## 1. Findings by section

### A. What players contact operator support about

| # | Statement | Status | Evidence |
|---|---|---|---|
| A1 | Withdrawals (delays, payouts held back) are the top or near-top complaint subject. | **SUPPORTED** (Great Britain) | UKGC, 17 Jul 2023: "problems with withdrawals from accounts remain the number one topic raised by consumers" [1]. UKGC, 18 Jul 2024: about 2,000 complaints a year about withdrawal delays, still the top complaint subject (paraphrase) [7]. eCOGRA 2019-20: Deposits & Withdrawals was its largest category, 32.6% of disputes [4]. NJ DGE took action after a high volume of withdrawal complaints (seen only in a search result; the LSR page refused the fetch, so not cited). |
| A2 | Withdrawal delays usually come from identity, source-of-funds or wealth checks made at the point of withdrawal. | **SUPPORTED** | eCOGRA's main issue in this category was "withdrawals being delayed due to requests for source of funds / wealth evidence" [4]. UKGC gives legitimate causes too: expired debit card, bank processing, checks the operator must run [1]. |
| A3 | Regulators say identity checks belong before play, not at withdrawal. | **SUPPORTED** (GB) | LCCP 17.1.1: a withdrawal request "must not result in a requirement for additional information to be supplied as a condition of withdrawal" when the information could have been asked for earlier [9]. UKGC blog: source of funds should be gathered during the relationship; without regulatory concerns there is "no valid reason to delay the payout" [7]. |
| A4 | Bet settlement disputes (how a bet was graded) are a leading dispute type at betting ADR. | **SUPPORTED** (GB, 2019-20 data) | IBAS 2019-20: "Disputed Settlement Criteria / Bet Instructions" was the largest category, 1,048 disputes (23.4%), "the main dispute type over the last 3 years" [2]. UKGC consumer survey: incorrect bet settlement was 15% of reasons for complaining [3]. |
| A5 | Identity and verification is a large and growing dispute area. | **SUPPORTED** (GB, 2019-20) | IBAS: Customer Identity 21.1% of disputes, "a growing area of complaint" [2]. eCOGRA: ID Verification 8.5% [4]. |
| A6 | Bonus and promotion terms cause disputes, especially maximum-bet rules. | **SUPPORTED** | eCOGRA bonus disputes "generally relate to bonus specific rules and in particular the maximum bet" (16.6% in 2019-20, 39.0% in 2017-18) [4]. IBAS: Bonus or Promotional Offer Terms 8.2% [2]. UKGC survey: misleading promotions/adverts was the top reason, 16% [3]. |
| A7 | Account lockouts and closures are a common contact reason. | **SUPPORTED** | eCOGRA: Locked Accounts 14.0% in 2019-20 [4]. UKGC: across ADR, Resolver and Contact Centre data, "non-payment of winnings, account closures, and misleading promotions" were the main complaint areas [3]. |
| A8 | Responsible gambling and self-exclusion cause disputes. | **SUPPORTED** | IBAS: Social Responsibility / Self-Exclusion 16.8% [2]. eCOGRA: Responsible Gambling 19.3% [4]. |
| A9 | Price (odds) disputes and voided bets for obvious errors. | **SUPPORTED** | IBAS: Price Dispute 7.6% [2]. Voids for "obvious errors" in Ohio, more than $77m over 13 months (news report) [49]. AGCO lists voided or cancelled bets among disputes to take to the operator first (paraphrase) [25]. |
| A10 | Account limits and stake restrictions on winning bettors. | **SUPPORTED** (GB) | UKGC, 23 Jul 2025: 4.31% of about 14.9m active accounts at major operators were restricted. A cap on the maximum stake (the "stake factor") was the most common restriction, at 62.17% of restricted accounts [15]. |
| A11 | Geolocation failures are a routine support topic (US). | **SUPPORTED** (operator help centre) | theScore Bet help: remote desktop, VPN/proxy, Zoom and blocked browser permissions cause location checks to fail (paraphrase) [37]. Caesars: "You must be physically located in jurisdiction borders to play for real money" [34]. |
| A12 | Deposits failing (card declines). | **PARTLY SUPPORTED** | A processor blog says "Many banks block gambling transactions at the card level by default" (MCC 7995) [56]. This is vendor marketing. No regulator or ADR data counts declined deposits as a contact reason. |
| A13 | Parlay legs and voids within parlays. | **SUPPORTED** (rulebook) | Fanatics: "Where one or more legs of a parlay is void for any reason, the bet will be settled using the remaining selections" [32]. No complaint-share data. |
| A14 | Cash-out problems. | **PARTLY SUPPORTED** | Fanatics: Cash Out availability is not guaranteed, and the bet stands if Cash Out does not go through (paraphrase) [32]. No complaint data on cash-out found. |
| A15 | Contact types that spike are "where's my bet" and "how do I withdraw". | **PARTLY SUPPORTED** (vendor) | Zendesk blog names these as examples [53]. Vendor marketing, weaker evidence. |
| A16 | Rank order of contact reasons across the whole industry. | **NOT FOUND** | No current, public, multi-operator breakdown of contact reasons (as opposed to complaints or ADR disputes) was found. Complaint data comes mainly from GB and is from 2019-20 to 2024. The UKGC FOI pages that might hold category counts declined or gave none [checked: UKGC complaints-data FOI, complaints-about-gambling-operators FOI]. |

Note on what the data measures: ADR and regulator figures count **escalated complaints**, not everyday support contacts. The mix of routine tickets may differ.

### B. When volume peaks

| # | Statement | Status | Evidence |
|---|---|---|---|
| B1 | Activity peaks around the Super Bowl, peaking just before kickoff. | **SUPPORTED** (vendor-reported) | GeoComply, Feb 2024: Super Bowl weekend location checks up 22.3% year on year. Peak of 14.75 thousand transactions per second, "the highest TPS ever recorded on GeoComply's systems", minutes before kickoff. 1.77m new accounts in the two weeks before [52]. |
| B2 | The NFL season drives account growth. | **SUPPORTED** (vendor-reported) | GeoComply: 13.7m new accounts since the start of the 2023/24 NFL season [52]. |
| B3 | March Madness is a major betting event. | **SUPPORTED** | AGA estimate, reported by Gambling Insider (13 Mar 2025): $3.1bn legal handle on March Madness 2025 [42]. This is an estimate of amount wagered, not support volume. |
| B4 | Big race meetings (Cheltenham, Grand National, Kentucky Derby) are peaks. | **SUPPORTED** | Racing Post, 13 Mar 2023: the Grand National was the top betting race of 2022 on Entain's list. Coral called Cheltenham "the biggest, most important week of the year for bookmakers" [40]. Kentucky Derby 2025: record $349m all-sources handle for the Derby day card [41]. |
| B5 | Major football tournaments are peaks. | **NOT FOUND** (no page read) | Search results pointed to World Cup 2022 records (ANJ France, OpenBet), but the pages refused the fetch. Not cited. |
| B6 | Support volume (as opposed to betting volume) follows the sporting calendar. | **PARTLY SUPPORTED** (vendor only) | Zendesk ties support peaks to major sporting events, launches and promotions [53]. Sierra reports 7 to 10 times normal hourly volume before NFL kickoffs, but for a sports **streaming** client (FOX One), not a sportsbook [55]. No independent source measures sportsbook support volume against the calendar. Support peaks following betting peaks is a reasonable inference, not a sourced fact. |
| B7 | Live (in-play) betting is a large share of betting. | **SUPPORTED** (vendor analysis), with a regional catch | Optimove, Jan 2025: about 54% of bet amounts placed live across 3.79m bettors in the US, UK, Greece, Italy and Spain. The range was 70% in Greece to **34% in the UK** [58]. |
| B8 | In-play betting creates time pressure. | **SUPPORTED** (rulebook) | Fanatics: "bets made in-play may be subjected to a delay", and a bet may be declined if odds change during the delay [32]. Sportradar's void reasons include incorrect odds and incorrect live statistics, each voided "for a specific time frame" (paraphrase) [57]. |

### C. Regulation that shapes support work

| # | Statement | Status | Evidence |
|---|---|---|---|
| C1 | GB: identity (name, address, date of birth) must be verified before the customer gambles. | **SUPPORTED** | LCCP 17.1.1: information "must include, but is not restricted to, the customer's name, address and date of birth" [9]. |
| C2 | AML: source of funds and source of wealth checks; Suspicious Activity Reports (SARs). | **SUPPORTED** | UKGC AML glossary: source of funds is "Where the funds, money or cash to finance the transaction come from"; source of wealth is "The origin of a person's overall body of wealth" [16]. EDD (enhanced due diligence) applies to PEPs and high-risk cases [17]. Where laundering is suspected, the operator files a SAR and needs NCA consent before moving funds; tipping-off rules limit what the customer is told [7]. US: FinCEN requires casinos to have "procedures for detecting and reporting suspicious transactions" (2008 guidance; does not address online wagering) [31]. |
| C3 | Customers must be told why a withdrawal is delayed, except where tipping-off rules apply. | **SUPPORTED** (GB) | UKGC blog 2024 (paraphrase) [7]. |
| C4 | Reverse withdrawals (letting a player cancel a pending withdrawal) are banned in GB. | **SUPPORTED** | UKGC RTS 14B: "Consumers must not be given the option to cancel their withdrawal request", in force 31 Oct 2021 [6]. |
| C5 | Reverse withdrawals still exist in some US states. | **SUPPORTED** | SI Sportsbook (Michigan) help: "The 'Reverse Withdrawal' tab is only available when pending withdrawals are in process" [38]. NJ's 2021 bulletin barring operators from encouraging reversals was found in a search, but its PDF could not be read. Not cited. |
| C6 | Self-exclusion: GAMSTOP is mandatory for GB online operators. | **SUPPORTED** | UKGC, 14 Jan 2020: "all online gambling operators must participate in the multi-operator self-exclusion scheme GAMSTOP", by 31 Mar 2020 [10]. |
| C7 | US self-exclusion is state by state. | **SUPPORTED** (NJ example) | NJ DGE: online self-exclusion for one or five years, covering "all Internet Gaming and Sports Wagering activities"; lifetime only in person [30]. No single national US list was confirmed (a voluntary national program appeared in search only). |
| C8 | US geolocation: bettors must be inside state lines, checked throughout the session. | **SUPPORTED** | Michigan R 432.731: the system must "reasonably detect the physical location" and "dynamically monitor" the user's location [26]. |
| C9 | Complaint handling: GB has an 8-week limit, then ADR. | **SUPPORTED** | UKGC: the whole process, including internal escalation, "takes no longer than eight weeks"; the final letter must explain how to go to an ADR body [5]. |
| C10 | US complaint handling: written replies within about 10 days, records kept, regulator told. | **SUPPORTED** (per state) | Michigan R 432.741: respond "within 10 calendar days"; "promptly notify the board" of unresolved account or settlement complaints; keep records "for a minimum of 5 years" [27]. Ohio 3775-16-21: "written response to the patron within ten business days" [28]. Ontario: the operator first; the operator's decision "can take up to 90 days" [25]. |
| C11 | Record-keeping and audit trails are expected. | **SUPPORTED** | Michigan: 5-year complaint records [27]. UKGC high-value customer rules: operators keep full audit trails of VIP reward schemes (paraphrase) [22]. |
| C12 | GB financial risk checks. | **SUPPORTED** | LCCP 3.4.4: a financial vulnerability check when "deposits minus withdrawals exceeds £150 in a rolling 30-day period" (from 28 Feb 2025; £500 before) [21]. |
| C13 | GB wagering requirements are capped at 10x from 19 Jan 2026; mixed-product offers are banned. | **SUPPORTED** | UKGC, 26 Mar 2025 (updated 24 Jul 2025) [14]. |
| C14 | GB credit cards are banned for gambling. | **SUPPORTED** | From 14 Apr 2020, covering "all online and offline gambling products" except non-remote lotteries [11]. |
| C15 | US "free bet" or "risk-free" wording is restricted. | **SUPPORTED** (Ohio) | Ohio 3775-16-09: promotions described as "free or risk-free" must not make the patron risk their own money (paraphrase); terms must be "clear and unambiguous" [29]. Operators now say "Bonus Bets" (Caesars) [36]. |
| C16 | Operators answer for their affiliates. | **SUPPORTED** (GB) | UKGC: the Commission and the ICO see operators as "primarily responsible for any breaches" by affiliates in direct marketing [13]. |
| C17 | Voiding bets for obvious errors needs regulator approval in some US states. | **SUPPORTED** | IMGL Magazine, Apr 2024: Connecticut denied DraftKings' void request; Massachusetts allowed a partial void and required payment of three times the stake [50]. WCPO: Ohio generally lets sportsbooks decide voids themselves [49]. |

### D. Support load at each supplier type

Evidence here is thinner, as expected. Most of it is incidents and vendor material.

| # | Statement | Status | Evidence |
|---|---|---|---|
| D1 | PAM (player account management) platforms sit at the centre: registration, identity, payments, wallet, compliance. | **SUPPORTED** (trade press summarising vendor research) | Gambling Insider / SCCG, Nov 2024: PAMs are the "technological backbone" handling registration, identity verification, payments, game access, loyalty and compliance (paraphrase) [43]. |
| D2 | Operators, not players, are the main customers who contact PAM and game suppliers' support. | **NOT FOUND** | Logical, but no source read says so. |
| D3 | Payments: gambling card transactions (MCC 7995) are often declined by the card issuer. | **PARTLY SUPPORTED** (vendor) | Finix, Jul 2026: "Many banks block gambling transactions at the card level by default" [56]. No issuer or network source was read. |
| D4 | Payments: chargebacks and "friendly fraud". | **SUPPORTED** (trade press, dated) | Gambling Insider (updated 2016): a player bets with a card, then claims the charges were unauthorised; operators detect this "only after they happen" (paraphrase) [44]. |
| D5 | Payout timing depends on the payment method and the bank once the operator approves. | **SUPPORTED** (operator) | Caesars NJ: "may occasionally request additional documentation before approving a withdrawal"; debit card "many transactions post within an hour"; ACH "one to two business days" [35]. |
| D6 | Crypto on-ramps matter. | **PARTLY SUPPORTED**, and regional | **Regulated US and GB markets largely do not take crypto directly.** DraftKings planned crypto-to-cash funding in four states (IL, KY, VT, NH) and "still won't allow direct cryptocurrency betting" [45]. UKGC calls crypto a payment risk and wants AML evidence before licensing [12]. Crypto on-ramps are mainly a feature of offshore or crypto-native operators. That last point came from search results only; no page read confirmed it. |
| D7 | KYC/risk vendors' load: verification failures and document checks. | **PARTLY SUPPORTED** | The player-side load is well sourced (A5, C1; Caesars asks for "two (2) pieces of additional documentation" when ID can't be validated [34]). No source describes the vendor's own support load. |
| D8 | Affiliates: tracking, commission, ad compliance. | **PARTLY SUPPORTED** | Ad compliance burden: C16 [13]. Tracking and commission disputes: **NOT FOUND** in any page read. |
| D9 | Odds and data suppliers: feed errors cause voids and disputes. | **SUPPORTED** (incidents) | Barstool/Penn, Sep 2023: odds provider Swish Analytics had a "technical malfunction" that left lines open in-game and bets "graded as wins"; regulators allowed voids [47]. DraftKings, Jan 2023: a "manual trader error by Sportcast" led to about $318k in voided winnings [48]. Sportradar's feed carries standard void reasons, including INCORRECT_ODDS and INCORRECT_STATISTICS [57]. |
| D10 | Feed latency matters for in-play. | **NOT FOUND** (no page read) | The NBA and SBC pages on latency appeared in search but were not read (SBC refused the fetch). |

### E. Vocabulary

Full table in section 4. Main findings:
- **"Palpable error"** is older UK and offshore wording. US house rules and regulators now say **"obvious error"**: Fanatics [32], Ohio law as reported [49], IMGL [50]. The UKGC says "a clear and obvious error in the odds offered" [8]. No page read used "palpable error" (NPR's 2018 FanDuel article would have; it timed out).
- **Accumulator/acca** is UK usage; **parlay** is US [39]. **Bet builder** is the UK and European name for what the US calls a same-game parlay [39][51].
- **Safer gambling** is the GB regulator's phrase [20]. **Responsible gaming** is the US phrase (NJ DGE "Responsible Gaming" reports in search results; AGA guide in search only). "Responsible gambling" appears in eCOGRA's categories [4].
- **Settlement** is the general term [32]. **Grading** ("graded as wins") is US usage [47].
- **Bonus bets** is the current US name for what were once called free bets [36][29]. **Free bet** is still used in the UK [14].
- **Containment** and **deflection** are different metrics [59][63].
- **Policy-aware** is **not** a standard support-industry term. It turns up only in a few vendor blogs and research papers seen in search results, none read. Use plainer words ("replies that follow the operator's own rules").
- **Repeat ticket**: the standard term is **repeat contact** (or repeat contact rate) [60].
- **Cashier** is the operator's deposit and withdrawal screen [38].
- **Handle** (US) is the total amount wagered [51].

---

## 2. Points of care

Terms and claims that are easy to get wrong about this industry, and what the sources say about each.

1. **"Palpable error" as a general term.** Imprecise, and regional. Regulated US books and regulators say "obvious error" [32][49][50]. The GB regulator says "clear and obvious error" [8]. Recommend "obvious error"; keep "palpable error" only for UK or offshore contexts.
2. **"Crypto on-ramps" as a routine operator support topic.** The phrase appears in the challenge's sample emails. Regional, and mostly not true of regulated markets. GB-licensed operators may accept crypto only with evidence approved at licensing [12]. US regulated books are only starting crypto-to-cash funding in a handful of states, with no direct crypto betting [45]. On-ramps fit payments providers and crypto-native or offshore operators. Pointing them at a GB or US regulated sportsbook would show a lack of industry knowledge.
3. **"Responsible gambling" as the universal term.** Regional. GB says "safer gambling" [20]. US uses "responsible gaming". Match the recipient's market.
4. **"Policy-aware replies".** The phrase appears in the challenge's sample emails. Not standard industry wording (see E). It is the client's own phrase, so it may stay in their emails. The knowledge base should not present it as industry jargon.
5. **"Repeat tickets".** Understandable, but the standard metric is "repeat contact rate", paired with first contact resolution (FCR) [60].
6. **"Containment" and "deflection" used as one thing.** They differ. Containment counts conversations an automated agent resolves without a human [63]. Deflection estimates contacts avoided altogether, often through self-service, and "no single universal deflection formula" exists [59].
7. **Raphie's own description says players ask "where a withdrawal is, how a bet was settled, what a bonus requires, and why an identity check is holding up an account".** **SUPPORTED**. These match the four largest ADR categories in GB data [2][4]. Add **account closures and stake limits** [3][15], **self-exclusion and responsible-gambling disputes** [2][4], and, for the US, **geolocation failures** [37].
8. **Raphie's own description says "a sign of gambling harm goes to a person" and "full audit trail, which matters in a regulated business".** The audit trail point is **SUPPORTED** [22][27]. That gambling harm must go to a person is **NOT FOUND** as a stated regulatory requirement. GB says only that harm information "should not be used to delay or prevent the customer withdrawing" [1]. Keep it as the client's product design, not as a regulatory claim.
9. **Withdrawal delays blamed on verification as normal practice.** In GB this is restricted. Operators must verify before play and must not demand new information at withdrawal if it could have been asked for earlier [9][7]. An email should treat withdrawal-stage identity holds as a problem to fix, not as an inevitable step.
10. **"Reverse withdrawal" as an ordinary cashier feature.** Banned in GB since 31 Oct 2021 [6]. Still offered in some US states [38].
11. **In-play is "most betting".** Varies by market: about 54% across five countries, but 34% in the UK [58].
12. **"Settlement timing".** Sourced meaning: bets settle on official results. Fanatics makes results final 24 hours after announcement and can resettle a market "settled in error" [32]. Resettlement (taking back a paid win) is a real support trigger.

---

## 3. Additions the sources show matter and the draft lacks

- **Stake factoring and account restrictions** (GB): limiting winning customers is common and disputed [15].
- **Resettlement** and **voids after obvious errors**, and in the US the need for regulator approval in some states [32][49][50].
- **Supplier-caused errors**: odds-feed and pricing-vendor mistakes produce waves of voids and angry players at the operator [47][48][57].
- **The complaint clock**: 8 weeks in GB, then ADR [5]; 10 days for a written reply in Michigan and Ohio, with notice to the regulator [27][28]. A support tool that keeps a complaint record helps meet these.
- **Financial vulnerability checks** in GB at £150 net deposits over 30 days [21]: a new source of "why are you asking me this" contacts. This is inferred; no source counts these contacts.
- **Wagering cap of 10x and the end of mixed-product offers** in GB from 19 Jan 2026 [14]: changes how bonus questions are answered.
- **US promo wording rules** (no "risk-free"; "bonus bets") [29][36].
- **Dormant accounts** (GB: 12 months inactive, 30 days' notice before fees, no confiscation) [23].
- **High-value customers (VIP)**: GB rules on assessments, audit trails, and no pay linked to customer losses [22].
- **SAR and tipping-off** limit what an agent may tell a player about a held withdrawal [7][16].
- **Payment-method rules**, e.g. a PayPal withdrawal needs a prior PayPal deposit from the same account [35].

---

## 4. Vocabulary table

| Term | Definition as sourced | Region / variants | Source |
|---|---|---|---|
| KYC (know your customer) | Checks to establish who the customer is; GB requires at least name, address and date of birth before gambling. UKGC uses "Know Your Customer checks" in its high-value customer rules. | GB rule; also called "customer due diligence" (CDD) in AML guidance | [9], [22] |
| AML | Prevention of money laundering and terrorist financing; GB guidance sets due diligence, EDD, SAR duties. | GB; US BSA/FinCEN for casinos | [16], [17], [31] |
| Source of funds | "Where the funds, money or cash to finance the transaction come from." | GB | [16] |
| Source of wealth | "The origin of a person's overall body of wealth (that is, their total assets)". | GB | [16] |
| SAR | "A suspicious activity report – the means by which suspicious activity relating to possible money laundering" is reported (to the NCA in GB). | GB; US SAR to FinCEN | [16], [31] |
| PEP | Politically exposed person; triggers enhanced due diligence. (The page does not define it.) | GB | [17] |
| EDD | Enhanced due diligence: extra checks for high-risk cases, PEPs, high-risk countries, unusual transactions. | GB | [17] |
| Withdrawal / payout | Moving winnings out of the account; operator approval comes first, then bank timing. | Universal | [35] |
| Pending withdrawal | A withdrawal requested but not yet processed. | Universal | [38] |
| Reverse withdrawal | Cancelling a pending withdrawal back into the balance. | Allowed in some US states; banned in GB since 31 Oct 2021 | [38], [6] |
| Cashier | The account area for deposits and withdrawals. | Operator usage | [38] |
| Wallet / single wallet | One player balance shared across products and channels. | Industry (vendor and trade usage) | [46], [43] |
| Chargeback / friendly fraud | Card refund via the issuer; friendly fraud is when the player falsely claims a gambling charge was unauthorised. | Universal | [44] |
| MCC 7995 | Card-network merchant code for betting and casino; issuers may block it. | Card networks | [56] (vendor) |
| On-ramp | "Any service that turns conventional money into crypto." | Crypto; little used in regulated GB and US betting | [66], [12], [45] |
| Geolocation / geofence | System that detects the bettor's physical location, confirms they are inside the permitted boundary when betting, and keeps checking. | US state rules | [26], [37] |
| Settlement | Deciding a bet's outcome "on the basis of official scoring providers or statistics". | Universal | [32] |
| Grading | US word for settling a bet ("graded as wins"). | US | [47] |
| Resettlement | Changing a market's settlement after an error, which can deduct paid winnings. | Operator rulebooks | [32] |
| Void | Bet cancelled, stake returned. | Universal | [39], [57] |
| Push | Tied result on the line; stakes refunded. | US mainly (UK often treats as void/stake back) | [51], [32] |
| Dead heat | Tie for a paying position; stake split among tied selections. | Universal | [33] |
| Parlay | US term for a multiple bet; all legs must win. | US | [39], [32] |
| Accumulator / acca | Multiple bet, usually four or more selections ("legs"). | UK, Ireland | [39] |
| Same-game parlay (SGP) | Parlay of several bets on one game; priced for related outcomes. | US; UK equivalent "bet builder" | [51], [32], [39] |
| Bet builder | Tool to build multiple bets across markets, often in one game. | UK, Europe | [39] |
| Bet slip | "The receipt that displays your selected wagers along with the stakes and odds". | Universal | [39] |
| Cash out | Settling a bet, or part of it, early. Availability not guaranteed. | Universal | [32], [51] |
| Live / in-play betting | Betting after the event has started; bets may be delayed. | "In-play" UK, "live" or "in-game" US | [39], [51], [32] |
| Obvious error (palpable error) | Clearly wrong price or offer; the book may void the bet or settle it at the correct price, sometimes only with regulator approval. | "Obvious error" US and GB; "palpable error" older and offshore | [32], [8], [49], [50] |
| Wagering requirement / rollover / playthrough | How many times a bonus must be staked before winnings can be withdrawn. GB cap 10x from 19 Jan 2026. | "Wagering requirement" UK; "playthrough" US; "rollover" both | [39], [14] |
| Bonus bets (free bets) | Promotional bet credits; winnings from boosts paid in cash, not bonus bets. | "Bonus bets" US (after risk-free/free wording rules); "free bet" UK | [36], [29] |
| Profit boost / odds boost | Raises net winnings by a percentage, usually up to a maximum stake. | US operator usage | [36], [32] |
| Promo eligibility | **NOT FOUND** as a defined industry term. Related sourced idea: offers only apply to qualifying bet types (straight, parlay, leg count). | — | [36] |
| Bonus abuse | **NOT FOUND** in a page read (vendor search results only). | — | — |
| Limits (account) / stake factor | Operator cap on a customer's maximum stake for commercial reasons. | GB "stake factoring"; US "limit" = the maximum bet taken | [15], [51] |
| Limits (safer gambling) | Deposit, loss or time limits the player sets. | Universal | [19] |
| Responsible / safer gambling | GB regulator's public term is "safer gambling". | "Safer gambling" GB; "responsible gaming" US | [20], [4] |
| Self-exclusion | A formal agreement not to gamble, for those who "have recognised that their gambling is harmful". | GB GAMSTOP; US state lists (NJ 1 or 5 years online) | [18], [10], [30] |
| Financial vulnerability check | GB public-record check at £150 net deposits over 30 days. | GB | [21] |
| VIP / high value customer | Customers an operator designates as high value, "also known as 'VIPs'". | GB rules | [22] |
| Dormant account | Account inactive for at least 12 months. | GB | [23] |
| Handle | "The total amount of money wagered." | US | [51] |
| Game day | **NOT FOUND** as a defined term. Ordinary US usage. | US | — |
| PAM | Player account management system: the operator's "technological backbone" for accounts, identity, payments, compliance. | Industry | [43] |
| Ticket volume / spike / backlog | **NOT FOUND** as sourced definitions. Ordinary support usage. | — | — |
| Average handle time (AHT) | "(total talk time + total hold time + total after-call work time) / total number of calls"; chat and email usually leave out hold time. | Contact-centre standard | [64] |
| Response time / resolution time | **NOT FOUND** as sourced definitions in a page read. | — | — |
| First contact resolution (FCR) | "The percentage of customer issues resolved on the first interaction." | Standard | [60] |
| Repeat contact (repeat ticket) | "How often customers contact again for the same or related issue." | "Repeat contact rate" is the standard term | [60] |
| Deflection | "Estimates the share of potential assisted contacts avoided"; no universal formula. | Standard | [59] |
| Containment | "The percentage of customer interactions fully resolved by an AI Agent" without a human. | Standard (from phone-menu systems) | [63] (vendor) |
| Escalation | GB: the complaint process "including any internal escalation" must finish within 8 weeks, then ADR. | Regulatory sense | [5] |
| Handoff / warm transfer | Warm transfer: the agent briefs the receiving agent. AI platforms pass "interaction summaries and customer context". Cold transfer is the opposite. | Standard | [62] |
| Agent assist / suggested replies | AI that gives agents "relevant information in real time" and can "surface common responses". | Standard | [65] |
| Policy-aware | **Not a standard industry term** (see E). | — | — |
| Audit trail | GB requires full audit trails of VIP schemes; US states require complaint records kept 5 years. | Regulatory | [22], [27] |
| SLA / service level | Service level: "a percentage measurement of how well standards are met"; the SLA sets the targets. | Standard | [61] |
| CSAT | Satisfaction score; 50% of surveyed operators track CSAT or NPS. | Standard | [54] (vendor survey) |
| ADR | Alternative dispute resolution (IBAS, eCOGRA in GB); free to the customer after 8 weeks. | GB | [5], [2], [4] |
| Risk and trading | **NOT FOUND** as a defined term in a page read. Related: "manual trader error" at a pricing supplier. | — | [48] |

---

## 5. Source list (all accessed 2026-12-23)

| # | Publisher | Title / page | URL | Date shown | Type |
|---|---|---|---|---|---|
| 1 | UK Gambling Commission | Exploring the topic of withdrawing funds from accounts | https://www.gamblingcommission.gov.uk/blog/post/exploring-the-topic-of-withdrawing-funds-from-accounts-and-what-the-data | 17 Jul 2023 | regulator |
| 2 | UKGC (IBAS data) | Consolidation of complaints and disputes data: IBAS | https://www.gamblingcommission.gov.uk/report/consolidation-of-operator-complaints-and-disputes-data-october-2019/ibas | 2019-20 data | ADR |
| 3 | UKGC | Understanding consumer complaints | https://www.gamblingcommission.gov.uk/statistics-and-research/publication/understanding-consumer-complaints | 21 Oct 2021 | regulator |
| 4 | UKGC (eCOGRA data) | Raising standards 2019-20: eCOGRA | https://www.gamblingcommission.gov.uk/report/raising-standards-for-consumers-compliance-and-enforcement-report-2019-20/ecogra | 2019-20 data | ADR |
| 5 | UKGC | Complaints and disputes: time limits and escalation | https://www.gamblingcommission.gov.uk/guidance/complaints-and-disputes-procedural-information-provision-and-reporting/4-time-limits-and-escalation-of-complaints | updated 14 Jul 2021 | regulator |
| 6 | UKGC | Prohibition of reverse withdrawals | https://www.gamblingcommission.gov.uk/consultation-response/online-games-design-and-reverse-withdrawals/ogdrw-prohibition-of-reverse-withdrawals-for-all-remote-operators | Feb 2021 | regulator |
| 7 | UKGC | Key issues and our expectations concerning account withdrawals | https://www.gamblingcommission.gov.uk/blog/post/key-issues-and-our-expectations-concerning-account-withdrawals | 18 Jul 2024 | regulator |
| 8 | UKGC | Terms that allowed winnings on open bets to be reduced | https://www.gamblingcommission.gov.uk/licensees-and-businesses/guide/page/terms-that-allowed-winnings-on-open-bets-to-be-reduced | updated 15 Feb 2022 | regulator |
| 9 | UKGC | LCCP 17.1.1 Customer identity verification | https://www.gamblingcommission.gov.uk/licensees-and-businesses/lccp/condition/17-1-1-customer-identity-verification | current | regulator |
| 10 | UKGC | Online operators required to participate in GAMSTOP | https://www.gamblingcommission.gov.uk/news/article/online-operators-required-to-participate-in-gamstop-from-march-2020 | 14 Jan 2020 | regulator |
| 11 | UKGC | Gambling on credit cards to be banned from April 2020 | https://www.gamblingcommission.gov.uk/news/article/gambling-on-credit-cards-to-be-banned-from-april-2020 | 14 Jan 2020 | regulator |
| 12 | UKGC | Blockchain technology and crypto-assets | https://www.gamblingcommission.gov.uk/licensees-and-businesses/guide/page/blockchain-technology-and-crypto-assets | updated 28 Mar 2023 | regulator |
| 13 | UKGC | Affiliates or third parties | https://www.gamblingcommission.gov.uk/licensees-and-businesses/guide/page/affiliates-or-third-parties | updated 8 Aug 2025 | regulator |
| 14 | UKGC | Gambling promotions to be safer and simpler | https://www.gamblingcommission.gov.uk/news/article/gambling-promotions-to-be-safer-and-simpler | 26 Mar 2025 | regulator |
| 15 | UKGC | Commercial restrictions by betting operators | https://www.gamblingcommission.gov.uk/blog/post/commercial-restrictions-by-betting-operators | 23 Jul 2025 | regulator |
| 16 | UKGC | AML guidance Annex A glossary | https://www.gamblingcommission.gov.uk/guidance/the-prevention-of-money-laundering-and-combating-the-financing-of-terrorism/Annex-A%E2%80%93glossary-of-terms | updated 22 Oct 2025 | regulator |
| 17 | UKGC | AML guidance 6.7 Enhanced customer due diligence | https://www.gamblingcommission.gov.uk/guidance/the-prevention-of-money-laundering-and-combating-the-financing-of-terrorism/prevention-of-ml-and-combating-the-financing-of-terrorism-part-6-7-Enhanced-customer-due-diligence-and-enhanced-ongoing-monitoring | updated 22 Oct 2025 | regulator |
| 18 | UKGC | Self-exclusion (public) | https://www.gamblingcommission.gov.uk/public-and-players/page/self-exclusion | updated 27 Mar 2026 | regulator |
| 19 | UKGC | How gambling companies keep you safe while betting online | https://www.gamblingcommission.gov.uk/public-and-players/guide/page/how-gambling-companies-keep-you-safe-while-betting-online | updated 6 May 2026 | regulator |
| 20 | UKGC | Safer gambling | https://www.gamblingcommission.gov.uk/about-us/safer-gambling | none shown | regulator |
| 21 | UKGC | LCCP 3.4.4 Financial vulnerability check | https://www.gamblingcommission.gov.uk/licensees-and-businesses/lccp/condition/3-4-4-financial-vulnerability-check | current | regulator |
| 22 | UKGC | Incentives for high value customers | https://www.gamblingcommission.gov.uk/public-and-players/page/incentives-for-high-value-customers | updated 19 May 2021 | regulator |
| 23 | UKGC | Account inactivity | https://www.gamblingcommission.gov.uk/licensees-and-businesses/guide/page/account-inactivity | updated 27 Jul 2023 | regulator |
| 24 | UKGC | Betting: advice for remote, non-remote and intermediaries | https://www.gamblingcommission.gov.uk/licensees-and-businesses/guide/betting-advice-for-remote-non-remote-and-betting-intermediaries | updated 17 Oct 2024 | regulator |
| 25 | AGCO (Ontario) | Internet gaming complaints | https://www.agco.ca/en/lottery-and-gaming/internet-gaming-complaints | none shown | regulator |
| 26 | Michigan (via Cornell LII) | Mich. Admin. Code R. 432.731 Geofence requirements | https://www.law.cornell.edu/regulations/michigan/Mich-Admin-Code-R-432-731 | current | regulator |
| 27 | Michigan (via Cornell LII) | Mich. Admin. Code R. 432.741 Complaints | https://www.law.cornell.edu/regulations/michigan/Mich-Admin-Code-R-432-741 | current | regulator |
| 28 | Ohio (via Cornell LII) | Ohio Admin. Code 3775-16-21 Patron complaints | https://www.law.cornell.edu/regulations/ohio/Ohio-Admin-Code-3775-16-21 | current | regulator |
| 29 | Ohio | Ohio Admin. Code 3775-16-09 Promotions | https://codes.ohio.gov/ohio-administrative-code/rule-3775-16-09 | eff. 26 Oct 2024 | regulator |
| 30 | NJ Attorney General / DGE | What is the Self-Exclusion Program? | https://njoag.gov/?p=68853 | none shown | regulator |
| 31 | FinCEN | Recognizing suspicious activity: red flags for casinos | https://www.fincen.gov/resources/statutes-regulations/guidance/recognizing-suspicious-activity-red-flags-casinos-and-card | 1 Aug 2008 | regulator |
| 32 | Fanatics Sportsbook | House Rules (Ohio) | https://sportsbook.fanatics.com/legal/oh/house-rules/ | eff. 17 Sep 2026 (first 100k chars read) | operator |
| 33 | Caesars Sportsbook | Dead heat FAQ (AZ) | https://www.caesars.com/sportsbook-and-casino/az/support/dead-heat-faq | none | operator |
| 34 | Caesars Sportsbook | Getting started (AB) | https://caesars.com/sportsbook-and-casino/ab/support/getting-started/ | none | operator |
| 35 | Caesars Sportsbook | Payments (NJ) | https://www.caesars.com/sportsbook-and-casino/nj/support/payments | none | operator |
| 36 | Caesars Sportsbook | Profit boost (NJ) | https://www.caesars.com/sportsbook-and-casino/nj/betting/profit-boost | none | operator |
| 37 | theScore Bet | Geolocation troubleshooting | https://thescorebethelp.zendesk.com/hc/en-us/articles/13873578864013-Geolocation-Troubleshooting | none | operator |
| 38 | SI Sportsbook (Michigan) | How do I cancel my withdrawal | https://simichigan.zendesk.com/hc/en-us/articles/30960118882075-How-do-I-cancel-my-withdrawal | none | operator |
| 39 | LiveScore | Glossary of betting terms | https://www.livescore.com/en-gb/betting-sites/strategy/glossary-of-betting-terms/ | updated 11 Nov 2026 | operator (media arm) |
| 40 | Racing Post | Top 40 betting races of 2022 | https://www.racingpost.com/news/festivals/cheltenham-festival/what-were-the-top-40-betting-races-of-2022-aOymu6N9KKmz/ | 13 Mar 2023 | trade press |
| 41 | Thoroughbred Daily News | Record all-sources wagering for Kentucky Derby 151 | https://www.thoroughbreddailynews.com/record-all-sources-wagering-for-kentucky-derby-151/ | 3 May 2025 | trade press |
| 42 | Gambling Insider | AGA March Madness 2025 estimate $3.1bn | https://www.gamblinginsider.com/news/28695/aga-announces-march-madness-2025-wagering-estimate-of-31bn | 13 Mar 2025 | trade press |
| 43 | Gambling Insider | SCCG Research: history, role and trends of PAMs | https://www.gamblinginsider.com/?p=70600 | 27 Nov 2024 | trade press |
| 44 | Gambling Insider | Friendly wager vs friendly fraud | https://www.gamblinginsider.com/in-depth/2246/friendly-wager-vs-friendly-fraud | 14 Jul 2016 | trade press |
| 45 | Gambling Insider | DraftKings tests crypto-to-cash funding in four states | https://www.gamblinginsider.com/news/108385/draftkings-sportsbook-tests-crypto-to-cash-funding-in-four-states | 2 Feb 2026 | trade press |
| 46 | Gambling Insider | Playtech rolls out single wallet with Buzz Bingo | https://www.gamblinginsider.com/news/17819/playtech-rolls-out-single-wallet-project-with-buzz-bingo | 24 Aug 2022 | trade press |
| 47 | GGB Magazine | State regulators let Barstool void bets | https://ggbmagazine.com/article/state-regulators-let-barstool-void-bets | 30 Sep 2023 | trade press |
| 48 | SportsBettingDime | DraftKings vendor mistake led to $300K in voided NY bets | https://www.sportsbettingdime.com/news/betting/draftkings-vendor-mistake-leads-to-300k-in-voided-ny-bets-this-past-january | 29 Nov 2023 | other |
| 49 | WCPO (news) | Ohio sportsbooks voided $77 million in bets | https://wcpo.com/news/local-news/i-team/ohio-sportsbooks-voided-77-million-in-bets-over-13-months-frequently-citing-obvious-errors | not shown (early 2026, inferred) | other |
| 50 | IMGL Magazine | Beating the odds: resolving sportsbook mistakes fairly | https://imgl.org/publications/imgl-magazine-volume-3-no-1/beating-the-odds-resolving-sportsbook-mistakes-fairly | 1 Apr 2024 | other (legal association) |
| 51 | ESPN | Sports betting glossary | https://www.espn.co.uk/espn/betting/story/_/id/38897025/sports-betting-glossary-odds-lines-spreads-futures-more | 14 Nov 2023 | other (media) |
| 52 | GeoComply | Super Bowl LVIII weekend volumes up 22% | https://www.geocomply.com/news/geocomply-super-bowl-lviii-weekend-volumes-increase-22-percent-year-over-year-as-us-legal-online-betting-grows/ | 12 Feb 2024 | vendor |
| 53 | Zendesk | iGaming customer support peak times | https://www.zendesk.com/blog/igaming-customer-support-peak-times/ | updated 16 Dec 2025 | vendor |
| 54 | Comm100 (with SBC) | State of customer support in iGaming survey | https://www.comm100.com/blog/state-of-customer-support-igaming-survey-report | 25 Feb 2026 | vendor |
| 55 | Sierra | Every peak is different | https://sierra.ai/uk/blog/every-peak-is-different | 16 Dec 2026 | vendor |
| 56 | Finix | iGaming payment challenges | https://finix.com/resources/blogs/igaming-payment-challenges | 6 Jul 2026 | vendor |
| 57 | Sportradar | Unified Odds Feed: void reasons | https://docs.sportradar.com/uof/api-and-structure/api/betting-descriptions/void-reasons | none | vendor (supplier docs) |
| 58 | Optimove | Live betting insights | https://www.optimove.com/blog/live-betting-insights | 17 Jan 2025 | vendor |
| 59 | NiCE | Deflection rate (glossary) | https://www.nice.com/glossary/deflection-rate | Nov 2026 | vendor |
| 60 | NiCE | First contact resolution (glossary) | https://www.nice.com/glossary/what-is-contact-center-first-contact-resolution-fcr | updated 22 Sep 2026 | vendor |
| 61 | NiCE | Call center service level (glossary) | https://www.nice.com/fr/glossary/call-center-service-level | none | vendor |
| 62 | NiCE | Warm transfer vs cold transfer (glossary) | https://www.nice.com/glossary/warm-transfer-cold-transfer | none | vendor |
| 63 | Cognigy | Containment rate (glossary) | https://www.cognigy.com/glossary/what-is-containment-rate | none | vendor |
| 64 | TechTarget | Average handle time (AHT) | https://www.techtarget.com/searchcustomerexperience/definition/average-handle-time-AHT | 7 Oct 2024 | other |
| 65 | IBM | What is agent assist? | https://www.ibm.com/think/topics/agent-assist | 3 Dec 2024 | vendor |
| 66 | CoinGate | On-ramp (glossary) | https://coingate.com/glossary/on-ramp | none | vendor |

Counts: regulator 29 (1, 3, 5 to 31, less 2 and 4); ADR (published by the regulator) 2; operator 8; trade press 8; vendor 14; other 5. Total 66.

---

## 6. Gaps, and pages that could not be read

**Could not source:**
- A current, multi-operator ranking of support **contact reasons**, as opposed to complaints or ADR disputes. GB complaint category data is mostly 2019-20.
- IBAS and eCOGRA data more recent than 2019-20. The IBAS 2024-25 report did not turn up.
- Independent evidence that **support** volume (not betting volume) rises on game days. Only vendor claims, and one of those is from a streaming client.
- Support load inside suppliers: who contacts PAM and game providers' support, KYC vendors' support, affiliate tracking and commission disputes, and odds-feed latency.
- Sourced definitions for: game day, ticket volume, spike, backlog, response time, resolution time, promo eligibility, bonus abuse, risk and trading, RG interaction, ACH (only seen as a payment option, "eCheck (VIP Preferred/ACH)" [35]).
- A US regulator's source using "responsible gaming", and the AGA guide (403).
- A page actually using "palpable error" (NPR timed out; ESPN short link not tried).
- Whether crypto on-ramps are common at offshore and crypto-native operators (search results only).

**Fetch failures (not cited):** Legal Sports Report (403, NJ withdrawal and Barstool articles); iGaming Business (403); SBC News and SBC Americas (403); Gambling Commission impact-metric complaints page and regulatory-return page (404); NJ DGE withdrawal-solicitation bulletin PDF (binary, not extractable here); Justia Massachusetts and Connecticut rules (403); Maine complaints PDF (403); AGA (403); OpenBet (429); Tennessee SWAC glossary (connection reset); Mastercard on-ramp page (403); European Gaming ANJ World Cup article (403); NPR FanDuel 2018 (timeout); Penn Interactive (ESPN Bet) help centre (redirect to login).

**Checked and found empty of what was sought:** UKGC FOI "complaints-data" (no table); UKGC FOI "complaints about gambling operators" (refused on cost grounds); Vixio crypto page (no crypto content).
