import { describe, expect, it } from "vitest";
import { assemble } from "../src/asm/assembler";
import { tokenize } from "../src/asm/lexer";
import { parse } from "../src/asm/parser";
import { Circuit } from "../src/circuit";
import { optimize } from "../src/optimizer";
import { applyControlledGate, applyGate, applySwap } from "../src/quantum/gates";
import { StateVector } from "../src/quantum/state";

function build(src: string): Circuit {
  return assemble(parse(tokenize(src)));
}

function run(circuit: Circuit): StateVector {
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

function names(circuit: Circuit): string[] {
  return circuit.operations.map((o) => (o.kind === "swap" ? "swap" : o.gate.name));
}

describe("optimizer", () => {
  it("cancels a pair of involutions", () => {
    expect(optimize(build("qreg 1\nh q0\nh q0")).circuit.operations).toHaveLength(0);
    expect(optimize(build("qreg 1\nx q0\nx q0")).circuit.operations).toHaveLength(0);
  });

  it("merges same-axis rotations", () => {
    const out = optimize(build("qreg 1\nrz 1 q0\nrz 2 q0")).circuit;
    expect(out.operations).toHaveLength(1);
    if (out.operations[0].kind === "gate") {
      expect(out.operations[0].gate.params[0]).toBeCloseTo(3);
    }
  });

  it("removes rotations that merge to zero", () => {
    expect(optimize(build("qreg 1\nrz 1 q0\nrz -1 q0")).circuit.operations).toHaveLength(0);
  });

  it("drops an identity rotation", () => {
    expect(optimize(build("qreg 1\nrz 0 q0")).circuit.operations).toHaveLength(0);
  });

  it("cancels a repeated CNOT but not a flipped one", () => {
    expect(optimize(build("qreg 2\ncx q0 q1\ncx q0 q1")).circuit.operations).toHaveLength(0);
    expect(optimize(build("qreg 2\ncx q0 q1\ncx q1 q0")).circuit.operations).toHaveLength(2);
  });

  it("cancels a repeated SWAP and CZ", () => {
    expect(optimize(build("qreg 2\nswap q0 q1\nswap q0 q1")).circuit.operations).toHaveLength(0);
    expect(optimize(build("qreg 2\ncz q0 q1\ncz q0 q1")).circuit.operations).toHaveLength(0);
  });

  it("cancels across an unrelated gate on another qubit", () => {
    // h q0; x q1; h q0 -> the two h cancel, leaving only x q1.
    expect(names(optimize(build("qreg 2\nh q0\nx q1\nh q0")).circuit)).toEqual(["x"]);
  });

  it("does not cancel when a shared-qubit gate sits between", () => {
    // h q0; cx q0 q1; h q0 -> the cx touches q0, so the h's are not adjacent.
    expect(optimize(build("qreg 2\nh q0\ncx q0 q1\nh q0")).circuit.operations).toHaveLength(3);
  });

  it("reports before/after metrics", () => {
    const result = optimize(build("qreg 2\nh q0\ncx q0 q1\ncx q0 q1\nh q0"));
    expect(result.before.size).toBe(4);
    expect(result.after.size).toBe(0);
    expect(result.passes).toBeGreaterThan(0);
  });

  it("preserves the circuit's behavior", () => {
    const cases = [
      "qreg 1\nh q0\nrz 1 q0\nrz -1 q0\nh q0",
      "qreg 2\nh q0\ncx q0 q1\ncx q0 q1\nh q0",
      "qreg 2\nh q0\nx q1\nh q0\nrz 0.5 q1\nrz 0.5 q1",
    ];
    for (const src of cases) {
      const original = build(src);
      const optimized = optimize(original).circuit;
      const a = run(original).probabilities();
      const b = run(optimized).probabilities();
      a.forEach((p, i) => expect(b[i]).toBeCloseTo(p));
    }
  });
});
