/**
 * Token types for the QVM assembly language. See docs/language.md for the syntax.
 *
 * The lexer stays deliberately simple: identifiers cover gate names, qubit
 * references (q0, q1, ...) and the `pi` constant; numbers are angle literals;
 * operators support angle expressions like `pi/2`; newlines separate statements.
 */
export enum TokenType {
  Ident = "ident",
  Number = "number",
  Op = "op",
  Newline = "newline",
  Eof = "eof",
}

export interface Token {
  type: TokenType;
  value: string;
  /** 1-based line and column of the token's first character. */
  line: number;
  col: number;
}

/** A lexing error carrying the source position where it occurred. */
export class LexError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly col: number,
  ) {
    super(`${line}:${col}: ${message}`);
    this.name = "LexError";
  }
}
