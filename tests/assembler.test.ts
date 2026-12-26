import { describe, expect, it } from "vitest";
import { AssembleError, assemble } from "../src/asm/assembler";
import { tokenize } from "../src/asm/lexer";
import { parse } from "../src/asm/parser";
import { circuitDepth, circuitSize, Circuit } from "../src/circuit";
import { applyControlledGate, applyGate, applySwap } from "../src/quantum/gates";
import { StateVector } from "../src/quantum/state";

function assembleSrc(src: string): Circuit {
  return assemble(parse(tokenize(src)));
}

// Minimal fold of a circuit over a state, to integration-test assembly output.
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

describe("assembler", () => {
  it("lowers a Bell program and runs to a Bell state", () => {
    const circuit = assembleSrc("qreg 2\nh q0\ncx q0 q1\nmeasure");
    expect(circuit.numQubits).toBe(2);
    expect(circuit.measured).toBe(true);
    expect(circuitSize(circuit)).toBe(2);
    expect(circuitDepth(circuit)).toBe(2);
    const p = run(circuit).probabilities();
    expect(p[0]).toBeCloseTo(0.5);
    expect(p[3]).toBeCloseTo(0.5);
  });

  it("lowers every gate kind", () => {
    const circuit = assembleSrc("qreg 3\nrz pi q0\nccx q0 q1 q2\nswap q0 q2");
    expect(circuit.operations.map((o) => o.kind)).toEqual(["gate", "controlled", "swap"]);
  });

  it("defaults measured to false when there is no measure", () => {
    expect(assembleSrc("qreg 1\nx q0").measured).toBe(false);
  });

  it("requires a qreg first", () => {
    expect(() => assembleSrc("h q0")).toThrow(AssembleError);
    expect(() => assembleSrc("qreg 1\nx q0")).not.toThrow();
  });

  it("rejects a second qreg", () => {
    expect(() => assembleSrc("qreg 2\nqreg 3")).toThrow(/once/);
  });

  it("rejects an out-of-range qubit, with position", () => {
    try {
      assembleSrc("qreg 2\nx q0\nh q2");
      throw new Error("expected an AssembleError");
    } catch (err) {
      expect(err).toBeInstanceOf(AssembleError);
      expect((err as AssembleError).line).toBe(3);
    }
  });

  it("rejects an empty program", () => {
    expect(() => assembleSrc("")).toThrow(/qreg/);
  });
});
