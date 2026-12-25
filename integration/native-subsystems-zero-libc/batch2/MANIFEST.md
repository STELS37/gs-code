# `native-subsystems-zero-libc/batch2`

Standalone zero-libc static x86-64 ELF64 invariant verifier (`native_reuse_context_conv_gate.elf`) covering 3 additional uncovered `integration/native-*` directories (skipping `native-context-membership` and `native-constructive-difference`, already covered by `integration/native-extra-zero-libc/`).

## Covered Invariants

1. **`integration/native-program-object-reuse/check-integration-guard.py`** (`--reuse-guard`) — claim ownership (`exit 41`), symlink/traversal escape (`exit 42`), mid-publication conflict preservation (`exit 43`), idempotent repeat integration, and shared `.git/index` immutability (`exit 44`).
2. **`integration/native-source-context/verify-isolation.mjs`** (`--isolation`) — empty-root execution contract (`uid=65534`, `gid=65534`, `PATH=""`, `root_files=1`, `exit_code=0`, `hosted_match=1`, else `exit 45`).
3. **`integration/native-autonomous-convergence/worker.mjs`** (`--worker-action`) — strict action allowlist (`exit 46`) and exclusive publication lock enforcement for mutating actions when `coordinated=1` (`exit 47`).
4. **Built-in selftest (`--selftest`)** — 21 positive + negative fail-closed checks emitting `{"ok":true,"passed":21,"failed":0}`.

## Build & Verify

- `bash integration/native-subsystems-zero-libc/batch2/build.sh`
- `sh integration/native-subsystems-zero-libc/batch2/verify_parity.sh`
- `(cd integration/native-subsystems-zero-libc/batch2 && sha256sum -c SHA256SUMS)`
