/**
 * Lexer: turns QVM assembly source into a flat list of tokens, tracking the line
 * and column of each so the parser can report precise errors. Whitespace is
 * skipped; `#` and `;` begin comments; every statement is separated by a Newline
 * token and the stream ends with an Eof token.
 */
import { LexError, Token, TokenType } from "./token";

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function isIdentStart(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_";
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || isDigit(ch);
}

const OPERATORS = new Set(["+", "-", "*", "/"]);

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let col = 1;

  const advance = (): string => {
    const ch = source[i];
    i += 1;
    if (ch === "\n") {
      line += 1;
      col = 1;
    } else {
      col += 1;
    }
    return ch;
  };

  while (i < source.length) {
    const ch = source[i];

    if (ch === " " || ch === "\t" || ch === "\r") {
      advance();
      continue;
    }

    if (ch === "#" || ch === ";") {
      while (i < source.length && source[i] !== "\n") {
        advance();
      }
      continue;
    }

    if (ch === "\n") {
      tokens.push({ type: TokenType.Newline, value: "\n", line, col });
      advance();
      continue;
    }

    const startLine = line;
    const startCol = col;

    if (isIdentStart(ch)) {
      let value = "";
      while (i < source.length && isIdentPart(source[i])) {
        value += advance();
      }
      tokens.push({ type: TokenType.Ident, value, line: startLine, col: startCol });
      continue;
    }

    if (isDigit(ch) || (ch === "." && isDigit(source[i + 1] ?? ""))) {
      let value = "";
      let seenDot = false;
      while (i < source.length && (isDigit(source[i]) || (source[i] === "." && !seenDot))) {
        if (source[i] === ".") {
          seenDot = true;
        }
        value += advance();
      }
      tokens.push({ type: TokenType.Number, value, line: startLine, col: startCol });
      continue;
    }

    if (OPERATORS.has(ch)) {
      tokens.push({ type: TokenType.Op, value: ch, line: startLine, col: startCol });
      advance();
      continue;
    }

    throw new LexError(`unexpected character '${ch}'`, startLine, startCol);
  }

  tokens.push({ type: TokenType.Eof, value: "", line, col });
  return tokens;
}
