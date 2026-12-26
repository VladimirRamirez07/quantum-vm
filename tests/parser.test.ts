import { describe, expect, it } from "vitest";
import { ParseError } from "../src/asm/ast";
import { tokenize } from "../src/asm/lexer";
import { parse } from "../src/asm/parser";

function parseSrc(src: string) {
  return parse(tokenize(src));
}

describe("parser", () => {
  it("parses a full program", () => {
    const program = parseSrc("qreg 2\nh q0\ncx q0 q1\nmeasure");
    expect(program.statements).toEqual([
      { kind: "qreg", size: 2, line: 1, col: 1 },
      { kind: "gate", name: "h", angles: [], qubits: [0], line: 2, col: 1 },
      { kind: "gate", name: "cx", angles: [], qubits: [0, 1], line: 3, col: 1 },
      { kind: "measure", line: 4, col: 1 },
    ]);
  });

  it("ignores blank lines and comments", () => {
    const program = parseSrc("qreg 1\n\n# a comment\nx q0\n");
    expect(program.statements.map((s) => s.kind)).toEqual(["qreg", "gate"]);
  });

  it("evaluates angle expressions", () => {
    const [, rz] = parseSrc("qreg 1\nrz pi/2 q0").statements;
    expect(rz.kind).toBe("gate");
    if (rz.kind === "gate") {
      expect(rz.angles[0]).toBeCloseTo(Math.PI / 2);
    }
  });

  it("handles unary minus and precedence", () => {
    const [g] = parseSrc("rx -pi/4 q0").statements;
    if (g.kind === "gate") {
      expect(g.angles[0]).toBeCloseTo(-Math.PI / 4);
    }
    const [h] = parseSrc("rz 1+2*3 q0").statements;
    if (h.kind === "gate") {
      expect(h.angles[0]).toBeCloseTo(7);
    }
  });

  it("errors on an unknown instruction", () => {
    expect(() => parseSrc("foo q0")).toThrow(ParseError);
  });

  it("errors on wrong qubit arity", () => {
    expect(() => parseSrc("cx q0")).toThrow(/expected a qubit/);
  });

  it("errors on a repeated qubit in a multi-qubit gate", () => {
    expect(() => parseSrc("cx q0 q0")).toThrow(/same qubit/);
  });

  it("errors on a bad qubit token", () => {
    expect(() => parseSrc("h x0")).toThrow(/expected a qubit/);
  });

  it("errors on trailing tokens", () => {
    expect(() => parseSrc("h q0 q1")).toThrow(/unexpected/);
  });

  it("errors on a non-integer qreg size, with position", () => {
    try {
      parseSrc("qreg 2.5");
      throw new Error("expected a ParseError");
    } catch (err) {
      expect(err).toBeInstanceOf(ParseError);
      expect((err as ParseError).line).toBe(1);
    }
  });

  it("errors on a missing angle argument", () => {
    expect(() => parseSrc("rz q0")).toThrow(/angle/);
  });
});
