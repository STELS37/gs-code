# systemd-networkd-cls-fw-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 INI validator for tc-fw(8) [FW] traffic control firewall-mark classifier.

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
- Self-tests: `52/52 PASS` (`MAGIC=0x4657434C`)
- 2-run parity under `env -i PATH=""`: `64b6972a11bb2a670500a6a426c65a3a356723083a3cdd8a0e244cd8d8d456c4`
