# Events

[← Architecture index](README.md)

## Purpose

`src/events/events.ts` names everything that can happen to a request, and to the guards' check
of a draft, once. The requester that
reports an event, the log that records it, the model request handler that passes it on and the
command line that shows it all use the same name and the same type.

## Public interface

| Name | What it is |
|---|---|
| `EventName` | An enum of every event's name, as it appears in the log. |
| `AttemptOutcomeKind` | An enum of the ways one attempt can end. |
| `AttemptSummary` | An attempt as an event describes it: number, duration, outcome, and the status or error text when there is one. |
| `RequestEvent` | The typed events of one request. Each carries the request's id. |
| `RequestEventListener` | A function that is told of each event. |
| `GuardsIssue` | One way a draft broke one of the brief's rules: the condition, the rule, the part of the draft and what is wrong with it. |
| `GuardsEvent` | The typed events of the guards on one draft. Each carries the draft's number. |
| `GuardsEventListener` | A function that is told of each guards event. |

## How it works

It holds an enum for each list of names, and types; it has no behaviour.

A request's events, in order:

| Event | Carries |
|---|---|
| request started | |
| attempt started | the attempt's number |
| token | a piece of a model's text; only while a streamed answer arrives |
| attempt answered, or attempt failed | the attempt's summary |
| retry scheduled | the attempt that failed, and the wait before the next |
| request succeeded | the number of attempts and the total time |
| request failed | the same, and the name of the failure |

"Attempt answered" means the service sent a status, a 503 included; its outcome says whether the
answer was usable. "Attempt failed" means there was no status to report: no answer came, it broke
off, or a model's stream opened and the service then ended it as failed or incomplete.

An attempt's outcome is `Answered`, the only success, or one of: unavailable (408, 429, a 5xx, or a
model's response that the service reported as failed), rejected (any other status that is not a 2xx,
or a model's response that the service ended incomplete), a 2xx that is not JSON, no answer within
the attempt's limit, cut short by the request's total limit, connection failed, or broken off after part of the answer was
handed on.

Three more names appear only in the log: alert raised, alert not delivered, and event listener
failed.

**The guards' events** (`plans/12-guards.md`). The guards read a model request's events and
emit four of their own, about one draft of the model's text, as `GuardsEvent`:

| Event | When | Carries |
|---|---|---|
| guards streaming | the first token of a draft arrives | the draft's number |
| guards checking | the request has succeeded and the conditions start | the draft's number |
| guards reject | at least one condition found an issue | the draft's number and every issue |
| guards pass | every condition passed | the draft's number |

They come in that order, ending in reject or pass. A draft whose request fails or whose stream
breaks off gets guards streaming at most, and no other. An issue (`GuardsIssue`) names the
condition that found it, the rule in the brief's words, the sentence or sentences that broke it,
and a plain sentence on what is wrong. Nothing yet listens to these events: the command line
does not show them and the request log does not record them, until the guards are attached to
a step of the agent (stage 3 of the plan).

`RequestEvent` is a union told apart by `name`, so code that handles each event by a `switch`
fails the type check when an event is added and not handled.

## Uses

Nothing.

## Used by

- [The requester](requester.md) emits the events and builds the outcomes.
- [The request log](logger.md) takes its event names from here, and re-exports them as `LogEvent`.
- [Alerts](alerts.md) uses the names of its two log events.
- [Model requests](model.md) reads each attempt's event for the tally and the alerts, and passes
  every event on. The OpenAI provider uses the outcomes.
- [The command line](cli.md): `test-model` prints them.
- [The guards](guards.md) read a request's events and emit their own, and their conditions
  report issues in the shape defined here.

## Configuration and data

None.
