# Native Subsystems Zero-Libc Unified Acceptance Gate

Deterministic standalone zero-libc ELF64 gate (`native_subsystems_suite_gate.elf`) linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` with embedded FIPS 180-4 SHA-256 and direct Linux x86-64 syscalls (`openat`, `read`, `close`, `fork`, `execve`, `wait4`).

Verifies **all 22 batch ELFs** (closing **57/57 `examples/*.gs`**):
- Exact byte size
- ELF64 `ET_EXEC` / `EM_X86_64` little-endian headers with `PT_INTERP=0` and `PT_DYNAMIC=0`
- Exact SHA-256 digest
- Child `--selftest` execution under empty environment (`envp = {NULL}`)

## Exit codes
- `0` = PASS
- `2` = usage / parse error
- `30` = internal selftest failure
- `181` = missing / unreadable ELF or size mismatch
- `182` = ELF64 zero-libc header violation
- `183` = SHA-256 mismatch
- `184` = child `--selftest` failure
