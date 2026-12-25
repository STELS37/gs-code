# Legacy Convergence Batch 51 (`b51`)

Deterministic standalone pure-GS zero-libc ELF64 cores for 3 `integration/**/*.mjs` modules under `selfhost-pure-gs/legacy-convergence/b51/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`f12a0b39`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_http1_build_core.elf` | `integration/native-http1/build.mjs` | `3923` | `61e4fa15d18cc390c01214baa6343c06049d39a2919e069fab5467c2c335e831` | `True` | `0 / 0 / 0` | `0:magic(5101) 1:is_valid_status 2:is_valid_u32 3:target_count 4:source_file_count 5:is_zero_libc_runtime 6:output_span_ok` |
| `bin/gs_keyed_core.elf` | `integration/native-app/keyed.mjs` | `3891` | `97ce21746d822a50d1855d2759a156a4b7b524adcae3511fa7163d49e9f7437a` | `True` | `0 / 0 / 0` | `0:magic(5102) 1:scenario_count 2:native_expected_revision 3:is_empty_collection 4:is_retained_focus 5:is_apply_ok 6:is_empty_total_valid` |
| `bin/gs_desktop_core.elf` | `integration/native-app/desktop.mjs` | `4019` | `7e241dc71e326ad1408ca36c1ea7e59e25201c5ed723793c34baf2e9865bfb4f` | `True` | `0 / 0 / 0` | `0:magic(5103) 1:scenario_count 2:expected_revision 3:reopen_parity 4:ledger_transfer_ok` |

## Verification Summary

- Batch 51 total ELF64 size: `11,833 B` (`3,923 + 3,891 + 4,019`)
- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b51.sh`, zero `.py`/`.js`): `GS_LC_B51_PARITY=53/53 FAIL=0`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on out-of-range/negative `s1` inputs (including `4294967296` = `2^32`).
