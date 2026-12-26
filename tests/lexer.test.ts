import { describe, expect, it } from "vitest";
import { tokenize } from "../src/asm/lexer";
import { LexError, TokenType } from "../src/asm/token";

function kinds(source: string): string[] {
  return tokenize(source).map((t) => `${t.type}:${t.value}`);
}

describe("lexer", () => {
  it("tokenizes a simple instruction", () => {
    expect(kinds("h q0")).toEqual(["ident:h", "ident:q0", "eof:"]);
  });

  it("separates statements with newline tokens", () => {
    expect(kinds("x q0\ncx q0 q1")).toEqual([
      "ident:x",
      "ident:q0",
      "newline:\n",
      "ident:cx",
      "ident:q0",
      "ident:q1",
      "eof:",
    ]);
  });

  it("skips # and ; comments to end of line", () => {
    expect(kinds("h q0 # apply hadamard")).toEqual(["ident:h", "ident:q0", "eof:"]);
    expect(kinds("x q1 ; a note")).toEqual(["ident:x", "ident:q1", "eof:"]);
  });

  it("reads numbers including decimals", () => {
    expect(kinds("rz 1.5708 q0")).toEqual(["ident:rz", "number:1.5708", "ident:q0", "eof:"]);
    expect(kinds(".5")).toEqual(["number:.5", "eof:"]);
  });

  it("reads angle operators and the pi identifier", () => {
    expect(kinds("rz pi/2 q0")).toEqual([
      "ident:rz",
      "ident:pi",
      "op:/",
      "number:2",
      "ident:q0",
      "eof:",
    ]);
  });

  it("tracks line and column positions", () => {
    const tokens = tokenize("h q0\ncx q0 q1");
    const cx = tokens.find((t) => t.value === "cx");
    expect(cx?.line).toBe(2);
    expect(cx?.col).toBe(1);
  });

  it("throws a positioned error on an invalid character", () => {
    try {
      tokenize("h q0\n  @bad");
      throw new Error("expected a LexError");
    } catch (err) {
      expect(err).toBeInstanceOf(LexError);
      expect((err as LexError).line).toBe(2);
      expect((err as LexError).col).toBe(3);
    }
  });

  it("ends the stream with an Eof token", () => {
    const tokens = tokenize("x q0");
    expect(tokens[tokens.length - 1].type).toBe(TokenType.Eof);
  });
});
