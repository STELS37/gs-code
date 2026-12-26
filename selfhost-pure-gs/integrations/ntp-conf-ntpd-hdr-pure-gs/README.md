# ntp-conf-ntpd-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for classic ISC `ntpd` `/etc/ntp.conf` configuration files.

## Scope

Validates ASCII `/etc/ntp.conf` input (`LF`/`CRLF` line endings, blank lines, `#` comments, at least one directive):

- `server` / `pool` / `peer <host_or_ipv4> [iburst|burst|prefer|noselect|true|minpoll <4..17>|maxpoll <4..17>]*` (rejects `minpoll > maxpoll`, poll values outside `4..17`, duplicate or dangling poll arguments, invalid hostnames or dotted-decimal IPv4 addresses)
- `restrict <default|ipv4|ipv6> [mask <ipv4>] [kod|nomodify|notrap|nopeer|noquery|limited|ignore]*`
- `driftfile <abs_path>` (absolute POSIX path, rejects `..` path traversal segments and extra arguments)
- `statsdir <abs_path>` (absolute POSIX path, rejects `..` path traversal segments and extra arguments)
- `logfile <abs_path>` (absolute POSIX path, rejects `..` path traversal segments and extra arguments)
- `interface <listen|ignore|drop> <wildcard|all|ipv4>` (exact 2 arguments)

Rejects unknown directives, missing or extra arguments, invalid `minpoll`/`maxpoll`, invalid IPv4 octets, relative or `..` paths, empty/comment-only configs, and control bytes (`<0x20` except `TAB`/`LF`/`CR`, plus `0x7F` and non-ASCII `>=0x80`).

## Build & Verify

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ntp-conf-ntpd-hdr-pure-gs/ntp_conf_ntpd_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ntp-conf-ntpd-hdr-pure-gs/ntp_conf_ntpd_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: `struct.pack('<Q', 8192) + b'\x00' * 32768`.
Output ABI: `32768` bytes (`8192 x int32 LE`):
- `[0]` = `0x4e545044` (`"NTPD"`)
- `[1]` = `PASS`
- `[2]` = `FAIL`
- `[3]` = `TOTAL`
- `[4]` = `ALL_OK` (`1` iff `PASS == TOTAL && FAIL == 0`)
- `[300..300+TOTAL-1]` = per-vector pass flags (`1`/`0`)
