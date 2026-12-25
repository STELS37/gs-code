# Legacy Convergence Batch 52 (`b52`)

Deterministic standalone pure-GS zero-libc ELF64 cores for 3 `integration/**/*.mjs` modules under `selfhost-pure-gs/legacy-convergence/b52/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`75843d2d`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_visual_knowledge_core.elf` | `integration/native-app/visual-knowledge.mjs` | `4291` | `5621e845268ae33f1c4576985b6020f5e25fd85d79a19016356d728599e90e7d` | `True` | `0 / 0 / 0` | `0:magic(5201) 1:ratio_3_to_2_eq 2:horizontal_pair_ok 3:stock_receive 4:stock_dispatch 5:warehouse_widths_ok` |
| `bin/gs_viewport_core.elf` | `integration/native-app/viewport.mjs` | `3827` | `588d0a7b6f0565104819450b593224dd8a43c475ae6d6e530ad0dde40e705f0e` | `True` | `0 / 0 / 0` | `0:magic(5202) 1:default_item_count 2:default_viewport_height 3:default_estimate_height 4:cold_tree_ok 5:remote_window_ok 6:visible_window_count` |
| `bin/gs_visual_revision_core.elf` | `integration/native-app/visual-revision.mjs` | `3635` | `f7e19ffa5a5f3fd61582db4a263d1469e1bd61364c0df94a8b930d1283fd94c1` | `True` | `0 / 0 / 0` | `0:magic(5203) 1:expected_collisions 2:expected_generated 3:expected_trials 4:expected_cases 5:revision_search_ok 6:is_improvement` |

## Verification Summary

- Batch 52 total ELF64 size: `11,753 B` (`4,291 + 3,827 + 3,635`)
- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b52.sh`, zero `.py`/`.js`): `GS_LC_B52_PARITY=41/41 FAIL=0`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs.
