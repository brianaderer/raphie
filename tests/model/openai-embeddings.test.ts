import { afterEach, describe, expect, test } from "vitest";
import { readModelName, readProviderLimits } from "../../src/config/config.ts";
import { AttemptOutcomeKind } from "../../src/events/events.ts";
import {
  OPENAI_EMBEDDING_MODEL_SETTING,
  OPENAI_LIMIT_SETTINGS,
  OpenAiProvider,
  type OpenAiProviderParts,
} from "../../src/model/providers/openai.ts";
import { LocalServers, replyWith } from "../support/local-server.ts";
import { embeddingsAnswer, embeddingsAnswerListing } from "../support/openai-embeddings.ts";

const KEY = "test-key-that-must-not-be-logged";
const TEXTS = ["The body of an email.", "What the model was told of the company."];
const VECTORS = [
  [0.1, 0.2, 0.3],
  [0.4, 0.5, 0.6],
];
const MARKS = { requestId: "request-1", idempotencyKey: "key-1" };
const LIMITS = readProviderLimits({}, OPENAI_LIMIT_SETTINGS);

const servers = new LocalServers();

afterEach(async () => {
  await servers.closeAll();
});

function providerWith(parts: Partial<OpenAiProviderParts> = {}): OpenAiProvider {
  return new OpenAiProvider({ apiKey: KEY, limits: LIMITS, promptCaching: true, ...parts });
}

async function providerAnswering(...replies: Parameters<LocalServers["answering"]>) {
  const server = await servers.answering(...replies);
  return { local: server, provider: providerWith({ baseUrl: server.url }) };
}

function embeddingAttemptWith(provider: OpenAiProvider) {
  const [model = ""] = provider.embeddingModels;
  const context = { ...MARKS, signal: new AbortController().signal, handOnToken: () => {} };
  return provider.embeddingOperationFor(model, TEXTS).attempt(context);
}

describe("the embedding model's setting", () => {
  test("is text-embedding-3-small when OPENAI_EMBEDDING_MODEL is unset", () => {
    expect(readModelName({}, OPENAI_EMBEDDING_MODEL_SETTING)).toBe("text-embedding-3-small");
  });

  test("is the value of OPENAI_EMBEDDING_MODEL when it is set", () => {
    const environment = { OPENAI_EMBEDDING_MODEL: "text-embedding-3-large" };
    expect(readModelName(environment, OPENAI_EMBEDDING_MODEL_SETTING)).toBe(
      "text-embedding-3-large",
    );
  });

  test("is the default when OPENAI_EMBEDDING_MODEL is set to nothing", () => {
    const environment = { OPENAI_EMBEDDING_MODEL: "" };
    expect(readModelName(environment, OPENAI_EMBEDDING_MODEL_SETTING)).toBe(
      "text-embedding-3-small",
    );
  });
});

describe("the OpenAI provider's model definitions", () => {
  test("list text-embedding-3-small as the one embedding model when none is given", () => {
    expect(providerWith().embeddingModels).toEqual(["text-embedding-3-small"]);
  });

  test("list the embedding model it is given", () => {
    const provider = providerWith({ embeddingModel: "text-embedding-3-large" });
    expect(provider.embeddingModels).toEqual(["text-embedding-3-large"]);
  });

  test("keep the embedding model out of the models that write, and the reverse", () => {
    const provider = providerWith();
    const writing = new Set<string>(provider.models);
    expect(provider.embeddingModels.filter((model) => writing.has(model))).toEqual([]);
  });
});

