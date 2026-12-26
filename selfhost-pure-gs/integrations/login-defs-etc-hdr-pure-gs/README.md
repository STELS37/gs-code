# login-defs-etc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for Linux `/etc/login.defs` (`login.defs(5)`) shadow-utils configuration files.

## Rules
- Line format: `<KEY> <VALUE> [# comment]` (whitespace-separated; `=` in key rejected)
- `<KEY>`: `1..32` chars `[A-Z0-9_]`, must start with `[A-Z]`
- `<VALUE>`: `1..64` printable non-whitespace ASCII chars (`33..126`, excluding `#`)
- Duplicate key rejection (up to 16 entries/doc, O(1) generation-stamped rolling hash + length)
- Full-line and inline `#` comments, `LF`/`CRLF` line endings, control-byte/DEL/bare-CR/non-ASCII rejection, document length `1..512`

## Build & Verify
Compiled deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```
gs_driver_p3.elf --det-compile login_defs_etc_hdr_pure_gs_gate.gs login_defs_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result
```
- `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- 44 deterministic self-tests (`20` positive + `24` negative), magic `1279741508` (`"LDEF"`)
- Checksums verified via `sha256sum -c SHA256SUMS`
