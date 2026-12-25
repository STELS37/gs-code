# Legacy Convergence Batch 12 (`selfhost-pure-gs/legacy-convergence/b12`)

Deterministic standalone zero-libc ELF64 replacements for 3 uncovered pure-logic modules under `src/`, built against `selfhost-pure-gs/runtime/gs_rt_*.s` and verified under `env -i PATH=""`.

## Binaries

| Binary | Legacy Source | Size (B) | SHA-256 | CLI Contract | Verification |
|---|---|---:|---|---|---|
| `bin/gs_native_active_goal_index.elf` | `src/native-active-goal-index.mjs` | 11,480 | `f35188d8745b9a83379470cc409b47017446f801c25ba93542b7f6495a68d416` | `<schema\|index-maps>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_agent_memory.elf` | `src/native-agent-memory.mjs` | 12,136 | `19b7d39aecc7d15e5219f48ea4bd39e5d906795e1b2097f077f5cfb36d8d7c30` | `<index-schema\|retention-schema\|handoff-schema\|kinds\|is-hash <v>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_application_demand.elf` | `src/native-application-demand.mjs` | 11,496 | `2d74741f16ef009d4e1b7b1ac340bf523c062addcc300485d6b94f2eef3ac493` | `<binding-prefixes\|orders>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

## Totals & Gates

- **Batch 12**: 3 ELFs, `35,112 B`, `GS_LC_B12_PARITY=26/26 FAIL=0 p50=0.355ms`, `SHA256SUMS 3/3 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- **Cumulative (B1–B12)**: 36 ELFs, `433,072 B`, `489/489 PASS`.
