/**
 * Circuit optimizer. Repeated local rewrites until nothing changes:
 *
 * - Cancel adjacent self-inverse gates on the same qubits: H/X/Y/Z pairs, a
 *   CNOT/CZ/Toffoli repeated with the same roles, and a repeated SWAP.
 * - Merge adjacent same-axis rotations (rx/ry/rz/p) by summing their angles.
 * - Drop identity rotations (angle 0, modulo 2*pi).
 *
 * "Adjacent" is judged on each qubit's timeline, not raw list position: two ops
 * combine only when the second is the very next op to touch any of the first's
 * qubits and acts on exactly the same qubits, so gates on unrelated qubits in
 * between don't block the rewrite and nothing in between is reordered across a
 * gate it shares a qubit with. Global phase is ignored, as is usual for circuit
 * optimizers.
 */
import { Circuit, Operation, circuitDepth, circuitSize, operationQubits } from "./circuit";
import { Gate } from "./quantum/gates";

export interface Metrics {
  size: number;
  depth: number;
}

export interface OptimizeResult {
  circuit: Circuit;
  before: Metrics;
  after: Metrics;
  passes: number;
}

const INVOLUTIONS = new Set(["h", "x", "y", "z"]);
const ROTATIONS = new Set(["rx", "ry", "rz", "p"]);

function normalizeAngle(theta: number): number {
  const twoPi = 2 * Math.PI;
  let r = theta % twoPi;
  if (r > Math.PI) {
    r -= twoPi;
  } else if (r <= -Math.PI) {
    r += twoPi;
  }
  return r;
}

function makeRotation(name: string, angle: number): Gate {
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
      throw new Error(`not a rotation: ${name}`);
  }
}

function sameSet(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((q) => b.includes(q));
}

function removeTwo(ops: Operation[], i: number, j: number): Operation[] {
  return ops.filter((_, k) => k !== i && k !== j);
}

function isZeroRotation(op: Operation): boolean {
  return (
    op.kind === "gate" &&
    ROTATIONS.has(op.gate.name) &&
    Math.abs(normalizeAngle(op.gate.params[0])) < 1e-9
  );
}

/** Try to combine op i with the next op that touches any of its qubits. */
function combineAt(ops: Operation[], i: number): Operation[] | null {
  const a = ops[i];
  const qa = operationQubits(a);
  let j = -1;
  for (let k = i + 1; k < ops.length; k += 1) {
    if (operationQubits(ops[k]).some((q) => qa.includes(q))) {
      j = k;
      break;
    }
  }
  if (j === -1) {
    return null;
  }
  const b = ops[j];
  const qb = operationQubits(b);
  if (!sameSet(qa, qb)) {
    return null;
  }

  if (a.kind === "gate" && b.kind === "gate" && a.target === b.target) {
    if (INVOLUTIONS.has(a.gate.name) && a.gate.name === b.gate.name) {
      return removeTwo(ops, i, j);
    }
    if (ROTATIONS.has(a.gate.name) && a.gate.name === b.gate.name) {
      const sum = normalizeAngle(a.gate.params[0] + b.gate.params[0]);
      const out = removeTwo(ops, i, j);
      if (Math.abs(sum) >= 1e-9) {
        out.splice(i, 0, { kind: "gate", gate: makeRotation(a.gate.name, sum), target: a.target });
      }
      return out;
    }
    return null;
  }

  if (a.kind === "controlled" && b.kind === "controlled" && a.gate.name === b.gate.name) {
    // CZ is symmetric, so a shared qubit set is enough; CNOT/Toffoli must match
    // control(s) and target exactly.
    if (a.gate.name === "z") {
      return removeTwo(ops, i, j);
    }
    if (a.gate.name === "x" && a.target === b.target && sameSet(a.controls, b.controls)) {
      return removeTwo(ops, i, j);
    }
    return null;
  }

  if (a.kind === "swap" && b.kind === "swap") {
    return removeTwo(ops, i, j);
  }
  return null;
}

export function optimize(circuit: Circuit): OptimizeResult {
  const before: Metrics = { size: circuitSize(circuit), depth: circuitDepth(circuit) };
  let ops = circuit.operations.slice();
  let passes = 0;
  let changed = true;

  while (changed) {
    changed = false;

    const withoutIdentities = ops.filter((op) => !isZeroRotation(op));
    if (withoutIdentities.length !== ops.length) {
      ops = withoutIdentities;
      changed = true;
    }

    for (let i = 0; i < ops.length; i += 1) {
      const combined = combineAt(ops, i);
      if (combined) {
        ops = combined;
        changed = true;
        break;
      }
    }

    if (changed) {
      passes += 1;
    }
  }

  const optimized: Circuit = {
    numQubits: circuit.numQubits,
    operations: ops,
    measured: circuit.measured,
  };
  return {
    circuit: optimized,
    before,
    after: { size: circuitSize(optimized), depth: circuitDepth(optimized) },
    passes,
  };
}
