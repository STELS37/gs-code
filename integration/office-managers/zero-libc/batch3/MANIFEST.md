# Office Managers OS — Zero-Libc Policy Gate Engine Batch 3 (`om_batch3_policy_gate.elf`)

Standalone static zero-libc x86-64 ELF64 replacement for 3 pure-logic policy verification suites (15 entrypoints):
- `execution-lineage-health.gs` (`verify-execution-lineage-health.mjs`): `lineage_is_sold`, `lineage_violation_mask`, `lineage_primary_ok`, `lineage_bus_grace_active`
- `work-priority-policy.gs` (`verify-work-priority-policy.mjs`): `wp_clamp_limit`, `wp_live_intake_lease`, `wp_packet_shown_count`, `wp_packet_remaining_count`, `wp_packet_has_more`, `wp_obligation_claimable`, `wp_compare_obligations`
- `discussion-role-policy.gs` (`verify-discussion-role-policy.mjs`): `discussion_actor_class`, `discussion_authority_code`, `discussion_reasoning_flags`, `discussion_logistics_cancel_auth`

## Properties
- Links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` directly via `ld -static --no-dynamic-linker -s -nostdlib -e _start`.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- ABI: `argv[1]` selects the entrypoint (or `--list`), stdin takes packed `int64_le len` + `int32_le[]`, stdout returns `int64_le` (`-1` fail-closed, or `-2` for `wp_compare_obligations`).
- Rebuild & verify: `sh build.sh && python3 verify_parity.py && sha256sum -c SHA256SUMS`.
