# Failures

[← Architecture index](README.md) · Plan: [plans/09-database.md](../../plans/09-database.md)

## Purpose

`src/failures/` keeps the first failure visible when the work that follows it fails too. A model
call that fails is then recorded, and so is a run that fails. If the recording also fails, its error
would otherwise be the only one raised, and the person would never see what went wrong first.

## Public interface

| Name | File | What it does |
|---|---|---|
| `keepingTheFirstFailure(firstFailure, workAfterIt)` | `src/failures/first-failure.ts` | Runs `workAfterIt` and waits for it. Raises nothing when that work succeeds. When it fails, raises an `AggregateError` whose `errors` are the first failure and then the second, and whose message gives both in that order. |

## How it works

The function does not raise the first failure itself. The caller calls it where it caught the
failure, then raises that failure as it always did. So when the recording works, the caller's own
error comes out unchanged, with its type; only when both fail does the `AggregateError` take its place.

## Uses

Nothing in the project and no package.

## Used by

- [The agent](agent.md): `src/agent/checkpointed-run.ts`, when a run, new or resumed
  (`src/agent/resume.ts` ends through the same function), has failed and is being marked as
  failed in the database.
- [Model requests](model.md): `src/model/handler.ts`, when a request has failed and its attempts are
  being handed to the caller's `onCallFinished` listener, for a completion and for an embeddings
  request alike.
- [The database](database.md): `src/database/embedded-postgres.ts`, when the tool's own Postgres
  could not be given its database and is being stopped.

It has no test file of its own. `tests/agent/hello.test.ts`, `tests/agent/resume.test.ts`,
`tests/model/handler.test.ts` and `tests/groundwork/start-database.test.ts` test it through those
three callers, the second for a resumed run.

## Configuration and data

None. It reads no setting and stores nothing.
