import { describe, expect, it } from "vitest";
import { runCli } from "../src/cli/core";

const files: Record<string, string> = {
  "bell.qvm": "qreg 2\nh q0\ncx q0 q1\nmeasure\n",
  "super.qvm": "qreg 1\nh q0\n",
  "redundant.qvm": "qreg 1\nh q0\nh q0\nmeasure\n",
  "bad.qvm": "h q0\n",
};
const io = {
  readFile(path: string): string {
    const content = files[path];
    if (content === undefined) {
      throw new Error("ENOENT");
    }
    return content;
  },
};

describe("cli", () => {
  it("prints help with no file", () => {
    const out = runCli([], io);
    expect(out.stdout).toContain("Usage:");
    expect(out.code).toBe(2);
  });

  it("prints help on --help with code 0", () => {
    expect(runCli(["--help"], io).code).toBe(0);
  });

  it("runs a program and reports circuit, probabilities and shots", () => {
    const out = runCli(["bell.qvm", "--shots", "100"], io);
    expect(out.code).toBe(0);
    expect(out.stdout).toContain("Circuit: 2 qubits");
    expect(out.stdout).toContain("|00>");
    expect(out.stdout).toContain("|11>");
    expect(out.stdout).toContain("Measurement (100 shots)");
  });

  it("omits the measurement block when the program does not measure", () => {
    const out = runCli(["super.qvm"], io);
    expect(out.stdout).toContain("Probabilities:");
    expect(out.stdout).not.toContain("Measurement");
  });

  it("shows optimizer metrics with --optimize", () => {
    const out = runCli(["redundant.qvm", "--optimize"], io);
    expect(out.stdout).toContain("Optimized: size 2 -> 0");
  });

  it("emits JSON with --json", () => {
    const out = runCli(["bell.qvm", "--shots", "8", "--json"], io);
    const data = JSON.parse(out.stdout);
    expect(data.qubits).toBe(2);
    expect(Object.values(data.counts as Record<string, number>).reduce((a, b) => a + b, 0)).toBe(8);
  });

  it("reports a source error with a non-zero code", () => {
    const out = runCli(["bad.qvm"], io);
    expect(out.code).toBe(1);
    expect(out.stderr).toContain("error:");
  });

  it("reports a missing file", () => {
    const out = runCli(["nope.qvm"], io);
    expect(out.code).toBe(1);
    expect(out.stderr).toContain("cannot read file");
  });

  it("rejects a bad --shots value", () => {
    expect(runCli(["bell.qvm", "--shots", "-3"], io).code).toBe(2);
  });

  it("rejects an unknown option", () => {
    expect(runCli(["bell.qvm", "--wat"], io).code).toBe(2);
  });
});
