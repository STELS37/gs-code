# caddy-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Prometheus Caddy Exporter YAML configuration headers.

## Allowlisted Top-Level Keys (11)
- `caddy.metrics-url`
- `caddy.timeout`
- `caddy.tls-skip-verify`
- `web.listen-address`
- `web.telemetry-path`
- `log.level`
- `log.format`
- `tls_config`
- `labels`
- `scrape_interval`
- `timeout`

Supports `#` comments, `LF`/`CRLF` line endings, duplicate top-level key rejection, and tab/control-byte rejection.

## Build & Verify
```sh
gs_driver_p3.elf --det-compile caddy_exporter_yaml_cfg_hdr_pure_gs_gate.gs caddy_exporter_yaml_cfg_hdr_pure_gs_gate.elf --geo 1024,0,0,0,0,0,0,0 --region-result
```

46/46 deterministic self-tests pass with 2-run `env -i PATH=""` parity.
