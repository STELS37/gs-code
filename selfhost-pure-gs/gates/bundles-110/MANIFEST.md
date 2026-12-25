# Pure-GS Core Bundles 1..110 Unified Acceptance Gate

Deterministic standalone zero-libc ELF64 gate (`bundles_110_suite_gate.elf`) linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` with embedded FIPS 180-4 SHA-256 and direct Linux x86-64 syscalls (`openat`, `read`, `close`, `fork`, `execve`, `wait4`).

Validates all **110 `selfhost-pure-gs/cores-bundle-*` directories** dynamically from each bundle's `SHA256SUMS`:
- Verifies FIPS 180-4 SHA-256 of every listed file (`.elf`, `.gs`, `verify_all_*.sh`, `MANIFEST.md`)
- Verifies ELF64 `ET_EXEC`/`EM_X86_64` little-endian headers with `PT_INTERP=0` and `PT_DYNAMIC=0` on every `.elf`
- Executes every `.elf` via `fork` + `execve` under empty `envp = {NULL}` verifying clean exit (no signal, `rc==0 || rc==2`)

## Exit codes
- `0` = PASS
- `2` = usage / parse error
- `30` = internal selftest failure
- `191` = missing / unreadable bundle, `SHA256SUMS`, or listed file
- `192` = ELF64 zero-libc header violation
- `193` = SHA-256 digest mismatch
- `194` = child `execve` / signal / unexpected exit code
