# Office Managers Zero-Libc Policy Verifiers — Batch 14

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing 3 `.mjs` verifier harnesses in `integration/office-managers/`, linking only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Parity | Negative Guards | Total |
| --- | --- | --- | --- | --- | --- |
| `verify_carrier_dialogue_policy.elf` | `verify-carrier-dialogue-policy.mjs` (10,786 B) | `carrier-dialogue-policy.gs` | 45/45 | 10/10 | 55 |
| `verify_carrier_payment_policy.elf` | `verify-carrier-payment-policy.mjs` (10,742 B) | `carrier-payment-policy.gs` | 12/12 | 10/10 | 22 |
| `verify_client_request_capacity.elf` | `verify-client-request-capacity.mjs` (13,105 B) | `client-request-capacity.gs` | 18/18 | 12/12 | 30 |

## CLI Modes
- default: human-readable summary line (`PASS`/`FAIL`)
- `--json`: strict validated JSON summary with deterministic SHA-256 suite tag
- `--self-test-negative`: runs fail-closed invalid-input and formal invariant law guards
- `--eval <mode> <args...>`: direct integer evaluation (`env -i PATH=""`)

## Verification
Run `./verify_all.sh` to verify dual-build determinism (`DET=true`), `INTERP=0 DYN_SEC=0 NEEDED=0`, live Python cross-checks, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS` (8/8 OK).
