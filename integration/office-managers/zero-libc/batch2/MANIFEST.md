# Office Managers OS — Zero-Libc Policy Gate Engine Batch 2 (`om_batch2_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for the 3 pure-logic policy verification suites (10 entrypoints):
- `inbound-policy.gs` (`verify-inbound-policy.mjs`): `inbound_response_required`, `inbound_sla_debt_delta`, `inbound_outcome_category`
- `provider-ref-policy.gs` (`verify-provider-ref-policy.mjs`): `provider_is_browser_ref`, `provider_canonical_ref_decision`, `provider_canonical_ref_code`
- `opportunity-policy.gs` (`verify-opportunity-policy.mjs`): `opportunity_is_active`, `opportunity_may_reconcile_readiness`, `opportunity_outreach_allowed`, `opportunity_demand_transition`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed on empty/short/malformed/OOB input).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
