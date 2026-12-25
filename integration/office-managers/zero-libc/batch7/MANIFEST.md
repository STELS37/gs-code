# Office Managers OS — Zero-Libc Policy Gate Engine Batch 7 (`om_batch7_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for 3 pure-logic policy verification suites (9 entrypoints):
- `messenger-identity-policy.gs` (`verify-messenger-identity-policy.mjs`): `identity_recovery_owner_code`, `identity_profile_eligible_code`, `identity_operator_visible_code`
- `carrier-payment-policy.gs` (`verify-carrier-payment-policy.mjs`): `carrier_proposed_days_x100`, `carrier_policy_status`, `carrier_missing_fields_mask`
- `shadow-policy.gs` (`verify-shadow-policy.mjs`): `shadow_quantile_valid`, `shadow_sell_order_valid`, `shadow_policy_error_mask`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed on empty/short/malformed/OOB input).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
