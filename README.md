# quantum-vm

A quantum assembly language, circuit optimizer and virtual machine, built from
scratch in TypeScript. Write a small quantum assembly program, watch it get
parsed, optimized and run on a state-vector simulator, from the terminal or a web
playground.

Part of a computational-science series alongside a CPU ray tracer, a CHIP-8
emulator, a 2D physics engine and a quantum simulator.

## Status

Phase 0 (foundation) is in place: the TypeScript + Vite + Vitest toolchain,
complex-number math and continuous integration. See `docs/ROADMAP.md` for the
plan.

## Getting started

Requires Node.js 20 or newer.

    npm install
    npm run dev        # start the playground at http://localhost:5173

Development tasks:

    npm test           # run the test suite
    npm run typecheck
    npm run build

## License

MIT. See `LICENSE`.
