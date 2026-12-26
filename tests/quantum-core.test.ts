import { describe, expect, it } from "vitest";
import { Complex } from "../src/math/complex";
import { Gate, applyControlledGate, applyGate, applySwap } from "../src/quantum/gates";
import { bitString, measureAll, sample } from "../src/quantum/measure";
import { StateVector } from "../src/quantum/state";

function fakeRng(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe("state vector", () => {
  it("creates basis states and reports probabilities", () => {
    expect(StateVector.zero(2).probabilities()).toEqual([1, 0, 0, 0]);
    expect(StateVector.fromBits([0, 1]).equals(StateVector.basis(2, 1))).toBe(true);
    expect(StateVector.fromBits([1, 0]).equals(StateVector.basis(2, 2))).toBe(true);
  });
});

describe("gates", () => {
  it("X flips |0> to |1>", () => {
    expect(applyGate(StateVector.fromBits([0]), Gate.X, 0).equals(StateVector.fromBits([1]))).toBe(
      true,
    );
  });

  it("H makes an equal superposition and is its own inverse", () => {
    const plus = applyGate(StateVector.fromBits([0]), Gate.H, 0);
    expect(plus.probabilities()[0]).toBeCloseTo(0.5);
    expect(applyGate(plus, Gate.H, 0).equals(StateVector.fromBits([0]))).toBe(true);
  });

  it("Z and S apply the right phases", () => {
    expect(applyGate(StateVector.fromBits([1]), Gate.Z, 0).amplitude(1).equals(new Complex(-1, 0))).toBe(
      true,
    );
    expect(applyGate(StateVector.fromBits([1]), Gate.S, 0).amplitude(1).equals(Complex.I)).toBe(true);
  });

  it("builds a Bell state with H + CNOT", () => {
    let s = applyGate(StateVector.fromBits([0, 0]), Gate.H, 0);
    s = applyControlledGate(s, Gate.X, [0], 1);
    const p = s.probabilities();
    expect(p[0]).toBeCloseTo(0.5);
    expect(p[3]).toBeCloseTo(0.5);
  });

  it("Toffoli flips only when both controls are 1", () => {
    expect(
      applyControlledGate(StateVector.fromBits([1, 1, 0]), Gate.X, [0, 1], 2).equals(
        StateVector.fromBits([1, 1, 1]),
      ),
    ).toBe(true);
  });

  it("SWAP exchanges two qubits", () => {
    expect(applySwap(StateVector.fromBits([0, 1]), 0, 1).equals(StateVector.fromBits([1, 0]))).toBe(
      true,
    );
  });

  it("rotations preserve the norm", () => {
    let s = applyGate(StateVector.fromBits([0, 0]), Gate.rx(0.7), 0);
    s = applyGate(s, Gate.ry(1.2), 1);
    expect(s.isNormalized()).toBe(true);
  });

  it("rejects an out-of-range target", () => {
    expect(() => applyGate(StateVector.fromBits([0]), Gate.X, 1)).toThrow();
  });
});

describe("measurement", () => {
  it("bitString is big-endian", () => {
    expect(bitString(1, 2)).toBe("01");
    expect(bitString(2, 2)).toBe("10");
  });

  it("measureAll collapses to a basis state", () => {
    const plus = applyGate(StateVector.fromBits([0]), Gate.H, 0);
    expect(measureAll(plus, fakeRng([0.6])).outcome).toBe(1);
    expect(measureAll(plus, fakeRng([0.4])).outcome).toBe(0);
  });

  it("sample returns a histogram without collapsing the input", () => {
    const plus = applyGate(StateVector.fromBits([0]), Gate.H, 0);
    const counts = sample(plus, 4, fakeRng([0.1, 0.9, 0.2, 0.8]));
    expect(counts.get("0")).toBe(2);
    expect(counts.get("1")).toBe(2);
    expect(plus.isNormalized()).toBe(true);
  });
});
