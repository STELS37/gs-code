# NTPv4 (RFC 5905) Parser & Clock Security Guard (Pure-GS, Zero-Libc)

Standalone deterministic pure-GS zero-libc subsystem implementing RFC 5905 NTPv4 48-byte header parsing, extension field validation (RFC 7822), Kiss-o'-Death (`Stratum=0`: `DENY`, `RSTR`, `RATE`, other) classification, 64-bit NTP timestamp delta math (signed Q16.16, borrow-safe), round-trip delay & clock offset evaluation, and fail-closed security guards (amplification `Mode=6/7`, truncation, version mismatch, `LI=3`, invalid stratum/poll, `T1` replay mismatch, negative delay, excessive skew/delay).

Uses pure `iterate(...)` loops (zero recursion) and strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`. Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ntpv4-guard-pure-gs/ntpv4_guard_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ntpv4-guard-pure-gs/ntpv4_guard_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed with `env -i PATH=""` and stdin `struct.pack("<Q", 8192) + b"\x00" * 32768`.

- ELF64 size: `24,170 B`
- ELF64 SHA-256: `68af2f51ba7648c9682add1c05eec0ff6a0e73fc13412710ae32b0e0a92c63c9`
- `DET=true` (`84 ms` compile; `1.7 ms` / `3.6 ms` runtime), `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run output SHA-256 parity: `3093f6f542035d3047c343dc00a416db4687a6326b01198eeeca80a081fd4c9d`
- Summary tuple `s[7936..7943]`: `(1, 40, 40, 0, 1, 1, 1, 1314148404)` (`abi_ver=1`, magic `0x4E545034` `"NTP4"`)
- Checks `s[7944..7983]`: `40/40 PASS` (10 header, 9 reject/amplification, 5 KoD/poll, 6 extension/MAC, 10 T1-replay/delay/offset/skew)
