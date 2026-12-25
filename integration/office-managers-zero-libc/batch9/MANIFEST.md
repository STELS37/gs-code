# Office Managers Zero-Libc Policy Verifiers — Batch 9

Standalone deterministic zero-libc ELF64 x86-64 policy verifier binaries replacing legacy `.mjs` harnesses under `integration/office-managers/`, linking only `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Live Python Source |
|---|---|---|---|
| `verify_email_semantic_fence.elf` | `verify-email-semantic-fence.mjs` (9,994 B) | `email-semantic-fence.gs` | `logistics-manager-topology/.../engine/src/email_semantic_fence.py` |
| `verify_ati_publication_lifecycle.elf` | `verify-ati-publication-lifecycle.mjs` (9,820 B) | `ati-publication-lifecycle.gs` | `logistics-manager-topology/.../engine/src/ati_publication_lifecycle.py` |
| `verify_tender_provider_reachability.elf` | `verify-tender-provider-reachability.mjs` (9,725 B) | `tender-provider-reachability.gs` | `office-internal-managers/.../Tender Specialist/src/tender_provider_reachability.py` |

## Verification

Run `./verify_all.sh` to perform:
- Dual-build byte-for-byte determinism checks (`DET=true`)
- `readelf -l -d` zero-libc assertions (`INTERP=0 DYN_SEC=0 NEEDED=0`)
- Empty-environment execution (`env -i PATH=""`), `--json`, and `--self-test-negative`
- Live Python reference cross-checks via `--eval`
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` checks
- `SHA256SUMS` generation and verification (`8/8 OK`)
