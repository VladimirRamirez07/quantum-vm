/**
 * A circuit: the register size plus an ordered list of operations that reference
 * engine gates. This is the intermediate form between the parsed program and the
 * VM runner, and what the optimizer rewrites.
 */
import { Gate } from "./quantum/gates";

export type Operation =
  | { kind: "gate"; gate: Gate; target: number }
  | { kind: "controlled"; gate: Gate; controls: number[]; target: number }
  | { kind: "swap"; a: number; b: number };

export interface Circuit {
  numQubits: number;
  operations: Operation[];
  /** Whether the program ends with a measurement of all qubits. */
  measured: boolean;
}

/** The qubit indices an operation touches. */
export function operationQubits(op: Operation): number[] {
  if (op.kind === "gate") {
    return [op.target];
  }
  if (op.kind === "controlled") {
    return [...op.controls, op.target];
  }
  return [op.a, op.b];
}

export function circuitSize(circuit: Circuit): number {
  return circuit.operations.length;
}

/**
 * Circuit depth: the number of layers when operations on disjoint qubits run in
 * parallel. Each operation sits one layer after the latest among its qubits.
 */
export function circuitDepth(circuit: Circuit): number {
  const layerOf = new Array<number>(circuit.numQubits).fill(0);
  let depth = 0;
  for (const op of circuit.operations) {
    const qubits = operationQubits(op);
    const layer = 1 + Math.max(...qubits.map((q) => layerOf[q]));
    for (const q of qubits) {
      layerOf[q] = layer;
    }
    depth = Math.max(depth, layer);
  }
  return depth;
}
