# chrony-conf-ntp-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Chrony `/etc/chrony.conf` NTP configuration files.

## Scope

Validates ASCII `/etc/chrony.conf` input (`LF`/`CRLF` line endings, blank lines, `#`/`;` comments, at least one directive):

- `server` / `pool` / `peer <host_or_ipv4> [iburst|burst|prefer|offline|minpoll <0..17>|maxpoll <0..17>]*` (rejects `minpoll > maxpoll`, poll values outside `0..17`, duplicate or dangling poll arguments, invalid hostnames or dotted-decimal IPv4 addresses)
- `driftfile <abs_path>` (absolute POSIX path, rejects `..` path traversal segments and extra arguments)
- `makestep <threshold> <limit>` (positive decimal/integer threshold and `-1` or non-negative integer limit, exact arg count)
- `rtcsync` (no arguments)
- `allow` / `deny <ipv4_cidr>` (strict IPv4 `a.b.c.d/p` with octets `0..255`, no leading zeros, prefix `0..32`)
- `logdir <abs_path>` (absolute POSIX path, rejects `..` path traversal segments and extra arguments)
- `bindcmdaddress <ipv4>` (strict dotted-decimal IPv4 `a.b.c.d`)

Rejects unknown directives, missing or extra arguments, invalid `minpoll`/`maxpoll`, invalid IPv4/CIDR, relative or `..` paths, empty/comment-only configs, and control bytes (`<0x20` except `TAB`/`LF`/`CR`, plus `0x7F` and non-ASCII `>=0x80`).

## Build & Verify

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/chrony-conf-ntp-hdr-pure-gs/chrony_conf_ntp_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/chrony-conf-ntp-hdr-pure-gs/chrony_conf_ntp_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input ABI: `struct.pack('<Q', 8192) + b'\x00' * 32768`.
Output ABI: `32768` bytes (`8192 x int32 LE`):
- `[0]` = `0x4348524e` (`"CHRN"`)
- `[1]` = `PASS`
- `[2]` = `FAIL`
- `[3]` = `TOTAL`
- `[4]` = `ALL_OK` (`1` iff `PASS == TOTAL && FAIL == 0`)
- `[300..300+TOTAL-1]` = per-vector pass flags (`1`/`0`)
