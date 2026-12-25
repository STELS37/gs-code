# Office Managers Integration Suite Gate (`om_integration_suite_gate.elf`)

Unified zero-libc ELF64 acceptance gate covering all **13/13** tracked zero-libc policy-gate binaries under `integration/office-managers/zero-libc/` (base `om_policy_gate.elf` + `batch2` through `batch13`).

## Checks per binary
1. `openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW)` (rejects symlinks and missing paths).
2. `fstat`: `S_ISREG`, executable bit (`0111`), exact file size match (`<= 1,048,576 B`).
3. ELF64 header validation: `\x7fELF`, `ELFCLASS64`, `ELFDATA2LSB`, `EM_X86_64`, `PT_INTERP=0`, `PT_DYNAMIC=0`, `SHT_DYNAMIC=0`.
4. Embedded FIPS 180-4 SHA-256 (`gs_sha256`) exact 64-hex digest match.

## Runtime & Build
- Links only read-only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.
- Deterministic double-build verified via `verify_gate.sh` (`INTERP=0 DYN_SEC=0 NEEDED=0`).
- Includes 8 built-in negative self-tests (`--self-test-negative`) and 5 filesystem negative tests.
