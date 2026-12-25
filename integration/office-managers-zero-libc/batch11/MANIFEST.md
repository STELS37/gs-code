# Office Managers Zero-Libc Policy Verifiers — Batch 11

Standalone deterministic zero-libc ELF64 x86-64 policy verifier binaries replacing legacy `.mjs` harnesses under `integration/office-managers/`, linking only `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Live Python Source |
|---|---|---|---|
| `verify_tender_tariff_revenue.elf` | `verify-tender-tariff-revenue.mjs` (8,832 B) | `tender-tariff-revenue.gs` | `office-internal-managers-src/.../Tender Specialist/src/tender_tariff_revenue.py` |
| `verify_work_priority_policy.elf` | `verify-work-priority-policy.mjs` (8,817 B) | `work-priority-policy.gs` | `logistics-manager-topology/.../engine/src/work_priority.py` |
| `verify_email_pool_capacity.elf` | `verify-email-pool-capacity.mjs` (8,694 B) | `email-pool-capacity.gs` | `logistics-manager-topology/.../engine/src/email_pool_capacity.py` |

## Verification

Run `./verify_all.sh` to perform:
- Dual-build byte-for-byte determinism checks (`DET=true`)
- `readelf -l -d` zero-libc assertions (`INTERP=0 DYN_SEC=0 NEEDED=0`)
- Empty-environment execution (`env -i PATH=""`), `--json`, and `--self-test-negative`
- Live Python reference cross-checks via `--eval`
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` checks
- `SHA256SUMS` generation and verification (`8/8 OK`)
