# doh-proxy-toml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 TOML configuration validator for `doh-proxy` / `doh-server` (pivoted after `dnsdist-conf-hdr-pure-gs` and `dnscrypt-proxy-toml-hdr-pure-gs` were confirmed present on `origin/main`).

## Features
- Allowlisted keys (12-bit seen-key mask): `listen_address`, `server_address`, `path`, `max_clients` (`1..100000`), `timeout` (`1..120`), `keepalive` (`true|false`), `max_concurrent_streams` (`1..1024`), `ecs_prefix_v4` (`0..32`), `ecs_prefix_v6` (`0..128`), `min_ttl` (`0..86400`), `max_ttl` (`1..604800`), `err_ttl` (`0..3600`).
- Supports `#` comments, blank lines, `LF` and `CRLF` line endings, and `key = value` / `key=value`.
- Rejects duplicate keys (staged pending bit flushed at line end), unknown keys, missing values, empty/comment-only configs, bare `CR`, control bytes (`0..8`, `11..12`, `14..31`, `127`), and out-of-range numeric/boolean values.
- 44 deterministic self-test vectors compiled into a static zero-libc ELF64 binary (`MAGIC=0x444f4850`).

## Build & Verify
```bash
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile doh_proxy_toml_hdr_pure_gs_gate.gs doh_proxy_toml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
