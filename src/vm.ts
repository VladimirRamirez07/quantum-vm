/**
 * The virtual machine: run a circuit on the state-vector engine and, when the
 * program measures, sample the outcome over a number of shots.
 */
import { Circuit } from "./circuit";
import { applyControlledGate, applyGate, applySwap } from "./quantum/gates";
import { Rng, sample } from "./quantum/measure";
import { StateVector } from "./quantum/state";

/** Evolve the |0...0> input through the circuit's operations. */
export function runCircuit(circuit: Circuit): StateVector {
  let state = StateVector.zero(circuit.numQubits);
  for (const op of circuit.operations) {
    if (op.kind === "gate") {
      state = applyGate(state, op.gate, op.target);
    } else if (op.kind === "controlled") {
      state = applyControlledGate(state, op.gate, op.controls, op.target);
    } else {
      state = applySwap(state, op.a, op.b);
    }
  }
  return state;
}

export interface RunResult {
  state: StateVector;
  probabilities: number[];
  shots: number;
  /** Outcome histogram, present only when the program measures and shots > 0. */
  counts: Map<string, number> | null;
  measured: boolean;
}

export interface RunOptions {
  shots?: number;
  rng?: Rng;
}

export function run(circuit: Circuit, options: RunOptions = {}): RunResult {
  const state = runCircuit(circuit);
  const shots = options.shots ?? 0;
  const counts = circuit.measured && shots > 0 ? sample(state, shots, options.rng) : null;
  return {
    state,
    probabilities: state.probabilities(),
    shots,
    counts,
    measured: circuit.measured,
  };
}
