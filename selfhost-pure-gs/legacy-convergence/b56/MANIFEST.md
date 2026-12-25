# Legacy Convergence Batch 56 (`b56`)

Deterministic standalone pure-GS zero-libc ELF64 cores for all 3 `src/selfhost/*.mjs` modules (outside `examples/`, `integration/`, `b54`, and `b55`) under `selfhost-pure-gs/legacy-convergence/b56/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`95cf4ec8`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_selfhost_modules_core.elf` | `src/selfhost/modules.mjs` | `3523` | `32411fee9f14a3700f3112b6078dcff54abd479f778a7c3359c7b89bb86ca847` | `True` | `0 / 0 / 0` | `0:magic(5601) 1:selfhost_module_count 2:selfhost_project_target_count 3:wire_source_module_count 4:compression_source_module_count 5:is_valid_module_index 6:is_valid_project_target_index` |
| `bin/gs_selfhost_describe_core.elf` | `src/selfhost/describe.mjs` | `3475` | `cc1a92700ffc8412da7af08563543e2f6112476fe1af620657ab11f4e2c76489` | `True` | `0 / 0 / 0` | `0:magic(5602) 1:selection_field_count 2:can_use_fallback 3:clamp_selection_limit 4:is_complete_describe` |
| `bin/gs_selfhost_bootstrap_targets_core.elf` | `src/selfhost/bootstrap-targets.mjs` | `3379` | `5df2d4908812e78d056deb157403259471bc9d015853a4d57a121121071730d1` | `True` | `0 / 0 / 0` | `0:magic(5603) 1:bootstrap_target_count 2:is_valid_bootstrap_index 3:is_valid_storage_width 4:target_isolation_flag` |

Total ELF size: `10377` B (`3523 + 3475 + 3379`).

## Verification Summary

- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b56.sh`, zero `.py`/`.js`): `GS_LC_B56_PARITY=39/39 FAIL=0`
- Coverage milestone: `3/3` (`100%`) of `src/selfhost/*.mjs` covered in `b56`.
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs.
