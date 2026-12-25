# `src/*.mjs` Cutover Verifier & 5/5 Pure-GS `src-clusters/` Master Gate

- **C Verifier Binary:** `gs_src_retire_check.elf` (`15,608 B`, pinned by `GS_SRC_RETIRE_CHECK`)
- **Pure-GS Master Gate:** `gs_src_clusters_pure_master_gate.{gs,elf}` (`8,572 B` src / `15,476 B` ELF64, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, `O_NOFOLLOW=0400000 | O_CLOEXEC`, `sys_fstat` regular-file check, ELF64 + `PT_INTERP=0` / `PT_DYNAMIC=0` / `PT_LOAD>=1` scan, separate helpers around `openat`/`fstat`/`read`/`close`)
- **Pure-GS Footprint Gate:** `gs_src_clusters_footprint_gate.{gs,elf}` (`6,354 B` src / `13,462 B` ELF64, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, enforces per-cluster budgets, aggregate ceiling `<= 435,000 B`, and `smaller_than_c >= 3/5`)
- **Live Verification Script:** `verify_src_clusters_pure.sh` (runs `gs_src_retire_check.elf`, `gs_src_clusters_pure_master_gate.elf` selftest + verify5, `gs_src_clusters_footprint_gate.elf` selftest + verify5, and `sha256sum -c SHA256SUMS` under `env -i PATH=""`)
- **Maps:**
  - `src_mjs_cutover_map.tsv` (`33` live `src/**/*.mjs` rows, `unmapped=0`, stale `test/*.test.mjs` blocker removed)
  - `w22_readiness_matrix.tsv` (`33` rows: `23` `W22_PURE_LOGIC`, `1` `SELFHOST_PINNED_LEAF`, `7` `OS_SYSCALL_GLUE`, `2` `OPTIONAL_BACKEND`; **5/5** clusters mapped to pure-GS ELFs)
- **C-FREEZE Audit (`src-clusters/*/*.c`):** all `12` `.c` cluster sources retain `>= 2` non-manifest references (pinned by `GS_SRC_RETIRE_CHECK`, `build.sh`, and/or `GS_UNIFIED_MASTER_GATE`) — kept intact; ZERO new `.c` files added.

## 5/5 Pure-GS vs C Cluster ELF64 Footprint Audit
All pure-GS ELFs use **1 `PT_LOAD` segment** (`0x400000`) vs **3 `PT_LOAD` segments** per C ELF (`15` total across C vs `5` total across pure-GS). **3/5** clusters are strictly smaller in pure-GS than C.

| Cluster | C ELF64 (B) | Pure-GS ELF64 (B) | Budget (B) | Pure-GS vs C |
| --- | ---: | ---: | ---: | ---: |
| `runtime-io-journal` | 25,712 | 149,290 | 155,000 | +123,578 B (5.81x) |
| `lang-proof-records` | 33,408 | 217,850 | 225,000 | +184,442 B (6.52x) |
| `compiler-codegen` | 27,904 | 26,227 | 28,000 | -1,677 B (-6.0%) |
| `tensor-visual` | 19,104 | 18,595 | 20,000 | -509 B (-2.7%) |
| `adapters-ts-unified` | 15,472 | 12,467 | 14,000 | -3,005 B (-19.4%) |
| **Total (5/5)** | **121,600** | **424,429** | **435,000** | **3/5 smaller** |

## Usage
- `./selfhost-pure-gs/src-clusters/cutover-verifier/verify_src_clusters_pure.sh /srv/projects/gs-code`
