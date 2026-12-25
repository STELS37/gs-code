# Legacy Convergence Batch 54 (`b54`)

Deterministic standalone pure-GS zero-libc ELF64 cores for 3 uncovered `.mjs` modules outside `examples/` and `integration/` under `selfhost-pure-gs/legacy-convergence/b54/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`f7f1c021`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_gse4_http_json_client_core.elf` | `bindings/gse4/gse4_http_json_client.mjs` | `5379` | `25fdf269fd8fd1cf2d5e6abe75be49928de9b557c8d41a6c5dd18f73e85bae1e` | `True` | `0 / 0 / 0` | `0:magic(5401) 1:gse4_magic 2:gse4_http_status 3:gse4_wire_bytes 4:gse4_json_budget_bytes 5:gse4_expected_tag_empty 6:gse4_expected_tag_1 7:gse4_http_body_ok` |
| `bin/gs_gse4_unix_sock_client_core.elf` | `bindings/gse4/gse4_unix_sock_client.mjs` | `4419` | `4c69b42ba0a31ce94e8bf7c26a1ce9fccf6a3e64ce913c9aa45da1d87e6bec10` | `True` | `0 / 0 / 0` | `0:magic(5402) 1:max_path_len 2:o_nofollow 3:prefix_bytes 4:max_frame_bytes 5:validate_path_len 6:unix_frame_total_bytes 7:is_valid_reply_len` |
| `bin/gs_native_http_date_core.elf` | `test/fixtures/native-http-date.mjs` | `5299` | `8c863c759291eb791a0467ce1330a6983b8adf9a3c22fa94ee1e9f45eb9572e4` | `True` | `0 / 0 / 0` | `0:magic(5403) 1:invalid_case_count 2:retry_case_count 3:year_boundary_case_count 4:retry_delay_delta_ms 5:rfc850_year_resolve 6:is_valid_http_day` |

Total ELF size: `15097` B (`5379 + 4419 + 5299`).

## Verification Summary

- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b54.sh`, zero `.py`/`.js`): `GS_LC_B54_PARITY=64/64 FAIL=0`
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs.
