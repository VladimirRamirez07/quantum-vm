/**
 * The end-to-end pipeline: source text -> tokens -> program -> circuit ->
 * (optional optimize) -> run. A single façade the CLI and web playground call.
 * Lexer, parser and assembler errors propagate unchanged, with their positions.
 */
import { assemble } from "./asm/assembler";
import { tokenize } from "./asm/lexer";
import { parse } from "./asm/parser";
import { Circuit } from "./circuit";
import { OptimizeResult, optimize } from "./optimizer";
import { Rng } from "./quantum/measure";
import { RunResult, run } from "./vm";

export interface CompileOptions {
  optimize?: boolean;
}

export interface CompileResult {
  circuit: Circuit;
  /** Present only when optimization ran; holds before/after metrics. */
  optimization: OptimizeResult | null;
}

/** Turn source into a circuit, optionally optimizing it. */
export function compile(source: string, options: CompileOptions = {}): CompileResult {
  const assembled = assemble(parse(tokenize(source)));
  if (options.optimize) {
    const optimization = optimize(assembled);
    return { circuit: optimization.circuit, optimization };
  }
  return { circuit: assembled, optimization: null };
}

export interface ExecuteOptions extends CompileOptions {
  shots?: number;
  rng?: Rng;
}

export interface ExecuteResult extends CompileResult {
  result: RunResult;
}

/** Compile and run source in one call. */
export function execute(source: string, options: ExecuteOptions = {}): ExecuteResult {
  const compiled = compile(source, { optimize: options.optimize });
  const result = run(compiled.circuit, { shots: options.shots, rng: options.rng });
  return { ...compiled, result };
}
