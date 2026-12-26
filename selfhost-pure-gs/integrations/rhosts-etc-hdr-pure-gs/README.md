# rhosts-etc-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator gate for Unix `.rhosts` / `/etc/rhosts` trusted host/user access tables.

## Rules
- Format: `[+|-]<hostname> [[+|-]<username>] [# comment]`
- Bare `+` or `-` wildcard permitted for hostname and/or username.
- `<hostname>`: `1..63` chars `[A-Za-z0-9.-]`, no leading/trailing `-` or `.`, no `..`, no label starting/ending with `-`.
- `<username>`: optional, `1..32` chars `[A-Za-z0-9_.-]`, must not start with `-` or `.` after optional sign.
- Duplicate `(sign, host, user)` rejection (case-insensitive host, up to 16 entries/doc, O(1) gen-stamped).
- Full-line and inline `#` comments, `LF`/`CRLF`/EOF, control-byte/DEL/bare-CR/non-ASCII rejection.
- Document length bounds: `1..512` bytes.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/rhosts-etc-hdr-pure-gs/rhosts_etc_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/rhosts-etc-hdr-pure-gs/rhosts_etc_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```
44 deterministic self-tests (`20` positive + `24` negative), magic `1380471636` (`"RHST"`).
