# Legacy Convergence Batch 53 (`b53`)

Deterministic standalone pure-GS zero-libc ELF64 cores for the final 2 `integration/**/*.mjs` modules (`14/14` total covered across `b48`, `b50`–`b53`) under `selfhost-pure-gs/legacy-convergence/b53/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`129af662`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_http_verify_core.elf` | `integration/http/verify.mjs` | `3523` | `0dc266fb1b9c9cd19ecd30d4b4eb8a98ca471c3fcfe1d1d5f7e7c13724224ca4` | `True` | `0 / 0 / 0` | `0:magic(5301) 1:oracle_scenario_count 2:oracle_expected_balance 3:is_ts_source_eligible 4:is_dir_skipped 5:oracle_parity_ok` |
| `bin/gs_browser_core.elf` | `integration/native-app/browser.mjs` | `3811` | `d337224be4937399649dd13b4c19b05a274b21520d332a81f3df0c4600516639` | `True` | `0 / 0 / 0` | `0:magic(5302) 1:view_total 2:view_double_total 3:view_available 4:ledger_operation_count 5:is_open_ready` |

Total ELF size: `7334` B (`3523 + 3811`).

## Verification Summary

- Determinism (`cmp` against fresh `--det-compile` rebuilds): `2/2 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 2 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b53.sh`, zero `.py`/`.js`): `GS_LC_B53_PARITY=28/28 FAIL=0`
- Coverage milestone: `14/14` (`100%`) of `integration/**/*.mjs` now covered across `b48`, `b50`, `b51`, `b52`, `b53`.
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs.