describe("one embedding attempt through the openai package", () => {
  test("posts the model, every text and the float encoding to the embeddings endpoint", async () => {
    const { local, provider } = await providerAnswering(replyWith(200, embeddingsAnswer("m", [])));
    await embeddingAttemptWith(provider);
    expect(local.received[0]).toMatchObject({ method: "POST", path: "/embeddings" });
    expect(JSON.parse(local.received[0]?.body ?? "{}")).toEqual({
      model: "text-embedding-3-small",
      input: TEXTS,
      encoding_format: "float",
    });
  });

  test("carries the key as the package sends it, and the request's marks", async () => {
    const { local, provider } = await providerAnswering(replyWith(200, embeddingsAnswer("m", [])));
    await embeddingAttemptWith(provider);
    expect(local.received[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(local.received[0]?.headers["idempotency-key"]).toBe(MARKS.idempotencyKey);
    expect(local.received[0]?.headers["x-request-id"]).toBe(MARKS.requestId);
  });

  test("answers with the whole response, from which the vectors can be read", async () => {
    const answer = embeddingsAnswer("text-embedding-3-small", VECTORS);
    const { provider } = await providerAnswering(replyWith(200, answer));
    const outcome = await embeddingAttemptWith(provider);
    expect(outcome).toMatchObject({ kind: AttemptOutcomeKind.Answered, status: 200 });
    expect(outcome.body).toEqual(answer);
    expect(provider.vectorsOf(outcome.body)).toEqual(VECTORS);
  });

  test("reports a 503 as unavailable, after exactly one request", async () => {
    const { local, provider } = await providerAnswering(
      replyWith(503, { error: { message: "overloaded" } }),
    );
    expect(await embeddingAttemptWith(provider)).toMatchObject({
      kind: AttemptOutcomeKind.AnsweredUnavailable,
      status: 503,
    });
    expect(local.received).toHaveLength(1);
  });

  test("reports a 400 as rejected, with the service's body", async () => {
    const { provider } = await providerAnswering(
      replyWith(400, { error: { message: "no such model" } }),
    );
    const outcome = await embeddingAttemptWith(provider);
    expect(outcome).toMatchObject({ kind: AttemptOutcomeKind.AnsweredRejected, status: 400 });
    expect(outcome.body).toEqual({ message: "no such model" });
  });

  test("reports an attempt whose signal is aborted as timed out", async () => {
    const { provider } = await providerAnswering(replyWith(200, embeddingsAnswer("m", [])));
    const [model = ""] = provider.embeddingModels;
    const context = { ...MARKS, signal: AbortSignal.abort(), handOnToken: () => {} };
    const outcome = await provider.embeddingOperationFor(model, TEXTS).attempt(context);
    expect(outcome.kind).toBe(AttemptOutcomeKind.TimedOut);
  });
});

describe("what the OpenAI provider says it sent for embeddings", () => {
  test("is the body that reached the service and the marks it went out with, without the key", async () => {
    const { local, provider } = await providerAnswering(replyWith(200, embeddingsAnswer("m", [])));
    await embeddingAttemptWith(provider);
    const [model = ""] = provider.embeddingModels;
    const described = provider.embeddingOperationFor(model, TEXTS).describe(MARKS);
    expect(described).toMatchObject({ provider: "openai", model });
    expect(described.body).toEqual(JSON.parse(local.received[0]?.body ?? "{}"));
    expect(described.headers).toEqual({
      "X-Request-Id": local.received[0]?.headers["x-request-id"],
      "Idempotency-Key": local.received[0]?.headers["idempotency-key"],
    });
    expect(JSON.stringify(described)).not.toContain(KEY);
  });
});

describe("reading the vectors out of an embeddings response", () => {
  test("puts each vector at the place of the text it belongs to, whatever order it arrives in", () => {
    const [first = [], second = []] = VECTORS;
    const answer = embeddingsAnswerListing("m", [
      { object: "embedding", index: 1, embedding: second },
      { object: "embedding", index: 0, embedding: first },
    ]);
    expect(providerWith().vectorsOf(answer)).toEqual([first, second]);
  });

  test("gives no vectors for a body that holds none", () => {
    expect(providerWith().vectorsOf({ object: "list" })).toEqual([]);
    expect(providerWith().vectorsOf(undefined)).toEqual([]);
  });
});
