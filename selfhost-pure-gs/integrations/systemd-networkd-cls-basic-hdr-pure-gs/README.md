# systemd-networkd-cls-basic-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 INI validator for tc-basic(8) [Basic] traffic control basic classifier.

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
- Self-tests: `52/52 PASS` (`MAGIC=0x42415343`)
- 2-run parity under `env -i PATH=""`: `904c8f1b890de7bdf88c849ed051b7601c0ff57050e72bc73e0f9ec8295a5f8a`
