# `ephemeris-tle-sgp4-hdr-pure-gs`

Standalone deterministic Pure-GS zero-libc ELF64 validator for NORAD Two-Line Element sets (`.TLE`), enforcing 69-column Line 1 / Line 2 strict layout, optional 3-line title (`<= 24` chars), satellite catalog ID match, orbital angle bounds, and modulo-10 checksums.

## Validated Rules
- Accepts 2-line or 3-line `LF` / `CRLF` TLE sets (optional trailing newline).
- Line 1 (69 chars): starts with `"1 "`, 5-digit catalog ID, classification in `{'U', 'C', 'S'}`, epoch day in `1..366` with `'.'` at col 24, mod-10 checksum at col 69.
- Line 2 (69 chars): starts with `"2 "`, matching 5-digit catalog ID, inclination `0..180` (frac `0000` when `180`), RAAN/arg-perigee/mean-anomaly `0..359`, 7-digit eccentricity, mod-10 checksum at col 69.
- Modulo-10 checksum: digits add face value, `'-'` adds `1`, all other chars add `0`.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ephemeris-tle-sgp4-hdr-pure-gs/ephemeris_tle_sgp4_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ephemeris-tle-sgp4-hdr-pure-gs/ephemeris_tle_sgp4_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test Summary
- `44/44 PASS` (`g=(16,14,14)`, `first_fail=-1`, `magic=0x544c4531` `"TLE1"`).
- Static zero-libc ELF64 (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`).
- ELF64 SHA-256: ``
- 2-run runtime parity stdout SHA-256 (`env -i PATH=""`): ``
