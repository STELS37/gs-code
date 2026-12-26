# systemd-sysext-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for `systemd-sysext(8)` `extension-release.d/extension-release.<NAME>` metadata.

## Specification & Rules
- 8 allowlisted keys: `ID`, `VERSION_ID`, `SYSEXT_LEVEL`, `SYSEXT_ID`, `SYSEXT_VERSION_ID`, `SYSEXT_SCOPE` (`initrd|system|portable`), `ARCHITECTURE` (`x86-64|arm64|arm|riscv64|s390x|ppc64-le`), `EXTENSION_RELOAD_MANAGER` (`yes|no|true|false|0|1`)
- Strict lowercase `[a-z0-9._-]+` validation for `ID` and `SYSEXT_ID`
- Optional matching double (`"..."`) or single (`'..."`) quotes
- `#` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, missing `=`, empty keys/values, unterminated/mismatched quotes, stray chars after closing quote, invalid ID/scope/arch/bool, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_sysext_conf_hdr_pure_gs_gate.elf` (`77354` bytes, SHA-256 `9c9cf61363940b14b514a385678ecf9478e66aae7a50f3e89afe58246b541852`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x53595854` (`"SYXT"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
