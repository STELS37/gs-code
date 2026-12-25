# Office Managers Zero-Libc Policy Verifiers — Batch 8

Standalone deterministic zero-libc ELF64 x86-64 policy verifier binaries replacing legacy `.mjs` harnesses under `integration/office-managers/`, linking only `../../../selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Live Python Source |
|---|---|---|---|
| `verify_commercial_financing.elf` | `verify-commercial-financing.mjs` (12,641 B) | `commercial-financing.gs` | `sales-manager-runtime-src/.../shared/commercial_financing.py` |
| `verify_carrier_memory_resolution.elf` | `verify-carrier-memory-resolution.mjs` (12,367 B) | `carrier-memory-resolution.gs` | `logistics-manager-topology/.../engine/src/carrier_memory.py` |
| `verify_sales_unit_normalization.elf` | `verify-sales-unit-normalization.mjs` (12,152 B) | `sales-unit-normalization.gs` | `sales-manager-runtime-src/.../pricing_intelligence/production_unit_normalization.py` |

## Verification

Run `./verify_all.sh` to perform:
- Dual-build byte-for-byte determinism checks (`DET=true`)
- `readelf -l -d` zero-libc assertions (`INTERP=0 DYN_SEC=0 NEEDED=0`)
- Empty-environment execution (`env -i PATH=""`), `--json`, and `--self-test-negative`
- Live Python reference cross-checks via `--eval`
- Zero `.js`/`.mjs`/`.cjs` and zero `.mcpbackup*` checks
- `SHA256SUMS` generation and verification (`8/8 OK`)
