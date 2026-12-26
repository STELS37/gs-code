# dnsproxy-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 YAML configuration validator for AdGuard `dnsproxy` (pivoted after `blocky-yaml-cfg-hdr-pure-gs`, `nextdns-toml-hdr-pure-gs`, and `adguard-home-yaml-cfg-hdr-pure-gs` were confirmed present on `origin/main`).

## Features
- Allowlisted top-level YAML keys (12-bit seen-key mask): `listen-addrs`, `listen-ports` (`1..65535`), `bootstrap`, `upstream`, `fallback`, `cache` (`true|false`), `cache-size` (`0..1048576`), `cache-min-ttl` (`0..86400`), `cache-max-ttl` (`1..604800`), `refuse-any` (`true|false`), `fastest-addr` (`true|false`), `timeout` (`1..120`).
- Supports `#` comments, blank lines, `LF` and `CRLF` line endings, and `key: value`.
- Rejects duplicate keys (staged pending bit flushed at line end), tabs (`TAB=9`), control bytes (`0..8`, `11..12`, `14..31`, `127`), bare `CR`, unknown keys, missing values, empty/comment-only configs, and out-of-range numeric/boolean values.
- 44 deterministic self-test vectors compiled into a static zero-libc ELF64 binary (`MAGIC=0x44505859`).

## Build & Verify
```bash
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile dnsproxy_yaml_cfg_hdr_pure_gs_gate.gs dnsproxy_yaml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
