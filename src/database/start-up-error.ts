/**
 * The database could not be made ready: not started, not reachable, or not brought up to date.
 * Each message says what happened and what to do, for the person who started the tool.
 */
export class DatabaseStartUpError extends Error {}
