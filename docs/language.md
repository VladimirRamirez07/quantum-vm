# QVM assembly language

A small, line-oriented assembly for quantum circuits. One instruction per line;
blank lines are ignored; `#` or `;` starts a comment that runs to end of line.

## Program shape

    qreg 3            # declare a register of 3 qubits (q0..q2); required first
    h q0              # single-qubit gate on q0
    cx q0 q1          # CNOT: control q0, target q1
    rz pi/2 q2        # parametric gate: angle then qubit
    measure           # measure all qubits

## Qubits

Qubits are written `q0`, `q1`, ... and must be within the declared register.

## Instructions

- `qreg N` - declare N qubits (1..). Must appear once, before any gate.
- Single-qubit gates (one qubit operand): `h`, `x`, `y`, `z`, `s`, `t`.
- Parametric gates (angle then qubit): `rx`, `ry`, `rz`, `p` (phase).
- Two-qubit gates: `cx c t`, `cz c t`, `swap a b`.
- Three-qubit gate: `ccx c1 c2 t` (Toffoli).
- `measure` - measure all qubits (shots are set by the runner).

## Angles

Angles are numbers in radians and may use `pi` and the operators `+ - * /`,
for example `pi/2`, `2*pi`, `1.5708`, `-pi/4`.
