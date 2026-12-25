# Office Managers Zero-Libc Policy Verifiers — Batch 10

Standalone deterministic zero-libc ELF64 x86-64 policy verifier binaries replacing legacy `.mjs` harnesses under `integration/office-managers/`, linking only `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Live Python Source |
|---|---|---|---|
| `verify_logistics_dialogue_state.elf` | `verify-logistics-dialogue-state.mjs` (9,614 B) | `logistics-dialogue-state.gs` | `logistics-manager-topology/.../engine/src/logistics_core.py` |
| `verify_tender_etp_pin_audit.elf` | `verify-tender-etp-pin-audit.mjs` (9,502 B) | `tender-etp-pin-audit.gs` | `office-internal-managers/.../Tender Specialist/src/tender_etp_source_pin_audit.py` |
| `verify_discussion_role_policy.elf` | `verify-discussion-role-policy.mjs` (9,393 B) | `discussion-role-policy.gs` | `sales-manager-runtime-src/.../shared/discussion_role_policy.py` |

## Verification

Run `./verify_all.sh` to perform:
- Dual-build byte-for-byte determinism checks (`DET=true`)
- `readelf -l -d` zero-libc assertions (`INTERP=0 DYN_SEC=0 NEEDED=0`)
- Empty-environment execution (`env -i PATH=""`), `--json`, and `--self-test-negative`
- Live Python reference cross-checks via `--eval`
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` checks
- `SHA256SUMS` generation and verification (`8/8 OK`)
