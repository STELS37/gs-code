# `native-subsystems-zero-libc/batch3`

Standalone zero-libc static x86-64 ELF64 invariant verifier (`native_compiler_examples_gate.elf`) covering `integration/native-compiler/` (`greenchat.mjs`, `verify.mjs`) and the canonical `answer()` contract.

## Covered Invariants

1. **`integration/native-compiler/greenchat.mjs`** (`--ascii-lower`, `--ascii-lower-wire`) — exact signed 64-bit `ascii_lower` across all 261 test points (`INT64_MIN`, `-1`, `0..255`, `65279`, `1114111`, `INT64_MAX`) and 8-byte LE wire ABI (`exit 3` on short/extra bytes).
2. **`integration/native-compiler/verify.mjs`** (`--verify-compiler-contract`, `--verify-fault`) — exact syscall count contract (`execve=1`, `openat=1`, `mmap=2`, `munmap=1`, `clones=0`, `exit_code=0`, `empty_root=1`, else `exit 51`) and `EINTR`/`ENOMEM` fault-injection contract (`exit 52`).
3. **Canonical `answer()` contract** (`--answer-contract`) — `helper()=21`, `answer()=helper()+helper()==42` (`exit 53`).
4. **Built-in selftest (`--selftest`)** — 270 positive + negative fail-closed checks emitting `{"ok":true,"passed":270,"failed":0}`.

## Build & Verify

- `bash integration/native-subsystems-zero-libc/batch3/build.sh`
- `sh integration/native-subsystems-zero-libc/batch3/verify_parity.sh`
- `(cd integration/native-subsystems-zero-libc/batch3 && sha256sum -c SHA256SUMS)`
