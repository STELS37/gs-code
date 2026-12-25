# Office Managers Policy Verifiers — Unified Zero-Libc Acceptance Gate

Single deterministic standalone zero-libc ELF64 gate (`om_policy_verifiers_suite_gate.elf`) verifying all **57/57 = 100%** Office Managers policy verifier binaries across:
- `integration/office-managers-zero-libc/` (Batch 1: `verify_tender_offer_authority.elf`)
- `integration/office-managers-zero-libc/batch{2..20}/` (Batches 2–20: `56` binaries)

## Checks Performed Per Target
1. `openat(..., O_RDONLY | O_NOFOLLOW)` — rejects symlinks and missing files.
2. `fstat` — requires `S_ISREG`, executable bit (`0111`), and exact embedded file size (`<= 65,536 B`).
3. ELF64 header inspection — `\x7fELF`, `ELFCLASS64`, `ELFDATA2LSB`, `EM_X86_64`, `PT_INTERP=0`, `PT_DYNAMIC=0`, `SHT_DYNAMIC=0`.
4. Embedded FIPS 180-4 SHA-256 verification (`gs_sha256`) against all 57 pinned digests.
5. Direct `gs_sys_fork` + `gs_sys_execve` (empty `envp`) + `gs_sys_wait4` requiring exit code `0`.

## Build & Runtime Invariants
- Links read-only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.
- Compiled with `gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror`.
- Linked with `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- `INTERP=0 DYN_SEC=0 NEEDED=0`, deterministic rebuild (`DET=true`), runs cleanly under `env -i PATH=""`.
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` files.
- Verified by `./verify_gate.sh` and `sha256sum -c SHA256SUMS`.
