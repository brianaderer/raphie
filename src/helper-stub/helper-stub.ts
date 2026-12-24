import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * A stand-in for the go-to-market helper endpoint, on this machine, for work offline and while
 * the real one is down (plans/06-helper-stub.md). It is a real HTTP server, so the requester,
 * its limits, its retries and the log are exercised exactly as against the real endpoint.
 */

export enum StubScenario {
  /** What the brief describes: mostly fast, now and then slow, now and then a 503. */
  AsSpecified = "as-specified",
  /** What the real endpoint did on 2026-12-23: a 503 to every valid request. */
  AlwaysUnavailable = "always-unavailable",
  HighConfidence = "high-confidence",
  LowConfidence = "low-confidence",
}

export interface HelperStub {
  url: string;
  close(): Promise<void>;
}

export interface StubOptions {
  /** Numbers from 0 up to 1. A test hands in its own, so a run can be repeated exactly. */
  random?: () => number;
  quickestSlowMs?: number;
  slowestMs?: number;
}

interface Hints {
  vertical: string;
  companyType: string;
  operatingRegions: string[];
  supportMotion: string;
  isCryptoRelated: boolean;
  kycAmlIntensity: string;
  confidence: number;
}

const HELPER_PATH = "/company-analysis";
const LOCAL_ADDRESS = "127.0.0.1";
const HIGH_CONFIDENCE = 0.85;
const LOW_CONFIDENCE = 0.15;
// "A small percentage of the time" and "occasionally", in the brief's words.
const SHARE_UNAVAILABLE = 0.1;
const SHARE_SLOW = 0.1;
const DEFAULT_QUICKEST_SLOW_MS = 3_000;
const DEFAULT_SLOWEST_MS = 8_000;

const OPERATOR: Hints = {
  vertical: "igaming",
  companyType: "operator",
  operatingRegions: ["US"],
  supportMotion: "high_volume",
  isCryptoRelated: false,
  kycAmlIntensity: "high",
  confidence: HIGH_CONFIDENCE,
};
const PAYMENTS_SUPPLIER: Hints = {
  ...OPERATOR,
  companyType: "b2b_platform",
  supportMotion: "mixed",
  isCryptoRelated: true,
};
// The stand-in has no model. It knows the companies the brief names; for any other it answers
// as an endpoint that does not know the company would: with low confidence.
const KNOWN_COMPANIES = new Map<string, Hints>([
  ["big bet sports", OPERATOR],
  ["riverline sportsbook", OPERATOR],
  ["apexpay gaming", PAYMENTS_SUPPLIER],
]);
const UNKNOWN_COMPANY: Hints = {
  vertical: "unknown",
  companyType: "unknown",
  operatingRegions: [],
  supportMotion: "unknown",
  isCryptoRelated: false,
  kycAmlIntensity: "unknown",
  confidence: LOW_CONFIDENCE,
};
/** The `error` of every 503 the real endpoint was seen to send. */
export const HELPER_FAILURE_ERROR = "Failed to analyze company go-to-market hints";
/** The real endpoint's 503 when it refuses a request without working on it. */
export const UNAVAILABLE_BODY = {
  error: HELPER_FAILURE_ERROR,
  message: "API service temporarily unavailable",
};

/** One answer to a request: its status, its body, and how long to hold it before it is sent. */
export interface HelperAnswer {
  status: number;
  body: object | string;
  delayMs?: number;
}

/** What a request said of the company, trimmed. A part the body did not carry is empty. */
export interface CompanyInRequest {
  name: string;
  description: string;
}

/** What answers a valid request: the stub's scenarios, or the helper mock. */
export interface HelperResponder {
  /** Whether the request says enough of the company to be answered, or gets a 400. */
  canAnswer(company: CompanyInRequest): boolean;
  /** The answer, which may take time to work out. */
  answer(company: CompanyInRequest): HelperAnswer | Promise<HelperAnswer>;
}

const ANSWERED_STATUS = 200;
const REFUSED_STATUS = 400;
const NOT_FOUND_STATUS = 404;
const BROKEN_ANSWER_STATUS = 500;
const UNAVAILABLE_STATUS = 503;

const NAME_REQUIRED_BODY = {
  success: false,
  error: 'Field "name" is required and cannot be empty',
};

const UNAVAILABLE_ANSWER: HelperAnswer = { status: UNAVAILABLE_STATUS, body: UNAVAILABLE_BODY };

export function startHelperStub(
  scenario: StubScenario,
  options: StubOptions = {},
): Promise<HelperStub> {
  return startHelperServer(stubResponder(scenario, options));
}

