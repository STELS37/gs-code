# `native-subsystems-zero-libc`

Standalone zero-libc static x86-64 ELF64 invariant verifier covering the core pure-logic contracts of `integration/native-constructive-linear/` and `integration/native-app/`.

## Binary

- **`native_linear_app_gate.elf`** — compiled from `native_linear_app_gate.c` with `-ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror` and linked via `ld -static --no-dynamic-linker -s -nostdlib -e _start` against `../../selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s` (`INTERP=0 DYN_SEC=0 NEEDED=0`, deterministic double-build `DET=true`, empty `env -i PATH=""`, exact libgcc-free `__int128` arithmetic).

## Covered Invariants

1. **Diophantine Bezout-Hermite solver (`--diophantine a b x0 y0 t enforced`)** — from `integration/native-constructive-linear/verify-diophantine-evolution.mjs`. Preserves baseline when `!enforced` or already satisfied; solves via extended Euclidean GCD; fails closed (`exit 21`) when `gcd(a,b) ∤ t` or `a=b=0, t!=0`.
2. **Guarded choice record witness (`--route-v17 s lo enforced`, `--verify-route s lo a b`)** — from `integration/native-constructive-linear/verify-v17-evolution.mjs`. Supports `10^30+1` `__int128` scale; enforces `s >= 2*lo + 1` (`exit 22`), `a >= lo && b >= lo && a + b == s && a != b` (`exit 23`).
3. **Bounded physical viewport (`--viewport mounted canvases physicalHeight logicalTop origin start end`)** — from `integration/native-app/viewport.mjs`. Enforces `0 < mounted < 25`, `canvases == mounted`, `0 < physicalHeight <= 1048576`, `0 <= start <= end`, `logicalTop >= 0`, `origin >= 0` (`exit 24`).
4. **Built-in selftest (`--selftest`)** — 22 positive + negative fail-closed checks emitting strict JSON `{"ok":true,"passed":22,"failed":0}`.

## Verification

- Build: `bash integration/native-subsystems-zero-libc/build.sh`
- Parity & negative checks: `sh integration/native-subsystems-zero-libc/verify_parity.sh`
- Integrity: `(cd integration/native-subsystems-zero-libc && sha256sum -c SHA256SUMS)`
