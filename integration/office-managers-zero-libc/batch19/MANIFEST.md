# Office Managers Zero-Libc Policy Verifiers — Batch 19

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing:
- `integration/office-managers/verify-shadow-policy.mjs` (`11,661 B`) -> `verify_shadow_policy.elf` (`92` parity + `10` negative guards, `102` total)
- `integration/office-managers/verify-stage-guard.mjs` (`11,501 B`) -> `verify_stage_guard.elf` (`30` parity + `8` negative guards, `38` total)
- `integration/office-managers/verify-tender-deadline-watchdog.mjs` (`10,012 B`) -> `verify_tender_deadline_watchdog.elf` (`51` parity + `15` negative guards, `66` total)

## Build & Runtime Invariants
- Links read-only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.
- Compiled with `gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror`.
- Linked with `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- `INTERP=0 DYN_SEC=0 NEEDED=0`, deterministic bit-exact rebuild (`DET=true`), runs cleanly under `env -i PATH=""`.
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` files in this directory.
- Verified by `./verify_all.sh` and `sha256sum -c SHA256SUMS`.
