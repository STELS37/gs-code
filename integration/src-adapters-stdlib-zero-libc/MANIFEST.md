# `src-adapters-stdlib-zero-libc`

Deterministic standalone zero-libc ELF64 replacements and parity gates for pure-logic helpers in `src/stdlib/` and `src/adapters/`.

## Targets
- `stdlib_targets_gate.elf` — covers all 5/5 `src/stdlib/*.mjs` declarative target & dependency registries (`authentication-modules`, `compression-targets`, `png-decode-targets`, `raster-image-targets`, `wire-targets`; 13 source module entries, 29 bootstrap targets, 21 domain bounds). Verifies every referenced `.gs` file exists on disk via direct Linux x86-64 `openat`/`close` syscalls.
- `adapters_pure_logic_gate.elf` — covers pure-logic invariants from `src/adapters/typescript-fragments.mjs` (Merkle snapshot header guard, unique source identities, evidence locality, canonical owned-record ordering, cross-file flow evidence partitioning) and `src/adapters/typescript-lexical.mjs` (packed lexical plan validator `[childOrdinal, kind, pos, end, selected, subtreeWordCount, ...children]`, weight formula `words_len*4 + key_len*2 + 256`, LRU byte-budget eviction).

## Build & Verify
```sh
./build.sh
./verify_gate.sh
```

Both binaries build deterministically (`DET=true`) with `-ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror` and link via `ld -static --no-dynamic-linker -s -nostdlib -e _start` (`INTERP=0 DYN_SEC=0 NEEDED=0`).
