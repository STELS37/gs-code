# `src/*.mjs` Root Reachability Audit & Zero-Libc Replacement Plan

- Base commit: `98238258` (`origin/main`)
- Scope: All **355** root-level `src/*.mjs` files (`6,446,456 B`), excluding `src/selfhost/`, `src/stdlib/`, and `src/adapters/`.

## Reachability Verdict
| Category | Files | Bytes | Action |
| --- | ---: | ---: | --- |
| Live non-test reachable (`src/*`, `scripts/*`, `integration/*`, `selfhost-pure-gs/*`) | 348 | 6,309,746 | Keep until subsystem ELF64 port lands |
| Gate-table pinned (`gs_nr_table.h`, `gs_closure_table.h`, manifests) | 7 | 136,710 | Keep until owning sibling unpins table |
| Strictly dead (zero code, zero gate, zero test refs) | **0** | **0** | Nothing deleted (zero safe deletions) |

Top referencing surfaces (from `git grep -n -I -F ".mjs"`):
- `test/`: 1,853 refs
- `integration/`: 343 refs (`gs_nr_table.h`: 296, `gs_closure_table.h`: 221, `native-bench-zero-libc/manifest.tsv`: 96)
- `selfhost-pure-gs/`: 214 refs
- `src/` subdirs: 67 refs (`src/selfhost/bootstrap-targets.mjs`: 51, `src/selfhost/modules.mjs`: 34)
- `scripts/`: 34 refs

## 4 Whole-Subsystem Zero-Libc Replacement Clusters

| # | Cluster | Files | Bytes | `node:*` Builtin Files | Target Zero-Libc Architecture |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | `compiler_codegen_machine` | 53 | 713,619 | 20 | `gs_compiler_codegen.elf` (`gs_rt_arena.s`, `gs_rt_fs.s`, `gs_core_runtime.h`) replacing machine/ELF/ARM/x86 emitters |
| 2 | `tensor_math_raster_visual` | 62 | 852,433 | 12 | `gs_tensor_visual_core.elf` reusing `unified_visual_semantics_core` + freestanding fixed-point/IEEE helpers |
| 3 | `state_journal_memory_fs` | 107 | 2,054,510 | 51 | `gs_runtime_io_journal.elf` (`gs_rt_fs.s`, `gs_rt_net.s`, `gs_rt_http.s`, `gs_rt_crypto.s`, `O_NOFOLLOW=0400000`) |
| 4 | `language_proof_records_other` | 133 | 2,825,894 | 45 | `gs_lang_proof_records.elf` (`gs_rt_json.s`, `gs_rt_kv.s`, `gs_rt_crypto.s`, `gs_validate.h`) |
| **Total** | | **355** | **6,446,456** | **128** | 4 cohesive standalone zero-libc ELF64 binaries |

## Recommended Cutover Order
1. Unpin the 7 gate-table-only files in `integration/native-runtime-closure` and `integration/core-tests-final-closure`, then delete them.
2. Port **Cluster 2** (`tensor_math_raster_visual`, lowest `node:*` ratio: 12/62) first.
3. Port **Cluster 1** (`compiler_codegen_machine`, 53 files) next, retiring `src/selfhost/bootstrap-targets.mjs` refs.
4. Port **Cluster 4** (`language_proof_records_other`, 133 files) and **Cluster 3** (`state_journal_memory_fs`, 107 files, highest `node:*` density: 51/107) last, retiring `src/*.mjs` completely.
