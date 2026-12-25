# Pure-GS RFC 3339 / ISO 8601 Datetime & Duration Subsystem

Standalone deterministic zero-libc Pure-GS RFC 3339 datetime parser/validator/formatter, Howard Hinnant civil↔epoch converter, TZ offset normalizer, and ISO 8601 duration parser/arithmetic engine under `selfhost-pure-gs/integrations/datetime-rfc3339-pure-gs/` (no changes to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`; zero `.sh`, `.py`, `.mjs`, or `.c` files).

## Artifacts

- `datetime_rfc3339_pure_gs_gate.gs` — strict linear `s:ints` implementation (zero recursion, single-use linear bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`) + 40-check deterministic self-test & negative-rejection gate.
- `datetime_rfc3339_pure_gs_gate.elf` — compiled standalone ELF64 binary (`77674` bytes, `sha256: 3cf0e72f211b18db45ff093b76c7fd8d99bb1b487168248a18646a67fb2d3ddd`).
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/datetime-rfc3339-pure-gs/datetime_rfc3339_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/datetime-rfc3339-pure-gs/datetime_rfc3339_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Determinism: `DET=true` (2 independent compiles produce identical `77674`-byte ELF64)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""` with `<Q 8192` + 32,768 zero bytes on stdin:
  - Exit code: `0`
  - 2-run output SHA-256 parity: `6e86f41bd1fbb5205e8a0c1f7c3979728da1c79141444d8b8d1d6d7163146124` (`PARITY=True`)
  - Summary words `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1380332345)` (`magic = 0x52464339 "RFC9"`, `abi_ver = 1`)
  - Result: **`PASS=40/40`** (`rfc_ok=1`, `dur_ok=1`)

## Coverage (40 checks)

- **RFC 3339 Parse, Validate & Format (20 checks)**:
  - `YYYY-MM-DD[Tt]HH:MM:SS(.frac)?([Zz]|±HH:MM)` parsing, fractional seconds up to 9 digits (`frac_ns`, `frac_digits`)
  - Positive/negative TZ offsets (`+03:00`, `-05:30`) with day/year rollover normalization to UTC
  - Leap years accepted (`2000-02-29`, `2024-02-29`), non-leap rejected (`1900-02-29`, `2100-02-29`, `2025-02-29`)
  - Impossible dates rejected (`2026-04-31`, `month=13`), out-of-range rejected (`hour=24`, `min=60`, `sec=60`, `offset=±24:00`)
  - Empty (`err=1`), truncated (`err=2`), trailing garbage (`err=2`), and UTC formatter roundtrip (`YYYY-MM-DDTHH:MM:SSZ`)
- **Howard Hinnant Civil↔Epoch & TZ Boundaries (10 checks)**:
  - Pre-epoch (`1969-12-31T23:59:59Z` → `days=-1`, `sod=86399`, `epoch=-1`) and known vectors (`2000-01-01`, `2024-01-01`)
  - Overflow-free Gregorian range (`0001-01-01`, `2050-06-15`, `9999-12-31`) with `epoch_fits` guard for i32 epoch seconds
  - `civil_from_days(days_from_civil(y, m, d))` roundtrip, leap-day offset rollover, max valid `+23:59` offset, reject `+02:60`
- **ISO 8601 Durations & Arithmetic (10 checks, `dur_ok=1`)**:
  - `P1Y2M3DT4H5M6S`, `PT1H30M`, `P2D` exact component extraction and fixed seconds total
  - Reject empty (`P`, `PT`, `err=8`), negative (`-P1D`, `err=5`), malformed (`1D`, `P1H`, `P1DT`, `err=2`), out-of-order (`P1D2M`, `err=7`), overflow (`P2000000D`, `err=6`)
  - Arithmetic: `2024-01-31 + P1M = 2024-02-29` (month-end leap clamp) and `2026-12-31T23:00:00Z + PT2H = 2027-01-01T01:00:00Z`

## Region ABI (`8192` i32 words = `32768` bytes LE)

- `s[0..255]`: Input byte buffer (1 byte per i32 word, masked `& 255`)
- `s[1024..1071]`: Output metadata, error code (`0=OK`, `1..8`), civil/UTC fields, `utc_days`, `utc_sod`, `epoch_sec`, `epoch_fits`, duration fields
- `s[2048..2175]`: Formatter output buffer
- `s[7936..7943]`: Summary tuple `(overall_ok, passed, total, last_fail, rfc_ok, dur_ok, abi_ver, magic)`
- `s[7944..7983]`: Per-check `PASS(1)/FAIL(0)` flags for checks `1..40`
