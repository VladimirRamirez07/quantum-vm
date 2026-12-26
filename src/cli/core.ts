/**
 * CLI core, written as a pure function of its arguments and a file reader so it
 * can be tested without touching the real filesystem or process. src/cli.ts is
 * the thin entry point that wires in node:fs and process.
 */
import { bitString } from "../quantum/measure";
import { ExecuteResult, execute } from "../pipeline";

export interface CliIO {
  readFile(path: string): string;
}

export interface CliOutput {
  stdout: string;
  stderr: string;
  code: number;
}

interface Args {
  file?: string;
  shots?: number;
  optimize: boolean;
  json: boolean;
  help: boolean;
}

const USAGE = `quantum-vm - run a .qvm quantum assembly program

Usage:
  qvm <file.qvm> [options]

Options:
  --shots <n>   number of measurement shots (default 1024 when the program measures)
  --optimize    optimize the circuit before running
  --json        print machine-readable JSON
  -h, --help    show this help
`;

function parseArgs(argv: string[]): Args {
  const args: Args = { optimize: false, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "-h" || a === "--help") {
      args.help = true;
    } else if (a === "--optimize") {
      args.optimize = true;
    } else if (a === "--json") {
      args.json = true;
    } else if (a === "--shots") {
      const value = argv[i + 1];
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0) {
        throw new Error(`--shots expects a non-negative integer, got '${value ?? ""}'`);
      }
      args.shots = n;
      i += 1;
    } else if (a.startsWith("-")) {
      throw new Error(`unknown option '${a}'`);
    } else if (args.file === undefined) {
      args.file = a;
    } else {
      throw new Error(`unexpected argument '${a}'`);
    }
  }
  return args;
}

function pct(p: number): string {
  return `${(p * 100).toFixed(2)}%`;
}

export function formatText(exec: ExecuteResult): string {
  const { circuit, optimization, result } = exec;
  const lines: string[] = [];
  lines.push(`Circuit: ${circuit.numQubits} qubits, ${circuit.operations.length} gates`);
  if (optimization) {
    lines.push(
      `Optimized: size ${optimization.before.size} -> ${optimization.after.size}, depth ${optimization.before.depth} -> ${optimization.after.depth}`,
    );
  }
  lines.push("Probabilities:");
  result.probabilities.forEach((p, i) => {
    if (p > 1e-6) {
      lines.push(`  |${bitString(i, circuit.numQubits)}>  ${pct(p)}`);
    }
  });
  if (result.counts) {
    lines.push(`Measurement (${result.shots} shots):`);
    for (const key of [...result.counts.keys()].sort()) {
      lines.push(`  ${key}  ${result.counts.get(key)}`);
    }
  }
  return lines.join("\n") + "\n";
}

export function formatJson(exec: ExecuteResult): string {
  const { circuit, optimization, result } = exec;
  const probabilities: Record<string, number> = {};
  result.probabilities.forEach((p, i) => {
    if (p > 1e-6) {
      probabilities[bitString(i, circuit.numQubits)] = p;
    }
  });
  const payload: Record<string, unknown> = {
    qubits: circuit.numQubits,
    size: circuit.operations.length,
    probabilities,
  };
  if (optimization) {
    payload.optimization = { before: optimization.before, after: optimization.after };
  }
  if (result.counts) {
    payload.shots = result.shots;
    payload.counts = Object.fromEntries(result.counts);
  }
  return JSON.stringify(payload, null, 2) + "\n";
}

export function runCli(argv: string[], io: CliIO): CliOutput {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    return { stdout: "", stderr: `${(err as Error).message}\n`, code: 2 };
  }

  if (args.help || args.file === undefined) {
    return { stdout: USAGE, stderr: "", code: args.file === undefined && !args.help ? 2 : 0 };
  }

  let source: string;
  try {
    source = io.readFile(args.file);
  } catch {
    return { stdout: "", stderr: `cannot read file '${args.file}'\n`, code: 1 };
  }

  try {
    const exec = execute(source, { shots: args.shots ?? 1024, optimize: args.optimize });
    const out = args.json ? formatJson(exec) : formatText(exec);
    return { stdout: out, stderr: "", code: 0 };
  } catch (err) {
    return { stdout: "", stderr: `error: ${(err as Error).message}\n`, code: 1 };
  }
}
