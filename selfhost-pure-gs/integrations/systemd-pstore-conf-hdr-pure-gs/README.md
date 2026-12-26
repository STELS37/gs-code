# systemd-pstore-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `pstore.conf(5)` (`/etc/systemd/pstore.conf`).

## Specification & Rules
- Required section: `[PStore]` (rejects missing, unknown, or duplicate sections, and keys before `[PStore]`)
- Allowlisted keys:
  - `Storage`: `none|external|journal`
  - `Unlink`: `yes|no|true|false|0|1`
  - `MaxSize`: `<digits>[K|M|G|T]` or `0`
  - `FreeSpace`: `<digits>[K|M|G|T]` or `0`
- `#` and `;` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, missing `=`, empty keys/values, invalid enum/bool/size values, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_pstore_conf_hdr_pure_gs_gate.elf` (`71658` bytes, SHA-256 `0cc751feabe2e73cde79cc064f9d849d00c37d744397463c8c75514da9d265ae`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x50535452` (`"PSTR"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
