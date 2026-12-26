/**
 * Parser: turns a token stream into a Program. It is line-oriented (one statement
 * per line), evaluates angle expressions to numbers, and arity-checks each gate
 * against the ISA. Errors carry the offending token's line and column.
 *
 * Grammar (per statement):
 *   qreg <int>
 *   measure
 *   <gate> <angle>?* <qubit>+        (counts come from GATE_SPECS)
 * angle   := term (("+"|"-") term)*
 * term    := factor (("*"|"/") factor)*
 * factor  := "-" factor | number | "pi"
 * qubit   := "q" <int>
 */
import { GateStmt, Program, ParseError, QregStmt, Stmt } from "./ast";
import { GATE_SPECS, isGate } from "./isa";
import { Token, TokenType } from "./token";

export function parse(tokens: Token[]): Program {
  let pos = 0;

  const peek = (): Token => tokens[pos];
  const next = (): Token => tokens[pos++];
  const atLineEnd = (): boolean =>
    peek().type === TokenType.Newline || peek().type === TokenType.Eof;

  function parseQubit(): number {
    const tok = peek();
    if (tok.type !== TokenType.Ident || !/^q\d+$/.test(tok.value)) {
      throw new ParseError(`expected a qubit like q0, got '${tok.value || "end of line"}'`, tok.line, tok.col);
    }
    next();
    return Number(tok.value.slice(1));
  }

  // --- angle expression (evaluated to a number) ---

  const isExprToken = (tok: Token): boolean =>
    tok.type === TokenType.Number ||
    tok.type === TokenType.Op ||
    (tok.type === TokenType.Ident && tok.value === "pi");

  function parseFactor(): number {
    const tok = peek();
    if (tok.type === TokenType.Op && tok.value === "-") {
      next();
      return -parseFactor();
    }
    if (tok.type === TokenType.Op && tok.value === "+") {
      next();
      return parseFactor();
    }
    if (tok.type === TokenType.Number) {
      next();
      return parseFloat(tok.value);
    }
    if (tok.type === TokenType.Ident && tok.value === "pi") {
      next();
      return Math.PI;
    }
    throw new ParseError(`expected a number or pi, got '${tok.value || "end of line"}'`, tok.line, tok.col);
  }

  function parseTerm(): number {
    let value = parseFactor();
    while (peek().type === TokenType.Op && (peek().value === "*" || peek().value === "/")) {
      const op = next().value;
      const rhs = parseFactor();
      value = op === "*" ? value * rhs : value / rhs;
    }
    return value;
  }

  function parseAngle(): number {
    let value = parseTerm();
    while (peek().type === TokenType.Op && (peek().value === "+" || peek().value === "-")) {
      const op = next().value;
      const rhs = parseTerm();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }

  function parseStatement(): Stmt {
    const head = next(); // mnemonic Ident (guaranteed by caller)
    const name = head.value;

    if (name === "qreg") {
      const tok = peek();
      if (tok.type !== TokenType.Number || !/^\d+$/.test(tok.value)) {
        throw new ParseError(`qreg expects a whole number of qubits`, tok.line, tok.col);
      }
      next();
      const size = Number(tok.value);
      if (size < 1) {
        throw new ParseError(`qreg size must be at least 1`, tok.line, tok.col);
      }
      return { kind: "qreg", size, line: head.line, col: head.col } satisfies QregStmt;
    }

    if (name === "measure") {
      return { kind: "measure", line: head.line, col: head.col };
    }

    if (!isGate(name)) {
      throw new ParseError(`unknown instruction '${name}'`, head.line, head.col);
    }

    const spec = GATE_SPECS[name];
    const angles: number[] = [];
    for (let a = 0; a < spec.params; a += 1) {
      if (!isExprToken(peek())) {
        throw new ParseError(`${name} expects an angle argument`, peek().line, peek().col);
      }
      angles.push(parseAngle());
    }
    const qubits: number[] = [];
    for (let q = 0; q < spec.qubits; q += 1) {
      qubits.push(parseQubit());
    }
    // Reject a qubit used twice in the same multi-qubit gate.
    if (new Set(qubits).size !== qubits.length) {
      throw new ParseError(`${name} uses the same qubit more than once`, head.line, head.col);
    }
    return { kind: "gate", name, angles, qubits, line: head.line, col: head.col } satisfies GateStmt;
  }

  const statements: Stmt[] = [];
  while (peek().type !== TokenType.Eof) {
    if (peek().type === TokenType.Newline) {
      next();
      continue;
    }
    if (peek().type !== TokenType.Ident) {
      throw new ParseError(`expected an instruction, got '${peek().value}'`, peek().line, peek().col);
    }
    statements.push(parseStatement());
    if (!atLineEnd()) {
      const tok = peek();
      throw new ParseError(`unexpected '${tok.value}' after instruction`, tok.line, tok.col);
    }
  }
  return { statements };
}
