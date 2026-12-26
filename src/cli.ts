#!/usr/bin/env node
/**
 * CLI entry point: reads a .qvm file and runs it. All logic lives in cli/core so
 * it can be tested without the filesystem; this file only wires in node:fs and
 * process.
 */
import { readFileSync } from "node:fs";
import { runCli } from "./cli/core";

const out = runCli(process.argv.slice(2), { readFile: (p) => readFileSync(p, "utf8") });
if (out.stdout) {
  process.stdout.write(out.stdout);
}
if (out.stderr) {
  process.stderr.write(out.stderr);
}
process.exit(out.code);
