# proftpd-conf-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for ProFTPD (`/etc/proftpd/proftpd.conf`) configuration files.

## Scope
- Allowlisted directives (12):
  - `ServerName` (non-empty value, printable ASCII/whitespace, no control bytes)
  - `ServerType` (`standalone|inetd`)
  - `DefaultServer` (`on|off`)
  - `Port` (decimal integer `1..65535`)
  - `Umask` (`3` or `4` octal digits `0..7`)
  - `MaxInstances` (decimal integer `1..10000`)
  - `User` (non-empty identifier `[A-Za-z0-9_.-]`)
  - `Group` (non-empty identifier `[A-Za-z0-9_.-]`)
  - `DefaultRoot` (non-empty path/token)
  - `AllowOverwrite` (`on|off`)
  - `UseIPv6` (`on|off`)
  - `TimeoutIdle` (decimal integer `1..86400`)
- Block tags (4, nested LIFO stack depth up to 8):
  - `<Anonymous <arg>> ... </Anonymous>`
  - `<Global> ... </Global>` (rejects unexpected arguments)
  - `<Limit <arg>> ... </Limit>`
  - `<Directory <arg>> ... </Directory>`
- `#` comments, blank lines, `LF`/`CRLF` line endings (rejects bare/trailing `CR`), and control-byte rejection (`< 32` except `TAB`/`LF`/`CR`, plus `DEL`).

## Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile proftpd_conf_hdr_pure_gs_gate.gs proftpd_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Artifact: `proftpd_conf_hdr_pure_gs_gate.elf` (`29,098` B, `sha256: 17c532d0f54addcd34962ca5bf5a96d0534a6ab86b53675384108ce912813394`, `DET=true`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- Self-test (`env -i PATH=""`): `MAGIC=0x50465450 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44` (20 valid, 24 invalid)
- 2-run stdout SHA-256 parity (`32,768` B): `1677ed70d17227587faa188efd71ca59a5488ae138cb1f7467cf4485284fa3aa`
- Geometry: `8192 x int32 LE` (`struct.pack('<Q', 8192) + b'\x00' * 32768` on stdin)
