# The helper endpoint answers 503 to every valid request

Observed on 2026-12-23 against
`POST https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis`.

Identifiers that belong to the service's own accounts have been removed from this copy: the
request id inside each error message and the trace id in each response's headers. Nothing else
in the logs is changed: statuses, timings, headers and error text are as recorded.

Each claim below is marked **VERIFIED** (it was run or read, and the output is in this file or
quoted here) or **INFERRED** (it was reasoned from what was observed). The service's source and
its own logs are not available to us, so nothing about its inside is verified.

## Root cause analysis

**Symptom (VERIFIED).** Every request with a valid body is answered with HTTP 503 and this body
(the inner `request_id` differs each time):

```json
{
  "error": "Failed to analyze company go-to-market hints",
  "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
}
```

**Root cause (INFERRED, from the service's own error text).** The service asks Anthropic's API
for a model named `claude-sonnet-4-5-20250929`. That model was retired on 2026-11-30, so
Anthropic answers 404, and the service reports the failure to its caller as a 503. Nothing a
caller sends can change which model the service asks for. The fix is on the service: name a
model that is still available.

### What was traced, from the symptom down

| Layer | What is there | Status |
|---|---|---|
| Our request | `POST`, `Content-Type: application/json`, body `{ "name": "<company>" }`, as the brief specifies. The full request is in each run's first log entry below. | VERIFIED |
| Our client | The same body sent with `curl`, with none of our program involved, gets the same 503 and the same message. | VERIFIED |
| The network and Google's front end | Answers arrive with `server: Google Frontend` and the service's own JSON, so requests reach the service. | VERIFIED |
| The service's routing | `GET` on the same path, and `GET /`, answer `404 Not Found`. Only `POST` is served. | VERIFIED |
| The service's input checking | It works. `{}` gets 400 with a validation error; `{"name": 5}` gets 400 "Expected string, received number"; `{"name": ""}` gets 400 "Field \"name\" is required and cannot be empty"; broken JSON gets 400 "Malformed JSON in request body". A valid body passes this step, and only then fails. | VERIFIED |
| The service's call to its model | The 503 body carries a 404 in the shape of an Anthropic API error, with an Anthropic request id, naming the retired model. | VERIFIED that the service reports this; INFERRED that it is passing on what Anthropic answered |
| Beneath that | The model name the service is configured or coded with. Not visible from outside. | Not examined: no access |

### Attempts to disprove it

- **Is it the company name?** No. Four different names, and the brief's own example, fail
  alike (the five runs below). VERIFIED.
- **Is it our headers or our retries?** No. `curl` with only a content type fails alike.
  VERIFIED.
- **Is it the body's shape?** No. The validation error for `{}` shows the service accepts a
  body with `name` or one with `description`. A body with only `description` passes validation
  and fails with the same model error. VERIFIED.
- **Is it intermittent, so that retrying would get through?** No. 33 valid requests were sent
  today (18 by our program, 15 with `curl`). None succeeded. 31 failed with the retired-model
  message. VERIFIED.
- **Is the model really retired?** Not checked independently. The claim and the date come from
  the error text the service relays.

### Seen alongside, and not the cause

- **A second failure message.** 2 of the 33 answers were a 503 whose message was
  `API service temporarily unavailable`, with no model error, each in under 0.2 s. Why the
  service sometimes answers this way is unknown. Removing it would not make a request succeed,
  since the other 31 fail on the model. VERIFIED that it happens; cause unknown.
- **Slow failures.** 8 of the 33 answers took between 5.7 s and 14.9 s; the rest took under
  0.4 s. The slow ones ended in the same retired-model message. Why they are slow is unknown.
  VERIFIED that it happens; cause unknown.
- **The status code.** The service reports a permanent fault (a model that no longer exists) as
  503, which normally means "try again later". A caller that retries on 503, as ours does,
  spends its attempts on a request that cannot succeed. VERIFIED.

### Confidence

High that the failure is inside the service and that no request from a caller can succeed
today. The exact place of the model name inside the service is not known. One pass of the checks
above; none contradicted the conclusion.

## The five runs

Sent with this repository's command line, one after another, starting 19:48:16 UTC:

```
npm run cli -- test-endpoint https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis --body '<body>'
```

Runs 1 and 2 use the brief's example body, `{ "name": "Big Bet Sports" }`. Runs 3 to 5 use
invented company names. Each request was allowed 3 attempts, 20 s per attempt and 60 s in all.

| Run | Body | Attempt durations | Result |
|---|---|---|---|
| 1 | `{ "name": "Big Bet Sports" }` | 388 ms, 167 ms, 7944 ms | 503, 503, 503 |
| 2 | `{ "name": "Big Bet Sports" }` | 228 ms, 173 ms, 155 ms | 503, 503, 503 |
| 3 | `{ "name": "Harbor Lights Casino" }` | 301 ms, 210 ms, 146 ms | 503, 503, 503 |
| 4 | `{ "name": "NorthPoint Payments" }` | 7061 ms, 145 ms, 189 ms | 503, 503, 503 |
| 5 | `{ "name": "Kestrel Fantasy Sports" }` | 240 ms, 177 ms, 172 ms | 503, 503, 503 |

## The log of each run

What follows is the program's log for each request, complete and unedited apart from the
identifiers removed as the top of this page says, in the readable form
printed by `npm run cli -- show-log`. The log itself is JSON, one line per event; every entry
of a request is here, with the request sent, and each answer's status, headers and whole body.

### Run 1: `{"name":"Big Bet Sports"}`

Request id `233e9026-9668-4f37-8610-49376b6b263d`, 10 log lines.

```text
2026-12-23 19:48:16.982Z  INFO   request started  [233e9026]
    method: POST
    url: https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis
    body: {
      "name": "Big Bet Sports"
    }
    headers: {
      "X-Request-Id": "233e9026-9668-4f37-8610-49376b6b263d",
      "Idempotency-Key": "95463742-02c4-4a41-ad65-06324ff7ce44"
    }
    policy: {
      "attemptTimeoutMs": 20000,
      "maxAttempts": 3,
      "totalBudgetMs": 60000,
      "firstBackoffMs": 500
    }
2026-12-23 19:48:16.983Z  DEBUG  attempt started  [233e9026]
    attempt: 1
2026-12-23 19:48:17.371Z  WARN   attempt answered  [233e9026]
    attempt: 1
    durationMs: 388
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:17 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "233e9026-9668-4f37-8610-49376b6b263d"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:17.372Z  DEBUG  retry scheduled  [233e9026]
    attempt: 1
    waitMs: 613
    budgetLeftMs: 59609
2026-12-23 19:48:17.986Z  DEBUG  attempt started  [233e9026]
    attempt: 2
2026-12-23 19:48:18.153Z  WARN   attempt answered  [233e9026]
    attempt: 2
    durationMs: 167
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:18 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "233e9026-9668-4f37-8610-49376b6b263d"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:18.154Z  DEBUG  retry scheduled  [233e9026]
    attempt: 2
    waitMs: 1114
    budgetLeftMs: 58827
2026-12-23 19:48:19.269Z  DEBUG  attempt started  [233e9026]
    attempt: 3
2026-12-23 19:48:27.213Z  WARN   attempt answered  [233e9026]
    attempt: 3
    durationMs: 7944
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:27 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "233e9026-9668-4f37-8610-49376b6b263d"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:27.214Z  ERROR  request failed  [233e9026]
    attempts: 3
    totalMs: 10233
    failure: RequestBudgetSpentError
```

### Run 2: `{"name":"Big Bet Sports"}`

Request id `c1499d5d-1069-4c8b-92cc-8635af05b15b`, 10 log lines.

```text
2026-12-23 19:48:27.543Z  INFO   request started  [c1499d5d]
    method: POST
    url: https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis
    body: {
      "name": "Big Bet Sports"
    }
    headers: {
      "X-Request-Id": "c1499d5d-1069-4c8b-92cc-8635af05b15b",
      "Idempotency-Key": "40617dfd-fd64-46b0-abf8-54bc86ddc0a7"
    }
    policy: {
      "attemptTimeoutMs": 20000,
      "maxAttempts": 3,
      "totalBudgetMs": 60000,
      "firstBackoffMs": 500
    }
2026-12-23 19:48:27.544Z  DEBUG  attempt started  [c1499d5d]
    attempt: 1
2026-12-23 19:48:27.772Z  WARN   attempt answered  [c1499d5d]
    attempt: 1
    durationMs: 228
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:27 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "c1499d5d-1069-4c8b-92cc-8635af05b15b"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:27.773Z  DEBUG  retry scheduled  [c1499d5d]
    attempt: 1
    waitMs: 573
    budgetLeftMs: 59769
2026-12-23 19:48:28.347Z  DEBUG  attempt started  [c1499d5d]
    attempt: 2
2026-12-23 19:48:28.520Z  WARN   attempt answered  [c1499d5d]
    attempt: 2
    durationMs: 173
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:28 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "c1499d5d-1069-4c8b-92cc-8635af05b15b"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:28.520Z  DEBUG  retry scheduled  [c1499d5d]
    attempt: 2
    waitMs: 1034
    budgetLeftMs: 59022
2026-12-23 19:48:29.555Z  DEBUG  attempt started  [c1499d5d]
    attempt: 3
2026-12-23 19:48:29.710Z  WARN   attempt answered  [c1499d5d]
    attempt: 3
    durationMs: 155
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:29 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "c1499d5d-1069-4c8b-92cc-8635af05b15b"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:29.710Z  ERROR  request failed  [c1499d5d]
    attempts: 3
    totalMs: 2168
    failure: RequestBudgetSpentError
```

### Run 3: `{"name":"Harbor Lights Casino"}`

Request id `bc671921-53d4-4b32-ae46-a2f35acc42d8`, 10 log lines.

```text
2026-12-23 19:48:30.050Z  INFO   request started  [bc671921]
    method: POST
    url: https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis
    body: {
      "name": "Harbor Lights Casino"
    }
    headers: {
      "X-Request-Id": "bc671921-53d4-4b32-ae46-a2f35acc42d8",
      "Idempotency-Key": "6358e5b1-a6b1-4150-8085-a99e15ca44b2"
    }
    policy: {
      "attemptTimeoutMs": 20000,
      "maxAttempts": 3,
      "totalBudgetMs": 60000,
      "firstBackoffMs": 500
    }
2026-12-23 19:48:30.050Z  DEBUG  attempt started  [bc671921]
    attempt: 1
2026-12-23 19:48:30.351Z  WARN   attempt answered  [bc671921]
    attempt: 1
    durationMs: 301
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:30 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "bc671921-53d4-4b32-ae46-a2f35acc42d8"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:30.351Z  DEBUG  retry scheduled  [bc671921]
    attempt: 1
    waitMs: 452
    budgetLeftMs: 59698
2026-12-23 19:48:30.805Z  DEBUG  attempt started  [bc671921]
    attempt: 2
2026-12-23 19:48:31.015Z  WARN   attempt answered  [bc671921]
    attempt: 2
    durationMs: 210
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:31 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "bc671921-53d4-4b32-ae46-a2f35acc42d8"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:31.016Z  DEBUG  retry scheduled  [bc671921]
    attempt: 2
    waitMs: 1069
    budgetLeftMs: 59033
2026-12-23 19:48:32.085Z  DEBUG  attempt started  [bc671921]
    attempt: 3
2026-12-23 19:48:32.231Z  WARN   attempt answered  [bc671921]
    attempt: 3
    durationMs: 146
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:32 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "bc671921-53d4-4b32-ae46-a2f35acc42d8"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:32.231Z  ERROR  request failed  [bc671921]
    attempts: 3
    totalMs: 2182
    failure: RequestBudgetSpentError
```

### Run 4: `{"name":"NorthPoint Payments"}`

Request id `ceba07b8-e3ce-4c47-a89e-12d11f2fb679`, 10 log lines.

```text
2026-12-23 19:48:32.571Z  INFO   request started  [ceba07b8]
    method: POST
    url: https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis
    body: {
      "name": "NorthPoint Payments"
    }
    headers: {
      "X-Request-Id": "ceba07b8-e3ce-4c47-a89e-12d11f2fb679",
      "Idempotency-Key": "eb8502fb-5833-4c80-9a23-4f809ac8b235"
    }
    policy: {
      "attemptTimeoutMs": 20000,
      "maxAttempts": 3,
      "totalBudgetMs": 60000,
      "firstBackoffMs": 500
    }
2026-12-23 19:48:32.572Z  DEBUG  attempt started  [ceba07b8]
    attempt: 1
2026-12-23 19:48:39.633Z  WARN   attempt answered  [ceba07b8]
    attempt: 1
    durationMs: 7061
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:39 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "ceba07b8-e3ce-4c47-a89e-12d11f2fb679"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:39.635Z  DEBUG  retry scheduled  [ceba07b8]
    attempt: 1
    waitMs: 389
    budgetLeftMs: 52935
2026-12-23 19:48:40.025Z  DEBUG  attempt started  [ceba07b8]
    attempt: 2
2026-12-23 19:48:40.170Z  WARN   attempt answered  [ceba07b8]
    attempt: 2
    durationMs: 145
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:40 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "ceba07b8-e3ce-4c47-a89e-12d11f2fb679"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:40.170Z  DEBUG  retry scheduled  [ceba07b8]
    attempt: 2
    waitMs: 998
    budgetLeftMs: 52400
2026-12-23 19:48:41.169Z  DEBUG  attempt started  [ceba07b8]
    attempt: 3
2026-12-23 19:48:41.358Z  WARN   attempt answered  [ceba07b8]
    attempt: 3
    durationMs: 189
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:41 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "ceba07b8-e3ce-4c47-a89e-12d11f2fb679"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:41.358Z  ERROR  request failed  [ceba07b8]
    attempts: 3
    totalMs: 8788
    failure: RequestBudgetSpentError
```

### Run 5: `{"name":"Kestrel Fantasy Sports"}`

Request id `62c16e8e-ab27-4ec3-954e-440bcc147f39`, 10 log lines.

```text
2026-12-23 19:48:41.671Z  INFO   request started  [62c16e8e]
    method: POST
    url: https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis
    body: {
      "name": "Kestrel Fantasy Sports"
    }
    headers: {
      "X-Request-Id": "62c16e8e-ab27-4ec3-954e-440bcc147f39",
      "Idempotency-Key": "d95484b0-22a5-4c1a-8589-3a07a3a72e04"
    }
    policy: {
      "attemptTimeoutMs": 20000,
      "maxAttempts": 3,
      "totalBudgetMs": 60000,
      "firstBackoffMs": 500
    }
2026-12-23 19:48:41.672Z  DEBUG  attempt started  [62c16e8e]
    attempt: 1
2026-12-23 19:48:41.912Z  WARN   attempt answered  [62c16e8e]
    attempt: 1
    durationMs: 240
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:41 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "62c16e8e-ab27-4ec3-954e-440bcc147f39"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:41.912Z  DEBUG  retry scheduled  [62c16e8e]
    attempt: 1
    waitMs: 466
    budgetLeftMs: 59758
2026-12-23 19:48:42.379Z  DEBUG  attempt started  [62c16e8e]
    attempt: 2
2026-12-23 19:48:42.556Z  WARN   attempt answered  [62c16e8e]
    attempt: 2
    durationMs: 177
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:42 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "62c16e8e-ab27-4ec3-954e-440bcc147f39"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:42.556Z  DEBUG  retry scheduled  [62c16e8e]
    attempt: 2
    waitMs: 1066
    budgetLeftMs: 59114
2026-12-23 19:48:43.624Z  DEBUG  attempt started  [62c16e8e]
    attempt: 3
2026-12-23 19:48:43.796Z  WARN   attempt answered  [62c16e8e]
    attempt: 3
    durationMs: 172
    kind: answered, unavailable
    status: 503
    headers: {
      "access-control-allow-origin": "*",
      "alt-svc": "h3=\":443\"; ma=2592000,h3-29=\":443\"; ma=2592000",
      "content-length": "373",
      "content-type": "application/json",
      "date": "Wed, 23 Dec 2026 19:48:43 GMT",
      "server": "Google Frontend",
      "x-cloud-trace-context": "[trace id removed]",
      "x-request-id": "62c16e8e-ab27-4ec3-954e-440bcc147f39"
    }
    body: {
      "error": "Failed to analyze company go-to-market hints",
      "message": "LLM API request failed: 404 {\"type\":\"error\",\"error\":{\"type\":\"not_found_error\",\"message\":\"model: claude-sonnet-4-5-20250929 was not found. It was retired on 2026-11-30. See https://platform.claude.com/docs/en/about-claude/model-deprecations\"},\"request_id\":\"[request id removed]\"}"
    }
2026-12-23 19:48:43.797Z  ERROR  request failed  [62c16e8e]
    attempts: 3
    totalMs: 2127
    failure: RequestBudgetSpentError
```

