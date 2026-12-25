# Staging Bundle #30 (`cores-bundle-30` candidate)

Compiler: `stack101-s3-unblock/gen4` (`env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`)
Static checks: `ELF64_COUNT=3/3`, `ZERO_LIBC_COUNT=3/3`, `INTERP_COUNT=0`, `DYN_SEC=0`, `NEEDED=0`, `ALL_3_SMOKE=PASS`
Fences: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

## Members

| Staging Dir | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 |
| --- | --- | ---: | --- | ---: | --- |
| `next-73` | `gs_proof_cache_core` | 8,816 B | `b171c849273abb48e3a50882bc9d8224994077d3c18365bdddfa75da01378e11` | 4,360 B | `0a6b7fadcea1f27102c7c7ecde63b28e31a8661221a85786638b3dda105d7a90` |
| `next-74` | `gs_context_core` | 5,632 B | `229fdb0600e0f7dcee9c93d949be27ae4793f8004100734cd7e0c9b76077b228` | 3,414 B | `1f00a5914e1df40ff6593f8b52bd3465a85e5f8d8f120a3331f773439d4390ec` |
| `next-75` | `gs_memory_fragments_core` | 5,840 B | `63809335d7b616c656d2bd6f8460df6b68d6afff00d02939fd416f330dad1219` | 3,400 B | `c56113c949f19d2223ec78492eb0e8a7e77e6b82b055069cda550ac8f60416c8` |

Totals: `20,288 B` ELF64 (`3/3`), `11,174 B` `.gs` (`3/3`).

## Smoke (`env -i PATH=""`)
- `bin/gs_proof_cache_core.elf` -> `1`
- `bin/gs_context_core.elf` -> `32`
- `bin/gs_memory_fragments_core.elf` -> `1`

## Integrity
- `SHA256SUMS` (`563 B`, `7ca86ff5a05ed73660b491fffa4f5e9c66266501995ae7b0d17b9a6c797e0f33`): `6/6 OK`
