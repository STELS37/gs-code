# Office Managers OS — Zero-Libc Policy Gate Engine Batch 8 (`om_batch8_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for 3 pure-logic policy verification suites (11 entrypoints):
- `resource-index.gs` (`verify-resource-index.mjs`): `ri_basket_total`, `ri_laspeyres_index_bps`, `ri_cost_multiple_bps`, `ri_rebase_multiple_x100`
- `sales-unit-normalization.gs` (`verify-sales-unit-normalization.mjs`): `unit_norm_status_code`, `unit_norm_scaled_p50_x100`, `unit_norm_scaled_p90_x100`, `unit_norm_spread_x100`
- `manager-outreach-guard.gs` (`verify-manager-outreach-guard.mjs`): `outreach_transition_code`, `outreach_prepare_code`, `outreach_canonical_path_code`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed on empty/short/malformed/OOB input).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
