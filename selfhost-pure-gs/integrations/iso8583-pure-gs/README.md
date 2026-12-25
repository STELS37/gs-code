# iso8583-pure-gs

Standalone deterministic Pure-GS zero-libc ISO 8583 financial frame parser and validator implementing MTI validation, 64/128-bit primary+secondary bitmap handling, fixed/`LLVAR`/`LLLVAR` field decoders (`n`, `an`, `ans`, `b`), ISO/IEC 7812 Luhn checksum verification, PAN masking/redaction guard (`first6 + '*'*(len-10) + last4`), and mandatory field checks for `0200`/`0800`.

Zero libc, zero imports, no recursion, no nested `iterate(...)`, and strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `iso8583_pure_gs_gate.gs` — Pure-GS source (`25,737 B`, zero imports, untouched `std/`)
- `iso8583_pure_gs_gate.elf` — Deterministic zero-libc ELF64 (`250,794 B`, `sha256: 1e3b1d9d8fab99c44276f885c368ef49b36c2898700e66bda633dbaae26f892a`)
- `SHA256SUMS` — Integrity manifest

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/iso8583-pure-gs/iso8583_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/iso8583-pure-gs/iso8583_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Compile properties: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Verification (`env -i PATH=""`, 2-run SHA-256 parity)

- Input: `struct.pack('<Q', 8192) + bytes(32768)`
- Output: `32,768 B` raw `s[0..8191]` `int32` region
- Exit code: `[0, 0]`, runtime `~2.5–2.9 s`
- 2-run stdout SHA-256 parity: `6a95adeb63bdd6b11e903479e27e0985a26586b3da2595435f3ade7ae8c5f282` (`True`)
- Summary header `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1228420408)` (`overall_ok=1`, `passed=42`, `total=42`, `first_fail=0`, `g1_ok=1`, `g2_ok=1`, `g3_ok=1`, `magic=0x49383538` `I858`)

## Summary ABI

| Offset | Field | Expected |
|---|---|---|
| `s[7936]` | `overall_ok` | `1` |
| `s[7937]` | `passed` | `42` |
| `s[7938]` | `total` | `42` |
| `s[7939]` | `first_fail` | `0` |
| `s[7940]` | `g1_ok` (checks 1–12: MTI & field spec) | `1` |
| `s[7941]` | `g2_ok` (checks 13–24: Luhn & PAN masking) | `1` |
| `s[7942]` | `g3_ok` (checks 25–42: frame parser, bounds & E2E) | `1` |
| `s[7943]` | `magic` (`"I858"`, `0x49383538`) | `1228420408` |
| `s[7944..7985]` | Per-check pass flags (1..42) | all `1` |

## Test Coverage (42/42 PASS)

- **Group 1 (1–12) — MTI & field spec**: valid `0200`/`0210`/`0800`, truncated MTI, non-digit MTI, invalid class/function/origin, field spec lookups for F2 (`LLVAR n 19`), F55 (`LLLVAR b 999`), F70 (`n 3`), and unsupported F15.
- **Group 2 (13–24) — Luhn & PAN masking/redaction**: valid Visa-16, Mastercard-16, Amex-15, Visa-13; invalid Luhn, non-digit PAN, short/long PAN bounds; `pan_mask` produces `411111******1111` with all middle digits redacted to `*`; mask rejects short/non-digit PAN.
- **Group 3 (25–42) — ISO 8583 frame parser, bounds & E2E**: valid `0200` (57 B, primary bitmap, 5 fields, masked PAN + F4/F49 lengths), valid `0800` (39 B, secondary bitmap, F7/F11/F70), valid `0210` (30 B, F39/F41/F55 `LLLVAR`), valid `0810` (36 B, secondary bitmap F102 `LLVAR ans` + F128 binary MAC), truncated MTI/primary bitmap/secondary bitmap/field body, trailing byte rejection, bad Luhn in F2, non-numeric F3, `LLVAR` overflow & non-digit prefix, unsupported bitmap bit 15, missing mandatory F49 on `0200`, bad `ans` NUL in F41 and bad `an` `-` in F39.
