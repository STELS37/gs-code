# Office Managers Zero-Libc Policy Verifiers — Batch 15

Standalone deterministic zero-libc ELF64 x86-64 binaries replacing 3 `.mjs` verifier harnesses in `integration/office-managers/`, linking only `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s`.

| Binary | Replaces | Spec | Parity | Negative Guards | Total |
| --- | --- | --- | --- | --- | --- |
| `verify_commercial_cargo_risk.elf` | `verify-commercial-cargo-risk.mjs` (11,705 B) | `commercial-cargo-risk.gs` | 40/40 | 9/9 | 49 |
| `verify_commercial_guard.elf` | `verify-commercial-guard.mjs` (12,250 B) | `commercial-guard.gs` | 21/21 | 14/14 | 35 |
| `verify_commercial_hold_revalidation.elf` | `verify-commercial-hold-revalidation.mjs` (12,024 B) | `commercial-hold-revalidation.gs` | 16/16 | 11/11 | 27 |

## CLI Modes
- default: human-readable summary line (`PASS`/`FAIL`)
- `--json`: strict validated JSON summary with deterministic SHA-256 suite tag
- `--self-test-negative`: runs fail-closed invalid-input and formal invariant law guards
- `--eval <mode> <args...>`: direct integer evaluation (`env -i PATH=""`)

## Verification
Run `./verify_all.sh` to verify dual-build determinism (`DET=true`), `INTERP=0 DYN_SEC=0 NEEDED=0`, live Python cross-checks, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, and `SHA256SUMS` (8/8 OK).