/** Serves the helper's path on a free local port, with the responder answering valid requests. */
export async function startHelperServer(responder: HelperResponder): Promise<HelperStub> {
  const server = createServer((request, response) => {
    readBody(request)
      .then((body) => answerTo(request, body, responder))
      .then(
        (answer) => send(response, request, answer),
        (error) => send(response, request, { status: BROKEN_ANSWER_STATUS, body: String(error) }),
      );
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, LOCAL_ADDRESS, resolve);
  });
  return { url: urlOf(server), close: () => closed(server) };
}

function urlOf(server: Server): string {
  return `http://${LOCAL_ADDRESS}:${(server.address() as AddressInfo).port}${HELPER_PATH}`;
}

async function closed(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => resolve(body));
  });
}

/** The checks the real endpoint was seen to make, in the order it makes them. */
async function answerTo(
  request: IncomingMessage,
  body: string,
  responder: HelperResponder,
): Promise<HelperAnswer> {
  if (request.method !== "POST" || request.url !== HELPER_PATH)
    return { status: NOT_FOUND_STATUS, body: "404 Not Found" };
  const company = companyIn(body);
  if (company === undefined)
    return { status: REFUSED_STATUS, body: "Malformed JSON in request body" };
  if (!responder.canAnswer(company)) return { status: REFUSED_STATUS, body: NAME_REQUIRED_BODY };
  return responder.answer(company);
}

/** The company in the body, or undefined when the body is not JSON. */
function companyIn(body: string): CompanyInRequest | undefined {
  try {
    const parsed: unknown = JSON.parse(body);
    const fields = typeof parsed === "object" && parsed !== null ? parsed : {};
    return { name: textOf(fields, "name"), description: textOf(fields, "description") };
  } catch {
    return undefined;
  }
}

function textOf(fields: object, field: "name" | "description"): string {
  const value = (fields as Record<string, unknown>)[field];
  return typeof value === "string" ? value.trim() : "";
}

/** The stub's own scenarios all need a name, as the brief's request does. */
function stubResponder(scenario: StubScenario, options: StubOptions): HelperResponder {
  const answerFor = answererFor(scenario, options);
  return {
    canAnswer: (company) => company.name !== "",
    answer: (company) => answerFor(company.name),
  };
}

function answererFor(scenario: StubScenario, options: StubOptions): (name: string) => HelperAnswer {
  const answerers: Record<StubScenario, (name: string) => HelperAnswer> = {
    [StubScenario.AsSpecified]: asSpecified(options),
    [StubScenario.AlwaysUnavailable]: () => UNAVAILABLE_ANSWER,
    [StubScenario.HighConfidence]: answerWithConfidence(HIGH_CONFIDENCE),
    [StubScenario.LowConfidence]: answerWithConfidence(LOW_CONFIDENCE),
  };
  return answerers[scenario];
}

/** The company's hints, whoever it is, stated with the confidence given. */
function answerWithConfidence(confidence: number): (name: string) => HelperAnswer {
  return (name) => ({ status: ANSWERED_STATUS, body: { ...hintsFor(name), confidence } });
}

function asSpecified(options: StubOptions): (name: string) => HelperAnswer {
  const random = options.random ?? Math.random;
  const quickestSlowMs = options.quickestSlowMs ?? DEFAULT_QUICKEST_SLOW_MS;
  const slowestMs = options.slowestMs ?? DEFAULT_SLOWEST_MS;
  return (name) => {
    if (random() < SHARE_UNAVAILABLE) return UNAVAILABLE_ANSWER;
    const isSlow = random() < SHARE_SLOW;
    const delayMs = isSlow ? quickestSlowMs + random() * (slowestMs - quickestSlowMs) : 0;
    return { status: ANSWERED_STATUS, body: hintsFor(name), delayMs };
  };
}

function hintsFor(name: string): Hints {
  return KNOWN_COMPANIES.get(name.toLowerCase()) ?? UNKNOWN_COMPANY;
}

function send(response: ServerResponse, request: IncomingMessage, answer: HelperAnswer): void {
  // The asker went while the answer was worked out: there is no one to send it to.
  if (response.destroyed) return;
  const isJson = typeof answer.body !== "string";
  const requestId = request.headers["x-request-id"];
  const delay = setTimeout(() => {
    response.writeHead(answer.status, {
      "Content-Type": isJson ? "application/json" : "text/plain",
      ...(typeof requestId === "string" ? { "X-Request-Id": requestId } : {}),
    });
    response.end(isJson ? JSON.stringify(answer.body) : answer.body);
  }, answer.delayMs ?? 0);
  // An asker that has gone, or a stand-in being closed, ends the wait: a timer left behind
  // would keep the whole program from ending until the delay ran out.
  response.once("close", () => clearTimeout(delay));
}
