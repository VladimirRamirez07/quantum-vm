/**
 * Pure state of n qubits: a dense vector of 2^n complex amplitudes.
 *
 * Big-endian qubit ordering (qubit 0 is the most significant bit), so for two
 * qubits the basis order is |00>, |01>, |10>, |11>. Immutable: gates and
 * measurements return a new StateVector.
 */
import { Complex } from "../math/complex";

export class StateVector {
  readonly numQubits: number;
  readonly amplitudes: readonly Complex[];

  constructor(numQubits: number, amplitudes: readonly Complex[]) {
    if (numQubits < 1) {
      throw new Error("A state needs at least one qubit.");
    }
    if (amplitudes.length !== 1 << numQubits) {
      throw new Error(`Expected ${1 << numQubits} amplitudes, got ${amplitudes.length}.`);
    }
    this.numQubits = numQubits;
    this.amplitudes = amplitudes;
  }

  get dimension(): number {
    return this.amplitudes.length;
  }

  static zero(numQubits: number): StateVector {
    return StateVector.basis(numQubits, 0);
  }

  static basis(numQubits: number, index: number): StateVector {
    const dimension = 1 << numQubits;
    if (index < 0 || index >= dimension) {
      throw new Error(`Basis index ${index} out of range for ${numQubits} qubits.`);
    }
    const amplitudes = new Array<Complex>(dimension).fill(Complex.ZERO);
    amplitudes[index] = Complex.ONE;
    return new StateVector(numQubits, amplitudes);
  }

  static fromBits(bits: readonly number[]): StateVector {
    let index = 0;
    for (const bit of bits) {
      if (bit !== 0 && bit !== 1) {
        throw new Error("Qubit values must be 0 or 1.");
      }
      index = (index << 1) | bit;
    }
    return StateVector.basis(bits.length, index);
  }

  amplitude(index: number): Complex {
    return this.amplitudes[index];
  }

  probabilities(): number[] {
    return this.amplitudes.map((a) => a.absSq());
  }

  norm(): number {
    let sum = 0;
    for (const a of this.amplitudes) {
      sum += a.absSq();
    }
    return Math.sqrt(sum);
  }

  isNormalized(epsilon = 1e-9): boolean {
    return Math.abs(this.norm() - 1) <= epsilon;
  }

  equals(other: StateVector, epsilon = 1e-9): boolean {
    return (
      this.numQubits === other.numQubits &&
      this.amplitudes.every((a, i) => a.equals(other.amplitudes[i], epsilon))
    );
  }
}
