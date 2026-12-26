# systemd-networkd-cls-cgroup-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 INI validator for tc-cgroup(8) [Cgroup] traffic control cgroup classifier.

## Allowlisted Keys
- `Parent`
- `Handle`
- `Priority`
- `SkipHW`
- `SkipSW`
- `ClassID`
- `Police`

## Error Codes
- `0` — valid
- `1` — empty or >256 bytes
- `2` — control byte / bare CR / trailing CR
- `3` — malformed section header
- `4` — unknown section header
- `5` — duplicate section header
- `6` — missing `=` or empty/bad key
- `7` — unknown key
- `8` — duplicate key
- `9` — empty value
- `10` — invalid value
- `11` — missing section or keys

## Build & Verification
- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `zero_libc=1`)
- ELF64 static zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `52/52 PASS` (`MAGIC=0x43475250`)
- 2-run parity under `env -i PATH=""`: `2527e342e0104b0bf5b846bd505e63d9422f3ee7dfc1c463e5edc8b5775d06b0`
