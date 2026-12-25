# `src/` Zero-TS Cutover Scanner & Pure-GS Regression Gate

Deterministic standalone zero-libc ELF64 gate (`src_zero_ts_gate.elf`) linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`. Uses direct Linux x86-64 syscalls (`openat`, `getdents64`, `close`) with zero heap allocation and bounded stack depth (`MAX_DEPTH=16`).

## Modes
- `--selftest`: verifies extension classification and path joining rules
- `--guard-pure <dir>`: fails closed (`201`) if any `.js/.mjs/.ts/.cjs/.jsx/.tsx/.py` file exists inside `selfhost-pure-gs/`
- `--scan-src <dir>`: outputs exact JSON counts classified by `generated`, `adapters`, `stdlib`, `selfhost`, and `root_other`
- `--check-cutover <repo>`: runs both `--guard-pure` and `--scan-src`

## Exit codes
- `0` = PASS
- `2` = usage / parse error
- `30` = internal selftest failure
- `201` = forbidden JS/TS/PY regression inside `selfhost-pure-gs/`
- `202` = unreadable directory or traversal error
