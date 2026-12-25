# Legacy Convergence Batch 55 (`b55`)

Deterministic standalone pure-GS zero-libc ELF64 cores for 3 uncovered `.mjs` modules outside `examples/`, `integration/`, and `b54` under `selfhost-pure-gs/legacy-convergence/b55/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`5b8b6f9e`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_path_core.elf` | `src/native-path.mjs` | `4419` | `129cad645f075eec9a7a3c1c2181173e356d984615905ceee9b45cf6c4595d8b` | `True` | `0 / 0 / 0` | `0:magic(5501) 1:fill_rule_count 2:segment_arity 3:coord_point_index 4:coord_axis 5:contour_step` |
| `bin/gs_native_affine_core.elf` | `src/native-affine.mjs` | `4067` | `102738f1e28bb98f9e213f11b158ac3f93b18f14cb1b793ba83c107e8b6e8cc7` | `True` | `0 / 0 / 0` | `0:magic(5502) 1:unit_scale 2:grid_scale 3:slot_count 4:exact_round 5:intersect_other` |
| `bin/gs_raster_png_decode_helper_core.elf` | `test/helpers/raster-png-decode-elf.mjs` | `4323` | `7328f39bb8d8605d2c5e52b105e7d3e10f273e369a2be7d23a6cf00c261c2124` | `True` | `0 / 0 / 0` | `0:magic(5503) 1:min_memory_bytes 2:max_memory_bytes 3:is_valid_output_depth 4:is_valid_max_mem 5:est_rgba_bytes 6:fits_memory_budget` |

Total ELF size: `12809` B (`4419 + 4067 + 4323`).

## Verification Summary

- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b55.sh`, zero `.py`/`.js`): `GS_LC_B55_PARITY=58/58 FAIL=0`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs or inputs exceeding signed 32-bit range (`>= 2^31`).
