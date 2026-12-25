# GS-CODE Legacy Convergence — Batch 7

Standalone zero-libc deterministic ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b7/`, linked against `selfhost-pure-gs/runtime/gs_rt_{arena,fs,proc}.s`.

## Binaries (`3` ELFs, `36,840 B`)

| Binary | Replaces | Size (B) | SHA-256 | CLI |
| --- | --- | ---: | --- | --- |
| `bin/gs_snapshot_access.elf` | `src/snapshot-access.mjs` | `12,520` | `5e142891daa2109bfda7c1d2249cffc0a0e9fe77fdd8da0a9c482439375f040b` | `<collections\|fields <c>>` |
| `bin/gs_agent_guide.elf` | `src/agent-guide.mjs` | `12,256` | `11b966786f3467f54795f79329d1d461591c1264abca1e7581313dd53e775dd6` | `<topics\|has <topic>>` |
| `bin/gs_native_tensor_backend.elf` | `src/native-tensor-backend.mjs` | `12,064` | `110e0adfcf6e5311328cd9c829a873b58729a3ba97d39e0cfad477eede5daea8` | `<backends\|flags\|is-linear <name>>` |

## Verification

- Determinism: `DET=true` (double-link identical hashes)
- Static zero-libc: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 ELFs
- Empty environment execution: `env -i PATH=""`
- Differential parity vs live Node ESM imports + fail-closed negative tests (`rc=2` bad usage/extra args, `rc=1` unknown collection/topic/backend): `GS_LC_B7_PARITY=55/55 FAIL=0 p50=0.265ms`
- Checksums: `SHA256SUMS 3/3 OK`
- Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`
- Cumulative B1–B7: `21` ELFs, `255,024 B`, `301/301` combined parity
