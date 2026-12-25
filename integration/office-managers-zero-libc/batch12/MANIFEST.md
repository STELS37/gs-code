# Office Managers Zero-Libc Policy Verifiers — Batch 12

Standalone deterministic zero-libc ELF64 x86-64 policy verifier binaries replacing legacy `.mjs` harnesses under `integration/office-managers/`, linking only `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Live Python Source |
|---|---|---|---|
| `verify_opportunity_policy.elf` | `verify-opportunity-policy.mjs` (8,247 B) | `opportunity-policy.gs` | `sales-manager-runtime-src/.../shared/opportunity_policy.py` |
| `verify_tender_session_alert.elf` | `verify-tender-session-alert.mjs` (8,196 B) | `tender-session-alert.gs` | `office-internal-managers/.../Tender Specialist/src/tender_session_alert_consumer.py` |
| `verify_execution_lineage_health.elf` | `verify-execution-lineage-health.mjs` (8,114 B) | `execution-lineage-health.gs` | `sales-manager-runtime/.../shared/execution_lineage_health.py` |

## Verification

Run `./verify_all.sh` to perform:
- Dual-build byte-for-byte determinism checks (`DET=true`)
- `readelf -l -d` zero-libc assertions (`INTERP=0 DYN_SEC=0 NEEDED=0`)
- Empty-environment execution (`env -i PATH=""`), `--json`, and `--self-test-negative`
- Live Python reference cross-checks via `--eval`
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` checks
- `SHA256SUMS` generation and verification (`8/8 OK`)
