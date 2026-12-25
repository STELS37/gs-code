# Legacy Convergence Batch 57 (`b57`)

Deterministic standalone pure-GS zero-libc ELF64 cores for the final 3 uncovered `.mjs` modules outside `examples/`, `integration/`, and `b54`–`b56` under `selfhost-pure-gs/legacy-convergence/b57/`, compiled via `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile <src.gs> <out.elf> --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result` inside an isolated worktree off `origin/main` (`286d25a4`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | Dispatch ops |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_mcp_elf_client_core.elf` | `test/helpers/mcp-elf-client.mjs` | `3443` | `2a6af7364564111fee6118bc81ec6b8351df026c50d7f8d7b8f4d14f35805c9c` | `True` | `0 / 0 / 0` | `0:magic(5701) 1:inherited_env_var_count 2:is_env_allowed 3:is_transport_ready 4:effective_timeout_ms` |
| `bin/gs_native_codegen_core.elf` | `src/native-codegen.mjs` | `3619` | `9abd8bf6a3abe1c150a991990af58d5644f67f1d3b6a5037dfed368be3a04644` | `True` | `0 / 0 / 0` | `0:magic(5702) 1:default_max_work 2:comparison_op_count 3:ring_op_count 4:arithmetic_weight 5:is_within_work_budget` |
| `bin/gs_typescript_adapter_core.elf` | `src/adapters/typescript.mjs` | `3635` | `87fa5119fc1e2e62ffab81c45fd0b9367945c8bc714ccb9c4e151aaef0c5fe9e` | `True` | `0 / 0 / 0` | `0:magic(5703) 1:http_method_count 2:cmp_order 3:is_valid_http_method_id 4:is_valid_fragment_span 5:fragment_span_len` |

Total ELF size: `10697` B (`3443 + 3619 + 3635`).

## Verification Summary

- Determinism (`cmp` against fresh `--det-compile` rebuilds): `3/3 DET=true`
- Zero-libc audit (`readelf`): `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 binaries
- Parity & negative checks (`env -i PATH=""` via POSIX `sh verify_b57.sh`, zero `.py`/`.js`): `GS_LC_B57_PARITY=44/44 FAIL=0`
- Coverage milestone: `44/44` (`100%`) of non-`examples/` non-`integration/` `.mjs` modules on `origin/main` (`286d25a4`) covered across `b17`–`b57`.
- ABI note: `gs_driver_p3.elf` scalar-result ABI expects 16 LE `int64` words on stdin, outputs 1 LE `int64` word on stdout, and fails closed with `rc=3` on negative `s1` inputs.
