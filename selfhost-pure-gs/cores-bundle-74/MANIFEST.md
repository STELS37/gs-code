# gs-code Staging Bundle #74

- **Directory:** `/tmp/gs-staging-src-bundle-74/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-220`–`next-222`), `15,392 B` ELF64, `5,130 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-220` | `snapshot-review.mjs` | `src/gs_snapshot_review_core.gs` (`1,728 B`) | `bin/gs_snapshot_review_core.elf` (`5,136 B`) | `05575c28298c3ad934610bd4166263b924aa5252bf15900908e665aef599a353` | `1a53d935a195bbacc60882c2fdbcd30d69bd0bbc6e2bf096f475bd6c942edab8` |
| `next-221` | `native-tensor-kv-mcp.mjs` | `src/native_tensor_kv_mcp_core.gs` (`1,725 B`) | `bin/native_tensor_kv_mcp_core.elf` (`5,312 B`) | `1f7cb5e93eb1bfabbb695e4728a4a9d1d9e64227c80b67c858ca50f461aab4c1` | `73c3a7f26e8481a1bc5a1abef7b5a2e726cf7c96106d14fb78d4df670a4f91a1` |
| `next-222` | `native-binding-trace.mjs` | `src/gs_binding_trace_core.gs` (`1,677 B`) | `bin/gs_binding_trace_core.elf` (`4,944 B`) | `db56e4ee4810d4b7cd8b7bd765207694f02e8d233980c14f5bf7796f056d1304` | `c097e90d23edd719b85d404b7e5c492091a58e38147aed91ef96100a254ba00a` |
