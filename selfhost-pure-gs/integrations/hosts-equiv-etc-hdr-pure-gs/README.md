# hosts-equiv-etc-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for Linux/BSD `/etc/hosts.equiv` (`hosts.equiv(5)`) trusted host/user access tables.

## Rules
- Line format: `[+|-]<hostname> [[+|-]<username>] [# comment]`
- Bare `+` or `-` wildcard permitted for host or username
- `<hostname>`: `1..63` chars `[A-Za-z0-9.-]`, no leading/trailing `-` or `.`, no `..`, no label starting/ending with `-`
- `<username>`: optional, `1..32` chars `[A-Za-z0-9_.-]`, must not start with `-` or `.` after optional sign
- Duplicate `(sign, host, user)` rejection (case-insensitive host, up to 16 entries/doc, O(1) generation-stamped)
- Full-line and inline `#` comments, `LF`/`CRLF` line endings, control-byte/DEL/bare-CR/non-ASCII rejection, document length `1..512`

## Build & Verify
Compiled deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```
gs_driver_p3.elf --det-compile hosts_equiv_etc_hdr_pure_gs_gate.gs hosts_equiv_etc_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result
```
- `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- 44 deterministic self-tests (`20` positive + `24` negative), magic `1212502353` (`"HEQV"`)
- Checksums verified via `sha256sum -c SHA256SUMS`
