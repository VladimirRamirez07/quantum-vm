import { describe, expect, it } from "vitest";
import { execute } from "../src/pipeline";
import { run, runCircuit } from "../src/vm";
import { assemble } from "../src/asm/assembler";
import { parse } from "../src/asm/parser";
import { tokenize } from "../src/asm/lexer";

function fakeRng(values: number[]): () => number {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

const BELL = "qreg 2\nh q0\ncx q0 q1\nmeasure";

describe("vm", () => {
  it("runs a circuit to its final state", () => {
    const circuit = assemble(parse(tokenize(BELL)));
    const p = runCircuit(circuit).probabilities();
    expect(p[0]).toBeCloseTo(0.5);
    expect(p[3]).toBeCloseTo(0.5);
  });

  it("samples a histogram when the program measures", () => {
    const circuit = assemble(parse(tokenize(BELL)));
    const result = run(circuit, { shots: 2, rng: fakeRng([0.1, 0.9]) });
    expect(result.measured).toBe(true);
    expect(result.counts?.get("00")).toBe(1);
    expect(result.counts?.get("11")).toBe(1);
  });

  it("returns no counts when the program does not measure", () => {
    const circuit = assemble(parse(tokenize("qreg 1\nh q0")));
    expect(run(circuit, { shots: 100 }).counts).toBeNull();
  });
});

describe("pipeline", () => {
  it("executes source end to end", () => {
    const { result } = execute(BELL, { shots: 4, rng: fakeRng([0.1, 0.9, 0.2, 0.8]) });
    expect(result.counts?.get("00")).toBe(2);
    expect(result.counts?.get("11")).toBe(2);
  });

  it("optimizes when asked, without changing behavior", () => {
    const src = "qreg 2\nh q0\ncx q0 q1\ncx q0 q1\nh q0\nmeasure";
    const plain = execute(src);
    const optimized = execute(src, { optimize: true });
    expect(plain.optimization).toBeNull();
    expect(optimized.optimization?.before.size).toBe(4);
    expect(optimized.optimization?.after.size).toBe(0);
    optimized.result.probabilities.forEach((p, i) =>
      expect(p).toBeCloseTo(plain.result.probabilities[i]),
    );
  });

  it("propagates source errors", () => {
    expect(() => execute("h q0")).toThrow(); // missing qreg
    expect(() => execute("qreg 2\nfoo q0")).toThrow(); // unknown instruction
  });
});
