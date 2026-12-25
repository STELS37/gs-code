# HTTP / GreenChat Zero-Libc Unified Acceptance Gate (`http_suite_gate.elf`)

Standalone deterministic zero-libc x86-64 ELF64 acceptance gate verifying all **16/16** binaries in `integration/http-zero-libc/` (root + `gc-batch2..3` + `batch4..16`):

- `O_RDONLY | O_NOFOLLOW` open (rejects symlinks and missing files)
- `fstat` regular file (`S_ISREG`), executable bit (`0111`), exact byte size match (`<= 65536 B`)
- ELF64 header check (`\x7fELF`, `ELFCLASS64`, `ELFDATA2LSB`, `EM_X86_64`, `PT_INTERP=0`, `PT_DYNAMIC=0`, `SHT_DYNAMIC=0`)
- Embedded FIPS 180-4 SHA-256 (`gs_sha256`) exact 64-hex verification
- Direct `gs_sys_fork` + `gs_sys_execve` (empty `envp`, closed stdin/stdout/stderr) + `gs_sys_wait4` canonical CLI smoke check (`exit == 0`)
- Built-in `--self-test-negative` (`8/8` guards) and external filesystem negative tests (`5/5` via `--check-file`)
- Links only read-only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`
