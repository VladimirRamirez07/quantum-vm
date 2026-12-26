/**
 * The instruction set: for each gate mnemonic, how many angle parameters and how
 * many qubit operands it takes. Shared by the parser (to parse and arity-check)
 * and later by the assembler and optimizer.
 */
export interface GateSpec {
  /** Number of angle parameters (0 or 1 here). */
  params: number;
  /** Number of qubit operands. */
  qubits: number;
}

export const GATE_SPECS: Record<string, GateSpec> = {
  h: { params: 0, qubits: 1 },
  x: { params: 0, qubits: 1 },
  y: { params: 0, qubits: 1 },
  z: { params: 0, qubits: 1 },
  s: { params: 0, qubits: 1 },
  t: { params: 0, qubits: 1 },
  rx: { params: 1, qubits: 1 },
  ry: { params: 1, qubits: 1 },
  rz: { params: 1, qubits: 1 },
  p: { params: 1, qubits: 1 },
  cx: { params: 0, qubits: 2 },
  cz: { params: 0, qubits: 2 },
  swap: { params: 0, qubits: 2 },
  ccx: { params: 0, qubits: 3 },
};

export function isGate(name: string): boolean {
  return Object.prototype.hasOwnProperty.call(GATE_SPECS, name);
}
