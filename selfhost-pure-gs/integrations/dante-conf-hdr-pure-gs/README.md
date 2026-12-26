# dante-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 configuration validator for Dante SOCKS server (`sockd.conf` / `danted.conf`, pivoted after `mosdns-yaml-cfg-hdr-pure-gs` and `pdns-recursor-conf-hdr-pure-gs` were confirmed present on `origin/main`).

## Features
- Allowlisted directives (12-bit seen-key mask): `logoutput`, `internal`, `external`, `socksmethod`, `clientmethod`, `user.privileged`, `user.unprivileged`, `user.libwrap`, `debug` (`0..2`), `timeout.negotiate` (`1..300`), `timeout.io` (`1..3600`), `resolveprotocol` (`udp|tcp|fake`).
- Supports `#` comments, blank lines, `LF` and `CRLF` line endings, and `key: value`.
- Rejects duplicate directives (staged pending bit flushed at line end), tabs (`TAB=9`), control bytes (`0..8`, `11..12`, `14..31`, `127`), bare `CR`, unknown directives, missing values, empty/comment-only configs, and out-of-range numeric/enum values.
- 44 deterministic self-test vectors compiled into a static zero-libc ELF64 binary (`MAGIC=0x44414e54`).

## Build & Verify
```bash
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile dante_conf_hdr_pure_gs_gate.gs dante_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
