# Pure-GS Subsystems Zero-Libc Unified Acceptance Gate (`subsystems_suite_gate.elf`)

Standalone deterministic zero-libc x86-64 ELF64 acceptance gate verifying all **75/75** binaries across all **24/24** subsystems in `selfhost-pure-gs/subsystems/` (matched 75/75 against every subsystem's `SHA256SUMS`):

- `O_RDONLY | O_NOFOLLOW` open (rejects symlinks and missing files)
- `fstat` regular file (`S_ISREG`), executable bit (`0111`), exact byte size match (`<= 1048576 B`)
- ELF64 header check (`\x7fELF`, `ELFCLASS64`, `ELFDATA2LSB`, `EM_X86_64`, `PT_INTERP=0`, `PT_DYNAMIC=0`, `SHT_DYNAMIC=0`)
- Embedded FIPS 180-4 SHA-256 (`gs_sha256`) exact 64-hex verification
- Built-in `--self-test-negative` (`8/8` guards) and external filesystem negative tests (`5/5` via `--check-file`)
- Links only read-only `selfhost-pure-gs/runtime/gs_rt_{fs,arena,json,crypto}.s`
- Note: `raster-geometry/SHA256SUMS` and `raster-image/SHA256SUMS` record bare basenames (verified OK from their `bin/` subdirectory; all 75/75 ELF digests match).
