# quantum-vm

A quantum assembly language, circuit optimizer and virtual machine, built from
scratch in TypeScript. Write a small quantum assembly program; it is tokenized,
parsed, assembled into a circuit, optimized and run on a state-vector simulator,
from a web playground or the terminal.

Part of a computational-science series alongside a CPU ray tracer, a CHIP-8
emulator, a 2D physics engine and a quantum simulator.

![The web playground running a Bell state](docs/playground.png)

## Features

- A small, readable quantum assembly language (`qreg`, single/parametric/multi-qubit
  gates, `measure`, `pi` and angle expressions, comments). See
  [`docs/language.md`](docs/language.md).
- A full front end: lexer, recursive-descent parser and assembler, each reporting
  errors with a precise line and column.
- A circuit optimizer: cancels adjacent inverse gates, merges same-axis rotations
  and drops identities, to a fixpoint, reporting before/after size and depth.
- A compact state-vector engine (complex amplitudes, single- and multi-qubit
  gates, measurement and shot sampling) that the VM runs circuits on.
- Two front ends: a web playground that compiles and runs as you type, and a CLI
  for `.qvm` files.

## The language

    qreg 2            # declare a 2-qubit register
    h q0              # Hadamard on q0
    cx q0 q1          # CNOT: control q0, target q1
    rz pi/2 q1        # parametric gate: angle then qubit
    measure           # measure all qubits

## Getting started

Requires Node.js 20 or newer.

    npm install
    npm run dev        # web playground at http://localhost:5173

Run a program from the terminal:

    npm run qvm examples/bell.qvm -- --shots 1000
    npm run qvm examples/redundant.qvm -- --optimize

Development tasks:

    npm test           # run the test suite
    npm run typecheck
    npm run build

## Gallery

| Web playground | Positioned errors |
| --- | --- |
| ![Playground with circuit, probabilities and histogram](docs/playground.png) | ![An inline parser error with line and column](docs/errors.png) |

## How it works

Source text runs through a pipeline: a lexer produces tokens; a recursive-descent
parser turns them into a program, evaluating angle expressions and arity-checking
against the instruction set; an assembler lowers the program to a circuit and
checks that qubits are in range; an optional optimizer rewrites the circuit; and
the VM evolves the |0...0> state through it, sampling the measurement when the
program asks. Each stage carries source positions so errors point at the exact
spot.

## Project structure

    src/
      math/complex.ts    complex-number arithmetic
      quantum/           state vector, gates, measurement (the engine)
      asm/
        token.ts         token types and lexing errors
        lexer.ts         tokenizer
        isa.ts           instruction set (gate signatures)
        ast.ts           program and statement types, parse errors
        parser.ts        tokens -> program
        assembler.ts     program -> circuit (semantic checks)
      circuit.ts         circuit model, size and depth
      optimizer.ts       circuit rewrites with before/after metrics
      vm.ts              run a circuit, sample measurements
      pipeline.ts        source -> result façade
      cli/core.ts        CLI logic (pure, testable)
      cli.ts             CLI entry
      ui/app.ts          web playground
    examples/            sample .qvm programs
    tests/               unit tests for every module

## Roadmap

See `docs/ROADMAP.md` for the phase-by-phase build history.

## License

MIT. See `LICENSE`.
