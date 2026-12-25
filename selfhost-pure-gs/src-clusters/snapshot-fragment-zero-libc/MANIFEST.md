# snapshot-fragment-zero-libc

Standalone zero-libc ELF64 (`gs_snapshot_fragment.elf`) consolidating and retiring three root `src/*.mjs` modules (330 LOC total):

- `src/fragment-impact.mjs` (150 LOC)
- `src/fragment-routing.mjs` (101 LOC)
- `src/snapshot-review.mjs` (79 LOC)

Sole caller migrated: `src/snapshot-store.mjs`.

## Runtime Reuse & Security
- Reuses `selfhost-pure-gs/runtime/gs_core_runtime.h`, `gs_validate.h`, `gs_rt_fs.s`.
- Compiled with `-O2 -Wall -Wextra -Werror -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -fno-asynchronous-unwind-tables -fno-ident`.
- Linked with `-static -nostdlib -z max-page-size=4096 --build-id=none -Ttext=0x400000`.
- Verified `INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`, `O_NOFOLLOW=0400000`, `env -i PATH=""`.
