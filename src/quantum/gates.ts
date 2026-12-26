/**
 * Quantum gates and their application to a state vector.
 *
 * A gate is a 2x2 unitary stored row-major as [m00, m01, m10, m11]. Applying a
 * single-qubit gate touches only the amplitude pairs that differ in the target
 * bit; a controlled gate restricts that to amplitudes where every control is 1.
 * Both cost O(2^n). Qubit indices are big-endian (qubit 0 is the MSB).
 */
import { Complex } from "../math/complex";
import { StateVector } from "./state";

type Matrix2 = readonly [Complex, Complex, Complex, Complex];

export class Gate {
  constructor(
    readonly name: string,
    readonly matrix: Matrix2,
    /** Angle parameters (radians) for parametric gates. */
    readonly params: readonly number[] = [],
  ) {}

  static readonly I = new Gate("i", [Complex.ONE, Complex.ZERO, Complex.ZERO, Complex.ONE]);
  static readonly X = new Gate("x", [Complex.ZERO, Complex.ONE, Complex.ONE, Complex.ZERO]);
  static readonly Y = new Gate("y", [Complex.ZERO, Complex.I.negate(), Complex.I, Complex.ZERO]);
  static readonly Z = new Gate("z", [Complex.ONE, Complex.ZERO, Complex.ZERO, Complex.ONE.negate()]);
  static readonly H = new Gate("h", [
    Complex.real(Math.SQRT1_2),
    Complex.real(Math.SQRT1_2),
    Complex.real(Math.SQRT1_2),
    Complex.real(-Math.SQRT1_2),
  ]);
  static readonly S = new Gate("s", [Complex.ONE, Complex.ZERO, Complex.ZERO, Complex.I]);
  static readonly T = new Gate("t", [
    Complex.ONE,
    Complex.ZERO,
    Complex.ZERO,
    Complex.expI(Math.PI / 4),
  ]);

  static phase(lambda: number): Gate {
    return new Gate("p", [Complex.ONE, Complex.ZERO, Complex.ZERO, Complex.expI(lambda)], [lambda]);
  }

  static rx(theta: number): Gate {
    const c = Complex.real(Math.cos(theta / 2));
    const s = new Complex(0, -Math.sin(theta / 2));
    return new Gate("rx", [c, s, s, c], [theta]);
  }

  static ry(theta: number): Gate {
    const c = Complex.real(Math.cos(theta / 2));
    const s = Complex.real(Math.sin(theta / 2));
    return new Gate("ry", [c, s.negate(), s, c], [theta]);
  }

  static rz(theta: number): Gate {
    return new Gate(
      "rz",
      [Complex.expI(-theta / 2), Complex.ZERO, Complex.ZERO, Complex.expI(theta / 2)],
      [theta],
    );
  }
}

function bitMask(numQubits: number, qubit: number): number {
  if (qubit < 0 || qubit >= numQubits) {
    throw new Error(`Qubit ${qubit} out of range for ${numQubits} qubits.`);
  }
  return 1 << (numQubits - 1 - qubit);
}

/** Apply a single-qubit gate to `target`; returns a new state. */
export function applyGate(state: StateVector, gate: Gate, target: number): StateVector {
  const mask = bitMask(state.numQubits, target);
  const [m00, m01, m10, m11] = gate.matrix;
  const amps = state.amplitudes.slice();
  for (let i = 0; i < amps.length; i += 1) {
    if ((i & mask) === 0) {
      const a0 = amps[i];
      const a1 = amps[i | mask];
      amps[i] = m00.mul(a0).add(m01.mul(a1));
      amps[i | mask] = m10.mul(a0).add(m11.mul(a1));
    }
  }
  return new StateVector(state.numQubits, amps);
}

/** Apply `gate` to `target`, only where every control qubit is 1. */
export function applyControlledGate(
  state: StateVector,
  gate: Gate,
  controls: readonly number[],
  target: number,
): StateVector {
  const n = state.numQubits;
  const targetMask = bitMask(n, target);
  let controlMask = 0;
  for (const control of controls) {
    if (control === target) {
      throw new Error("A control qubit cannot be the target.");
    }
    controlMask |= bitMask(n, control);
  }
  const [m00, m01, m10, m11] = gate.matrix;
  const amps = state.amplitudes.slice();
  for (let i = 0; i < amps.length; i += 1) {
    if ((i & targetMask) === 0 && (i & controlMask) === controlMask) {
      const a0 = amps[i];
      const a1 = amps[i | targetMask];
      amps[i] = m00.mul(a0).add(m01.mul(a1));
      amps[i | targetMask] = m10.mul(a0).add(m11.mul(a1));
    }
  }
  return new StateVector(n, amps);
}

/** Swap two qubits by exchanging their bits in every basis index. */
export function applySwap(state: StateVector, a: number, b: number): StateVector {
  const n = state.numQubits;
  if (a === b) {
    return state;
  }
  const maskA = bitMask(n, a);
  const maskB = bitMask(n, b);
  const out = new Array(state.dimension);
  for (let i = 0; i < state.dimension; i += 1) {
    const differ = ((i & maskA) !== 0) !== ((i & maskB) !== 0);
    const j = differ ? i ^ maskA ^ maskB : i;
    out[j] = state.amplitude(i);
  }
  return new StateVector(n, out);
}
