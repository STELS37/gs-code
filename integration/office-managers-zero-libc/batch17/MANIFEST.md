# Office Managers Zero-Libc Policy Verifiers — Batch 17

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing 3 `.mjs` verifier harnesses in `integration/office-managers/`, linking only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Parity | Negative Guards | Total |
| --- | --- | --- | --- | --- | --- |
| `verify_messenger_identity_policy.elf` | `verify-messenger-identity-policy.mjs` (11,990 B) | `messenger-identity-policy.gs` | 723/723 | 16/16 | 739 |
| `verify_mining_project_pricing.elf` | `verify-mining-project-pricing.mjs` (11,289 B) | `mining-project-pricing.gs` | 8/8 | 11/11 | 19 |
| `verify_opportunity_freshness.elf` | `verify-opportunity-freshness.mjs` (11,785 B) | `opportunity-freshness.gs` | 21/21 | 18/18 | 39 |

## CLI Modes
- default: human-readable summary line (`PASS`/`FAIL`)
- `--json`: strict validated JSON summary with deterministic SHA-256 suite tag
- `--self-test-negative`: runs fail-closed invalid-input and formal invariant law guards
- `--eval <mode> <args...>`: direct integer evaluation (`env -i PATH=""`)

## Verification
Run `./verify_all.sh` to verify dual-build determinism (`DET=true`), `INTERP=0 DYN_SEC=0 NEEDED=0`, live Python cross-checks, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS` (8/8 OK).
