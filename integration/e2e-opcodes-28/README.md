# Pure-GS E2E Opcodes 28/28 Regression Gate

Standalone pure-GS zero-libc opcode & regression gate verifying all **28/28** core GS opcodes/primitives (including `fold(step, xs, init, y)` and `ints_len(ints_concat(a, b))` in `int`-returning functions) compiled directly through the 5-stage self-hosted compiler chain (`scripts/gs-selfhost-compile.sh`).

- `e2e_opcodes_28.gs`: pure-GS 28/28 opcode test source.
- `e2e_opcodes_28.elf`: self-hosted compiled zero-libc ELF64 binary (`<qq3i` ABI: `len=3, y=5, xs=[10,20,30] -> 28`).
- `gs_e2e_opcodes_28_gate.c` / `gs_e2e_opcodes_28_gate.elf`: zero-libc ELF64 gate (`O_NOFOLLOW=0400000`, `S_IFREG`, `execve` with `envp={NULL}`) verifying positive (`28/28`) and negative (`y=9 < 28`) runtime vectors.
- `verify.sh`: verifies `SHA256SUMS` and executes the gate under `env -i PATH=""`.
