# regex-nfa-pure-gs

Standalone deterministic **Pure-GS zero-libc Thompson NFA regex engine** (backtracking-free, ReDoS-safe) under `selfhost-pure-gs/integrations/regex-nfa-pure-gs/`.

## Features
- Strict single-use linear `s:ints` passing (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion (`iterate` loops only).
- Postfix regex parser & single-entry/single-exit Thompson NFA compiler supporting:
  - literals, wildcard `.` (non-newline)
  - character classes `[a-z]`, negated `[^0-9]` (32 × 256-bit ASCII bitmasks)
  - anchors `^` and `$`
  - alternation `|`, grouping `()`
  - quantifiers `?`, `*`, `+`, and brace quantifiers `{m}`, `{m,}`, `{m,n}`
  - escapes (\., \n, \t, \r, etc.)
- Deterministic **O(N×M)** Thompson NFA simulation with generation-counter visited sets and strict state/step limits (immune to exponential backtracking / ReDoS, verified on `(a+)+b` vs `"a"*28 + "X"`).

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/regex-nfa-pure-gs/regex_nfa_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/regex-nfa-pure-gs/regex_nfa_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- **ELF64**: `regex_nfa_pure_gs_gate.elf` (`51594` bytes, SHA-256 `4fb558ee64b7cc38f48547c473945ed3bfb3f851a62a7469be0421c35b0dcee9`)
- **Zero-libc**: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- **ABI**: `stdin = struct.pack('<Q', 8192) + bytes(32768)`, 8-int summary at `s[7936..7943]` (byte offset `31744`), per-check results at `s[7001..7036]`, magic `0x52454758` (`1380271960`).
- **Checks**: **36/36 PASS** (including pathological ReDoS `(a+)+b` and 5 negative fail-closed syntax cases) under `env -i PATH=""`.
