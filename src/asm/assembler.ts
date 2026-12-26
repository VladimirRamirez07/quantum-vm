/**
 * Assembler: lowers a parsed Program to a Circuit, applying the semantic checks
 * the parser can't: the register must be declared with `qreg` before anything
 * else and exactly once, and every qubit operand must be within it.
 */
import { GateStmt, Program } from "./ast";
import { Circuit, Operation } from "../circuit";
import { Gate } from "../quantum/gates";

export class AssembleError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly col: number,
  ) {
    super(`${line}:${col}: ${message}`);
    this.name = "AssembleError";
  }
}

const SINGLE_GATES: Record<string, Gate> = {
  h: Gate.H,
  x: Gate.X,
  y: Gate.Y,
  z: Gate.Z,
  s: Gate.S,
  t: Gate.T,
};

function parametricGate(name: string, angle: number): Gate {
  switch (name) {
    case "rx":
      return Gate.rx(angle);
    case "ry":
      return Gate.ry(angle);
    case "rz":
      return Gate.rz(angle);
    case "p":
      return Gate.phase(angle);
    default:
      throw new Error(`not a parametric gate: ${name}`);
  }
}

function lowerGate(stmt: GateStmt): Operation {
  const [a, b, c] = stmt.qubits;
  switch (stmt.name) {
    case "h":
    case "x":
    case "y":
    case "z":
    case "s":
    case "t":
      return { kind: "gate", gate: SINGLE_GATES[stmt.name], target: a };
    case "rx":
    case "ry":
    case "rz":
    case "p":
      return { kind: "gate", gate: parametricGate(stmt.name, stmt.angles[0]), target: a };
    case "cx":
      return { kind: "controlled", gate: Gate.X, controls: [a], target: b };
    case "cz":
      return { kind: "controlled", gate: Gate.Z, controls: [a], target: b };
    case "ccx":
      return { kind: "controlled", gate: Gate.X, controls: [a, b], target: c };
    case "swap":
      return { kind: "swap", a, b };
    default:
      throw new Error(`no lowering for gate: ${stmt.name}`);
  }
}

export function assemble(program: Program): Circuit {
  const { statements } = program;
  if (statements.length === 0 || statements[0].kind !== "qreg") {
    const at = statements[0] ?? { line: 1, col: 1 };
    throw new AssembleError("program must start with a qreg declaration", at.line, at.col);
  }

  const numQubits = statements[0].size;
  const operations: Operation[] = [];
  let measured = false;

  for (let i = 1; i < statements.length; i += 1) {
    const stmt = statements[i];
    if (stmt.kind === "qreg") {
      throw new AssembleError("qreg can only be declared once", stmt.line, stmt.col);
    }
    if (stmt.kind === "measure") {
      measured = true;
      continue;
    }
    for (const q of stmt.qubits) {
      if (q >= numQubits) {
        throw new AssembleError(
          `qubit q${q} is out of range for a ${numQubits}-qubit register`,
          stmt.line,
          stmt.col,
        );
      }
    }
    operations.push(lowerGate(stmt));
  }

  return { numQubits, operations, measured };
}
