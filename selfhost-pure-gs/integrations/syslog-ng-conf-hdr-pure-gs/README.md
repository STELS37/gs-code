# syslog-ng-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `syslog-ng.conf` structured logging configurations.

## Scope
- Required `@version: <major>.<minor>` header (duplicate rejection; optional trailing `;`).
- Allowlisted blocks (7): `options`, `source`, `destination`, `filter`, `parser`, `rewrite`, `log`.
- Balanced `{` / `}` braces and mandatory `;` termination after closing top-level `}`.
- Duplicate `(block_type, id)` rejection for named blocks (`source`, `destination`, `filter`, `parser`, `rewrite`).
- `#` comments, `LF`/`CRLF` line endings, tab (`0x09`) and ASCII control-byte rejection (except `LF`/`CR`, plus `DEL=0x7f`).
- Strict linear `s:ints`, flat `iterate(...)`, zero recursion, no `.sh/.py/.mjs/.c` helpers.

## Build & Geometry
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf`
- Flags: `--det-compile syslog_ng_conf_hdr_pure_gs_gate.gs syslog_ng_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64 static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Header at word offset `7936..7943`: `(gate_pass, passed, total, first_fail_or_999, 1, 1, 1, 1397510471)` (`MAGIC = 0x534C4E47`, `"SLNG"`).
- Per-test flags at word offset `7000..7043` (`44/44` self-tests).

## Verification
```sh
sha256sum -c SHA256SUMS
```
