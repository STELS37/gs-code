# Office Managers Zero-Libc Policy Verifiers — Batch 13

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing the final 3 `.mjs` verifier harnesses in `integration/office-managers/`, linking only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Parity | Negative Guards | Total |
| --- | --- | --- | --- | --- | --- |
| `verify_provider_ref_policy.elf` | `verify-provider-ref-policy.mjs` (7,936 B) | `provider-ref-policy.gs` | 36/36 | 14/14 | 50 |
| `verify_inbound_policy.elf` | `verify-inbound-policy.mjs` (7,933 B) | `inbound-policy.gs` | 15/15 | 9/9 | 24 |
| `verify_manager_host_policy.elf` | `verify-manager-host-policy.mjs` (6,805 B) | `manager-host-policy.gs` | 8/8 | 12/12 | 20 |

## CLI Modes
- default: human-readable summary line (`PASS`/`FAIL`)
- `--json`: strict validated JSON summary with deterministic SHA-256 suite tag
- `--self-test-negative`: runs fail-closed invalid-input and formal invariant law guards
- `--eval <mode> <args...>`: direct integer evaluation (`env -i PATH=""`)

## Verification
Run `./verify_all.sh` to verify dual-build determinism (`DET=true`), `INTERP=0 DYN_SEC=0 NEEDED=0`, live Python cross-checks, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS` (8/8 OK).
