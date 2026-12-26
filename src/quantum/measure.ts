/**
 * Measurement: reading classical results out of a state. measureAll collapses the
 * register by the Born rule; sample reports an outcome histogram over many shots
 * of the same prepared state (without collapsing it). Randomness goes through an
 * injectable rng (default Math.random) so tests are deterministic.
 */
import { StateVector } from "./state";

export type Rng = () => number;

/** Big-endian bit string of a basis index, e.g. index 1 of 2 qubits -> "01". */
export function bitString(index: number, numQubits: number): string {
  let s = "";
  for (let k = 0; k < numQubits; k += 1) {
    s += (index >> (numQubits - 1 - k)) & 1;
  }
  return s;
}

function sampleIndex(probabilities: readonly number[], rng: Rng): number {
  const r = rng();
  let acc = 0;
  for (let i = 0; i < probabilities.length; i += 1) {
    acc += probabilities[i];
    if (r < acc) {
      return i;
    }
  }
  return probabilities.length - 1;
}

export interface MeasurementResult {
  outcome: number;
  bits: string;
  state: StateVector;
}

/** Measure every qubit, collapsing to a single basis state. */
export function measureAll(state: StateVector, rng: Rng = Math.random): MeasurementResult {
  const outcome = sampleIndex(state.probabilities(), rng);
  return {
    outcome,
    bits: bitString(outcome, state.numQubits),
    state: StateVector.basis(state.numQubits, outcome),
  };
}

/** Sample the outcome `shots` times from the same state; returns a histogram. */
export function sample(
  state: StateVector,
  shots: number,
  rng: Rng = Math.random,
): Map<string, number> {
  if (shots < 0 || !Number.isInteger(shots)) {
    throw new Error("shots must be a non-negative integer.");
  }
  const probabilities = state.probabilities();
  const counts = new Map<string, number>();
  for (let s = 0; s < shots; s += 1) {
    const key = bitString(sampleIndex(probabilities, rng), state.numQubits);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
