# 13 — Email file (DRAFT)

[← Index](00-index.md) · [02 Command line](02-command-line.md) · [09 Database](09-database.md) · [11 Checkpointer](11-checkpointer.md) · [Open questions](90-open-questions.md)

## Goal

When a run finishes, the person sees what it produced, and can keep it as a file.

A run is finished when its last checkpoint says so. By then the whole result is in the
database under the run's idempotency key: the email as written, or the error that ended the
run. The command line shows the email, or lists the error. The person may then have the
email written as a `.eml` file, the format mail programs open, into an `emails/` folder that
git ignores.

The file is made by an email file module that rides on the data layer. It is given a run's
key, runs the queries that reassemble the email exactly as it was written, and writes the
file. It asks no model and keeps no state of its own: the database is the only source, so
the same run always gives the same file.

## Flow

```mermaid
flowchart TD
  D[the run's last checkpoint says done] --> Q[read the run's result by its key]
  Q -- the run failed --> E[list the error: the step, the reason, the attempts; exit 1]
  Q -- no email under that key --> N[say so, naming the key; exit 1]
  Q -- the database cannot be reached --> U[say so; exit 1]
  Q -- an email --> S[show it as written]
  S --> A{the person asks for a file?}
  A -- no --> X[exit 0]
  A -- yes --> W[reassemble the email from its rows and write emails/<name>.eml]
  W -- the folder or file cannot be written --> F[say which path and why; the email stays in the database; exit 1]
  W --> P[print the file's full path; exit 0]
```

## Data model

Nothing new is stored. The module reads `emails` and `pipeline_runs`
(`plans/09-database.md`) by the run's key.

**The file** *(proposed, each part)*:
- A plain-text message in the standard mail format (RFC 5322), UTF-8, one part.
- The body: the email as written, with nothing added or reflowed.
- `Subject`: the brief's emails have no subject line, only a body, so there is none to
  store. A mail file without one opens with an empty subject. Either the model is asked for
  a subject as well, or the person types one when they open the file; this is for the owner
  to rule (see Open in this plan).
- `Date`: when the email was written (its row's time), not when the file was made, so
  writing the file twice gives the same bytes.
- `To`: the recipient's name. `From`: Raphie, who every email is from. No address exists
  anywhere in the tool: the brief asks a person for the recipient's name, the company's name,
  a description and a tone; the helper's answer holds no contact details; and the email is
  body text only. So the headers carry names, and the person fills the addresses in when
  they open the file.
- `X-Unsent: 1`, which makes mail programs open the file as a draft ready to send.
- A header naming the run's key, so a file can be traced back to its run.

**The file's name** *(proposed)*: `emails/<UTC date>-<company, made safe for a file name>-<first eight characters of the run's key>.eml`.
Writing the same run again replaces the file with identical bytes.

`emails/` is added to `.gitignore`: the emails name real people and companies.

## Edge contracts

**The module**, `src/email-file/`: one function that takes a run's key and returns the path
of the file it wrote. It depends on the data layer's interface, not on Postgres, and on a
small interface of our own over the package that builds the message *(proposed:
`nodemailer`'s message composer, which writes correct headers and encodings for names and
subjects outside ASCII)*. It raises a named error for each failure in the flow; it never
returns an empty path.

**The command line** (`plans/02-command-line.md`) *(names proposed)*:
- A run that ends prints the email, or the error, and then asks once whether to write the
  file. With input that is not a terminal it does not ask; `--save` writes the file without
  asking.
- `save-email <run key>` writes the file for a run finished earlier.
- `list-checkpoints <run key>` lists a run's checkpoints in order: each one's id, its step
  and its UTC time.
- `resume <run key> --from <checkpoint id>` continues a run from that checkpoint
  (`plans/11-checkpointer.md`).

## Tests

Written first, against the real database, with no model call:

- `tests/email-file/email-file.test.ts`: a run with an email gives a file whose
  body is the stored one, byte for byte; writing it twice gives identical bytes; names and
  subjects with characters outside ASCII survive a round trip through a mail parser; the
  `Date` is the email's own time; a failed run, a key with no email and an unwritable folder
  each raise their named error; the file is under `emails/` and nowhere else, whatever the
  company is called.
- `tests/cli/email.test.ts`: a finished run prints the email; a failed run lists
  the error and exits 1; `--save` prints the file's path; `save-email` with an unknown key
  exits 1 naming the key; with piped input nothing is asked.
- `tests/groundwork/gitignore.test.ts`: `emails/` is ignored by git.

## Rollout

1. The module and its tests, on the `emails` table of plate 09.
2. `save-email`, then the showing and asking at the end of a run, once a command writes an
   email.
3. `list-checkpoints` and `resume --from`, with plate 11.

## Open in this plan

- Whether the tool produces a subject line. The brief's two example emails are a body only,
  and its rules on length and wording are about that body. A `.eml` file without a subject
  opens with the subject empty. The options: leave it empty for the person to type, which
  adds nothing the brief did not ask for; or ask the model for a subject with the body, which
  makes the file ready to send but adds text the brief's rules do not cover and that would
  need its own checks. Recommended: leave it empty for now. *(Not yet logged with a number:
  the decision log's next number is being settled on another branch.)*

The items marked *(proposed)* await sign-off.

## Decided

- 2026-12-23: When a run is checkpointed as done, the command line shows the email, or lists
  the error if it failed. The person can then have the email written as a `.eml` file into
  an `emails/` folder that git ignores.
- 2026-12-23: The file is made by an email file module that rides on the data layer: it
  runs the queries that reassemble the email as written and writes it to disk. It is kept
  simple.

## Change log

- 2026-12-23: Corrected against the brief: no email address and no subject line exist in what
  the tool asks, receives or writes, and every email is from Raphie.
- 2026-12-23: Plate written. Nothing built.
