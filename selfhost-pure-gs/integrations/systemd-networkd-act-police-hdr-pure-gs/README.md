# systemd-networkd-act-police-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 INI validator for tc-police(8) [Police] traffic control policing action config.

## Allowlisted Keys
- `Kind`
- `Rate`
- `Burst`
- `MTU`
- `PeakRate`
- `Overhead`
- `LinkLayer`
- `ExceedAction`
- `NotExceedAction`
- `ConformAction`
- `Index`
- `AvRate`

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
- Self-tests: `52/52 PASS` (`MAGIC=0x504F4C43`)
- 2-run parity under `env -i PATH=""`: `53358efae95d9c42a7a6f0c1a4f7bd7dc4e1b32a40564050ca46d414923e072c`
