# Strict RFC 8259 JSON & RFC 8785 (JCS) Canonical / Security Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc subsystem under `selfhost-pure-gs/integrations/json-strict-canon-pure-gs/` implementing:

- **RFC 8259 strict JSON parser**: control-character rejection (`< 0x20`), valid escape sequences (`\" \\ \/ \b \f \n \r \t \uXXXX`), lone UTF-16 surrogate rejection and surrogate-pair validation, strict UTF-8 decoding (rejecting overlong encodings, invalid continuations, surrogates, and out-of-range code points), leading-zero/incomplete number rejection, trailing-comma and trailing-garbage rejection, and bounded nesting depth (`<= 16`).
- **RFC 8785 (JCS) / anti-smuggling validator**: duplicate-key rejection in every object scope (unrolled lexicographical key comparison up to 16 bytes), strict lexicographical key ordering in canonical mode (`canon=1`), non-canonical whitespace rejection (`canon=1`), and non-canonical number rejection (`-0`, `.0`, trailing fractional `0`, exponent notation in `canon=1`).

Implemented with strictly linear `s:ints` (every `let`-bound `ints` has refcount `1` per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, zero nested `iterate`, zero external imports, and zero modifications to `std/`.

## Build & Artifacts

Compile command:

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/json-strict-canon-pure-gs/json_strict_canon_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/json-strict-canon-pure-gs/json_strict_canon_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `json_strict_canon_pure_gs_gate.gs` | 21583 | `1c6da8f5774067c4e7ebb269e3eebf757923e0af44b018ba2f85a95964122c25` |
| `json_strict_canon_pure_gs_gate.elf` | 29498 | `61d36b6a30970c4837ba2c218011c7169d5fb6b39fb582d37a36c3c73d0903a1` |

ELF properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification

Executed twice under `env -i PATH=""` with 8192-int zeroed input region (`struct.pack('<Q', 8192) + bytes(32768)`):

- **Result**: `42/42 PASS` (`first_fail=0`)
- **Group 1 (checks 1–16)**: RFC 8259 valid values, nesting depth `16`/`17`, empty input, trailing commas, trailing garbage, truncated input — `g1_ok=1`
- **Group 2 (checks 17–28)**: control bytes, invalid escapes, lone/mismatched UTF-16 surrogates, overlong vs valid UTF-8, leading zeros in numbers — `g2_ok=1`
- **Group 3 (checks 29–42)**: incomplete numbers, duplicate keys, nested distinct keys, RFC 8785 key ordering, `-0`/`1.0`/`1.20`/`1e2`, non-canonical whitespace, full E2E canonical payload — `g3_ok=1`
- **Summary ABI** (`s[7936..7943]`): `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1246973774)`
- **Per-check flags**: `s[7944..7985]` (all `1`)
- **2-run output SHA-256 parity**: `9bd2bf39fbdb685848dc076cbd64944eba77c282e5a5edee0aa80725d5c06b4d` (`rc=[0, 0]`, `1.1–3.7 ms`)
