# gs-code Staging Bundle #10 (Pure-GS Zero-Libc Cores)

- **Bundle dir**: `/tmp/gs-staging-src-bundle-10/`
- **Host**: `de3`
- **Compiler**: `stack101-s3-unblock/gen4` (static ELF64, x86-64, zero-libc, `INTERP=0`, `DYNAMIC=0`)
- **Total ELF64 size**: `18,997 B` (3 binaries)
- **Total GS source size**: `6,022 B` (3 sources)
- **JS/MJS count**: `0`
- **MCP backup count**: `0`

## Included Cores

| Core | Source Module | ELF64 (`bin/`) | Size (B) | SHA-256 (ELF64) | GS Source (`src/`) | Size (B) | SHA-256 (GS) |
| --- | --- | --- | ---: | --- | --- | ---: | --- |
| `evolution_reuse_core` | `src/evolution-reuse.mjs` (45,369 B) | `bin/evolution_reuse_core.elf` | 6,944 | `de882d730192bb1effcdf61c38fe2619ff07f90b91dc4a66727c64290c587130` | `src/evolution_reuse_core.gs` | 2,165 | `d732918c44d7df3b76471a6ab27c51bea8e7e880cd6135601db9903f1208dfa5` |
| `evolution_algorithm_core` | `src/evolution-algorithm.mjs` (44,681 B) | `bin/evolution_algorithm_core.elf` | 7,424 | `0f6ccdabe50c56bde051556b19e366010e9770ded7d420f776b0c05fa681bcb2` | `src/evolution_algorithm_core.gs` | 2,168 | `08432a33127193d33e62f14c652b3cc8e8ba665705def23f4f74217d5e5df66e` |
| `gs_constructive_linear_core` | `src/native-constructive-linear.mjs` (42,707 B) | `bin/gs_constructive_linear_core.elf` | 4,629 | `88d6127e0d006bbed2fa0d01cd0881642bbd11b5520a8ea58dca58410f4b57d9` | `src/gs_constructive_linear_core.gs` | 1,689 | `9a0e3f03a63b12997d9bfca9f930e2c46ea71def8a24b7036bd058036f0699ab` |

## ABIs

- `bin/evolution_reuse_core.elf`: stdin `16 × i64le` (`128 B`) → stdout `i64le` (`8 B`). `er_patch_op`, `er_applicable_op`, `er_proof_lead_op`, `er_cache_op`, `er_compose_op`, `er_const_op`.
- `bin/evolution_algorithm_core.elf`: stdin `16 × i64le` (`128 B`) → stdout `i64le` (`8 B`). `ea_closure_op`, `ea_accept_op`, `ea_decode_op`, `ea_inst_op`, `ea_goal_op`, `ea_verify_op`.
- `bin/gs_constructive_linear_core.elf`: stdin `8 × u64le` (`64 B`) → stdout `i64le` (`8 B`). `fields_eligible`, `affine_step_budget_ok`, `scale_kind`, `fold_binop`, `diophantine_unit_solvable`, `fm_elim_sign_class`, `fm_pair_budget_ok`, `floor_div_adjust`.

## Source Staging Directories (Preserved)

- `/tmp/gs-staging-src-next-13/`
- `/tmp/gs-staging-src-next-14/`
- `/tmp/gs-staging-src-next-15/`
