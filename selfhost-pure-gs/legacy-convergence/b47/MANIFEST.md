# Legacy Convergence — Batch 47 (`b47`)

- **Base**: `origin/main` (`66f8a57d`)
- **Branch**: `feat/legacy-convergence-b47-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B47_PARITY=23/23 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `test/native-relations-constraints.test.mjs` | `bin/gs_test_relations_constraints.elf` | 12264 | `a51986fe9681912f633bad63524e5b8d04ceaffa434983bee3edb8cf3af749dc` | `true` | `0 / 0 / 0` |
| `test/native-relations.test.mjs` | `bin/gs_test_relations.elf` | 12240 | `6ea4b57a1ffbc9c6a0ee4f5c947fc4f92b338e06f9a7cb627a45ff0362f96862` | `true` | `0 / 0 / 0` |
| `test/native-zero-dependency-audit.test.mjs` | `bin/gs_test_zero_dep_audit.elf` | 11992 | `96f04d79b2eff64dfb002929d1a643833d18323f5c92e33d4fb4bca6a7db147e` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 47**: `3` ELF64, `36,496 B`, `23/23` parity
- **Cumulative (`b1`–`b47`)**: `141` ELF64, `1,630,752 B`, `2,160/2,160` parity
- **Milestone**: 100% of `src/*.mjs` and `test/*.mjs` modules are now covered (`scripts/*.mjs` and `tools/*.mjs` have 0 remaining files).
