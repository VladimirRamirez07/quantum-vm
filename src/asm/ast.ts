/**
 * The parsed program: a flat list of statements. Angle expressions are evaluated
 * to numbers at parse time, so a GateStmt already carries concrete radians.
 */
export interface QregStmt {
  kind: "qreg";
  size: number;
  line: number;
  col: number;
}

export interface GateStmt {
  kind: "gate";
  name: string;
  angles: number[];
  qubits: number[];
  line: number;
  col: number;
}

export interface MeasureStmt {
  kind: "measure";
  line: number;
  col: number;
}

export type Stmt = QregStmt | GateStmt | MeasureStmt;

export interface Program {
  statements: Stmt[];
}

/** A parsing error carrying the source position where it occurred. */
export class ParseError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly col: number,
  ) {
    super(`${line}:${col}: ${message}`);
    this.name = "ParseError";
  }
}
