# chinadns-ng-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 configuration validator for ChinaDNS-NG (`chinadns-ng.conf`).

## Features
- Allowlisted keys (12-bit seen-key mask): `bind-addr`, `bind-port` (`1..65535`), `china-dns`, `trust-dns`, `chnlist-file`, `gfwlist-file`, `ipset-name4`, `ipset-name6`, `timeout-sec` (`1..60`), `repeat-times` (`1..10`), `default-tag` (`chn|gfw|none`), `cache` (`0..65535`).
- Supports `#` comments, blank lines, `LF` and `CRLF` line endings, and space/`=` key-value separators.
- Rejects duplicate keys (staged pending bit flushed at line end), unknown keys, missing values, empty/comment-only configs, bare `CR`, control bytes (`0..8`, `11..12`, `14..31`, `127`), and out-of-range numeric/enum values.
- 44 deterministic self-test vectors compiled into a static zero-libc ELF64 binary (`MAGIC=0x43444e53`).

## Build & Verify
```bash
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile chinadns_ng_conf_hdr_pure_gs_gate.gs chinadns_ng_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
