# `src/*.mjs` Cutover Verifier & 5/5 Pure-GS `src-clusters/` Master Gate

- **C Verifier Binary:** `gs_src_retire_check.elf` (`15,608 B`, pinned by `GS_SRC_RETIRE_CHECK`)
- **Pure-GS Master Gate:** `gs_src_clusters_pure_master_gate.{gs,elf}` (`8,572 B` src / `15,476 B` ELF64, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, `O_NOFOLLOW=0400000 | O_CLOEXEC`, `sys_fstat` regular-file check, ELF64 + `PT_INTERP=0` / `PT_DYNAMIC=0` / `PT_LOAD>=1` scan, separate helpers around `openat`/`fstat`/`read`/`close`)
- **Maps:**
  - `src_mjs_cutover_map.tsv` (`33` live `src/**/*.mjs` rows, `unmapped=0`, stale `test/*.test.mjs` blocker removed)
  - `w22_readiness_matrix.tsv` (`33` rows: `23` `W22_PURE_LOGIC`, `1` `SELFHOST_PINNED_LEAF`, `7` `OS_SYSCALL_GLUE`, `2` `OPTIONAL_BACKEND`; **5/5** clusters mapped to pure-GS ELFs)
- **C-FREEZE Audit (`src-clusters/*/*.c`):** all `12` `.c` cluster sources retain `>= 2` non-manifest references (pinned by `GS_SRC_RETIRE_CHECK`, `build.sh`, and/or `GS_UNIFIED_MASTER_GATE`) — kept intact; ZERO new `.c` files added.

## 5/5 Pure-GS vs C Cluster ELF64 Sizes
| Cluster | C ELF64 (B) | Pure-GS ELF64 (B) | Pure-GS Binary |
| --- | ---: | ---: | --- |
| `runtime-io-journal` | 25,712 | 149,290 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal_pure.elf` |
| `lang-proof-records` | 33,408 | 217,850 | `selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records_pure.elf` |
| `compiler-codegen` | 27,904 | 26,227 | `selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen_pure.elf` |
| `tensor-visual` | 19,104 | 18,595 | `selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_rt.elf` |
| `adapters-ts-unified` | 15,472 | 12,467 | `selfhost-pure-gs/src-clusters/adapters-ts-unified/gs_adapters_ts_unified_pure.elf` |

## Usage
- `env -i PATH="" ./gs_src_retire_check.elf --selftest`
- `env -i PATH="" ./gs_src_retire_check.elf --verify /srv/projects/gs-code ./src_mjs_cutover_map.tsv`
- `env -i PATH="" ./gs_src_clusters_pure_master_gate.elf --selftest`
- `env -i PATH="" ./gs_src_clusters_pure_master_gate.elf <elf1> <elf2> <elf3> <elf4> <elf5>`
  (feed 8 zero bytes on stdin for `--scalars 1` ABI entry)
