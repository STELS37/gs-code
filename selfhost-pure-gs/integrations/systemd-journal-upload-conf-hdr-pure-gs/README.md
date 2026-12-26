# systemd-journal-upload-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for systemd `journal-upload.conf(5)` (`/etc/systemd/journal-upload.conf`).

## Specification & Rules
- Required section: `[Upload]` (rejects missing, unknown, or duplicate sections, and keys before `[Upload]`)
- 6 allowlisted keys:
  - `URL`: non-empty `http://...` or `https://...` URL
  - `ServerKeyFile`, `ServerCertificateFile`: absolute path `/...` or `-`
  - `TrustedCertificateFile`: absolute path `/...`, `all`, or `-`
  - `NetworkTimeoutSec`: `<digits>[s|m|h|d]` or `0`
  - `Compression`: `yes|no|true|false|0|1|zstd|lz4|xz`
- `#` and `;` comment lines, blank lines, `LF` and `CRLF` line endings
- Rejects duplicate keys, unknown keys, missing `=`, empty keys/values, invalid URLs/paths/durations/compression, control bytes, bare `CR`, empty/comments-only files, and oversized inputs (`> 2048` bytes)

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Binary: `systemd_journal_upload_conf_hdr_pure_gs_gate.elf` (`93114` bytes, SHA-256 `d4d8c65131dab026b93ade4c91743bb29a8f038545a1b5e44d3e46793dff69eb`)
- Zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`
- Magic: `0x4A55504C` (`"JUPL"`)
- Self-tests: `46/46 PASS` (24 valid, 22 invalid)
