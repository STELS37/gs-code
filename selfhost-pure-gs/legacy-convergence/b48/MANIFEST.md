# Legacy Convergence Batch 48 (`b48`)

Deterministic standalone pure-GS zero-libc ELF64 cores under `selfhost-pure-gs/legacy-convergence/b48/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside isolated worktree off `origin/main`.

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_visual_observation_core.elf` | `integration/native-app/visual-observation.mjs` | `4691` | `3b032bc089d3fb891f1835037b46ca131ba159d7b9dae2677a90204303f12dcb` | `True` | `0 / 0 / 0` | `0:magic(4801) 1:round64 2:is_viewport_deferred 3:is_clipped 4:probe_hit 5:rect_area_nonneg` |
| `bin/gs_json_runtime_core.elf` | `integration/native-json/runtime.mjs` | `3747` | `93c61bdc955845fbe8b67565da85a81455afd53a3337d45021a4478deaa197f0` | `True` | `0 / 0 / 0` | `0:magic(4802) 1:padded_words 2:align4 3:input_base 4:grow_pages 5:is_valid_entry_id` |
| `bin/gs_http_frontend_core.elf` | `integration/http/frontend.mjs` | `3411` | `c65eace59405d86f8b9f9ec7412d4f3803a41844ef43e35fa77d130f6fc05071` | `True` | `0 / 0 / 0` | `0:magic(4803) 1:origin_allowed 2:timeout_within_budget 3:observe_outcome_code` |

## Verification Summary

- Batch 48 total ELF64 size: `11,849 B` (`4,691 + 3,747 + 3,411`)
- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- `SHA256SUMS`: `7/7 OK` (`src/*.gs`, `bin/*.elf`, `verify_b48.sh`)
- Differential parity & fail-closed negative tests (`env -i PATH=""` via `sh verify_b48.sh`): `GS_LC_B48_PARITY=51/51 FAIL=0 p50=0.393ms`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative scalar inputs.
