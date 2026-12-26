# systemd-machine-info-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/machine-info` host metadata.

## Specification & Rules
- Allowlisted keys: `PRETTY_HOSTNAME`, `ICON_NAME`, `CHASSIS`, `DEPLOYMENT`, `LOCATION`, `HARDWARE_VENDOR`, `HARDWARE_MODEL`
- Strict `CHASSIS` enum: `desktop|laptop|convertible|server|tablet|handset|watch|embedded|vm|container`
- Optional matching double (`"..."`) or single (`'..."`) quotes
- `#` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, missing `=`, empty keys, empty values, unterminated/mismatched quotes, stray characters after closing quote, invalid `CHASSIS`, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_machine_info_hdr_pure_gs_gate.elf` (`75226` bytes, SHA-256 `815e23e2d198613fba7229fc5c8d9445e55fd9097f9b957be8d60671f858485f`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x4D494E46` (`"MINF"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
