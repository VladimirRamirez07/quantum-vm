# Roadmap

Built in small, verifiable phases. Each phase ends with passing tests and a
commit; feature phases are developed on their own branch and merged through a
pull request. The engine and tooling have no browser dependency and are fully
unit-tested.

- [x] Phase 0 - Foundation: TypeScript, Vite, Vitest, complex-number math, CI.
- [ ] Phase 1 - Quantum core: a compact state vector, gates and measurement.
- [ ] Phase 2 - Instruction set and lexer: the assembly syntax and a tokenizer.
- [ ] Phase 3 - Parser: tokens to a program, with line/column error reporting.
- [ ] Phase 4 - Assembler: lower a program to a circuit, with validation.
- [ ] Phase 5 - Circuit optimizer: cancel inverse gates, merge rotations, drop
      identities, with before/after metrics.
- [ ] Phase 6 - VM runner: execute a circuit, measure, sample, report results.
- [ ] Phase 7 - CLI: run a .qvm file from the terminal.
- [ ] Phase 8 - Web playground: code editor, run, circuit and probability views,
      and an optimizer diff.
- [ ] Phase 9 - Polish: README gallery, examples and documentation.
