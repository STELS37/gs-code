# Legacy Convergence Batch 50 (`b50`)

Deterministic standalone pure-GS zero-libc ELF64 cores for 3 `integration/**/*.mjs` modules under `selfhost-pure-gs/legacy-convergence/b50/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`88112d15`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_json_build_stream_core.elf` | `integration/native-json/build-stream.mjs` | `3619` | `6aabf916cc912bb10842177344ece586bd942ed70a49e3945e511257ee7b8c47` | `True` | `0 / 0 / 0` | `0:magic(5001) 1:is_valid_depth 2:state_words 3:is_valid_input_bytes 4:output_words 5:default_depth` |
| `bin/gs_visual_review_core.elf` | `integration/native-app/visual-review.mjs` | `4323` | `5dce1b0af8fb1055c059e15eeabd0c18ce28d74c7286e5448573450242ae13d8` | `True` | `0 / 0 / 0` | `0:magic(5002) 1:screenshot_dim_match 2:recommend_variant_code 3:is_frozen_control_visible 4:is_frozen_notice_visible 5:differs_from_math 6:is_trial_clean` |
| `bin/gs_chromium_core.elf` | `integration/native-app/chromium.mjs` | `4051` | `1610d1d0f25b75d81d20ebea1f4a75ae945b5abcd6b762a74304435e01431bba` | `True` | `0 / 0 / 0` | `0:magic(5003) 1:is_deadline_expired 2:default_until_timeout_ms 3:default_cdp_timeout_ms 4:default_poll_delay_ms 5:close_signal_stage 6:is_valid_port 7:needs_no_sandbox` |

## Verification Summary

- Batch 50 total ELF64 size: `11,993 B` (`3,619 + 4,323 + 4,051`)
- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b50.sh`, zero `.py`/`.js`): `GS_LC_B50_PARITY=66/66 FAIL=0`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs.
