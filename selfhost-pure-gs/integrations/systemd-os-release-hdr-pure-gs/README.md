# systemd-os-release-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `/etc/os-release` (freedesktop OS identification specification).

## Specification & Rules
- 19 allowlisted keys: `NAME`, `VERSION`, `ID`, `ID_LIKE`, `VERSION_CODENAME`, `VERSION_ID`, `PRETTY_NAME`, `ANSI_COLOR`, `HOME_URL`, `DOCUMENTATION_URL`, `SUPPORT_URL`, `BUG_REPORT_URL`, `PRIVACY_POLICY_URL`, `LOGO`, `CPE_NAME`, `DEFAULT_HOSTNAME`, `SUPPORT_END`, `VARIANT`, `VARIANT_ID`
- Strict `ID` validation: lowercase `[a-z0-9._-]+` only
- Optional matching double (`"..."`) or single (`'..."`) quotes
- `#` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, missing `=`, empty keys/values, unterminated/mismatched quotes, stray characters after closing quote, uppercase/invalid `ID`, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_os_release_hdr_pure_gs_gate.elf` (`75738` bytes, SHA-256 `c46ea40f00b157e22be7e38dbd52f034d926609a73b38cba4247a84bd6f15604`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x4F53524C` (`"OSRL"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
