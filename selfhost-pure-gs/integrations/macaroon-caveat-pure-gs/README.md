# macaroon-caveat-pure-gs

Standalone Pure-GS zero-libc Macaroon (chained HMAC-SHA256) bearer capability token and first-party caveat verifier gate under `selfhost-pure-gs/integrations/macaroon-caveat-pure-gs/`.

Reuses `std/sha256.gs` read-only with no edits to `std/`. Strict single-use linear `s:ints` passing and flat 3-arg `iterate(...)` loops.

## Coverage (40/40 Deterministic Checks)

- **Group A — Strict RFC 4648 §5 Base64url (no-pad) (checks 1–10)**: 32-byte roundtrip, empty input, reject non-alphabet chars (`+`, `/`), reject padding (`=`), reject length `mod 4 == 1`, reject non-canonical trailing bits, accept `-` and `_`.
- **Group B — Chained HMAC-SHA256 (RFC 2104) & Macaroon Integrity (checks 11–24)**: Progressive signature chaining (`sig0` -> `sig1` -> `sig2` -> `sig3`), constant-time compare, 1-bit flip rejection in signature and caveat, reordered caveat rejection, dropped caveat rejection, extra caveat rejection, empty identifier rejection, max caveat depth (`> 8`) rejection.
- **Group C — Binary v2 Packet Framing Guard (checks 25–32)**: Valid v2 packet, bad version, truncated packet, missing signature field, missing `eos`, trailing garbage after `eos`, invalid hex length, field overflow.
- **Group D — First-Party Caveat Evaluator (checks 33–40)**: Fail-closed `time < <uint>`, `op = <op>`, and `path prefix <path>` (with `/` boundary check), syntax errors, expired timestamp, op mismatch, path traversal/prefix mismatch, unknown predicate rejection.

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/macaroon-caveat-pure-gs/macaroon_caveat_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/macaroon-caveat-pure-gs/macaroon_caveat_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verified Artifacts

- Binary: `macaroon_caveat_pure_gs_gate.elf`
- Size: `575114` bytes
- ELF SHA-256: `dcb4d9cc3bb392c5beb063c9e7ea0b0d3fa81bb47469239f9a7788b4e8d802c1`
- Determinism & Linking: `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Checks: `40/40 PASS` (`ok=1`, `last=0`, `b=1`, `h=1`, `f=1`)
- Magic: `0x4D414352` (`1296122706`, `"MACR"`)
- 2-run `env -i PATH=""` stdout SHA-256 parity: `27481c323b4a5d4344db4ead1993933b624bd4e88f5791d2697e3bbe833b49d5`
- Wire ABI: stdin `struct.pack('<Q', 8192) + b'\x00' * 32768` (`32,776 B`), stdout `32,768 B` (`8192` little-endian `i32` words).
- Measured runtime (high host load avg `24.84`): `10997.3 ms` (run 1), `13070.3 ms` (run 2).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]`: `overall_ok` (`1`)
- `s[7937]`: `passed` (`40`)
- `s[7938]`: `total` (`40`)
- `s[7939]`: `last_fail` (`0`)
- `s[7940]`: `group_b64u_ok` (`1`)
- `s[7941]`: `group_hmac_chain_ok` (`1`)
- `s[7942]`: `group_frame_cav_ok` (`1`)
- `s[7943]`: `MAGIC` (`1296122706` = `0x4D414352`)
- `s[7944..7983]`: per-check pass flags (`1..40`)
