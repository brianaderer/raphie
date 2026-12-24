# What the brief requires, as a checklist

Every direct instruction in `docs/challenge-brief.md`, one row each, in the brief's own words.
The push chain checks the code against this list before every push (`AGENTS.md`, rule 12; the
`brief-check` subagent). The brief is the authority: if a row and the brief disagree, the row is
wrong.

A row is **met** only on evidence: the code that does it, and a test or a run that shows it.

## Set-up

| ID | The brief says | Met when |
|---|---|---|
| C1 | "Initialize a new Node.js project using npm init." | A `package.json` exists at the root and the project installs and runs from a fresh clone. |
| C2 | "Create a CLI that takes input parameters (we suggest using the readline module)." | The program asks its questions at the terminal. |
| C3 | "The CLI should prompt for the following information: Recipient's name ... Company name ... A short description of the company ... A flag for tone (select from "direct" or "warm")" | All four are asked for, and a tone other than the two named is not accepted. |
| C4 | "Use the OpenAI SDK (openai package) to generate an email" | The email is produced by a call made through the `openai` package. |

## The email

| ID | The brief says | Met when |
|---|---|---|
| C5 | "The email is sent from Raphie to a company that might be a good fit for customer service automation (cold outreach)." | The model is told who is writing, to whom, and why. |
| C6 | "The email must include: Recipient's name" | The program checks the produced email for the name, in the form a person would write it (the brief's examples greet "Jane", not "Jane Doe"), and an email that fails the check is not output. |
| C7 | "The email must include: ... Company's name" | The program checks the produced email for the company's name, accepting the short form a person would use (the brief's example says "Riverline" for "Riverline Sportsbook"), and an email that fails is not output. |
| C8 | "The email must include: ... Commentary on why the company's space (derived from the company description) is a strong candidate for automation" | The description reaches the model with the instruction to draw this from it, and the produced email is checked for it before it is output; telling the model is not enough. |
| C9 | "The email must include: ... A clear value proposition for Raphie (automating support workflows, improving resolution time, deflecting repetitive tickets, helping agents)" | The model is given what Raphie offers, and the produced email is checked for it before it is output. |
| C10 | "The email must include: ... A suggestion to meet up / hop on a short call" | The model is told to close with it, and the produced email is checked for it before it is output. |
| C11 | "It should take into account the user's preference for tone" | The two tones lead to different instructions to the model, and a pair of real emails from the same input, one per tone, has been read and differs in tone. |

## The helper

| ID | The brief says | Met when |
|---|---|---|
| C12 | "You should integrate this endpoint and use it when it responds successfully." | The helper is called on every run, and a successful answer changes what the model is given, subject to how C16 treats a low-confidence answer. |
| C13 | "Endpoint: POST https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis" and "Body: JSON with a single parameter name containing the company name from the CLI." | The request goes to the program's own stand-in helper, which takes the brief's request and answers in the brief's format (`plans/06-helper-stub.md`), and its body is exactly one field, `name`, holding the company name the person typed. |
| C14 | "Responses are typically fast but can occasionally take several seconds." | A slow answer is waited for up to a stated limit that is longer than several seconds, with the reason for the limit written down, and the person is told the tool is waiting. |
| C15 | "Under moderate load the endpoint may return 503 Service Unavailable a small percentage of the time." | A 503, or no answer, is retried within a stated budget of attempts and time. When the helper is still unavailable once the budget is spent, the failure is reported: the command says the helper was unavailable and why, shows each attempt, writes no email, makes no writing request to the model, and ends with a non-zero exit code. The brief's sentence says the endpoint may answer 503; it does not ask for an email without the helper. A test holds each of these. |
| C16 | "Your application must handle low-confidence responses differently from high-confidence ones. A response with confidence: 0.15 should not be treated the same as one with confidence: 0.85." | At least one named threshold exists; answers on either side of it change what the model is given, not only what is logged; a test shows 0.15 and 0.85 treated differently; a missing confidence, or one outside 0 to 1, has a stated treatment. |
| C17 | "You decide where to draw the line and what "differently" means. Document your reasoning in a code comment or README." | The reasoning for the line, and for what changes across it, is written in the code or in `README.md`, and matches what the code does. |
| C18 | "Your application should use the helper response to meaningfully tailor the email beyond what the company description alone provides." | The helper's fields change the instructions the model receives, and a pair of real emails from the same description with different hints has been read and differs in substance. |
| C19 | "the email should feel like it was written by someone who understands what kind of company the recipient works at (e.g., an operator vs. a B2B platform vs. an affiliate) and what their support challenges likely look like." | The kind of company steers what the email says about support work. |
| C20 | "use your judgment about which fields add value and which are noise." | Which fields are used and which are left out, and why, is stated in the code or in `README.md`. |

## The text of the email

The brief says "Enforce the following" and "must never appear". Each is met only when the program
checks the produced email itself, and an email that breaks any rule is never output as the
result, including after the last attempt to rewrite it; a test shows this. Asking the model is
not enforcement, and neither is printing the email with a warning.

The brief's own two example emails break C26: counted by splitting on spaces, example 1 has a
sentence of 32 words and example 2 has sentences of 33 and 32. The written rule wins, so the
examples show the tailoring wanted and are not used as passing cases for these rules.

| ID | The brief says | Met when |
|---|---|---|
| C21 | "Hard bans (must never appear): Em dashes (—)" | Checked on the produced email. |
| C22 | ""Furthermore" or "Additionally" at the start of a sentence" | Checked on the produced email. |
| C23 | "The word "fantastic"" | Checked on the produced email. |
| C24 | "No more than one exclamation mark in the entire email" | Checked on the produced email. |
| C25 | "No two consecutive sentences may start with the same word" | Checked on the produced email. |
| C26 | "No single sentence may exceed 30 words" | Checked on the produced email. |
| C31 | "Raphie has a clear directive that outbound emails must not feel AI-generated." | Beyond the six rules above: real emails from several different inputs have been read by a person and judged to read as a person's writing. An email can pass all six rules and still fail this. |

## How it is judged and handed in

| ID | The brief says | Met when |
|---|---|---|
| C27 | "Clean and well-organized code." | The clean-code review of the same push has no finding that must be fixed. |
| C28 | "Thoughtful prompt design and dynamic conditioning based on the description and helper response." | The instructions to the model are built from the description and the hints, and state concepts, not sample answers (`AGENTS.md`, rule 9). |
| C29 | "Note down any ideas that you have for what you'd do with more time." | `README.md` has that section and it is not empty. |
| C32 | "The examples below demonstrate the kind of tailoring we expect." | The tool has been run on both of the brief's example inputs, and its emails read beside the brief's examples for the same kind of tailoring. |
| C30 | "Please share your code on GitHub and tag @agould65 by 10pm ET today." | The owner's to do; outside what a review of code can show. |
