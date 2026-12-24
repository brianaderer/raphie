/**
 * The one definition of a word, shared by everything that counts or reads words: the guards'
 * conditions, the greeting, and the word count of a stored email. A word is a string broken by
 * spaces, so a hyphenated word is one word and a dash standing alone is one too.
 */

const SPACES = /\s+/;

export function wordsOf(text: string): string[] {
  return text.split(SPACES).filter((word) => word !== "");
}
