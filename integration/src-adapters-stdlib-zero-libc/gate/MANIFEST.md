# `src-adapters-stdlib-zero-libc/gate`

Unified standalone zero-libc ELF64 acceptance gate verifying all 10 deterministic gate binaries across `integration/src-adapters-stdlib-zero-libc/` (Phases 1–5):

- `stdlib_targets_gate.elf` (`13,952 B`)
- `adapters_pure_logic_gate.elf` (`9,344 B`)
- `phase2/http_method_shape_gate.elf` (`9,608 B`)
- `phase2/py_path_guard_gate.elf` (`9,240 B`)
- `phase3/ts_type_scanner_gate.elf` (`9,472 B`)
- `phase3/cache_residency_utf16_gate.elf` (`9,032 B`)
- `phase4/migration_proof_op_gate.elf` (`9,520 B`)
- `phase4/flow_layout_gate.elf` (`9,224 B`)
- `phase5/diag_reuse_gate.elf` (`9,384 B`)
- `phase5/py_migration_type_gate.elf` (`9,136 B`)

Enforces `O_RDONLY|O_NOFOLLOW`, `fstat` regular/exec/exact-size, embedded FIPS 180-4 SHA-256 verification, ELF64 static header checks (`PT_INTERP=0`, `PT_DYNAMIC=0`), and direct `fork`/`execve`/`wait4` `--selftest` execution with empty `envp`.
