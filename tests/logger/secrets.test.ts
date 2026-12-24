import { describe, expect, test } from "vitest";
import {
  DEEPEST_SEARCHED,
  SecretValueStream,
  SHORTEST_SECRET,
  withSecretsHidden,
  withSecretValuesRemoved,
} from "../../src/logger/secrets.ts";

/** The edges of the two guards that keep the program's secrets out of what it writes. */

const KEY = "sk-not-a-real-key-0123456789";
const PLACEHOLDER_OF_KEY = `[hidden, ${KEY.length} characters]`;

describe("the search by value, at its edges", () => {
  test("a value exactly as long as the shortest searched is removed", () => {
    const shortest = "s".repeat(SHORTEST_SECRET);
    expect(withSecretValuesRemoved(`a ${shortest} b`, [shortest])).toBe(
      `a [hidden, ${SHORTEST_SECRET} characters] b`,
    );
  });

  test("a value one character shorter than that is left alone", () => {
    const tooShort = "s".repeat(SHORTEST_SECRET - 1);
    expect(withSecretValuesRemoved(`a ${tooShort} b`, [tooShort])).toBe(`a ${tooShort} b`);
  });

  test("a secret at the very start of a line is removed", () => {
    expect(withSecretValuesRemoved(`${KEY} was sent`, [KEY])).toBe(
      `${PLACEHOLDER_OF_KEY} was sent`,
    );
  });

  test("a secret at the very end of a line is removed", () => {
    expect(withSecretValuesRemoved(`sent ${KEY}`, [KEY])).toBe(`sent ${PLACEHOLDER_OF_KEY}`);
  });

  test("a line that is nothing but the secret becomes its placeholder", () => {
    expect(withSecretValuesRemoved(KEY, [KEY])).toBe(PLACEHOLDER_OF_KEY);
  });

  test("two copies of one secret in a line are both removed", () => {
    expect(withSecretValuesRemoved(`${KEY} and ${KEY}`, [KEY])).toBe(
      `${PLACEHOLDER_OF_KEY} and ${PLACEHOLDER_OF_KEY}`,
    );
  });

  test("two different secrets in a line are both removed", () => {
    const password = "a-database-password";
    const removed = withSecretValuesRemoved(`${KEY} ${password}`, [KEY, password]);
    expect(removed).toBe(`${PLACEHOLDER_OF_KEY} [hidden, ${password.length} characters]`);
  });

  test("a secret that contains another is removed whole, whichever is given first", () => {
    const password = "pass-for-the-db";
    const address = `postgres://someone:${password}@db.example.com/raphie`;
    for (const order of [
      [address, password],
      [password, address],
    ]) {
      expect(withSecretValuesRemoved(`at ${address}`, order)).toBe(
        `at [hidden, ${address.length} characters]`,
      );
    }
  });

  test("two secrets that overlap in a line are covered by one mark as long as both", () => {
    const first = "overlap-AAAA-BBBB";
    const second = "BBBB-CCCC-overlap";
    const line = "overlap-AAAA-BBBB-CCCC-overlap";
    expect(withSecretValuesRemoved(`[${line}]`, [first, second])).toBe(
      `[[hidden, ${line.length} characters]]`,
    );
  });

  test("a secret written as JSON writes it, with its quote escaped, is removed", () => {
    const awkward = 'pass"word-with-a-quote';
    const line = JSON.stringify({ note: awkward });
    expect(withSecretValuesRemoved(line, [awkward])).not.toContain("word-with-a-quote");
  });

  test("the same secret in plain text, with its quote as it is, is removed", () => {
    const awkward = 'pass"word-with-a-quote';
    expect(withSecretValuesRemoved(`note: ${awkward}`, [awkward])).not.toContain(
      "word-with-a-quote",
    );
  });
});

describe("the search by name, at the depth limit", () => {
  function nestedIn(wrappers: number): unknown {
    let nested: unknown = "the bottom";
    for (let depth = 0; depth < wrappers; depth++) nested = { inner: nested };
    return nested;
  }

  test("a value inside exactly as many objects as the limit is kept", () => {
    const searched = JSON.stringify(withSecretsHidden(nestedIn(DEEPEST_SEARCHED)));
    expect(searched).toContain("the bottom");
    expect(searched).not.toContain("[Too deep]");
  });

  test("an object one deeper than that is cut off", () => {
    const searched = JSON.stringify(withSecretsHidden(nestedIn(DEEPEST_SEARCHED + 1)));
    expect(searched).not.toContain("the bottom");
    expect(searched).toContain("[Too deep]");
  });

  test("a field named as a secret at the deepest searched object is still hidden", () => {
    let nested: unknown = { authorization: KEY };
    for (let depth = 0; depth < DEEPEST_SEARCHED - 1; depth++) nested = { inner: nested };
    expect(JSON.stringify(withSecretsHidden(nested))).not.toContain(KEY);
  });
});

describe("text that arrives in pieces", () => {
  function streamed(pieces: string[], secretValues: string[] = [KEY]) {
    const passedOn: string[] = [];
    const stream = new SecretValueStream(secretValues, (text) => passedOn.push(text));
    const afterEachPiece = pieces.map((piece) => {
      stream.write(piece);
      return passedOn.join("");
    });
    stream.end();
    return { afterEachPiece, whole: passedOn.join("") };
  }

  test("a secret split across two pieces is removed", () => {
    const { whole } = streamed(["Your key is ", KEY.slice(0, 10), KEY.slice(10), "."]);
    expect(whole).toBe(`Your key is ${PLACEHOLDER_OF_KEY}.`);
  });

  test("a secret split into single characters is removed", () => {
    expect(streamed([...`<${KEY}>`]).whole).toBe(`<${PLACEHOLDER_OF_KEY}>`);
  });

  test("no part of a secret is passed on before the piece that completes it", () => {
    const { afterEachPiece } = streamed(["a ", KEY.slice(0, 10), KEY.slice(10)]);
    expect(afterEachPiece.join("|")).not.toContain(KEY.slice(0, 3));
  });

  test("text that cannot be the start of a secret is passed on at once", () => {
    const { afterEachPiece } = streamed(["Hello", " Jane."]);
    expect(afterEachPiece).toEqual(["Hello", "Hello Jane."]);
  });

  test("a start held back that turns out not to be a secret is passed on unchanged", () => {
    const { afterEachPiece, whole } = streamed(["a sk-not", " here"]);
    expect(afterEachPiece[0]).toBe("a ");
    expect(whole).toBe("a sk-not here");
  });

  test("what is held back when the text ends is passed on", () => {
    expect(streamed(["ends with sk-no"]).whole).toBe("ends with sk-no");
  });

  test("with no secret values, every piece is passed on as it is", () => {
    expect(streamed(["sk-", "not"], []).afterEachPiece).toEqual(["sk-", "sk-not"]);
  });
});
